-- SPDX-License-Identifier: AGPL-3.0-only
-- Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

create extension if not exists btree_gist;

-- Only http(s), so the site never renders a javascript: or data: link.
create domain web_url as text check (value ~ '^https?://');
create domain evidence as jsonb check (coalesce(value->>'url', '') ~ '^https?://');

create table agency (
  id text primary key,
  name text not null,
  url web_url
);

create table norm (
  id text primary key,
  kind text not null check (kind in ('constitution','law','decree','circular','court_rule','resolution','official_table')),
  number text,
  year int,
  date date,
  title text,
  url web_url not null,
  validation_code text
);

create table norm_article (
  norm_id text not null references norm,
  article text not null,
  url web_url not null,
  excerpt text,
  primary key (norm_id, article)
);

create table levy (
  id text primary key,
  name text not null,
  agency_id text not null references agency,
  legal_nature text not null check (legal_nature in ('tax','fee','social_security_contribution')),
  basis_norm_id text not null references norm,
  basis_article text,
  adjustment_period text not null check (adjustment_period in ('annual','semiannual','four_monthly','monthly','fixed','computed')),
  -- Its own sheet column; any levy may also go in the catch-all stamp column.
  heading text check (heading in ('court-fee','court-tax','professional-stamp','vicesima','montepio')),
  -- Courts where it applies, when the law splits a levy by court.
  courts text[] check (cardinality(courts) > 0 and courts <@ array['supreme-court','appeals-court','first-instance-court','peace-court']),
  foreign key (basis_norm_id, basis_article) references norm_article
);

-- Q1: a secondary source (AEU) has no norm, but nothing is verified without one.
-- quantity: the amount published for N units (e.g. montepío for 2 UR); it wins over a computed rate.
create table levy_amount (
  levy_id text not null references levy,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  amount numeric(12,2) not null check (amount >= 0),
  quantity numeric(10,2) check (quantity > 0),
  source_norm_id text references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence evidence not null,
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, coalesce(quantity, 0) with =, validity with &&)
);

-- Q2: impuesto judicial scale, one row per bracket of the claim's value.
-- Brackets are (lower, upper], as in the decrees' "hasta". An open-ended last bracket may grow: amount + step_amount for each step (or fraction) above lower.
create table levy_bracket (
  levy_id text not null references levy,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  lower numeric(14,2) not null check (lower >= 0),
  upper numeric(14,2) check (upper > lower),
  amount numeric(12,2) not null check (amount >= 0),
  step numeric(14,2) check (step > 0),
  step_amount numeric(12,2) check (step_amount > 0),
  check ((step is null) = (step_amount is null)),
  check (step is null or upper is null),
  source_norm_id text references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence evidence not null,
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, validity with &&, numrange(lower, upper, '(]') with &&)
);

create table economic_index (
  series text not null check (series in ('UR','BPC','IPC','IMS')),
  effective_month date not null check (extract(day from effective_month) = 1),
  reference_month date check (extract(day from reference_month) = 1),
  value numeric(14,4) not null check (value > 0),
  norm_id text not null references norm,
  check (reference_month < effective_month),
  primary key (series, effective_month)
);

-- How a levy is paid, by period and scope ('Todo el país', 'Interior', 'Montevideo'...).
create table levy_payment (
  levy_id text not null references levy,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  scope text not null default 'Todo el país',
  method text not null check (method in ('physical_stamp','electronic','mixed','deposit')),
  note text,
  source_norm_id text references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence evidence not null,
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, scope with =, validity with &&)
);

-- Who or what is exempt from a levy, by the article that says so. Informational: amounts don't change.
-- Without a known article it can only be unconfirmed.
create table levy_exemption (
  id text primary key,
  levy_id text not null references levy,
  scope text not null,
  norm_id text,
  article text,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence evidence not null,
  check ((norm_id is null) = (article is null)),
  check (status <> 'verified' or norm_id is not null),
  foreign key (norm_id, article) references norm_article
);

-- Percentage levies (vicésima, impuesto a las ejecuciones...). A minimum or maximum is a fixed
-- amount or a factor of an economic index in force (vicésima: 0.15 x BPC = 5 % of 3 BPC).
-- base_series + base_month: the index a quantity is multiplied by (montepío: the UR of June for July-December).
-- base_rounding 'up': the base (quantity x index) is rounded up to the peso before applying the rate. Results round half up.
create table levy_rate (
  levy_id text not null references levy,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  rate numeric(8,6) not null check (rate > 0 and rate <= 1),
  base text not null,
  minimum_amount numeric(12,2) check (minimum_amount >= 0),
  minimum_factor numeric(10,4) check (minimum_factor > 0),
  minimum_series text check (minimum_series in ('UR','BPC','IPC','IMS')),
  maximum_amount numeric(14,2) check (maximum_amount > 0),
  base_series text check (base_series in ('UR','BPC','IPC','IMS')),
  base_month date check (extract(day from base_month) = 1),
  base_rounding text check (base_rounding in ('up')),
  check ((base_series is null) = (base_month is null)),
  check (base_rounding is null or base_series is not null),
  check ((minimum_factor is null) = (minimum_series is null)),
  check (minimum_amount is null or minimum_factor is null),
  source_norm_id text references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence evidence not null,
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, validity with &&)
);

