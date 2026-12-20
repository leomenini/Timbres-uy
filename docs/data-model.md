# Modelo de datos (borrador)

Es un borrador para la fase 1: todavía no existe como código. Se cierra antes de escribir `db/schema.sql`. Los nombres siguen las traducciones fijas de `glossary.md`.

## Para qué sirve cada tabla

| Tabla | Para qué |
|---|---|
| `agency` | Organismos: CJPPU, Caja Notarial, Poder Judicial… |
| `norm` | Cualquier norma jurídica (Constitución, ley, decreto, circular, acordada, resolución, tabla oficial), con su URL oficial y, en las circulares del Poder Judicial, el código de validación (CVE) |
| `norm_article` | Un artículo puntual con su URL en IMPO: es el link del popover |
| `levy` | Cada gravamen, con su base legal (`basis_norm_id` + `basis_article`), naturaleza, periodicidad y forma de pago |
| `levy_amount` | Cada monto con su vigencia (`validity`, un `daterange`), la norma que lo fijó (`source_norm_id`), el `status` y la evidencia |
| `economic_index` | UR, BPC, IPC e IMS por mes, con `effective_month` y `reference_month` (ver "La trampa de la UR" en `legal-framework.md`) |

Cada valor del sitio muestra dos links:
- **Qué crea el gravamen:** `levy.basis_norm_id` + `basis_article`.
- **Qué fijó el monto:** `levy_amount.source_norm_id`.

## Ejemplo: la tasa judicial

`levy` = `court-fee`, con base en `law-16462`, art. 149. Tiene dos filas en `levy_amount`:

| validity | amount | source_norm_id | status |
|---|---|---|---|
| [2026-05-01, 2026-09-01) | 730 | `pj-circular-47-2026` | `verified` |
| [2026-09-01, 2027-01-01) | 742 | `pj-circular-88-2026` | `verified` |

Si alguien carga una tercera fila que se pisa en el tiempo con estas, el `EXCLUDE` la rechaza antes de publicar. Hasta el spike del 20/12/2026, la segunda fila solo tenía a la AEU como respaldo. Eso mostraba un hueco del borrador: `source_norm_id` es obligatorio, y la AEU no es una norma (pregunta 1, abajo).

## SQL del borrador

```sql
create extension if not exists btree_gist;

create table agency (id text primary key, name text not null, url text);

create table norm (
  id text primary key,                 -- 'law-17738', 'decree-3-2026', 'pj-circular-47-2026'
  kind text not null check (kind in ('constitution','law','decree','circular','court_rule','resolution','official_table')),
  number text, year int, date date, title text,
  url text not null,                   -- URL oficial (IMPO cuando exista)
  validation_code text                 -- CVE de las circulares del Poder Judicial
);

create table norm_article (
  norm_id text references norm, article text,
  url text not null, excerpt text,
  primary key (norm_id, article)
);

create table levy (
  id text primary key,                 -- 'cjppu-general-filing', 'court-fee', 'notarial-montepio-1ur'
  name text not null,                  -- nombre en español, para la interfaz
  agency_id text references agency,
  legal_nature text check (legal_nature in ('tax','fee','social_security_contribution')),
  basis_norm_id text, basis_article text,
  adjustment_period text check (adjustment_period in ('annual','semiannual','four_monthly','monthly','fixed','computed')),
  payment_method text check (payment_method in ('physical_stamp','electronic','mixed','deposit')),
  foreign key (basis_norm_id, basis_article) references norm_article
);

create table levy_amount (
  levy_id text references levy,
  validity daterange not null,
  amount numeric(12,2),
  source_norm_id text not null references norm,
  status text not null check (status in ('verified','unconfirmed','proposed')),
  evidence jsonb not null,             -- {url, sha256, excerpt, captured_at, validation_code?}
  exclude using gist (levy_id with =, validity with &&)
);

create table economic_index (
  series text check (series in ('UR','BPC','IPC','IMS')),
  effective_month date, reference_month date,
  value numeric(14,4), norm_id text references norm,
  primary key (series, effective_month)
);
```

## Preguntas abiertas

Se cierran antes de escribir `schema.sql`. Las recomendaciones están en negrita.

1. **Valores sin norma**, como la tasa que solo publica la AEU.
   - (a) Una tabla `source` aparte de `norm`.
   - **(b) `source_norm_id` opcional, con un `CHECK (status <> 'verified' OR source_norm_id IS NOT NULL)`.** Es más simple, y la base misma impide marcar algo como verificado sin norma. La URL de la fuente secundaria va en `evidence`.
2. **Escala del impuesto judicial.**
   - **(a) Una tabla `levy_bracket` (`levy_id`, `validity`, `lower`, `upper`, `amount`) con la regla del excedente.** Se puede validar con constraints y la calculadora la consulta directo.
   - (b) Guardar la escala como JSON dentro de `levy_amount`.
3. **Montos calculados** (montepío por UR, vicésima mínima).
   - **(a) Guardar solo lo que publica la Caja (0,5, 1, 2, 6 y 12 UR) y calcular el resto en el export** con $M = \mathrm{round}(0{,}19 \cdot n_{UR} \cdot UR_{\text{vig}})$, marcado como calculado. Si la Caja publica un valor, gana sobre el cálculo (el de 6 UR difiere en $ 1).
   - (b) Guardar las 28 filas de la planilla ya calculadas, que vencen cada semestre.
4. **Filas de la planilla.**
   - **(a) `procedure` (hoja, orden, nombre) más `procedure_item`, que apunta a un `levy` y admite una nota libre** para "Ídem demanda principal" y los asteriscos.
   - (b) Guardar las celdas como texto, con lo que se pierde el vínculo con la ley.

Además falta definir la configuración de la instancia del kiosco (`instances/orion/config.yaml`): marca, contacto, QR y planchas disponibles.
