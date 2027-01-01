-- SPDX-License-Identifier: AGPL-3.0-only
-- Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

-- What has no sourced value on $1: the levies, and the UR (monthly) or BPC (yearly) not yet published.
with d as (select $1::date as d),
v as (
  select levy_id, validity, status from levy_amount
  union all select levy_id, validity, status from levy_bracket
  union all select levy_id, validity, status from levy_rate
),
l as (
  select l.id, l.name,
    bool_or(v.validity @> d.d and v.status = 'sourced') as ok,
    string_agg(distinct v.status, ', ') filter (where v.validity @> d.d) as now_status,
    max(upper(v.validity)) filter (where lower(v.validity) <= d.d) - 1 as last_day,
    count(v.levy_id) as n
  from levy l cross join d left join v on v.levy_id = l.id
  group by l.id, l.name
),
i as (
  select e.series, max(e.effective_month) as last
  from economic_index e cross join d
  where e.series in ('UR', 'BPC') and e.effective_month <= d.d
  group by e.series
)
select json_build_object(
  'levies', coalesce((
    select json_agg(json_build_object('levy', id, 'name', name, 'reason',
      case when n = 0 then 'no value loaded'
           when now_status is not null then 'in force but ' || now_status
           when last_day is null then 'no value yet'
           else 'expired on ' || last_day end) order by id)
    from l where not coalesce(ok, false)), '[]'),
  'indices', coalesce((
    select json_agg(json_build_object('series', series, 'last', to_char(last, 'YYYY-MM'), 'levies',
      (select string_agg(distinct r.levy_id, ', ') from levy_rate r
       where r.validity @> d.d and i.series in (r.minimum_series, r.base_series))) order by series)
    from i cross join d
    where case series when 'UR' then last < date_trunc('month', d.d) else extract(year from last) < extract(year from d.d) end), '[]')
) as pending
