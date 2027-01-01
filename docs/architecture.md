# Arquitectura: por qué estático, qué alternativas hay y cuándo cambiar

El diagrama de lo que corre hoy está en [`architecture.svg`](architecture.svg) y, interactivo, en `architecture.html` (abrirlo en el navegador; GitHub muestra el código). Se regenera con archify desde `architecture.archify.json`.

Lo que separa una arquitectura de otra se reduce a dos preguntas:
- ¿Cuándo y dónde se arma el HTML que ve la persona?
- ¿Quién consulta la base de datos, y en qué momento?

## La elegida: estática (D-001)

```
publicación (CI)                         visita
data/*.yaml → Postgres efímero → JSON → build → CDN  ←── navegador pide la página
                (valida y exporta)                        recibe HTML ya armado
```

El HTML se arma una vez, al publicar. En cada visita el CDN entrega archivos ya hechos, sin servidor que piense ni base que consultar. Encaja con este proyecto porque los valores cambian 4 o 5 veces por año, el código es abierto (no hay secretos que proteger en el servidor) y cualquiera puede hacer un fork y publicar su instancia.

## El sitio hoy

Astro 7 (D-005), en `web/`, sin framework de componentes: páginas `.astro` y scripts TypeScript que corren en el navegador.

Flujo de datos: `npm run export` escribe `out/data.json`; en el build, `web/src/lib/data.ts` lo lee y arma la lista de trámites, las escalas, las normas y los índices que usan las páginas. `web/src/lib/resolve.ts` elige el valor vigente con la fecha de quien visita (D-019).

| Página | Qué hace |
|---|---|
| `/` | Buscador de trámites (`web/src/scripts/search.ts`) con ejemplos, filtros por tipo, organismo y timbre, y selector de perfil (Abogados, Escribanos, Público). Cada trámite es una fila con sus timbres, el monto vigente, la norma, condiciones, exoneraciones y lo que el sitio todavía no muestra. Sin búsqueda, muestra cinco ejemplos con su monto. A la derecha (abajo en el teléfono), los valores y gráficos de la UR y de la BPC |
| `/agentes-oficiales/` | Mapa (Leaflet, mosaicos de OpenStreetMap) y lista de agentes oficiales de venta, con filtro por organismo y selector de localidad. Ver `sales-agents.md` |
| `/sobre/` | Por qué existe el proyecto, a quién sirve y créditos |

El tema claro u oscuro se elige en el navegador. Los montos pendientes se marcan "A confirmar".

## Alternativas

| | Dónde se arma el HTML | Cuándo se consulta Postgres | Qué queda prendido | Costo típico |
|---|---|---|---|---|
| **Estática** | Al publicar, en el CI | Solo al publicar | Nada | $ 0 + dominio |
| **SSR** (renderizado en el servidor) | En el servidor, en cada visita | En cada visita | Servidor y base, 24 horas | Plan gratuito con limitaciones o un VPS chico |
| **SPA + API** | En el navegador, con JavaScript | En cada visita (vía API) | API y base, 24 horas | Igual que SSR |
| **Híbrida** | Páginas al publicar; algunas rutas en funciones | Solo en esas rutas | Funciones bajo demanda | Casi $ 0 con poco uso |

**SSR.** Un programa (Node con Astro en modo servidor, Next.js o Express) consulta Postgres y arma el HTML en cada visita.
- A favor: los datos siempre frescos sin volver a publicar, y un panel de administración resulta natural.
- En contra:
  - Hay que mantener un servidor, monitoreo, actualizaciones y credenciales de la base expuestas.
  - En los planes gratuitos aparecen arranques en frío.
  - Si el harness escribiera directo en la base, se perdería la revisión por PR.

**SPA + API.** El navegador baja una página casi vacía con JavaScript, que le pide los datos a una API (`/api/valores`) y arma la pantalla.
- A favor: frontend y backend bien separados, y la API sirve a otros clientes (por ejemplo, una planilla que tome los valores automáticamente).
- En contra: primera carga lenta, peor indexación en buscadores, dos despliegues y una API prendida todo el tiempo.

**Un caso real en Uruguay: Uruleyes.** Su frontend está en Vercel y le pide todo por HTTP a una API Express que corre en un contenedor Docker en un servidor propio, detrás de un proxy inverso, con Postgres en el mismo host. Necesita esa arquitectura porque busca sobre todo el corpus legal en cada consulta. Lo que paga a cambio está documentado en su repo: límite de 30 búsquedas por minuto por IP, caché de respuestas, CORS restringido a su frontend, secreto de cliente, tope de consultas simultáneas, límites de memoria y CPU para el contenedor, y un procedimiento de despliegue. Nada de eso existe en un sitio estático.