-- The printed sheet: each sheet's columns, in order. Fixed by the sheet, not by data.
create table sheet_heading (
  sheet text not null check (sheet in ('lawyers','notaries','public')),
  heading text not null,
  position int not null,
  label text not null,
  primary key (sheet, heading),
  unique (sheet, position)
);

insert into sheet_heading (sheet, heading, position, label) values
  ('lawyers', 'court-fee', 1, 'Tasa'),
  ('lawyers', 'court-tax', 2, 'Impuesto judicial'),
  ('lawyers', 'professional-stamp', 3, 'Profesional'),
  ('lawyers', 'vicesima', 4, 'Vicésima'),
  ('notaries', 'montepio', 1, 'Montepío'),
  ('notaries', 'stamp', 2, 'Timbre'),
  ('public', 'stamp', 1, 'Timbre');

-- Q4: the printed sheet's rows. Added rows (origin 'added') go after the printed ones and are flagged.
create table procedure (
  id text primary key,
  sheet text not null check (sheet in ('lawyers','notaries','public')),
  section text,
  position int not null,
  name text not null,
  reference text,
  origin text not null default 'printed' check (origin in ('printed','added')),
  aliases text[] check (cardinality(aliases) > 0),
  description text check (char_length(description) between 20 and 400),
  unique (sheet, position),
  unique (id, sheet)
);

-- A cell: its column (heading) must exist on the procedure's sheet. quantity: e.g. 3 (UR) on a notarial act.
-- applies: whether the levy goes on this procedure, apart from the status of its amount.
-- amount_role 'minimum': the fee is the floor of a range. printed_amount: what the printed sheet said, when we corrected it.
-- review: the review findings (docs) behind the cell. note: free text only when no field fits; condition changes what is paid.
create table procedure_item (
  procedure_id text not null,
  sheet text not null,
  position int not null,
  heading text not null,
  levy_id text references levy,
  quantity numeric(10,2) check (quantity > 0),
  applies text not null default 'verified' check (applies in ('verified','unconfirmed')),
  amount_role text check (amount_role in ('minimum')),
  printed_amount numeric(12,2) check (printed_amount >= 0),
  review text[] check (array_to_string(review, ',') ~ '^R\d+(,R\d+)*$'),
  note text,
  note_kind text check (note_kind in ('condition','scope')),
  exemption_id text references levy_exemption,
  check ((note is null) = (note_kind is null)),
  check (levy_id is not null or exemption_id is not null),
  check (levy_id is not null or (applies = 'verified' and amount_role is null and printed_amount is null)),
  primary key (procedure_id, position),
  foreign key (procedure_id, sheet) references procedure (id, sheet),
  foreign key (sheet, heading) references sheet_heading
);

-- Exemptions that a cell shows next to its amount (Escribanos, pacientes internados...).
create table procedure_item_exemption (
  procedure_id text not null,
  position int not null,
  exemption_id text not null references levy_exemption,
  primary key (procedure_id, position, exemption_id),
  foreign key (procedure_id, position) references procedure_item
);

-- A levy we know goes on a procedure but don't show: no official source yet, or not modeled.
create table procedure_gap (
  procedure_id text not null references procedure,
  levy_id text references levy,
  reason text not null check (reason in ('no_source','not_modeled')),
  description text not null,
  review text[] check (array_to_string(review, ',') ~ '^R\d+(,R\d+)*$'),
  unique nulls not distinct (procedure_id, levy_id, description)
);

-- Keeps a levy out of another levy's column, e.g. montepío under court-fee.
create function procedure_item_heading_check() returns trigger language plpgsql as $$
begin
  if new.levy_id is not null and new.heading <> 'stamp'
     and new.heading is distinct from (select heading from levy where id = new.levy_id) then
    raise exception 'levy % does not go in column %', new.levy_id, new.heading;
  end if;
  return new;
end $$;

create trigger procedure_item_heading before insert or update on procedure_item
  for each row execute function procedure_item_heading_check();

-- Official sales agents of an agency, as its own list publishes them. Location is optional and says where it came from.
create table sales_agent (
  id text primary key,
  agency_id text not null references agency,
  name text not null,
  address text not null,
  cross_streets text,
  locality text not null,
  department text not null,
  latitude numeric(9,6) check (latitude between -35.1 and -30),
  longitude numeric(9,6) check (longitude between -58.5 and -53),
  location_source text check (location_source in ('agency','nominatim')),
  location_precision text check (location_precision in ('exact','street','locality')),
  evidence evidence not null,
  check ((latitude is null) = (longitude is null) and (latitude is null) = (location_source is null) and (latitude is null) = (location_precision is null))
);
