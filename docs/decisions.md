# Decisiones

Estados posibles:
- **Aceptada:** no se cambia sin hablarlo con Leo.
- **Propuesta:** se discute con alternativas antes de implementar.
- **Abierta:** falta información o decisión.

## D-001 Sitio estático (Aceptada, 7/10/2026)

En cada merge se generan HTML y JSON y se publican en un CDN. El público nunca consulta una base de datos.

**Motivos:**
- Los valores cambian 4 o 5 veces por año.
- Carga instantánea y hosting gratis.
- No hay servidor que mantener.
- Es el primer sitio que Leo publica.

## D-002 Git como fuente de verdad, cambios por PR (Aceptada)

Los valores viven en `data/*.yaml`. Todo cambio, humano o del harness, entra por un PR con evidencia, y git es el historial auditable. Un panel de administración queda descartado para la versión 1: solo se justificaría si alguien no técnico tuviera que aprobar cambios.

## D-003 PostgreSQL (Aceptada: Postgres 17, efímero, mismo script en local y CI)

Postgres valida la integridad (`EXCLUDE` sobre vigencias, claves foráneas a normas) y genera las vistas para el build.

| Opción | A favor | En contra |
|---|---|---|
| **A. Efímero en CI** (service container de GitHub Actions) | $ 0, cero mantenimiento, sin arranques en frío que se noten | Sin estado entre corridas (no lo necesitamos: el estado vive en git) |
| B. Neon, región São Paulo | Persistente, consultable desde cualquier lado | Se suspende a los 5 minutos de inactividad; otra credencial más que cuidar |
| C. Homelab (M910q) | Control total, $ 0 de nube | Disponibilidad de la casa; backups a cargo de Leo |

Recomendación: A en la versión 1, y pasar a B o C cuando aparezca estado persistente (por ejemplo, un panel de administración).

**Desarrollo local** (Propuesta):

| Opción | A favor | En contra |
|---|---|---|
| Docker (`postgres` oficial) | Misma imagen que el service container del CI | Requiere Docker instalado y corriendo |
| **Cluster descartable** (`scripts/with-ephemeral-pg.sh`: `initdb` + `pg_ctl` en un directorio temporal, borrado con `trap EXIT`) | Sin Docker ni privilegios; arranca en segundos; es el patrón probado de Uruleyes (`scripts/con-pg-efimero.sh`) | Necesita los binarios de Postgres instalados (`apt install postgresql`) |

Recomendación: el cluster descartable. Si se adapta el script de Uruleyes, va con atribución, y conviene que nuestra licencia sea compatible con su AGPL-3.0-only (ver D-012).

**Decidido el 20/12/2026 (Leo):** cluster descartable, y **el mismo script en local y en CI**, en lugar del service container. `scripts/with-ephemeral-pg.sh` se escribió desde cero, no se adaptó el de Uruleyes, así que no lleva atribución.
- Versión: PostgreSQL 17 en los dos lados. Debian 13 lo trae; en CI se instala `postgresql-17` desde el repositorio oficial de PostgreSQL, porque el que viene en la imagen del runner lo elige GitHub y puede cambiar.
- Node 24 LTS: Node 20 terminó su soporte el 30/4/2026, Node 22 lo termina el 30/4/2027 y Astro 6 pide ≥ 22.12.

## D-004 Harness determinista, sin LLM en el camino crítico (Aceptada)

Los parsers son específicos por fuente y se validan contra los documentos reales de 2024–2026. Un LLM solo puede usarse como respaldo cuando un parser falla, y siempre terminando en un PR con estado `proposed`.

## D-005 Stack del frontend (Aceptada, 22/12/2026)

| Opción | A favor | En contra |
|---|---|---|
| **Astro** | Estático por defecto; publica 0 KB de JS salvo en las "islas" interactivas; las calculadoras se escriben en TSX (lo que Leo ve en el bootcamp); lee JSON y YAML sin intermediarios | Un framework más para aprender (su sintaxis es parecida a HTML) |
| Next.js con exportación estática | Mucho material, React completo | Más conceptos (router, server components) que no se usan en un sitio estático |
| Vite + React (SPA) | Lo más cercano al bootcamp | Todo se dibuja en el navegador: primera carga más lenta y peor para buscadores |
| Eleventy | Muy simple, HTML puro | Las calculadoras se escriben en JS a mano, sin TSX |