**Híbrida.** Las páginas siguen siendo estáticas, pero ciertas rutas corren como funciones bajo demanda (por ejemplo, Cloudflare Pages Functions) y consultan Postgres solo para lo que cambia en vivo.
- A favor: se mantiene la velocidad de lo estático y se paga complejidad solo donde hace falta.
- En contra:
  - Hay que manejar dos modelos mentales.
  - Las funciones necesitan un driver o un pool de conexiones preparado para conectarse a Postgres (Hyperdrive, el driver serverless de Neon).

## Harness (fase 3)

Un cron de GitHub Actions que vigila las fuentes oficiales y propone cambios de valores por PR:

```
adaptador por fuente → foto del documento + sha256 → parseo → validación → PR con evidencia
```

- **Determinista.** Sin LLM en el camino crítico (D-004). Un LLM solo puede usarse como respaldo cuando un parser falla, y únicamente para proponer un PR con estado `proposed`.
- **Estado de lo que carga:** `sourced` si todos los chequeos pasan contra un documento oficial; `proposed` si las fuentes no lo confirman (un chequeo falla o no se puede hacer, o el valor no sale de la norma). Ver D-022.
- **Interfaz por adaptador:** `detect()` (hay un documento nuevo), `fetch()` (bytes + sha256), `extract()` (monto, vigencia, norma y extracto) y `validate()`.
- **Validaciones:**
  - El monto en números coincide con el monto en letras (circulares y decretos lo traen).
  - La variación respecto del valor anterior queda dentro de una banda razonable para el índice de ajuste.
  - Las vigencias son contiguas.
  - Si hay dos fuentes, coinciden entre sí.
- **Falla ruidosa:** si cambia el formato de una fuente, el adaptador falla o deja el valor en `proposed`. Si una vigencia vence sin valor nuevo, se abre un issue y el sitio marca el valor como pendiente (D-019).
- **Tests:** cada ciclo pasado documentado en `sources.md` se convierte en un fixture.
- **Red:** ver "Convenciones de red" en `sources.md`.

### Núcleo compartido (27/12/2026)

`harness/lib.ts`, lo que usan todos los adaptadores:
- `get()`: las convenciones de red de `sources.md` (User-Agent, 1 request por segundo por host, timeout de 30 s salvo que se pida otro, hasta 3 reintentos con espera creciente para errores de red, 5xx y 429; un 4xx no se reintenta). Devuelve los bytes, el `Content-Type`, el sha256 y la hora de captura.
- `decode()`: decodifica según el charset declarado.
- `impoJson()`: solo acepta un `Content-Type` JSON con un cuerpo que parsea; la página de login con 200 da `null` ("sin acceso").
- `saveFixtures()`: escribe las fixtures y su línea del manifest, una por fixture. Se llama una vez, después de bajar y validar todo.
- Tests en `harness/lib.test.ts`.

`npm run harness:fixture <url> [ruta] [--replace]` (`harness/fixture.ts`) guarda un documento oficial como fixture, lo anota en el manifest e imprime el bloque `evidence` para pegar en `data/` (falta el `excerpt`, que se copia del documento).
- Las normas de IMPO se piden siempre en JSON (agrega `?json=true`) y la página de login se rechaza.
- Solo hosts oficiales: IMPO, Poder Judicial, Presidencia, DGI, DGR, BPS, CJPPU y Caja Notarial. Rechaza la AEU y cualquier fuente privada, y los PDF del Diario Oficial (datos personales).
- Nombre por defecto según la convención del repo (`impo/ley-17738-2004-art71.json`, `presidencia/2026-07-mef_412.pdf`). Si la URL no da uno (por ejemplo, `download.php?i=102`), se pasa la ruta: `cjppu/<nombre>.pdf`.
- Si la URL ya es fixture, no la vuelve a bajar. Con `--replace` la baja, reemplaza su línea y avisa si cambió el hash.

### Primer adaptador: UR (25/12/2026)

