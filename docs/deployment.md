# Publicación del sitio

Dónde se publica el sitio, cuánto cuesta y cómo se pasa de la beta a producción. La decisión está en D-006 (`docs/decisions.md`); el dominio, en D-007.

## Dónde

- **Producción:** Cloudflare Pages, plan gratuito, proyecto `timbres-uy` de tipo Direct Upload. El sitio se construye en GitHub Actions y se sube ya armado (`web/dist/`), porque el build necesita el Postgres efímero y el `out/data.json` que genera (D-003). Un proyecto Direct Upload no se puede pasar después a la integración con Git de Cloudflare; acá no hace falta.
- **Beta:** a decidir entre dos opciones (ver "Beta", abajo).

## Costos

Estimados el 1/1/2027 con los límites publicados por cada proveedor.

| Concepto | Límite del plan gratuito | Lo que usa el sitio | Costo |
|---|---|---|---|
| Cloudflare Pages, pedidos y tráfico de archivos estáticos | Gratis e ilimitados | Todo el sitio es estático: no usa Functions | $ 0 |
| Cloudflare Pages, builds | 500 por mes, uno a la vez | El build corre en GitHub Actions; a Pages solo llega la subida, una por cada push a `main` que pasa el CI (decenas por mes) | $ 0 |
| Cloudflare Pages, archivos por sitio | 20.000 | 12 archivos, 588 KB | $ 0 |
| Cloudflare Pages, dominios propios | 100 por proyecto | 1 o 2 | $ 0 |
| GitHub Actions | Gratis para repositorios públicos en los runners de GitHub | CI, harness y deploy | $ 0 |
| GitHub Pages (si la beta va ahí) | Sitio de hasta 1 GB; 100 GB de tráfico por mes (límite blando); repositorio público | 588 KB; una primera visita baja menos de 0,5 MB, o sea unas 200.000 primeras visitas por mes antes del límite | $ 0 |
| Cloudflare Access (si la beta va en Cloudflare) | Plan gratuito de Zero Trust, hasta 50 usuarios | Los testers de la beta, menos de 50 | $ 0 |
| Dominio (D-007) | — | Un dominio | .com en Cloudflare Registrar: ~ USD 10 por año. .uy o .com.uy: tarifa en pesos no confirmada |

**Total:** USD 0 por mes con el subdominio gratuito (`timbres-uy.pages.dev`). Con un .com, unos USD 10 por año. El único costo que crece con el uso sería el de Functions, y el sitio no usa ninguna.

Fuentes: [límites de Pages](https://developers.cloudflare.com/pages/platform/limits/), [precios de Functions y pedidos estáticos](https://developers.cloudflare.com/pages/functions/pricing/), [límites de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits), [previews con Access](https://developers.cloudflare.com/pages/configuration/preview-deployments/). El límite de 50 usuarios de Access hay que confirmarlo en el panel al activarlo.

## Beta

Las dos opciones cuestan $ 0.

| | Preview de Cloudflare con Access (recomendada) | GitHub Pages |
|---|---|---|
| URL | `beta.timbres-uy.pages.dev` | `leomenini.github.io/Timbres-uy/` |
| Quién la ve | Solo los mails que se agreguen a la política de Access (código de un solo uso por mail) | Cualquiera que tenga el enlace |
| `noindex` | Además de Access, el `<meta name="robots">` | Solo el `<meta name="robots">`: un `robots.txt` en un subdirectorio no cuenta |
| Cambios en el sitio | Ninguno | Construir con `base: '/Timbres-uy/'`; el sitio ya arma sus enlaces con `BASE_URL` |
| Workflows | El mismo `deploy.yml`, con `--branch=beta` | Uno más, con `actions/deploy-pages` |
| Al lanzar | Se deja de usar el alias `beta` | Se apaga Pages en el repositorio |

Access protege solo los deployments de preview, no `timbres-uy.pages.dev` ni el dominio propio. Por eso, durante la beta, producción no se publica: el deploy sube todo con `--branch=beta` hasta el lanzamiento.

## Configuración, una sola vez

Lo hace Leo: son cuentas y credenciales.

- Cuenta de Cloudflare. Antes de crearla, decidir a nombre de quién queda (D-007).
- Crear el proyecto: en el panel, Workers & Pages > Create > Pages > Upload assets, con el nombre `timbres-uy`. O desde la terminal, después de `npx wrangler login`: `npx wrangler pages project create timbres-uy --production-branch=main`.
- Token de API: My Profile > API Tokens > Create Token > Custom token, con un único permiso, Account > Cloudflare Pages > Edit, limitado a esa cuenta.
- En GitHub, Settings > Environments > New environment `production`, restringido a la rama `main`. Dentro, dos secretos: `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` (el ID está en el panel de Cloudflare, Workers & Pages, columna derecha). El token no va en el código ni en `.env` versionados.
- Para la beta en Cloudflare: Settings > General > Enable access policy en el proyecto, y agregar a los testers en la política de Access.

## `deploy.yml`

Pendiente de escribir. Reglas:

- Corre con `workflow_run` cuando `ci.yml` termina bien sobre un push a `main`, y construye exactamente ese commit (`head_sha`). Nunca con `pull_request` ni `pull_request_target`: el job tiene el token.
- Usa el environment `production`, con permisos `contents: read` y `deployments: write`, y `persist-credentials: false` al hacer checkout.
- Pasos: `npm ci`, `npm run export`, `npm run build` y `wrangler pages deploy web/dist --project-name=timbres-uy --branch=<main o beta>`, con `cloudflare/wrangler-action` fijado por SHA, como las otras acciones.
- El harness no publica: sus PR pasan por un merge humano antes de llegar a `main` (§6.9 del brief).

## Lanzamiento a producción

- [ ] CI en verde en `main`.
- [ ] La sección 0 de `docs/verificaciones-pendientes.md` cerrada, o cada tarjeta vacía dice que el trámite todavía no está cargado.
- [ ] La beta terminó: cada error que encontraron los testers es un issue cerrado o aceptado.
- [ ] Dominio decidido (D-007) y agregado en Pages > Custom domains. Si el DNS está en Cloudflare, el certificado se emite solo.
- [ ] Sacar el `noindex` y el aviso de beta del sitio.
- [ ] Cambiar `--branch=beta` por `--branch=main` en `deploy.yml`, push, y revisar el sitio en el dominio: inicio, una búsqueda, una tarjeta con "Qué ley lo fija", agentes, celular y modo oscuro.
- [ ] El QR de la hoja impresa apunta al dominio final, nunca al de la beta.

## Volver atrás

En el panel de Pages, Deployments: cada deploy queda guardado y cualquiera se puede volver a publicar con "Rollback to this deployment". Pages borra los deploys de más de 30 días, salvo los 100 más recientes y el de producción vigente.