Elegida: Astro (versión 7, la vigente al aceptarla). El sitio vive en `web/`, lee `out/data.json` en el build y resuelve el valor vigente en el navegador (D-019).

## D-006 Hosting estático (Aceptada, 1/1/2027)

El sitio de producción va en **Cloudflare Pages, plan gratuito**, como proyecto Direct Upload: se construye en GitHub Actions y se sube `web/dist/`. Cuesta $ 0 para este tráfico, los pedidos a archivos estáticos son ilimitados, y si el dominio se compra en Cloudflare, Pages queda en el mismo lugar que el DNS. El detalle, los costos y el procedimiento están en `docs/deployment.md`.

Descartado para producción: GitHub Pages, que también es gratis, pero publica en un subdirectorio (`/Timbres-uy/`) y tiene un límite blando de 100 GB de tráfico por mes.

Abierto: dónde va la beta. Hay dos opciones: un preview de Cloudflare protegido con Access (privado, recomendado) o GitHub Pages (público para quien tenga el enlace).

## D-007 Dominio (Abierta)

| Opción | Costo de referencia | Nota |
|---|---|---|
| .com en Cloudflare | ~ USD 10 por año, renovación al mismo precio | El más barato |
| .uy o .com.uy en nic.uy / ANTEL | Tarifa en pesos no confirmada | Requiere presencia local. Por registradores extranjeros sale ~ € 58–62 + IVA por año |
| Subdominio gratuito (`*.pages.dev`, `*.github.io`) | $ 0 | Menos presentable impreso en el mostrador |

Antes de comprar hay que decidir a nombre de quién queda: Leo o el kiosco.

## D-008 Convención de la UR (Aceptada)

Se guardan `effective_month` (mes de vigencia) y `reference_month` (mes correspondiente) para cada valor. El arancel notarial usa la UR **vigente** en junio o diciembre, que es la convención de la Caja Notarial; en el 2º semestre 2026 es $ 1.921,36. Ver "La trampa de la UR" en `legal-framework.md`.

## D-009 Reparto entre agentes (Aceptada)

Claude Code se encarga de la arquitectura y el núcleo; Codex, de los adaptadores, tests y carga de datos; agy, de revisar y auditar. Ningún agente revisa su propio PR y ninguno mergea.

Desde el 25/12/2026 el brief público solo dice la regla general (nadie revisa su propio PR y mergean los mantenedores). El reparto entre los agentes de Leo vive en su `context.md`.

## D-010 Contexto compartido entre agentes (Aceptada; reestructurada el 20/12/2026)

Desde el 20/12/2026, el brief sigue la plantilla fusionada de Leo, que combina sus dos plantillas y se aplica con la skill `context-dump`:
- **`CLAUDE.md` y `AGENTS.md` son idénticos, byte por byte.** Claude Code lee el primero; Codex y los demás, el segundo. Se cambian siempre juntos.
- **El brief está en inglés**, por elección de Leo. Los docs y la interfaz siguen en español (D-016).
- **Estructura:** 8 secciones (qué es, stack, estructura, cómo se corre, decisiones, reglas, estado, aprendizajes). Las reglas de trabajo de los agentes van como subsecciones 6.1 a 6.8, y las del proyecto en la 6.9.
- **El detalle vive en `docs/`** y no se repite en el brief.

Reemplaza la versión anterior, en la que `AGENTS.md` era un brief único de unas 250 líneas y `CLAUDE.md` solo lo importaba.

Desde el 25/12/2026 el brief sirve a cualquier contribuidor del repo. Las reglas de trabajo personales de Leo (su plantilla textual de la 6.1 a la 6.8, la tabla de modelos, los roles entre sus agentes, su flujo de push y el estado de su sesión) pasaron a `context.md`, en la raíz y fuera de git (`.gitignore`). `CLAUDE.md` lo importa con `@context.md` si existe; los otros agentes lo leen cuando se les indica. El brief conserva las 8 secciones y la numeración 6.1 a 6.9, con reglas generales.

Falta configurar agy para que lea `AGENTS.md`. Si se basa en Gemini CLI, tiene una opción para cambiar el nombre del archivo de contexto: verificar el nombre exacto.

## D-011 Proyecto de código abierto (Aceptada, 7/10/2026)