`harness/ur.ts`, que corre con `npm run harness:ur` y, todos los días a las 13:00 UTC, con `.github/workflows/harness.yml`.
- **detect:** lee la tabla de `https://www.impo.com.uy/valores` (año del último valor cargado y el siguiente) y toma los meses posteriores al último de `data/indices.yaml`. Las celdas vacías (`$` solo) se saltean.
- **fetch:** baja el decreto de cada mes con `?json=true`, lo guarda en `harness/fixtures/impo/` y anota su sha256 en `manifest.tsv`.
- **validate:**
  - El título del decreto tiene que ser de UR. Si IMPO devuelve su página de login, falla.
  - El mes que nombra el título (el "correspondiente") tiene que ser el anterior al mes de vigencia: es la trampa de la UR.
  - El valor tiene que tener formato de monto y aparecer escrito en el texto del decreto ("$ 1.948,97").
  - **Banda de variación (27/12/2026):** cada mes nuevo tiene que seguir al anterior, sin saltear meses, y moverse entre −2 % y +10 %. En la tabla de IMPO, de 2005 a 2026, la UR se movió entre −0,73 % (julio 2021) y +6,30 % (marzo 2012); un test comprueba que la banda no marca ningún mes real. Fuera de la banda hay un valor mal leído o un decreto que no sigue al anterior. Como la UR no tiene estado (no puede quedar `proposed`) y el decreto confirma el valor, se escribe igual: el PR lo lista en "Revisar: fuera de lo esperado" y el job sale en rojo. La tabla del PR trae la variación de cada mes.
- **Reintentos:** primero baja y valida todo, y recién después escribe. El manifest tiene una línea por fixture: una nueva corrida la reemplaza. Si una corrida se corta entre escribir el decreto y escribir la UR, la siguiente no duplica la norma ni el manifest.
- **Tests (`harness/ur.test.ts`):** la tabla real contra cada UR cargada; un decreto real (299/026); la página de login, otra norma, el mes equivocado, un valor que no está en el texto y un formato raro; una página vacía o cambiada, que no devuelve filas; y el manifest en reintentos.
  - Después, el workflow corre `npm test` y `npm run export`.
- **PR:** el workflow abre un PR con la tabla de evidencia (mes, valor, decreto, hash). Nunca mergea.
- **Todavía no:** los adaptadores de CJPPU/DGI y BPS (el de circulares existe, ver abajo). La lista completa de lo que falta está en el README ("What the harness doesn't do yet"). Los PR que abre `GITHUB_TOKEN` no disparan `ci.yml`; por eso el workflow valida antes de abrirlo. Hace falta habilitar "Allow GitHub Actions to create and approve pull requests" en el repo.

### Adaptador de decretos (27/12/2026)

`harness/decrees.ts`, con `npm run harness:decrees [año]`. En `harness.yml` corre los días 1 y 16 (IMPO cada 15 días, `sources.md`) o a mano.
- **detect:** parte del número más alto del año que ya está en `data/norms.yaml` (los decretos de UR lo mantienen al día), avanza de a 10 hasta tres páginas de login seguidas y recorre una ventana de 40 números hacia atrás y 15 hacia adelante. Hacia atrás cubre los decretos que IMPO publica tarde (la 295 después que la 300). Saltea los decretos ya cargados y filtra por título.
- **extract**, uno por título:
  - "Timbre Registro de Testamentos" → `wills-and-legalizations-stamp`. El período sale del art. 1.
  - "Impuesto Judicial" → `court-tax` (escala del art. 87), `court-tax-no-estimate`, `court-tax-no-estimate-peace-court`, `court-tax-rent-demand` y `court-tax-eviction`. Del 1/1 al 31/12 del año que dice el art. 2 (art. 95 de la Ley 16.134).
  - "Base de Prestaciones y Contribuciones" → la BPC en `data/indices.yaml`.
- **validate:**
  - El monto en números coincide con el monto en letras.
  - El período sigue al anterior, sin hueco.
  - Recálculo con el IPC del RESULTANDO II: cada valor nuevo tiene que estar a menos de $ 1 del anterior por $(1 + \Delta IPC)$. Se anota en `evidence.computed_check`.
  - Escala: tramos contiguos, montos que no bajan y la misma cantidad de tramos que el año anterior.
  - Si todo pasa, `sourced`; si algo falla, `proposed` y el PR lista qué falló (D-022). La BPC no tiene estado: si falla, no se carga y queda en el PR como "No se cargaron".
