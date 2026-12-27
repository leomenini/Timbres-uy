# Modelo de datos (borrador)

Las 4 preguntas de abajo se cerraron el 20/12/2026: Leo aceptó las cuatro recomendaciones. El esquema real es `db/schema.sql`; el SQL de este archivo queda como historia del diseño. Los nombres siguen las traducciones fijas de `glossary.md`.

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
| [2026-05-01, 2026-09-01) | 730 | `pj-circular-47-2026` | `sourced` |
| [2026-09-01, 2027-01-01) | 742 | `pj-circular-88-2026` | `sourced` |

Si alguien carga una tercera fila que se pisa en el tiempo con estas, el `EXCLUDE` la rechaza antes de publicar. Hasta el spike del 20/12/2026, la segunda fila solo tenía a la AEU como respaldo. Eso mostraba un hueco del borrador: `source_norm_id` es obligatorio, y la AEU no es una norma (pregunta 1, abajo).

## Formato de `data/`

El loader (`db/load.ts`) lee todo como texto (YAML `failsafe`) y Postgres lo convierte. Una clave desconocida hace fallar la carga.

**Convenciones comunes**
- Las fechas son inclusivas: `from: 2026-09-01`, `to: 2026-12-31`. Sin `to`, la vigencia queda abierta.
- `evidence` es obligatoria y lleva al menos `url`. Además: `sha256`, `excerpt` (texto literal del documento; se puede saltear con `[...]`), `captured_at`, `validation_code` (el CVE de las circulares del PJ) y `computed_check` (el recálculo que hizo quien cargó el valor, por ejemplo el del IPC que anota el harness).
- `sourced` exige `source_norm`.

| Archivo | Contenido |
|---|---|
| `agencies.yaml` | Lista de `id`, `name`, `url` |
| `norms.yaml` | Lista de normas. Cada una puede traer `articles` (`article`, `url`, `excerpt`) |
| `levies.yaml` | Lista de gravámenes, con `agency` y `basis: { norm, article }`. Opcional `courts`: las sedes donde aplica, cuando la ley separa un gravamen por sede (`supreme-court`, `appeals-court`, `first-instance-court`, `peace-court`) |
| `amounts/<levy>.yaml` | `levy` y `amounts`: lista de `from`, `to`, `amount`, `source_norm`, `status`, `evidence`. Opcional `quantity`: el monto publicado para N unidades (por ejemplo, montepío de 2 UR); gana sobre el cálculo por tasa |
| `brackets/<levy>.yaml` | `levy` y `periods`: cada período lleva `from`, `to`, `source_norm`, `status`, `evidence` y `rows`, una lista de `lower`, `upper`, `amount`. Sin `upper`, el último tramo queda abierto, y puede crecer por escalones con `step` y `step_amount`: $\text{amount} + \text{step\_amount} \cdot \lceil (v - \text{lower}) / \text{step} \rceil$. Los tramos van de `lower` (excluido) a `upper` (incluido), como el "hasta" de los decretos, y los de un mismo período no se pueden pisar |
| `rates/<levy>.yaml` | `levy` y `rates`: lista de `from`, `to`, `rate` (fracción: `0.05` es 5 %), `base` (texto: sobre qué se aplica), `minimum_amount` **o** `minimum_factor` + `minimum_series` (mínimo como N × un índice vigente, por ejemplo `0.15` × `BPC`), `maximum_amount`, `source_norm`, `status`, `evidence`. Opcional `base_series` + `base_month` (`2026-06`): el índice por el que se multiplica la cantidad de una celda (montepío: la UR de junio para julio–diciembre), y `base_rounding: up` si esa base se redondea hacia arriba al peso antes de aplicar la tasa |
| `payments/<levy>.yaml` | `levy` y `payments`: lista de `from`, `to`, `scope` (texto; por defecto "Todo el país"), `method` (`physical_stamp`, `electronic`, `mixed`, `deposit`), `note`, `source_norm`, `status`, `evidence`. Los períodos de un mismo gravamen y alcance no se pueden pisar. La vigencia sale de la resolución o acordada, no de la circular que la comunica |
| `exemptions.yaml` | Lista de exenciones: `id`, `levy`, `scope` (quién o qué está exento, en texto), `norm` + `article` (el artículo tiene que estar cargado en `norms.yaml`), `from`, `to`, `status`, `evidence`. Son informativas: no cambian montos. Sin `norm` ni `article` solo puede ser `unconfirmed` (por ejemplo, cuando la única evidencia es la planilla). Una celda que es toda exenta apunta a una con `exemption: <id>`; una celda con monto muestra las suyas con `exemptions: [<id>, …]` |
| `indices.yaml` | Lista de `series` (`UR`, `BPC`, `IPC`, `IMS`), `effective_month` (`2026-06`), `reference_month`, `value` y `norm`. La norma es obligatoria |
| `procedures/<hoja>.yaml` | El nombre del archivo es la hoja: `lawyers`, `notaries`, `public`. Es una lista de trámites con `id`, `name`, `section` (subtabla, opcional), `reference` (artículo del Arancel, opcional), `origin` (`printed` por defecto, o `added`), `aliases` (sinónimos para la búsqueda, por ejemplo `[divorcio, juicio]`, opcional), `description` (qué es el trámite en una o dos frases, de 20 a 400 caracteres, opcional; las actuales fueron generadas con IA y se están revisando) e `items`. Cada item lleva `heading` (la columna, que tiene que existir en esa hoja: ver `sheet_heading` en `db/schema.sql`) y `levy` (o `exemption`), y opcionalmente `quantity` (por ejemplo, 3 UR) y los campos de la sección "Celdas tipadas". Un trámite puede traer `gaps`. **El orden del archivo es el orden de la planilla:** no se numera a mano. Las filas `added` van después de las impresas, y la carga falla si no |