El repo es público porque todo el contenido sale de fuentes públicas. Las reglas que se derivan de esto están en el brief (`AGENTS.md` = `CLAUDE.md`), sección 6.9, "Repository". El registro de compra y venta del kiosco es un script privado de la empresa y queda fuera del proyecto.

## D-012 Licencias (Aceptada; completada el 20/12/2026)

**Código: AGPL-3.0-only** (AGPL aceptada el 7/10/2026; la variante `-only` y los términos del §7, el 20/12/2026). Quien publique una versión modificada tiene que liberar sus cambios, así que cualquier copia alterada queda auditable. Se descartó `-or-later`. Los términos adicionales del §7 están en `timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`:
- **(b)** Conservar la atribución y el aviso de que el sitio no es fuente oficial.
- **(c)** Marcar las versiones modificadas como distintas del original y prohibir que se presenten como la versión oficial.
- **(e)** No otorgar derechos sobre el nombre del proyecto.

El §7 exige que cada archivo fuente indique dónde están esos términos: cada uno empieza con `SPDX-License-Identifier: AGPL-3.0-only` y una línea que apunta a `timbres-uy-licenses/LICENSE-ADDITIONAL-TERMS.md`.

**Datos y docs: Licencia de Datos Abiertos – Uruguay**, versión 0.1, de AGESIC (aceptada el 20/12/2026; texto en `timbres-uy-licenses/LICENSE-DATA.md`). Permite el uso comercial y no comercial. Exige una nota de origen con el proveedor, la licencia y el conjunto de datos, más los cambios hechos. No obliga a que las obras derivadas usen la misma licencia. Es la licencia de los datos de IMPO. Se descartaron CC BY 4.0 y poner todo bajo AGPL.

La AGPL no garantiza que una copia esté actualizada ni que sus datos sean correctos: una copia sin modificar, abandonada en un servidor, cumple la licencia y muestra valores vencidos. Para eso está D-015. Además, en un sitio estático la cláusula de red de la AGPL aporta poco frente a la GPL; empieza a pesar si alguna vez se agregan funciones del lado del servidor.

**Nombre del proyecto:** Timbres UY (repo `leomenini/Timbres-uy`). Registrar la marca en la DNPI es opcional y tiene costo; sin registro, el término (e) es difícil de hacer valer.

## D-013 Proyecto e instancia separados (Propuesta)

| Opción | A favor | En contra |
|---|---|---|
| **A. Config de instancia en el mismo repo** (`instances/orion/`) | Simple; un solo deploy por instancia | Los datos de cada local quedan en el repo público |
| B. La instancia es un fork | Cada local controla lo suyo | Los forks se desactualizan y hay que sincronizarlos |
| C. Repo aparte que consume el JSON publicado | Separación total | Dos repos y dos pipelines para mantener |

Recomendación: A en la versión 1. Lo que va en la config del kiosco (dirección y teléfono) ya es público, porque está impreso en la planilla. Qué timbres o valores vende o tiene el local no va en el repo (Leo, 20/12/2026).

## D-014 Valores sin fuente estatal (Propuesta)

| Opción | A favor | En contra |
|---|---|---|
| **A. Mostrarlos como `unconfirmed`** ("a confirmar" en la interfaz), con la fuente secundaria visible | Es lo que la gente necesita en el mostrador | Muestra un dato sin respaldo oficial, aunque marcado |
| B. Ocultarlos hasta tener fuente oficial | Rigor máximo | El sitio queda incompleto justo en lo que más se consulta |
| C. Mostrarlos en una sección aparte, "referencias no oficiales" | Separa claramente lo verificado | Más navegación para el usuario |

Recomendación: A.

## D-015 Protección contra copias desactualizadas o falsas (Propuesta)

| Mecanismo | Qué cubre | Límite |
|---|---|---|
| **Chequeo de vigencia en el navegador.** Cada valor lleva su fecha de vencimiento; si ya pasó, la página lo muestra como "vencido, verificá en la fuente oficial" | Copias abandonadas, que son el caso más común, y también el sitio oficial si el harness falla | Una copia maliciosa puede borrarlo, pero bajo AGPL tendría que publicar ese cambio |
| **Sello de build visible**: fecha de la última verificación y commit | Que se vea qué tan fresco es cada dato | Ninguno relevante |
| **Enlace a la fuente oficial en cada valor** (ya previsto) | Verificación en un clic | Depende de que el usuario lo use |
| **Política de nombre** (AGPL §7 e) | Confusión con la versión oficial | Para hacerla valer hace falta registrar la marca |
| **Aviso fijo "no es fuente oficial"** en el pie | Protege al proyecto si alguien se apoya en un dato vencido | No impide nada |

