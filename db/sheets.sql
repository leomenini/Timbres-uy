-- SPDX-License-Identifier: AGPL-3.0-only
-- Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

-- The sheets, each cell resolved into its periods. The site only picks the period that contains the date.
-- Dates are inclusive; "to" is null when open-ended. Computed amounts round half up to the peso.
with index_period as (
  -- An index value holds until the next one, and at most one month (one year for the BPC).
  select series, value, effective_month,
    daterange(effective_month, least(
      lead(effective_month) over (partition by series order by effective_month),
      (effective_month + case series when 'BPC' then interval '1 year' else interval '1 month' end)::date
    )) as validity
  from economic_index
),
cell_kind as (
  select pi.*, case
    when pi.levy_id is null then 'exemption'
    when pi.quantity is not null and exists (select 1 from levy_rate r where r.levy_id = pi.levy_id and r.base_series is not null) then 'quantity'
    when exists (select 1 from levy_amount a where a.levy_id = pi.levy_id and a.quantity is null) then 'amount'
    when exists (select 1 from levy_bracket b where b.levy_id = pi.levy_id) then 'scale'
    when exists (select 1 from levy_rate r where r.levy_id = pi.levy_id) then 'rate'
  end as kind
  from procedure_item pi
),
period as (
  -- fixed amounts
  select c.procedure_id, c.position, lower(a.validity) as start, json_build_object(
    'from', lower(a.validity), 'to', upper(a.validity) - 1, 'amount', a.amount::text, 'status', a.status, 'computed', false) as j
  from cell_kind c join levy_amount a on a.levy_id = c.levy_id and a.quantity is null
  where c.kind = 'amount'
  union all
  -- published amount for the quantity: it wins over the rate
  select c.procedure_id, c.position, lower(a.validity), json_build_object(
    'from', lower(a.validity), 'to', upper(a.validity) - 1, 'amount', a.amount::text, 'status', a.status, 'computed', false)
  from cell_kind c join levy_amount a on a.levy_id = c.levy_id and a.quantity = c.quantity
  where c.kind = 'quantity'
  union all
  -- otherwise rate x quantity x index of the base month
  select c.procedure_id, c.position, lower(r.validity), json_build_object(
    'from', lower(r.validity), 'to', upper(r.validity) - 1,
    'amount', round(r.rate * case r.base_rounding when 'up' then ceil(c.quantity * i.value) else c.quantity * i.value end)::numeric(12,2)::text,
    'status', r.status, 'computed', true,
    'base', json_build_object('series', r.base_series, 'month', r.base_month, 'value', i.value::text))
  from cell_kind c
  join levy_rate r on r.levy_id = c.levy_id and r.base_series is not null
  join economic_index i on i.series = r.base_series and i.effective_month = r.base_month
  where c.kind = 'quantity'
    and not exists (select 1 from levy_amount a where a.levy_id = c.levy_id and a.quantity = c.quantity and a.validity && r.validity)
  union all
  -- scales: the periods only; the brackets are in the levy
  select distinct on (c.procedure_id, c.position, b.validity) c.procedure_id, c.position, lower(b.validity), json_build_object(
    'from', lower(b.validity), 'to', upper(b.validity) - 1, 'status', b.status, 'computed', false)
  from cell_kind c join levy_bracket b on b.levy_id = c.levy_id
  where c.kind = 'scale'
  union all
  -- rates: a minimum tied to an index splits the period by that index's periods
  select c.procedure_id, c.position, lower(v.validity), json_build_object(
    'from', lower(v.validity), 'to', upper(v.validity) - 1, 'rate', r.rate::text, 'base', r.base,
    'amount', coalesce(round(r.minimum_factor * i.value), r.minimum_amount)::numeric(12,2)::text,
    'minimum', coalesce(round(r.minimum_factor * i.value), r.minimum_amount)::numeric(12,2)::text,
    'maximum', r.maximum_amount::text, 'status', r.status, 'computed', i.value is not null)
  from cell_kind c
  join levy_rate r on r.levy_id = c.levy_id
  left join index_period i on i.series = r.minimum_series and i.validity && r.validity
  cross join lateral (select case when i.series is null then r.validity else r.validity * i.validity end as validity) v
  where c.kind = 'rate'
),
cell as (
  select c.procedure_id, c.position, json_build_object(
    'heading', c.heading, 'kind', c.kind, 'levy', c.levy_id, 'quantity', c.quantity::text,
    'note', c.note, 'note_kind', c.note_kind, 'exemption', c.exemption_id,
    'applies', c.applies, 'amount_role', c.amount_role, 'printed_amount', c.printed_amount::text, 'review', c.review,
    'exemptions', coalesce((select json_agg(e.exemption_id order by e.exemption_id) from procedure_item_exemption e
                            where e.procedure_id = c.procedure_id and e.position = c.position), '[]'),
    'periods', coalesce((select json_agg(p.j order by p.start) from period p
                         where p.procedure_id = c.procedure_id and p.position = c.position), '[]')
  ) as j
  from cell_kind c
)
select json_agg(json_build_object(
  'sheet', s.sheet,
  'headings', (select json_agg(json_build_object('heading', h.heading, 'label', h.label) order by h.position)
               from sheet_heading h where h.sheet = s.sheet),
  'rows', (select json_agg(json_build_object(
             'id', p.id, 'name', p.name, 'description', p.description, 'aliases', p.aliases, 'section', p.section, 'reference', p.reference, 'origin', p.origin,
             'cells', coalesce((select json_agg(c.j order by c.position) from cell c where c.procedure_id = p.id), '[]'),
             'gaps', coalesce((select json_agg(json_build_object('levy', g.levy_id, 'reason', g.reason, 'description', g.description, 'review', g.review)
                               order by g.description) from procedure_gap g where g.procedure_id = p.id), '[]')
           ) order by p.position)
           from procedure p where p.sheet = s.sheet)
) order by s.sheet) as sheets
from (select distinct sheet from sheet_heading) s;