- **Extractos literales:** el texto del decreto sin el HTML de sus tablas, así `db/evidence.test.ts` los encuentra. `fixtureText` ahora también saca las etiquetas de los JSON de IMPO.
- **Reintentos:** baja y valida todo antes de escribir. Si el archivo ya tiene el decreto como `source_norm`, no lo vuelve a agregar.
- **Tests (`harness/decrees.test.ts`):** los decretos reales 4/026 y 157/026 (legalizaciones, encadenados por su IPC), 3/026 (impuesto judicial, contra un 2025 armado sin el IPC) y 11/026 (BPC); un valor fuera del IPC, un hueco de período, valores que no se movieron, una BPC vieja o menor, y el recorrido con huecos y decretos tardíos.
- **Falta:** el decreto de impuesto judicial de 2025 como fixture (no está entre los decretos 1 a 70 de 2025) para probar el IPC con dos años reales.

### Aviso de vencimiento (27/12/2026)

`harness/expiry.ts`, con `npm run harness:expiry [fecha]`. Corre todos los días en el job `expiry` de `harness.yml`.
- Agrupa por gravamen los períodos de `data/amounts/`, `data/brackets/` y `data/rates/` (el montepío tiene monto y tasa) y toma el último `to`. Un gravamen con algún período abierto (sin `to`) no vence.
- Si ese `to` cae dentro de los próximos 7 días, o ya pasó, imprime un issue: "Vence sin valor nuevo: <nombre> (`<gravamen>`), hasta <fecha>", con el último período, su norma y su estado, y dónde buscar el valor nuevo.
- El workflow abre los que no están abiertos (compara el título exacto) y cierra los abiertos con ese prefijo que ya no aparecen, porque `main` tiene un período posterior. Es el único job con `issues: write`, y no guarda credenciales de git.
- Al 27/12/2026 avisa 7 gravámenes que vencen el 31/12: los 5 del impuesto judicial, `notarial-montepio` y `wills-and-legalizations-stamp`.
- **Formas de pago (1/1/2027):** un período de `data/payments/` que vence queda cubierto si hay uno posterior para el mismo alcance o para "Todo el país". Si no, un issue por gravamen y fecha: "Vence sin valor nuevo: forma de pago de <nombre> (`<gravamen>`), hasta <fecha>", con los alcances. Los 4 períodos híbridos de la tasa judicial que vencieron el 31/12/2026 quedan cubiertos por el de todo el país desde el 1/1/2027.
- **Las exenciones no se vigilan todavía:** una exención puede terminar sin reemplazo, y no hay un campo que diga que terminó para siempre, así que el issue se volvería a abrir cada día. Agregar ese campo es un cambio de esquema: va con discusión.
- Tests en `harness/expiry.test.ts`, contra `data/` real.

### Adaptador de normas

`harness/norms.ts`, con `npm run harness:norms`. En `harness.yml` corre los días 1 y 16. Vuelve a pedir a IMPO cada norma y artículo que cita `data/norms.yaml` (81 URL) y compara las notas (`notasArticulo`, `referenciasNorma`) y el texto con el fixture, por valores extraídos y no por hash. Si algo cambió reescribe el fixture y el PR lo describe, con las notas que dicen "Derogado", "Redacción dada" o "Reglamentado" primero. Los fixtures que faltan los guarda. Si un `excerpt` de `data/norms.yaml` ya no aparece en el texto ni en las notas, lo lista y el job falla. Las normas que IMPO responde con su login se listan como "sin acceso"; si son más de la mitad, el job falla sin escribir nada. Nunca toca `data/`: si `data/` cita el sha256 de un fixture que cambió, lo actualiza una persona.

### Adaptador de circulares

`harness/circulars.ts`, con `npm run harness:circulars`. Busca la circular nueva de la tasa judicial (`court-fee`), que sale cada cuatrimestre (enero-abril, mayo-agosto, setiembre-diciembre).