Recomendación: los cinco. El chequeo de vigencia es el que más rinde y cuesta pocas líneas de JS.

## D-016 Identificadores en inglés (Aceptada, 11/12/2026)

Código, esquema, claves de datos, carpetas y nombres de archivo van en inglés, con las traducciones fijas de `glossary.md`. En español va solo lo que lee una persona: la interfaz, los docs y los mensajes de PR. Reemplaza la convención anterior, que dejaba las entidades del dominio en español.

**Por qué ahora:** antes de escribir la primera línea, cambiar cuesta un buscar y reemplazar en los docs. Uruleyes muestra el costo de hacerlo tarde: su esquema y su API quedaron en español y tienen que renombrarlos de una vez, junto con su frontend.

**Por qué una tabla fija:** "gravamen" admite varias traducciones (`levy`, `tax`, `charge`, `fee`). Si cada agente elige la suya, el código mezcla nombres para lo mismo. La tabla es la única fuente; un concepto nuevo se agrega ahí en el mismo PR que lo usa.

## D-017 Relación con Uruleyes (Propuesta)

Uruleyes (https://github.com/nievasdev/uruleyes) es un buscador de legislación y jurisprudencia uruguaya, con la misma licencia y varias fuentes en común. Detalle en `docs/sources.md`, sección 8.

| Opción | A favor | En contra |
|---|---|---|
| **A. Proyectos separados, con enlaces cruzados** (por ejemplo, "ver jurisprudencia en Uruleyes" en el popover de un artículo) | Cero dependencia; cada uno con su alcance | Ninguno relevante |
| B. Consumir su API en el build (texto de artículos, fallos citados) | Ahorra escribir el cliente de IMPO | Dependencia de un tercero con CORS restringido, secreto de cliente y límite de consultas; además no es fuente oficial (jerarquía de fuentes, sección 6.9 del brief) |
| C. Contribuir el módulo de timbres a Uruleyes | Un solo proyecto más grande | Fuera de su alcance (buscar texto legal); su flujo exige TDD con 100 % de mutation testing, caro para el tiempo disponible |

Recomendación: A, y escribirle al mantenedor para compartir lo aprendido sobre fuentes que ellos no cubren (circulares del Poder Judicial, PDF de Presidencia) y preguntarle por el comportamiento del `?json=true` de IMPO.

## D-018 Rigor del flujo de trabajo (Propuesta)

Uruleyes trabaja con un flujo muy estricto. Qué conviene adoptar, ordenado por costo:

| Práctica | Costo | Recomendación |
|---|---|---|
| Escaneo de secretos (gitleaks) y commits convencionales (commitlint) en hooks y CI | Bajo | Adoptar desde el primer commit |
| Requisitos numerados (`R-xx`) con criterios de aceptación (`CA-xx`, Dado / Cuando / Entonces) que nombran el test que los cubre | Bajo a medio | Adoptar para el harness: cada validación es un requisito con su fixture |
| "El agente nunca pushea": entrega el comando exacto y la persona lo ejecuta | Bajo | Ya cubierto por "ningún agente mergea ni pushea a `main`" |
| TDD con un commit por ciclo (rojo, verde, refactor) | Medio | Adoptar en el núcleo del harness (parsers y validadores) |
| 100 % de mutation testing (Stryker) | Alto | Posponer. Si se adopta, solo sobre los validadores, que son los que deciden si un monto entra |
| Límites de ESLint (complejidad, líneas por función) | Bajo | Adoptar con valores menos estrictos que los suyos |

## D-019 Valor vigente resuelto en el navegador (Aceptada, 22/12/2026)

El 1 de enero, siete gravámenes se quedan sin período vigente hasta que llegan los decretos y la UR de diciembre, a mediados de enero.

| Opción | A favor | En contra |
|---|---|---|
| A. `export.sql` calcula el valor vigente a la fecha del build | Testeable en SQL | Queda viejo al día siguiente del build salvo que se reconstruya a diario; el chequeo de D-015 igual necesita la misma lógica en el navegador |
| **B. El export queda como historial y una función pura `resolve(períodos, hoy)` en el sitio elige el valor** | Una sola lógica, con la fecha de quien mira; sirve también para copias viejas (D-015) | Se testea en JS, no en SQL |

Elegida: B. Si ningún período cubre hoy, el sitio muestra "pendiente" con el último valor conocido y su fecha de fin. Los valores `unconfirmed` sin fecha de fin se muestran "a confirmar · consultado el X", y "sin revisar desde X" cuando `captured_at` tiene más de N días. Descartado: exigir un `to` como fecha de revisión (inventa un vencimiento que ninguna norma fija) y hacer fallar el CI por antigüedad (rompe PR ajenos según la fecha).

## D-020 Las notas de la planilla pasan a campos tipados (Aceptada, 25/12/2026)

`procedure_item.note` era texto libre. Ningún script podía consultarlo sin saber de antemano qué buscar, el sitio no podía distinguir una nota que cambia el pago de una aclaración, y las notas internas ("Revisión: R10", "Va en esta columna porque…") llegaban al HTML. De las 85 notas, casi todas repetían alguno de diez motivos.

| Opción | A favor | En contra |
|---|---|---|
| **A. Un campo o una tabla por motivo** | Cada motivo tiene su `CHECK` o FK; el sitio arma el texto desde los datos; CI puede afirmar reglas sobre ellos | Más columnas; un motivo nuevo pide un cambio de esquema |
| B. Una tabla genérica `procedure_item_condition (kind, value, norm, status)` | Un motivo nuevo es un valor más del enum | `value` cambia de significado según `kind`: se pierden las restricciones por tipo y vuelve a ser texto libre |
| C. Solo `note_kind` y `applies` | Barato | El texto sigue sin poder consultarse |

Elegida: A.
- **En `procedure_item`:**
  - `applies` (si el gravamen corresponde al trámite, aparte del estado del monto).
  - `amount_role` (`minimum`).
  - `printed_amount` (lo que decía la planilla cuando se corrigió).
  - `review` (los hallazgos de revisión que respaldan la celda).
  - `note` + `note_kind` (`condition` o `scope`), solo cuando ningún campo sirve.
- **En `levy`:** `courts`.
- **Tablas nuevas:**
  - `procedure_item_exemption`, que enlaza una celda con las exenciones que muestra.
  - `procedure_gap`, para los gravámenes que corresponden pero no se muestran (`no_source` o `not_modeled`).
- **Cambio en `levy_exemption`:** acepta una exención sin artículo, pero solo `unconfirmed`.

Descartados dentro de A:
- **`same_as` para "Ídem demanda principal":** alcanza con repetir los dos ítems de gravamen, porque lo que se comparte ya es el gravamen.
- **`replaced_by` para "paga el 1 % del impuesto a las ejecuciones":** es el gravamen `enforcement-tax`.
- **Una sede por celda:** la sede es un dato del gravamen.

La carga falla si el mismo texto de `note` aparece tres veces o más en una hoja: es la señal de que falta un campo.

## D-021 Dos tiempos y qué significa `verified` (Reemplazada por D-022, 25/12/2026)

Surgió de una revisión externa del proyecto, que plantea dos preguntas: cuándo vale un monto frente a cuándo lo supimos, y qué afirma exactamente `verified`.

**Dos tiempos distintos:**
- **Vigencia legal (cuándo vale en Uruguay):** `validity` en cada tabla de valores. Lo decide la norma, nunca la fecha en que se cargó.
- **Conocimiento (cuándo lo incorporamos o lo corregimos):** hoy vive en git (fecha y autor de cada commit) y en `evidence.captured_at` (cuándo se bajó el documento).
- Corregir un valor histórico mal cargado no es lo mismo que un valor nuevo. La corrección edita la fila y su PR lo dice ("corrección"). Un valor nuevo agrega un período con su norma.

**Qué afirma `verified` hoy:** que existe una norma o una tabla oficial (`source_norm`), y que la evidencia trae URL, sha256 y el extracto que contiene el valor. No afirma quién lo interpretó ni cuándo se revisó.

| Opción | A favor | En contra |
|---|---|---|
| A. Dejarlo en git | Sin cambios; `git blame` dice quién y cuándo | Hay que leer la historia para saberlo; el sitio no lo puede mostrar |
| **B. Sumar `verified_at` y `verified_by` (rol o usuario de GitHub) dentro de `evidence`**, obligatorios para `verified` mediante un `CHECK` | Recuperable y auditable sin tablas nuevas; el export lo puede mostrar | Una migración de los valores actuales |
| C. Tablas bitemporales (vigencia y conocimiento como rangos) | Responde "qué decía el sitio el día X" | Mucha complejidad para un dato que cambia pocas veces al año |

Recomendada: B, empezando por los valores que cambian el 1/1/2027. C queda descartada mientras git alcance para reconstruir el pasado.

**Estrategia para los casos difíciles** (lo que ya hace el modelo, y lo que falta):
- **Una norma modifica parcialmente otra:** el valor nuevo es otro período, con su `source_norm`. La norma anterior sigue citada en su período.
- **Una exoneración deja de aplicarse:** se cierra `validity` de la exención. El sitio ya la oculta fuera de su vigencia.
- **Dos fuentes oficiales se contradicen:** gana la norma sobre el documento que la comunica (§6.9). Si no se resuelve, queda `unconfirmed` y se abre un issue.
- **Excepción territorial:** `levy_payment.scope` modela dónde y cómo se paga. Los montos distintos por territorio no están modelados; hasta que haga falta, van como hueco (`procedure_gap`) o nota de condición.
- **El monto publicado no coincide con la fórmula:** gana el publicado. La diferencia queda en `evidence.computed_check` y en `docs/verificaciones-pendientes.md`.

## D-022 Fuente oficial, no verificación (Aceptada, 25/12/2026)

Reemplaza a D-021. Quienes mantienen el sitio no son abogados, escribanos ni jueces, y la ley se interpreta. El sitio no puede afirmar que un monto se aplica bien a un caso. Lo que sí puede afirmar, y comprobar con CI, es que cada monto sale de un documento oficial identificado.

- **Los estados pasan a `sourced`, `unconfirmed` y `proposed`.** No existe `verified`.
  - `sourced`: el valor sale de una norma o una tabla oficial (`source_norm` obligatorio), con URL, sha256 y el extracto que contiene el valor. No afirma que la interpretación sea correcta.
  - `unconfirmed`: no hay fuente oficial, o solo una secundaria (AEU).
  - `proposed`: lo propone el harness y espera revisión.
    - Precisión del 27/12/2026 (Leo): `proposed` queda solo para los valores que las fuentes no confirman. El harness lo usa cuando falla o no se puede hacer un chequeo (número contra letras, recálculo con el IPC, dos fuentes que no coinciden), cuando el valor sale de un documento que no es la norma (una circular o la tabla del BPS sin el decreto en IMPO) o cuando lo extrajo un LLM de respaldo (D-004).
    - Si todos los chequeos pasan contra un documento oficial, el harness carga el valor como `sourced` y la revisión es la del PR.
    - Diferencia con `unconfirmed`: `unconfirmed` es un valor cargado sin fuente oficial o solo con una secundaria; `proposed` es un candidato del harness al que le falta la confirmación de la fuente.
  - `applies` de una celda usa el mismo criterio: `sourced` o `unconfirmed`.
- **Qué comprueba CI (`db/evidence.test.ts`)** cuando el documento está en `harness/fixtures/`:
  - Que el sha256 de la evidencia coincida con el del manifest.
  - Que el extracto aparezca en el texto del documento. Se puede saltear texto con `[...]`, `...`, `…` o `·`.
  - Los PDF se comprueban solo por hash. Los valores sin fixture se informan sin fallar.
  - Seis extractos resumen tablas en lugar de citarlas. Quedan en una lista explícita del test y en `docs/verificaciones-pendientes.md`. No se agregan nuevos.
- **El sitio lo dice:** los montos sin marca "tienen fuente oficial", y el pie y "Sobre nosotros" aclaran que el sitio no es una fuente oficial ni asesoramiento legal.

Descartados:
- Una firma humana de verificación, con revisiones firmadas: nadie en el proyecto puede dar esa garantía legal.
- Tablas bitemporales: git alcanza para reconstruir cuándo se cargó o corrigió cada dato.
