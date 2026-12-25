# Arquitectura: por qué estático, qué alternativas hay y cuándo cambiar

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
| `/` | Buscador de trámites (`web/src/scripts/search.ts`) con ejemplos, filtros por tipo, organismo y timbre, y pestañas por perfil (Abogados, Escribanos, Público). Cada trámite es una ficha con sus timbres, el monto vigente, la norma, condiciones, exoneraciones y lo que el sitio todavía no muestra. Sin búsqueda, muestra los gráficos de la UR y de la BPC. A la derecha, valores de referencia y un mapa chico de agentes |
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
- **Interfaz por adaptador:** `detect()` (hay un documento nuevo), `fetch()` (bytes + sha256), `extract()` (monto, vigencia, norma y extracto) y `validate()`.
- **Validaciones:**
  - El monto en números coincide con el monto en letras (circulares y decretos lo traen).
  - La variación respecto del valor anterior queda dentro de una banda razonable para el índice de ajuste.
  - Las vigencias son contiguas.
  - Si hay dos fuentes, coinciden entre sí.
- **Falla ruidosa:** si cambia el formato de una fuente, o una vigencia vence sin valor nuevo, se abre un issue y el sitio marca el valor como `unconfirmed`.
- **Tests:** cada ciclo pasado documentado en `sources.md` se convierte en un fixture.
- **Red:** ver "Convenciones de red" en `sources.md`.

### Primer adaptador: UR (25/12/2026)

`harness/ur.ts`, que corre con `npm run harness:ur` y, todos los días a las 13:00 UTC, con `.github/workflows/harness.yml`.
- **detect:** lee la tabla de `https://www.impo.com.uy/valores` (año del último valor cargado y el siguiente) y toma los meses posteriores al último de `data/indices.yaml`. Las celdas vacías (`$` solo) se saltean.
- **fetch:** baja el decreto de cada mes con `?json=true`, lo guarda en `harness/fixtures/impo/` y anota su sha256 en `manifest.tsv`.
- **validate:**
  - El título del decreto tiene que ser de UR. Si IMPO devuelve su página de login, falla.
  - El mes que nombra el título (el "correspondiente") tiene que ser el anterior al mes de vigencia: es la trampa de la UR.
  - El valor tiene que tener formato de monto y aparecer escrito en el texto del decreto ("$ 1.948,97").
- **Reintentos:** primero baja y valida todo, y recién después escribe. El manifest tiene una línea por fixture: una nueva corrida la reemplaza. Si una corrida se corta entre escribir el decreto y escribir la UR, la siguiente no duplica la norma ni el manifest.
- **Tests (`harness/ur.test.ts`):** la tabla real contra cada UR cargada; un decreto real (299/026); la página de login, otra norma, el mes equivocado, un valor que no está en el texto y un formato raro; una página vacía o cambiada, que no devuelve filas; y el manifest en reintentos.
  - Después, el workflow corre `npm test` y `npm run export`.
- **PR:** el workflow abre la rama `harness/ur-AAAA-MM` y un PR con la tabla de evidencia (mes, valor, decreto, hash). Nunca mergea.
- **Todavía no:** la banda de variación respecto del mes anterior, el issue cuando una vigencia vence sin valor nuevo, y los otros adaptadores. Los PR que abre `GITHUB_TOKEN` no disparan `ci.yml`; por eso el workflow valida antes de abrirlo. Hace falta habilitar "Allow GitHub Actions to create and approve pull requests" en el repo.

## Por qué la base "puede ser lenta" y cómo lo evita lo estático

Hay tres causas típicas:
- **La base se duerme y tarda en despertar.** El plan gratuito de Neon suspende el cómputo a los 5 minutos sin uso; la reanudación tarda cientos de milisegundos. Supabase pausa los proyectos inactivos y hay que reactivarlos a mano.
- **Distancia.** Una base en Estados Unidos en vez de São Paulo suma latencia en cada consulta.
- **Conexión nueva por request.**

En la arquitectura estática nada de esto ocurre durante una visita: la base solo se usa al publicar. Con unos cien trámites, el índice de búsqueda pesa pocos KB y corre en el navegador.

## Hosting

**Sitio:** Cloudflare Pages o GitHub Pages, ambos gratis para este tráfico. La elección depende del dominio (D-006, D-007).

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