## Celdas tipadas (D-020)

Cada motivo que se repetía en las notas tiene su campo. Postgres los valida, y el sitio arma el texto a partir de ellos.

| Campo | Valores | Ejemplo |
|---|---|---|
| `applies` | `sourced` (por defecto) / `unconfirmed` | Falta confirmar que el timbre profesional chico corresponde al proceso penal. El monto puede estar verificado igual |
| `amount_role` | `minimum` | Testamento: el montepío es el del mínimo del arancel |
| `printed_amount` | monto | Recetas médicas: la planilla decía $ 170 |
| `review` | `[R10]` | Hallazgos de revisión que respaldan la celda (`docs/`) |
| `exemptions` | ids de `exemptions.yaml` | "Escribanos están exentos" (Ley 17.738, art. 71 A) |
| `note` + `note_kind` | `condition` (cambia qué se paga) / `scope` (aclara) | "Si la excepción va en el mismo escrito que la contestación, no se tributa dos veces" |

Los `gaps` de un trámite son gravámenes que corresponden pero no se muestran. Cada uno lleva `reason` (`no_source`: no hay norma oficial identificada; `not_modeled`: hay fuente, pero el modelo todavía no lo cubre), `description`, `levy` y `review` opcionales. Ejemplos: las tasas registrales, la inscripción en DGR o el Fondo Gremial.

**Regla:** `note` solo se usa cuando ningún campo sirve. Si el mismo texto aparece tres veces o más en una hoja, la carga falla, porque eso indica que falta un campo.

## Export de las hojas

`npm run export` escribe `out/data.json` con `levies` (historia completa, con `amounts`, `brackets`, `rates`, `payments` y `exemptions`) y `sheets`. Cada hoja trae sus `headings` y sus `rows`; cada celda trae `kind` y `periods`, ya resueltos en Postgres (`db/sheets.sql`). El sitio solo elige el período que contiene la fecha:

| `kind` | Qué trae cada período |
|---|---|
| `amount` | El monto fijo del gravamen |
| `quantity` | El monto publicado para esa cantidad, o si no hay, $\mathrm{round}(\text{tasa} \cdot \text{base})$ con la base del mes indicado (`computed: true`) |
| `scale` | Solo la vigencia; los tramos están en `levies[].brackets` |
| `rate` | La tasa, y el mínimo calculado con el índice vigente de cada período (vicésima: $\mathrm{round}(0{,}15 \cdot BPC)$) |
| `exemption` | Sin períodos: la celda es exenta |

Un índice vale hasta el siguiente, y como máximo un mes (la BPC, un año). Por eso la vicésima termina el 31/12/2026: sin la BPC 2027, el sitio la muestra "a confirmar". Los montos calculados redondean al peso, la mitad hacia arriba.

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
  status text not null check (status in ('sourced','unconfirmed','proposed')),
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

**Cerradas el 20/12/2026: se aceptaron las recomendaciones en negrita.** Así quedaron en `db/schema.sql`:
1. `source_norm_id` es opcional y un `CHECK` exige norma para `sourced`.
2. `levy_bracket`, con un `EXCLUDE` que impide tramos superpuestos en la misma vigencia.
3. No tiene tabla propia: lo resuelve el export. Para el montepío, la fuente publicada es la AEU, que incluye 0,5, 1, 2, 3, 6 y 12 UR.
4. `procedure` y `procedure_item`.

1. **Valores sin norma**, como la tasa que solo publica la AEU.
   - (a) Una tabla `source` aparte de `norm`.
   - **(b) `source_norm_id` opcional, con un `CHECK (status <> 'sourced' OR source_norm_id IS NOT NULL)`.** Es más simple, y la base misma impide marcar algo como verificado sin norma. La URL de la fuente secundaria va en `evidence`.
2. **Escala del impuesto judicial.**
   - **(a) Una tabla `levy_bracket` (`levy_id`, `validity`, `lower`, `upper`, `amount`) con la regla del excedente.** Se puede validar con constraints y la calculadora la consulta directo.
   - (b) Guardar la escala como JSON dentro de `levy_amount`.
3. **Montos calculados** (montepío por UR, vicésima mínima).
   - **(a) Guardar solo lo que publica la Caja (0,5, 1, 2, 6 y 12 UR) y calcular el resto en el export** con $M = \mathrm{round}(0{,}19 \cdot n_{UR} \cdot UR_{\text{vig}})$, marcado como calculado. Si la Caja publica un valor, gana sobre el cálculo (el de 6 UR difiere en $ 1).
   - (b) Guardar las 28 filas de la planilla ya calculadas, que vencen cada semestre.
4. **Filas de la planilla.**
   - **(a) `procedure` (hoja, orden, nombre) más `procedure_item`, que apunta a un `levy` y admite una nota libre** para "Ídem demanda principal" y los asteriscos. La nota libre quedó reemplazada por campos tipados (D-020).
   - (b) Guardar las celdas como texto, con lo que se pierde el vínculo con la ley.

Además falta definir la configuración de la instancia del kiosco (`instances/orion/config.yaml`): marca, contacto y QR. Nunca qué timbres o valores vende o tiene el local.
