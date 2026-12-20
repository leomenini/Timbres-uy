-- SPDX-License-Identifier: AGPL-3.0-only
-- Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

create extension if not exists btree_gist;

create table agency (
  id text primary key,
  name text not null,
  url text
);

create table norm (
  id text primary key,
  kind text not null check (kind in ('constitution','law','decree','circular','court_rule','resolution','official_table')),
  number text,
  year int,
  date date,
  title text,
  url text not null,
  validation_code text
);

create table norm_article (
  norm_id text not null references norm,
  article text not null,
  url text not null,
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
  payment_method text not null check (payment_method in ('physical_stamp','electronic','mixed','deposit')),
  foreign key (basis_norm_id, basis_article) references norm_article
);

-- Q1: a secondary source (AEU) has no norm, but nothing is verified without one.
create table levy_amount (
  levy_id text not null references levy,
  validity daterange not null check (not isempty(validity) and lower_inf(validity) is false),
  amount numeric(12,2) not null check (amount >= 0),
  source_norm_id text references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence jsonb not null check (evidence ? 'url'),
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, validity with &&)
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
  evidence jsonb not null check (evidence ? 'url'),
  check (status <> 'verified' or source_norm_id is not null),
  exclude using gist (levy_id with =, validity with &&, numrange(lower, upper, '(]') with &&)
);

create table economic_index (
  series text not null check (series in ('UR','BPC','IPC','IMS')),
  effective_month date not null check (extract(day from effective_month) = 1),
  reference_month date check (extract(day from reference_month) = 1),
  value numeric(14,4) not null check (value > 0),
  norm_id text not null references norm,
  primary key (series, effective_month)
);

-- Q4: the printed sheet's rows; an item points to a levy, carries a note, or both.
create table procedure (
  id text primary key,
  sheet text not null check (sheet in ('lawyers-front','lawyers-back','notaries','public')),
  position int not null,
  name text not null,
  unique (sheet, position)
);

create table procedure_item (
  procedure_id text not null references procedure,
  position int not null,
  levy_id text references levy,
  note text,
  check (levy_id is not null or note is not null),
  primary key (procedure_id, position)
);