- **Detección:** pide el listado `circulares?title=tasa+judicial&page=N` (ordenado por fecha de carga, de la más nueva a la más vieja) y toma las filas que están antes de la última circular cargada (la `source_norm` del último período de `data/amounts/court-fee.yaml`). Si esa circular no aparece en las primeras 10 páginas, o el listado no trae filas, falla: así un rediseño no se lee como "nada nuevo". El título tiene que decir "tasa judicial" y no "ventanilla" ni "acordada". Las que ya están en `data/norms.yaml` se saltean.
- **Lectura:** el nodo de la circular da el PDF (el link bajo "Adjuntos", nunca una URL armada) y la bajada. Se baja el PDF, `checkDoc` confirma que lo es y `pdftotext` (paquete `poppler-utils`) saca el texto. De ahí salen el monto, el cuatrimestre, la fecha y el CVE.
- **Chequeos que frenan todo sin escribir:** el PDF es la circular pedida; la línea `REF:` dice "Tasa Judicial"; el monto en números coincide con el monto en letras (`fromWords` de `decrees.ts`); el período es uno de los tres cuatrimestres; la bajada del nodo, si trae un monto, dice lo mismo que el PDF.
- **Chequeos que dejan el valor en `proposed`:** el período no empieza el día siguiente al anterior, o el monto baja o sube más de 10 % respecto del anterior.
- **Escribe:** un período en `data/amounts/court-fee.yaml` (con `validation_code`), la circular en `data/norms.yaml` y el PDF como fixture en `harness/fixtures/poder-judicial/`. Una segunda corrida no agrega nada.
- **Limitación:** la vigencia sale del texto de la circular, no de la norma que fija el valor (brief 6.9, issue #21). Igual que los períodos ya cargados, `source_norm` es la circular. El PR lo dice.
- **Tests:** `harness/circulars.test.ts` contra los PDF reales (1/2026, 47/2026, 88/2026, 146/2026, 118/2025 y 62/2025, que tiene otra línea `REF:` y una errata en "uruguayos") y contra el listado y el nodo guardados en `harness/fixtures/poder-judicial/`; y casos en `e2e.test.ts` con PDF armados que se parecen a una circular de mayo de 2027.

### Pruebas de punta a punta (27/12/2026)

`harness/e2e.test.ts` corre en CI con `npm test`. Cada caso copia `data/` y `harness/fixtures/` a un directorio temporal, levanta un servidor local y corre el CLI real (`node harness/ur.ts`, `decrees.ts`, `fixture.ts`) como lo corre `harness.yml`. Con `HARNESS_ORIGIN` (solo un origen local; si no, falla) `lib.ts` manda cada pedido a `<servidor>/<host><ruta>` y no espera entre pedidos. El servidor sirve los documentos reales de `harness/fixtures/`, tal cual o alterados. Lo que el adaptador escribe se carga en Postgres y pasa el chequeo de evidencia.

| Caso | Qué tiene que pasar |
|---|---|
| UR: la página real de hoy (diciembre vacío) | Nada nuevo, sin cambios |
| UR: diciembre publicado (fila y decreto armados desde los reales) | Índice, norma, fixture y manifest; carga; una segunda corrida no agrega nada |
| UR: gzip, monto sin separador de miles, dos 503 antes de la página | Lo mismo que el anterior |
| UR: decreto con login, como `text/plain`, con otro mes o con otro valor; página rediseñada, declarada UTF-8 siendo latin-1, con una columna nueva; 404; IMPO caído | Falla, con el motivo, sin escribir nada |
| Decretos: enero 2027 (legalizaciones, impuesto judicial con +3 % y BPC, armados desde 157/026, 3/026 y 11/026) | Siete valores `sourced`; carga; una segunda corrida no agrega nada |
| Decretos: Juzgados de Paz que no sube con el IPC, letras que no coinciden | Esos valores `proposed`, los demás `sourced`; el PR dice qué falló |
| Decretos: título con tilde y en singular, tabla sin `<pre>` | Se leen igual |
| Decretos: tabla con otra forma, BPC menor que la anterior | Sale con código 1, los lista en "No se cargaron" y escribe el resto |
| Decretos: uno publicado tarde | Lo encuentra en la corrida siguiente, sin duplicar los otros |
| Circulares: una circular nueva (listado y nodo reales con una fila agregada, PDF armado) | Período, norma y fixture; carga; una segunda corrida no agrega nada; la circular de la Ventanilla no se pide |
| Circulares: el listado real de hoy | Nada nuevo, sin cambios |
| Circulares: letras que no coinciden, bajada distinta, período que no es un cuatrimestre, `REF` ajeno, HTML en vez de PDF, PDF 404, nodo de otra circular, sin PDF en "Adjuntos" | Falla, con el motivo, sin escribir nada |
| Circulares: monto fuera de la banda, período que no sigue | `proposed`; el PR dice qué falló |
| Circulares: listado rediseñado o sin la última circular | Falla, nunca "nada nuevo" |
| `harness:fixture`: artículo real; página de login; un "PDF" que es HTML | Guarda y anota; los otros dos fallan sin escribir |

Para saber si las pruebas sirven, se rompió cada adaptador a propósito (sin el chequeo de página cambiada, con la tolerancia del IPC en $ 1.000, sin el código de salida) y en cada caso falló la prueba que corresponde.

Lo que agregaron estas pruebas al código:
- **UR:** si la tabla ya no trae el último mes cargado, la página cambió y el adaptador falla. Antes decía "nada nuevo" para siempre.
- **Decretos:** un decreto que sigue nuestros títulos pero no se puede leer hace fallar el job después de escribir lo demás. El título acepta "Testamento" en singular, como lo escriben las circulares.
- **Workflow:** si el adaptador falla, igual abre el PR con lo que escribió y después marca el job en rojo. Además abre un issue por adaptador ("Falló el adaptador: harness:…", con las últimas líneas del log), comenta en él si vuelve a fallar y lo cierra cuando corre sin errores.
- **`harness:fixture`:** `?json=TRUE` (mayúsculas) se normaliza; IMPO lo trata como el visor HTML.

**Workflow.** Un job por adaptador (matriz), con los mismos pasos: correr, validar con `npm test` y `npm run export`, y abrir el PR. La primera línea que imprime el adaptador es el título del PR; la rama es `harness/<adaptador>-<hash del diff>`, así una corrida repetida con los mismos valores encuentra el PR abierto.

**Primera corrida en GitHub Actions (27/12/2026, a mano).** Corridas `52138061230` y `52138518842`, las dos en verde:
- `adapter (ur)`: "nothing after 2026-11". Diciembre sigue vacío en IMPO.
- `adapter (decrees)`: recorrió IMPO hasta el 329 en 2 minutos y medio, sin nada nuevo.
- `expiry`: abrió los issues #6 a #12, uno por gravamen que vence el 31/12. La segunda corrida dijo "already open" siete veces y no abrió ninguno.
- Falta ver en Actions: abrir un PR y cerrar un issue. Pasa cuando llegue el primer valor nuevo (la UR de diciembre o los decretos de enero).

## Por qué la base "puede ser lenta" y cómo lo evita lo estático

Hay tres causas típicas:
- **La base se duerme y tarda en despertar.** El plan gratuito de Neon suspende el cómputo a los 5 minutos sin uso; la reanudación tarda cientos de milisegundos. Supabase pausa los proyectos inactivos y hay que reactivarlos a mano.
- **Distancia.** Una base en Estados Unidos en vez de São Paulo suma latencia en cada consulta.
- **Conexión nueva por request.**

En la arquitectura estática nada de esto ocurre durante una visita: la base solo se usa al publicar. Con unos cien trámites, el índice de búsqueda pesa pocos KB y corre en el navegador.

## Hosting

**Sitio:** Cloudflare Pages, plan gratuito (D-006), como proyecto Direct Upload: `deploy.yml` construye en GitHub Actions y sube `web/dist/`. Dónde va la beta, los costos y el procedimiento de lanzamiento: `docs/deployment.md`. El dominio sigue abierto (D-007).

**Postgres, cuando haga falta uno persistente** (opciones evaluadas el 7/10/2026):

| Opción | A favor | En contra |
|---|---|---|
| Neon (São Paulo) | Gratis; se despierta solo con cada consulta | Arranque en frío |
| Supabase | Postgres con extras | Pausa por inactividad, con reactivación manual |
| Oracle Always Free (VM) | Mucha capacidad | Puede recuperar instancias ociosas; poca disponibilidad; reportes de recorte de cuota en junio de 2026 |
| Self-hosting (mini PC en casa) | Control total, $ 0 de nube | Disponibilidad doméstica; backups propios |

Si se usa self-hosting: no abrir puertos, administrar por Tailscale y hacer un `pg_dump` diario cifrado fuera de casa. **Este repo es público: no se usan runners propios** (un PR de un fork podría ejecutar código en esa máquina).

## Cuándo cambiar

El criterio es qué parte del sitio tiene que estar viva en cada visita. Hoy, ninguna. El paso natural, si algún día aparece estado propio (por ejemplo, un panel para que un no técnico apruebe valores), es pasar a **híbrida**. Astro permite marcar rutas puntuales para que se rendericen en el servidor sin reescribir el resto del sitio, y es uno de los argumentos a favor de ese stack (D-005).
