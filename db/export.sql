-- SPDX-License-Identifier: AGPL-3.0-only
-- Additional terms: timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md

-- Full history per levy. Dates are inclusive; "to" is null when open-ended.
select json_build_object(
  'generated_at', now(),
  'levies', coalesce((
    select json_agg(json_build_object(
      'id', lv.id,
      'name', lv.name,
      'legal_nature', lv.legal_nature,
      'adjustment_period', lv.adjustment_period,
      'courts', lv.courts,
      'payments', coalesce((
        select json_agg(json_build_object(
          'from', lower(lp.validity), 'to', upper(lp.validity) - 1, 'scope', lp.scope, 'method', lp.method,
          'note', lp.note, 'status', lp.status, 'source', lp.source_norm_id, 'evidence', lp.evidence
        ) order by lower(lp.validity), lp.scope)
        from levy_payment lp where lp.levy_id = lv.id
      ), '[]'),
      'exemptions', coalesce((
        select json_agg(json_build_object(
          'id', le.id, 'scope', le.scope, 'from', lower(le.validity), 'to', upper(le.validity) - 1,
          'norm', le.norm_id, 'article', le.article, 'url', na.url, 'status', le.status, 'evidence', le.evidence
        ) order by le.id)
        from levy_exemption le left join norm_article na on na.norm_id = le.norm_id and na.article = le.article
        where le.levy_id = lv.id
      ), '[]'),
      'brackets', coalesce((
        select json_agg(json_build_object(
          'from', lower(b.validity), 'to', upper(b.validity) - 1, 'lower', b.lower::text, 'upper', b.upper::text,
          'amount', b.amount::text, 'step', b.step::text, 'step_amount', b.step_amount::text,
          'status', b.status, 'source', b.source_norm_id, 'evidence', b.evidence
        ) order by lower(b.validity), b.lower)
        from levy_bracket b where b.levy_id = lv.id
      ), '[]'),
      'rates', coalesce((
        select json_agg(json_build_object(
          'from', lower(r.validity), 'to', upper(r.validity) - 1, 'rate', r.rate::text, 'base', r.base,
          'minimum_amount', r.minimum_amount::text, 'minimum_factor', r.minimum_factor::text,
          'minimum_series', r.minimum_series, 'maximum_amount', r.maximum_amount::text,
          'base_series', r.base_series, 'base_month', r.base_month, 'base_rounding', r.base_rounding,
          'status', r.status, 'source', r.source_norm_id, 'evidence', r.evidence
        ) order by lower(r.validity))
        from levy_rate r where r.levy_id = lv.id
      ), '[]'),
      'agency', json_build_object('id', ag.id, 'name', ag.name, 'url', ag.url),
      'basis', json_build_object('norm', lv.basis_norm_id, 'article', lv.basis_article, 'url', coalesce(na.url, bn.url)),
      'amounts', coalesce((
        select json_agg(json_build_object(
          'from', lower(la.validity),
          'to', upper(la.validity) - 1,
          'amount', la.amount::text,
          'quantity', la.quantity::text,
          'status', la.status,
          'source', case when n.id is not null then json_build_object(
            'id', n.id, 'kind', n.kind, 'number', n.number, 'year', n.year,
            'title', n.title, 'url', n.url, 'validation_code', n.validation_code) end,
          'evidence', la.evidence
        ) order by lower(la.validity), la.quantity)
        from levy_amount la
        left join norm n on n.id = la.source_norm_id
        where la.levy_id = lv.id
      ), '[]')
    ) order by lv.id)
    from levy lv
    join agency ag on ag.id = lv.agency_id
    join norm bn on bn.id = lv.basis_norm_id
    left join norm_article na on na.norm_id = lv.basis_norm_id and na.article = lv.basis_article
  ), '[]'),
  -- Every norm with the levies that cite it and why, so the site can search by norm.
  'norms', coalesce((
    select json_agg(json_build_object(
      'id', n.id, 'kind', n.kind, 'number', n.number, 'year', n.year, 'date', n.date,
      'title', n.title, 'url', n.url, 'validation_code', n.validation_code,
      'articles', coalesce((
        select json_agg(json_build_object('article', a.article, 'url', a.url, 'excerpt', a.excerpt) order by a.article)
        from norm_article a where a.norm_id = n.id
      ), '[]'),
      'cited_by', coalesce((
        select json_agg(json_build_object('levy', c.levy_id, 'role', c.role, 'article', c.article) order by c.levy_id, c.role)
        from (
          select id levy_id, 'basis' role, basis_article article from levy where basis_norm_id = n.id
          union select levy_id, 'amount', null from levy_amount where source_norm_id = n.id
          union select levy_id, 'bracket', null from levy_bracket where source_norm_id = n.id
          union select levy_id, 'rate', null from levy_rate where source_norm_id = n.id
          union select levy_id, 'payment', null from levy_payment where source_norm_id = n.id
          union select levy_id, 'exemption', article from levy_exemption where norm_id = n.id
        ) c
      ), '[]')
    ) order by n.kind, n.year, n.id)
    from norm n
  ), '[]'),
  'indices', coalesce((
    select json_agg(json_build_object(
      'series', i.series, 'effective_month', to_char(i.effective_month, 'YYYY-MM'),
      'reference_month', to_char(i.reference_month, 'YYYY-MM'), 'value', i.value::text, 'norm', i.norm_id
    ) order by i.series, i.effective_month)
    from economic_index i
  ), '[]'),
  'sales_agents', coalesce((
    select json_agg(json_build_object(
      'id', a.id, 'agency', a.agency_id, 'name', a.name, 'address', a.address, 'cross_streets', a.cross_streets,
      'locality', a.locality, 'department', a.department,
      'location', case when a.latitude is null then null else json_build_object(
        'latitude', a.latitude::text, 'longitude', a.longitude::text, 'source', a.location_source, 'precision', a.location_precision) end
    ) order by a.agency_id, a.department, a.locality, a.name)
    from sales_agent a
  ), '[]')
) as data;
