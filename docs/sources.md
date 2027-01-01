# Fuentes: formato real y estrategia de extracción

Pruebas hechas el 7/10/2026 en la fase 0. Cada sección dice qué se probó y qué quedó por probar en Claude Code con `curl` directo.

Actualizado el 11/12/2026 con lo que documenta el proyecto Uruleyes (sección 8), que scrapea IMPO y el Parlamento a diario. Esos datos están marcados **"según Uruleyes"**: son observaciones de otro proyecto, no pruebas nuestras, y se confirman en el spike.

Spike del 20/12/2026: `curl` directo desde la máquina de Leo, con User-Agent `TimbresUY/0.1 (+https://github.com/leomenini/Timbres-uy)` y 1 request por segundo. Ninguna fuente rechazó ese User-Agent. Los resultados están marcados **"spike 20/12"**.

| Fuente | Qué aporta | Formato | Estado de la prueba |
|---|---|---|---|
| Poder Judicial: circulares | Tasa judicial, avisos de IJ y legalizaciones, normas de pago | Drupal 10, HTML + PDF con capa de texto | Probado |
| IMPO: normas | Texto de leyes, decretos y Constitución por artículo | JSON oficial (`?json=true`), ISO-8859-1 | Probado (spike 20/12) |
| IMPO: UR | UR mensual con su decreto | HTML, tabla por año | Probado |
| Presidencia: decretos del MEF | Legalizaciones (semestral) e impuesto judicial (anual) | PDF con OCR ruidoso | Probado por extracto |
| DGI: timbres CJPPU | Timbres profesionales (anual) | HTML de gub.uy con tablas | Probado por extracto |
| Caja Notarial | Montepío y Fondo Gremial (semestral) | innovaportal, HTML | **Detrás de login** (spike 20/12) |
| AEU | Contraste: tasa, registrales, montepío | HTML | Responde; texto plano, sin tablas (spike 20/12) |
| Bocchi (privada) | Contraste e historia: hojas de mostrador por semestre desde 2019, Fondo Gremial, qué timbres lleva cada proceso (2012) | PDF | Leído el 1/1/2027; solo valor, URL, fecha y hash (sección 9) |
| BPS | BPC (base de la vicésima mínima) | HTML con gzip forzado + POST de histórico | Probado (spike 20/12); norma: Decreto 11/026 en IMPO |
| CJPPU | Timbres profesionales, ya con 2027 | PDF "comparativo" anual | Probado (spike 20/12) |

## 1. Poder Judicial: circulares

**Listado.** `https://www.poderjudicial.gub.uy/circulares`
- Drupal 10, tabla de dos columnas: `Año | título enlazado`. 20 filas por página y paginación con `?page=N`; al 7/10/2026 eran unas 4.238 circulares en 212 páginas.
- Orden aproximado por número descendente, pero no estricto (108/2026 aparece debajo de 105/2026). No hay que asumir orden: hay que leer el número del título.
- Formato del título: `NNN/YYYY - Asunto`, con el número rellenado con ceros (`088/2026`). Al 20/12/2026 la última es la 148/2026.
- Lo que usa `harness/circulars.ts` (1/1/2027): `?title=tasa+judicial&page=0` sin filtro de año ordena por fecha de carga descendente y cruza años; la 146/2026 está en la primera página. El título de la circular de valor es `Tasa Judicial` con o sin cuatrimestre; las de la Ventanilla y las acordadas también dicen "tasa judicial". Los HTML reales del listado y de la 146/2026 están en `harness/fixtures/poder-judicial/`.
- Filtros (spike 20/12), formulario `views-exposed-form-circulares-page-1`, método GET:
  - `title`: texto libre. Matchea **cualquier** palabra: `?title=tasa+judicial` también trae circulares que solo dicen "judicial". `?title=47%2F2026` trae la 047/2026 y la 147/2026. Siempre se filtra después por el título.
  - `created`: año. `?created=2026`.
  - Ejemplo útil para el harness: `/circulares?title=tasa+judicial&created=2026`.

**Nodo de circular.** `/circulares/{NNN}{YYYY}-{slug}`, por ejemplo `/circulares/1182025-tasa-judicial-cuatrimestre-setiembre-diciembre-2025`.
- Campo **"Bajada"**: un resumen que a veces ya trae el monto. Por ejemplo, la 118/2025 dice "se mantiene en $ 712 (pesos uruguayos setecientos doce)".
- Campo **"Adjuntos"**: el link al PDF.
- Cada página arrastra mucho menú, así que hay que extraer solo esos dos campos.

**PDF.** `/sites/default/files/{YYYY-MM}/{N}-{YYYY}[_0|_1].pdf`
- La carpeta `YYYY-MM` es la fecha de subida, no la de la circular: la 118/2025, de setiembre, está en `2025-12/`.
- Los sufijos `_0` y `_1` aparecen por duplicados de Drupal (`7-2026_1.pdf`, `8-2026_0.pdf`).
- **Siempre se sigue el link del nodo; nunca se construye la URL.**
- La capa de texto es limpia:

```
CIRCULAR Nº 47/2026
REF: TASA JUDICIAL – CUATRIMESTRE MAYO – AGOSTO/ 2026.-
Montevideo, 29 de abril de 2026.-
... el valor de la "Tasa Judicial" a regir para el cuatrimestre mayo-agosto del año en curso
asciende a $ 730 (pesos uruguayos setecientos treinta).
CVE: 008000031618DF4D26C2
https://validaciones.poderjudicial.gub.uy
```

- El texto se saca con `pdftotext` (`poppler-utils`); la capa de texto es limpia en las circulares de 2025 y 2026 probadas.
- Clasificar por la línea `REF:`. Validar que el monto en números coincida con el monto en letras.
- Guardar el **CVE** como evidencia: permite verificar la autenticidad en `validaciones.poderjudicial.gub.uy`.

**Trampas.**
- Las circulares de Testamentos y Legalizaciones (por ejemplo, la 76/2026) **no traen el monto en el texto**: solo comunican el decreto, que viene adjunto como imagen escaneada. El monto se saca del PDF de Presidencia (sección 3).
- **La circular de setiembre–diciembre 2026 existía:** es la 088/2026, del 10/8/2026, y fija $ 742 (spike 20/12). La búsqueda anterior no la encontró. Igual, el harness tiene que tolerar una circular faltante: abrir un issue, dejar el valor en `unconfirmed` y contrastar con la AEU.
- **La línea `REF:` no siempre trae el período.** La 146/2026 dice solo `REF: TASA JUDICIAL.-`; el período ("cuatrimestre enero – abril del año 2027") está en el cuerpo. Clasificar por `REF:` y sacar el período del cuerpo.
- **La 062/2025 usa otra línea `REF:`** ("NUEVO VALOR DEL TIMBRE TASA JUDICIAL (CUATRIMESTRE MAYOAGOSTO - 2025)") y tiene una errata en "pesos uruguayoos". El adaptador pide "TASA JUDICIAL" en cualquier parte de la línea y acepta `urugua…` en el paréntesis.
- **Erratas en las fechas del texto:** la 088/2026 dice "10 de agoto de 2026". No hay que exigir un parseo exacto de la fecha de la circular.
- La 96/2026 trata del cobro por la Ventanilla Única (Resolución DGSA 1379/2026, del 31/8/2026), no del monto.
- **El período que dice una circular puede estar mal.** La circular 4/2026 comunica el Decreto 3/026 "para el período comprendido entre el 1º de enero y el 30 de junio de 2026", pero el propio decreto dice que el art. 95 de la Ley 16.134 manda actualizar el impuesto judicial **una vez por año, con vigencia al 1º de enero** (RESULTANDO I, leído en IMPO el 20/12/2026). La vigencia se toma siempre de la ley o del decreto, nunca del texto de la circular. Si difieren, el harness lo anota en la evidencia del PR.

**Fixtures conocidos.**

| Circular | Contenido | Monto |
|---|---|---|
| 062/2025 | Tasa mayo–agosto 2025 | $ 712 |
| 118/2025 | Tasa setiembre–diciembre 2025 ("se mantiene") | $ 712 |
| 001/2026 | Tasa enero–abril 2026, CVE `008000031559DCDA7389` | $ 718 (leído el 20/12; coincide con Baygarde) |
| 047/2026 | Tasa mayo–agosto 2026 | $ 730 |
| 088/2026 | Tasa setiembre–diciembre 2026. PDF `2026-08/88-2026.pdf`, CVE `0080000316685B34EE1B`. En `harness/fixtures/poder-judicial/` | $ 742 |
| 146/2026 | Tasa enero–abril 2027. PDF `2026-12/146-2026.pdf`, CVE `00800003172840610173`. En `harness/fixtures/poder-judicial/` | $ 754 |
| 003/2026 | Legalizaciones, 1er semestre 2026 (comunica el Decreto 4/026) | En el decreto: $ 2.680 |
| 076/2026 | Legalizaciones, 2º semestre 2026 (comunica el decreto del 8/7/2026) | En el decreto: $ 2.757 |
| 004/2026 | Impuesto judicial 2026 (comunica el Decreto 3/026) | Escala |
| 007/2026 | Control de la tasa en la Ventanilla Única (Acordadas 7224 y 8248) | No aplica |
| 084/2025 | Legalizaciones: deja de imprimir timbres físicos; fijaba solo electrónico desde el 1/1/2026, prorrogado por la 187/2025 (al 1/4/2026) y la 31/2026 (al 1/1/2027) | No aplica |
| 096/2026 | Tasa desde la Ventanilla Única, con cronograma | No aplica |

## 2. IMPO

**API JSON oficial.** Se agrega `?json=true` a cualquier URL de norma.
- Documentación: https://www.impo.com.uy/datos-abiertos/
- Esquema: http://www.impo.com.uy/resources/basesIMPO.json
- Hay antecedente de uso: un trabajo de curso de FING cargó todas las leyes de 2005–2020 recorriendo `bases/leyes/{nro}-{año}?json=true`.

Probado con `http://www.impo.com.uy/bases/constitucion/1967-1967?json=true`:

```json
{ "tipoNorma": "CONSTITUCION DE LA REPUBLICA",
  "leyenda": " Documento Actualizado ",
  "fechaPublicacion": "02/02/1967",
  "articulos": [
    { "nroArticulo": "87", "secArticulo": "",
      "titulosArticulo": " SECCION V ...<br>CAPITULO I<br> ",
      "tituloArticulo": "Artículo 87",
      "urlArticulo": "/bases/constitucion/1967-1967/87",
      "textoArticulo": "     Para sancionar impuestos se necesitará ...\r\n ",
      "notasArticulo": "<b>Ver en esta norma, artículo:</b> <a class=\"linkFicha\" href=...>185</a>.\r\n",
      "urlReferenciasArticulo": "/bases/constitucion/1967-1967/85?verreferencias=articulo" } ] }
```

**Detalles que importan:**
- **Encoding ISO-8859-1** (`Content-Type: application/json; charset=ISO-8859-1`). Hay que decodificar como latin-1, porque si no, aparecen caracteres de reemplazo.
- `textoArticulo` trae `\r\n` y sangría: normalizar.
- `notasArticulo` es HTML con links a otras normas: sirve para armar el grafo de referencias. Las normas derogadas aparecen marcadas con `ALT="Derogada/o"`.
- La norma completa es pesada: la Ley 17.738 entera son 204 KB y 152 artículos, y tardó 15 s.
- **Por artículo sí funciona** (spike 20/12): `/bases/leyes/17738-2004/71?json=true` devuelve 13 KB en 3,6 s. Ojo: el formato es **plano, sin el array `articulos`**. Claves: `tipoNorma`, `nroNorma`, `anioNorma`, `nombreNorma`, `leyenda`, `urlTodaLaNorma`, `urlVerImagen`, `fechaPromulgacion`, `fechaPublicacion` (`dd/mm/aaaa`), `RNLD`, `referenciasNorma`, `urlReferenciasTodaLaNorma`, `tituloArticulo`, `nombreArticulo`, `textoArticulo`, `notasArticulo`, `urlReferenciasAlArticulo`. El adaptador necesita dos parsers, uno por forma.
- **Norma inexistente, ley no publicada o par número–año equivocado: la misma respuesta** (spike 20/12). Status 200, `Content-Type: text/html`, `<title>Ingreso - IMPO` y el texto "Acceso no válido". Probado con `decretos/9999-2026`, `leyes/99999-2026`, `leyes/20549-2026` (la siguiente a la última publicada, la 20.548) y `leyes/20446-2026` (año equivocado). No se pueden distinguir. Regla: `Content-Type` `application/json` y cuerpo que parsea = existe; cualquier otra cosa = "sin acceso", se reintenta más tarde y nunca es un error.
- `notasArticulo` (artículo) y `referenciasNorma` (norma) traen "Redacción dada por", "Derogado por" y "Reglamentado por". `harness:norms` las lee para avisar cuando una norma citada cambia.
- Ley 10.062 (montepío, 1941): el JSON responde con texto actualizado, 70 artículos.
- Hay dos bases: `leyes` (texto actualizado) y `leyes-originales` (texto promulgado). Para los popovers se usa `leyes`.

**Trampas de IMPO, según Uruleyes** (ellos scrapean el HTML, no el `?json=true`; falta ver si el JSON se comporta igual):
- **Un 200 no prueba que la norma exista.** Los decretos inexistentes y algunas leyes históricas devuelven la página de login, con título "Ingreso - IMPO" y status 200. La existencia se lee del `<title>`. Para el JSON, hay que chequear el `Content-Type` y que el cuerpo parsee antes de usarlo.
- **Leyes todavía no publicadas** muestran "Acceso no válido". Se tratan como "sin acceso" y se reintentan más tarde, no como error.
- **Artículos derogados o sustituidos** aparecen marcados con `(*)` y una nota `TEXTO ORIGINAL:` que enlaza a una de siete bases "originales" (`leyes-originales`, `decretos-originales`, `decretos-leyes-originales`, `sentencias-tca-originales`, `leyes-especiales-originales`, `otras-normas-originales`, `resoluciones-originales`). **El link se usa tal como aparece; nunca se reconstruye a partir del número.** Es la misma regla que con los PDF del Poder Judicial.
- **Anexos y tratados** viven en documentos separados de la norma principal.
- Las páginas de leyes anteriores a ~1985 pueden no tener texto actualizado. No nos afecta, salvo la Ley 10.062 (1941) del montepío: verificarla en el spike.

**URLs que el sitio va a enlazar.** Formato `/bases/{tipo}/{nro}-{año}/{art}`. Por ejemplo `/bases/leyes/17738-2004/71`, `/bases/decretos/3-2026` y `/bases/constitucion/1967-1967/85`.

**UR por mes.** `https://www.impo.com.uy/valores`
- HTML en ISO-8859-1, con una tabla por año desde 1974 hasta hoy. Columnas: `Mes | U.R. | U.R.A. | CRA | Nº Decreto UR-CRA | Nº Decreto URA`.
- Nota de la página: "Los valores consignados corresponden al **mes de vigencia** de la U.R.". Esto es la trampa de la UR descrita en `legal-framework.md`.
- 2026 hasta hoy: junio $ 1.921,36 (Dto. 139/026), julio $ 1.922,68 (Dto. 187/026), agosto $ 1.923,44 (Dto. 195/026), setiembre $ 1.940,77 (Dto. 229/026), octubre $ 1.946,95 (Dto. 256/026), noviembre $ 1.948,97 (Dto. 299/026). Diciembre está vacío al 20/12/2026. Las celdas vacías llegan como `$` solo: no son un error.
- La página es muy larga: parsear solo la tabla del año en curso y la del anterior.

**Licencia.** Licencia de Datos Abiertos Uruguay. El Decreto 54/017 exige identificarla en el sitio que usa los datos.

## 3. Presidencia: decretos del MEF

**URL.** `https://medios.presidencia.gub.uy/legal/{YYYY}/decretos/{MM}/mef_{N}.pdf`

| PDF | Contenido |
|---|---|
| `2026/decretos/07/mef_412.pdf` | Legalizaciones 2º semestre 2026: $ 2.757 (IPC del 1/12/2025 al 31/5/2026: 2,858 %). En IMPO es el **Decreto 157/026** (`/bases/decretos/157-2026`) |
| `2026/decretos/01/mef_242.pdf` | Legalizaciones 1er semestre 2026: $ 2.680 (IPC 0,896 %) |
| `2025/decretos/07/mef_78.pdf` | Legalizaciones 2º semestre 2025: $ 2.656 (IPC 3,175 %) |
| `2026/decretos/01/mef_240.pdf` | Decreto 3/026, impuesto judicial 2026 (dato de la investigación; no reverificado) |
| `2026/decretos/08/mef_438.pdf` | UR correspondiente a junio 2026 ($ 1.922,68), coeficiente de alquileres de julio |

**Texto.** Hay capa de texto, pero con ruido de OCR en fechas y firmas: "Montevideo, 0 B J(JL. 2026". La línea del monto sale legible y con el monto en letras: "$ 2.757 (pesos uruguayos dos mil setecientos cincuenta y siete) para el período comprendido entre el 1o de julio y el 31 de diciembre de 2026". Validar número contra letras y la vigencia contra el período esperado.

**Bonus de validación.** El `RESULTANDO II` trae la variación del IPC usada. Se puede recalcular $\text{nuevo} \approx \text{anterior} \cdot (1 + \Delta IPC)$ como chequeo: por ejemplo, $2680 \cdot 1{,}02858 \approx 2756{,}6 \to 2757$.

**Descubrimiento.** El número `mef_N` no es predecible. Opciones:
- (a) Disparar desde la circular del PJ que comunica el decreto.
- **(b) Recorrer IMPO por número.** Uruleyes lo hace a diario: pide `/bases/decretos/{N}-{AÑO}` con N = 1, 2, 3… y se detiene donde empiezan las páginas de login. Para nosotros alcanza con seguir desde el último número visto del año en curso y filtrar por título ("Timbre Registro de Testamentos", "Impuesto Judicial"). Es la opción más prometedora: el decreto queda en IMPO, con texto limpio y URL estable, y el PDF de Presidencia pasa a ser la evidencia de respaldo. **Implementada el 27/12/2026** en `harness/decrees.ts` (ver `architecture.md`, "Adaptador de decretos"): legalizaciones, impuesto judicial y BPC.
- (c) Revisar el listado de normativa de gub.uy/presidencia.

Pendiente del spike: medir cuántos días tarda un decreto en aparecer en IMPO después de su PDF en Presidencia. Si tarda mucho, (a) sirve como disparador y (b) como extracción.

Primer dato (20/12/2026): el Decreto 157/026 de legalizaciones se promulgó el 8/7/2026, la circular PJ 76/2026 que lo comunica es del 17/7 y IMPO lo muestra con fecha de publicación 28/7. Son unos 20 días entre la promulgación y la publicación, así que la circular llegó antes que IMPO.

**Medición del spike 20/12** (`fechaPromulgacion` → `fechaPublicacion` del JSON):

| Decreto | Promulgación | Publicación | Días |
|---|---|---|---|
| 3/026 (impuesto judicial) | 14/01 | 21/01 | 7 |
| 157/026 (legalizaciones) | 08/07 | 28/07 | 20 |
| 200/026 | 19/08 | 28/08 | 9 |
| 240/026 | 08/10 | 20/10 | 12 |
| 260/026 | 26/10 | 16/11 | 21 |
| 280/026 | 13/11 | 20/11 | 7 |
| 290/026 | 25/11 | 02/12 | 7 |
| 295/026 | 25/11 | 15/12 | 20 |
| 300/026 | 01/12 | 07/12 | 6 |

- Entre 6 y 21 días. La circular del PJ suele llegar antes, así que (a) sirve de disparador y (b) de extracción.
- **IMPO no publica en orden:** la 295 salió después que la 300. Al 20/12 la última es la 300/026 y de la 302 a la 310 devuelven login. El recorrido no puede cortar en el primer login: hay que seguir unos 20 números más y volver a pedir los huecos en las corridas siguientes.
- `fechaPublicacion` es la fecha del Diario Oficial, no la fecha en que la página apareció en IMPO. Esa fecha solo se mide pidiendo la página todos los días.

## 4. DGI: timbres de la CJPPU

**URL.** `https://www.gub.uy/direccion-general-impositiva/datos-y-estadisticas/datos/valor-timbres`
- HTML de la plataforma gub.uy, con tablas por inciso del art. 71 y encabezado de vigencia "1º.01.2026 a 31.12.2026".
- Cita la base legal en la misma página: arts. 71 y 131 de la Ley 17.738, Decreto 67/005, art. 18 de la Ley 20.410 y art. 11 del Decreto 244/025.
- Es anual desde 2026, así que se revisa en enero.
- Contraste: la CJPPU publica "Valores de los timbres vigentes" en PDF (también en el Diario Oficial). Hay copias de años anteriores en poderjudicial.gub.uy.

**CJPPU, spike 20/12.** `https://www.cjppu.org.uy/timbres.php?t=timgr&i=4&is=2` ("Valores 2026 - 2027"): el HTML no trae montos, solo links de descarga.
- `download.php?m=timgrs&i=102`: "Valores timbres profesionales_2027.pdf", "COMPARATIVO 2027", fechado "Montevideo, diciembre de 2026". Trae columnas 1/1/2026–31/12/2026 y **1/1/2027–31/12/2027**. sha256 `5d077e9a36491402d06f18407d54b0b8c4f4ceed9504623730d863bb0ab9161e`.
- `download.php?m=timgrs&i=98`: "Valores timbres profesionales_2026.pdf", "COMPARATIVO 2026", con los dos semestres de 2025 y el anual 2026. sha256 `d00905536c9f7786439bbb81eb451034b9affd51ca4eb5be7dc537b2728a6d1b`.
- Cita la misma base legal que la DGI.
- **La CJPPU emite los timbres profesionales: es fuente oficial y tiene la última palabra sobre el precio** (Leo, 20/12/2026). Los PDF están en `harness/fixtures/cjppu/`.
- El `i` no es predecible: se lee del link de la página, nunca se construye.
- Capa de texto limpia, una fila por acto: `GRUPO | $ 2026 | $ 2027 | INCISO`.
- **Valores 2027 por grupo** (2026 → 2027):
  - 1: $ 270 → $ 290 (escritos, declaraciones juradas)
  - 2: $ 170 → $ 180
  - 3: $ 44 → $ 47
  - 4: $ 3.690 → $ 3.920
  - 5: $ 650 → $ 690
  - 6: $ 4.320 → $ 4.590
  - 7: $ 6.540 → $ 6.940
  - 8: $ 1.690 → $ 1.790
  - 9: máx. $ 16.870 → máx. $ 17.910
- La vicésima no está: depende de la BPC 2027 (sección 7).
- La CJPPU publicó antes que la DGI: al 20/12 la página de la DGI sigue en 2026. Para enero, la CJPPU dispara el cambio y la DGI confirma.

**Diario Oficial: publicación oficial de los valores CJPPU** (20/12/2026). Es la norma (`source_norm`) de cada año; el PDF de la CJPPU queda como `evidence`, porque es el único que dice qué acto paga cada monto.
- La CJPPU publica cada noviembre, en la sección Avisos, bajo "Personas públicas no estatales", un aviso "Valores a regir para el año N de los gravámenes fijos del art. 71 de la ley 17.738". Trae una tabla **por inciso, no por acto**.
  - 2026: **Nº 31.802, 24/11/2025**, pág. 122 (página 72 del PDF), `https://www.impo.com.uy/diariooficial/2025/11/24/avisos.pdf`, sha256 `9284e03ed7011184426cbc3cf5501e89f44e597a9b1b6ebff197653094b738fa`.
  - 2027: **Nº 32.045, 20/11/2026**, pág. 211 (página 69 del PDF), `https://www.impo.com.uy/diariooficial/2026/11/20/avisos.pdf`, sha256 `b0a66953b017184ceb39ad4eb89c10f29b9dd12fcafba5b577de39c68754b994`.
  - Los montos coinciden con los PDF de la CJPPU. El PDF de 2027 lo dice ("Publicado en Diario Oficial N° 32045"); el de 2026 no.
- **Formato de IMPO:** la página `/diariooficial/AAAA/MM/DD` es un visor. Los PDF son `/diariooficial/AAAA/MM/DD/{indice,documentos,avisos}.pdf`, con capa de texto, y `pdftotext` sin `-layout` sirve para buscar. **El índice no lista los avisos por organismo**: hay que buscar en `avisos.pdf`. `robots.txt` bloquea algunos `avisos.pdf` puntuales: se saltean.
- **Los `avisos.pdf` no se commitean:** están llenos de datos personales (sucesiones, divorcios, nombres). Solo URL, página, extracto y hash, como con las fuentes privadas.
- **"Mín. Inc. A"**: el aviso trae un mínimo del inciso A ($ 43 en 2026 y $ 46 en 2027) que no está en el PDF de la CJPPU, y no dice a qué se aplica. No se cargó. Pregunta abierta para la CJPPU.
- Para el harness: recorrer los `avisos.pdf` de noviembre buscando "PROFESIONALES UNIVERSITARIOS" + "gravámenes fijos". En 2025 y 2026 salió entre el 20 y el 24 de noviembre.

**Exoneraciones vistas al pasar (verificar en la fase 1):**
- Ley 18.078, art. 1: exonera "de toda clase de timbres judiciales y profesionales" a cierto grupo que el extracto no deja ver. Leer el artículo completo en IMPO.
- Circular PJ 60/07: las actuaciones de profesionales que representan al INAU están exoneradas del timbre profesional y de la vicésima.

## 5. Caja Notarial

**URL.** `https://www.cajanotarial.org.uy/innovaportal/v/1064/1/innova.front/actualizacion_semestral_del_arancel.html`, CMS innovaportal.

**Spike 20/12: la página está detrás de login.**
- Responde 200 con 352 bytes: un `window.location.replace` a `https://www.cajanotarial.org.uy:9443/innovasafe/Login?return=...`. Pasa lo mismo con un User-Agent de navegador, así que no es un bloqueo de bots: es contenido solo para afiliados.
- El sitio cambió de plantilla (`innova.front` → `caja2026`). La URL nueva, `/innovaportal/v/1064/1/caja2026/actualizacion_semestral_del_arancel.html`, también pide login.
- No hay `robots.txt` (404).
- Lo público y relacionado: `/innovaportal/file/3523/5/arancel_notarial_oficial_actualizado_a_octubre_de_2025.pdf`, el Arancel Oficial en UR (art. 27 Fondo Gremial; sha256 `880da854bf8c633169b19bd6ce1f12e781331c5a52b6807276fa602d7150142e`), y las "Preguntas frecuentes sobre arancel" (`/innovaportal/v/5070/1/caja2026/...`). Ninguno trae el montepío del semestre en pesos.
- El arancel lo sanciona la AEU, así que se trata como fuente gremial: solo valor, URL, fecha y hash, no el PDF.
- **No hace falta la Caja para los timbres notariales:** la AEU los publica abiertos (sección 6). El camino es la tabla de la AEU contrastada con el cálculo propio sobre la UR de IMPO.

**Lo que se sabe por la investigación:**
- El 2º semestre usa la UR vigente en junio ($ 1.921,36) y el 1er semestre la vigente en diciembre ($ 1.841,56 en 2026).
- Montepío del 2º semestre 2026: 0,5 UR $ 183, 1 UR $ 365, 2 UR $ 730, 6 UR $ 2.191 y 12 UR $ 4.381.
- **El de 6 UR (resuelto el 25/12/2026):** la tabla pública de la Caja ("Datos para la aportación") dice $ 2.191, porque primero redondea el honorario hacia arriba ($ 11.529) y después aplica el 19 %. Los montos de 0,5, 1, 2, 6 y 12 UR del 2º semestre quedaron `sourced` con esa tabla.

**Plan B si la página bloquea:** cálculo propio, $M = \mathrm{round}(0{,}19 \cdot n_{UR} \cdot UR_{\text{vig}})$, con estado `unconfirmed`, más contraste con la AEU.

## 6. AEU (Asociación de Escribanos del Uruguay), fuente secundaria

**URL.** `https://www.aeu.org.uy/Herramientas/Valores-de-los-timbres-uc1012`. Spike 20/12: responde 200, 34 KB, **sin `<table>`**. Los valores vienen como texto, "Tasa judicial: $ 742." o "Certificados comunes: $ 1.265.", agrupados bajo títulos ("Timbres registrales", "Timbres judiciales", "Timbres profesionales"). Se parsea por etiqueta y monto.

**En el repo público** no se guarda el HTML de la AEU: solo valor, URL, fecha de captura y hash, porque es una fuente privada (ver la sección 6.9 del brief, "Repository").

**Uso:**
- Contraste general.
- Única fuente actual para las tasas registrales ($ 1.265 / $ 2.530 / $ 422 / $ 3.812).
- **Timbres notariales (montepío), spike 20/12.** La página trae una sección "Timbres notariales": 12 UR $ 4.381, 6 UR $ 2.191, **3 UR $ 1.095** (no estaba en nuestros docs), 2 UR $ 730, 1 UR $ 365 y 0,5 UR $ 183.
  - Contraste con $M = \mathrm{round}(0{,}19 \cdot n_{UR} \cdot UR_{\text{vig}})$, con la UR de junio 2026 ($ 1.921,36): coinciden 5 de 6.
  - El de 6 UR da 2.190,35 → $ 2.190, pero la AEU dice $ 2.191.
  - Hipótesis sin confirmar: lo sacan de la mitad del de 12 UR (4.381 / 2 = 2.190,5 → 2.191). Queda para preguntar a la AEU o a la Caja.
  - Estado: `unconfirmed` mientras la única fuente sea la AEU (sección 6.9 del brief), aunque el cálculo coincida.
- Tasa judicial de setiembre–diciembre 2026: la AEU decía $ 742, y la circular 088/2026 lo confirmó (spike 20/12).

## 7. BPS: BPC

**URL.** `https://www.bps.gub.uy/bps/valores.jsp?contentid=5478`, el link que ya tiene la planilla. Lo necesita la vicésima mínima ($5\% \cdot 3 \cdot BPC$).

**Trampa: el BPS manda gzip aunque no se lo pidan.** Sin `--compressed`, `curl` guarda 22 KB comprimidos que parecen un HTML vacío. Descomprimido son 104 KB, `<title>Valores actuales - BPS`, renderizado en el servidor, con una `<table class="tablasimple">`. `fetch` de Node descomprime solo. Los hashes se calculan siempre sobre el texto decodificado, nunca sobre los bytes crudos.

**Valores actuales** (spike 20/12):
- Columnas `Noviembre | Diciembre`, **sin año**.
- Montos `$ 1.234,56` en `td.celda-numero`, con notas `<sup>(n)</sup>`. Una celda vacía significa pendiente, no error.
- BPC: $ 6.864,00. Además trae BFC, SMN, UR, UI, cuota mutual, topes y otros.
- **No cita decretos**: para la norma es fuente secundaria.
- La UR de diciembre figura en $ 1.951,01, mientras IMPO `/valores` tiene diciembre vacío. Puede ser la UR "correspondiente" y no la vigente (la trampa de la UR). **La UR no se toma del BPS.**

**Histórico por variable.**
- `POST https://www.bps.gub.uy/bps/uy.gub.bps.valores.ProcesoValores`, `x-www-form-urlencoded`, cuerpo `cmdaction=getValoresHistoricos&id=<N>&anio=<YYYY|0=todos>&incluirsuspendidos=0`.
- Devuelve un fragmento HTML con una tabla `Vigencia | Valor`.
- ids estables: BPC 20, UR 9, UI 31, SMN 21, BFC 29.
- BPC, `anio=0`: 23 filas, de "Enero/2026 $ 6.864,00" hasta 2005. La primera fila es la última.
- El prototipo lo pidió con `Referer`; sin `Referer` no se probó.

**Norma: Decreto 11/026** (`/bases/decretos/11-2026`), "Fijación del valor de la BPC. Enero 2026". Promulgado el 20/1/2026, publicado el 29/1/2026.
- Art. 1: "a partir del 1° de enero de 2026, en $ 6.864".
- Lo dicta la Ley 17.856, art. 2. El anterior fue el Decreto 5/025, con $ 6.576.
- Verificado en IMPO el 20/12/2026. La vigencia sale del decreto: desde el 1/1, hasta el próximo decreto anual.

**Diseño propuesto para el harness:**
1. Mensual (el día 2): tabla actual del BPS. Las filas se identifican por nombre normalizado, nunca por posición. Los montos se pasan a decimal, nunca a float.
2. Cada 15 días (ver "Convenciones de red"): recorrido de decretos en IMPO buscando "BASE DE PRESTACIONES Y CONTRIBUCIONES" en `nombreNorma`, y regex del art. 1.
3. Validaciones:
   - Monto del decreto = BPS actual = primera fila del histórico.
   - Mes de inicio del decreto = mes del histórico.
   - Monto nuevo mayor que el anterior.
   - El decreto anterior y su monto, citados en el CONSIDERANDO, coinciden con `data/`.
4. Estados:
   - Solo BPS, sin decreto en IMPO: PR con estado `proposed` (D-022).
   - Decreto y validaciones OK: `sourced`.
   - La vigencia siempre sale del decreto.
5. Detección de cambio: el par (período más reciente, monto), no el hash de la página, porque las columnas de meses corren todos los meses.
6. Si cambia la estructura (encabezado o nombre de fila), falla fuerte, sin plan B posicional.

Prototipo (Python, solo para el spike, fuera del repo): extrajo las 18 filas, el histórico y el decreto, y los tres chequeos dieron OK.

**DGI (sección 4), spike 20/12:** responde 200, 45 KB, 3 `<table>`, con el encabezado "1º.01.2026 a 31.12.2026" en cada una. Se puede parsear directamente.

## 8. Referencia: Uruleyes (proyecto hermano, no es fuente)

**Qué es.** https://github.com/nievasdev/uruleyes, backend de https://uruleyes.com. Buscador de leyes, decretos, artículos y jurisprudencia uruguaya, con scrapers diarios del Parlamento, IMPO y la Base de Jurisprudencia Nacional (BJN). Node/TypeScript y Postgres con pgvector, AGPL-3.0-only, un solo mantenedor (nievasdev), activo desde julio de 2026. Revisado el 11/12/2026.

**Qué no cubre.** Ni timbres, ni la Ley 17.738, ni circulares del Poder Judicial, ni PDF de Presidencia, ni DGI, ni Caja Notarial. No compite con este proyecto: ellos buscan texto legal; nosotros fijamos montos vigentes y su base.

**Qué nos sirve:**
- Las trampas de IMPO de la sección 2 y el recorrido de decretos de la sección 3.
- Las convenciones de red de abajo.
- Su script de Postgres descartable, `scripts/con-pg-efimero.sh` (`initdb` + `pg_ctl` en un directorio temporal, limpieza con `trap EXIT`, sin Docker). Ver D-003.
- **Jurisprudencia.** Su tabla `sentencias_citas` vincula cada fallo de la BJN con la ley y el artículo citados, y su API tiene un endpoint de fallos que citan una norma. Sirve para nuestro pendiente de jurisprudencia sobre el art. 71 de la Ley 17.738 y, a futuro, para un link "ver jurisprudencia" en el popover.

**Por qué no es dependencia del sitio.** Su API restringe CORS al origen de su frontend, puede exigir un secreto de cliente y limita a 30 búsquedas por minuto por IP. Además es un tercero que redistribuye fuentes oficiales: según la jerarquía de fuentes (sección 6.9 del brief), no reemplaza a IMPO. La relación propuesta está en D-017.

## 9. Bocchi (agencia oficial de timbres), fuente privada e histórica

**Qué es.** Agencia Bocchi (https://agbocchi.com.uy), papelería y agencia oficial de timbres en Gaboto 1481, Montevideo. Abogados y escribanos usan su hoja de mostrador como estándar. El sitio tiene unos 15 años (© 2011-2027). Su página "Datos de interés" (`/Informacion/Datos`) no tiene montos, solo "No disponible" y enlaces a PDF. Revisado el 1/1/2027.

**Cómo se usa.** Igual que la tabla histórica de la CJPPU (`harness/fixtures/cjppu/valores-timbres-profesionales-historicos.pdf`): para fechar un valor viejo, contrastar uno actual y ver qué actos llevan qué timbres. Nunca es fuente de un monto vigente. Es privada, así que queda por debajo de las fuentes oficiales y de la AEU (sección 6.9 del brief), y en el repo se guardan solo el valor, la URL, la fecha y el hash, nunca el PDF.

**Documentos.** Bajados el 1/1/2027. "Fecha" es la de creación del PDF.

| Documento | Fecha | Qué tiene | sha256 (inicio) |
|---|---|---|---|
| `/Content/docs/2026-Arancel.pdf` | 4/6/2026 | Hoja de mostrador del 1.er semestre 2026 | `9404f41f9466` |
| `/Content/docs/2026-Arancel2.pdf` | 3/9/2026 | Hoja del 2.º semestre 2026 (UR $ 1.921,36): actos notariales con UR, honorarios y montepío; registrales, profesionales y judiciales | `6563bde19e51` |
| `/Content/docs/Judiciales.pdf` | 26/1/2026 | Escala del impuesto judicial 2026 | `0dc2862610f4` |
| `/Content/docs/Fondo Gremial.pdf` | 26/1/2026 | Escala del Fondo Gremial desde el 1/1/2026 (UR $ 1.841,56) y la misma escala judicial | `08f87871c6ae` |
| `/Content/docs/Actos gravados en lo civil.pdf` | 7/9/2012 | Qué timbres lleva cada proceso civil | `fd92eee24e39` |
| `/Content/docs/Actos gravados en paz.pdf` | 7/9/2012 | Ídem, Juzgados de Paz | `228d569a9c64` |
| `/Content/docs/Actos gravados en familia.pdf` | 7/9/2012 | Ídem, familia | `a99ec29b0ce9` |
| `/Content/docs/Conciliacion.pdf` | 7/9/2012 | Ídem, conciliación | `313459802d92` |
| `/Content/docs/Concursos.pdf` | 7/9/2012 | Ídem, concursos | `4119b5510f77` |
| `/Content/docs/Contencioso administrativo.pdf` | 7/9/2012 | Ídem, contencioso administrativo | `65b36807ad45` |
| `/Content/docs/Laboral.pdf` | 7/11/2012 | Ídem, laboral (casi todo "Exonerado") | `c0bfe5b6b902` |
| `/Content/pdf/notary.pdf` | 5/12/2013 | Arancel notarial de 2013, 11 páginas | `028f78b8f00f` |

La página `/Informacion/HistoricoAranceles` enlaza las hojas de cada semestre desde 2019.

**Los PDF de 2012.** Son el único lugar donde aparece, proceso por proceso, qué lleva tasa, impuesto judicial y timbre profesional. Tienen 15 años: cada trámite que sale de ahí se verifica contra la Ley 16.134 (arts. 88, 92 y 93) antes de cargarlo. Los que faltan en `data/` quedaron como issues, del [#29](https://github.com/leomenini/Timbres-uy/issues/29) al [#35](https://github.com/leomenini/Timbres-uy/issues/35). Algunos dicen "Palacio" junto a la tasa en contencioso; no sabemos qué gravamen es.

**Contraste con nuestros datos, 2.º semestre 2026:**
- Impuesto judicial 2026: idéntico al Decreto 3/026, tramo por tramo.
- Tasa judicial $ 742, paz $ 130, letrado de familia $ 789, timbre profesional $ 270 y $ 44, vicésima $ 1.030: iguales.
- Montepío: igual en 0,5, 2, 4 y 12 UR. Difiere en $ 1 en tres casos. Quedan los valores de la jerarquía de fuentes, con Bocchi anotado en `evidence.also` de cada fila de `data/amounts/notarial-montepio.yaml`:

| UR | Nuestro valor | Fuente | Bocchi | 19 % × UR |
|---|---|---|---|---|
| 1 | $ 365 | Caja Notarial (`sourced`) | $ 366 | 365,06 |
| 3 | $ 1.095 | AEU (`unconfirmed`) | $ 1.096 | 1.095,18 |
| 6 | $ 2.191 | Caja Notarial (`sourced`) | $ 2.190 | 2.190,35 |

Ni la Caja ni Bocchi redondean siempre igual: la Caja sube el de 6 UR y no el de 1 UR, y Bocchi hace lo contrario. Observación de Leo (1/1/2027): al cobrar un arancel, los escribanos redondean hacia arriba. Es una hipótesis para el issue #13, no una regla cargada.

- Registrales: cada fila trae dos montos (por ejemplo "Tasa única $ 968 / $ 1.265"). Los segundos coinciden con los seis `registry-*` que tenemos como `unconfirmed`. Al extraer el texto se pierde a qué corresponde el primero, y la hoja aclara que "los valores entre paréntesis están sujetos a cambios".

## Prueba en vivo del 27/12/2026

Pedidos reales, comparados con el sha256 de `manifest.tsv` (capturas del 20/12):
- **IMPO devuelve los mismos bytes:** los JSON de los decretos 299/026, 3/026 y 157/026 y de la Ley 17.738, art. 71, y la página `/valores` tienen el mismo hash a los 7 días. El hash de una fixture de IMPO sirve como evidencia.
- **Los encabezados no cambian la respuesta:** con `Accept: text/html`, `Accept-Encoding: identity`, sin User-Agent o por `http://`, IMPO devuelve el mismo JSON. `HEAD` devuelve el `Content-Type` sin cuerpo.
- **`?json=TRUE` en mayúsculas devuelve el visor HTML**, no el JSON. `harness:fixture` lo normaliza.
- **Los PDF del Poder Judicial y de la CJPPU** tienen el mismo hash.
- **La página de la DGI cambió de hash sin cambiar los valores:** solo cambian los links a CSS optimizados de gub.uy. Para detectar cambios en páginas de gub.uy hay que comparar los valores extraídos, nunca el hash de la página.

## Convenciones de red

Adoptadas de la experiencia de Uruleyes con fuentes estatales uruguayas; se confirman fuente por fuente en el spike.

- **User-Agent descriptivo** con nombre del proyecto y URL de contacto, por ejemplo `TimbresUY/0.1 (+https://github.com/<repo>)`. **Nunca debe contener `bot`:** según Uruleyes, un firewall estatal cortaba la conexión HTTP/2 a cualquier User-Agent con esa palabra.
- **Rechazos de clientes que no son navegador.** Según Uruleyes, desde octubre de 2026 el Parlamento devuelve 403 a cualquier User-Agent que no sea de navegador, y ellos pasaron a usar uno de navegador. No consultamos el Parlamento, pero si otra fuente hace lo mismo, se documenta acá y se decide en un issue; no se cambia el User-Agent en silencio.
- **Timeout** de 30 s por request, con `AbortController`. `harness:norms` le da 120 s a una ley entera: las más largas (16.170, 15.809, 16.736, 17.296) pasaban los 30 s.
- **Reintentos:** hasta 3 con espera exponencial para errores de red, 5xx y 429. Un 4xx no se reintenta.
- **Ritmo:** como máximo 1 request por segundo por fuente, y respeto de `robots.txt`. Spike 20/12: el de IMPO solo bloquea `/bases/avisos/...`, algunos PDF del Diario Oficial y carpetas de assets; `/bases/leyes`, `/bases/decretos` y `/valores` están permitidos. La Caja Notarial no tiene `robots.txt`.
- **Tiempos de IMPO:** de 3 a 4 s por artículo en JSON y unos 15 s por una ley entera. El timeout de 30 s alcanza, pero no sobra.
- **Charset:** decodificar según el charset declarado. IMPO y la BJN usan ISO-8859-1.
- **Recorrido de IMPO: cada 15 días**, también en enero (Leo, 20/12/2026). Los decretos salen de a pocos y tardan de 6 a 21 días en publicarse, así que pedirlos todos los días no adelanta nada. Las ventanas diarias del resumen de abajo valen para las otras fuentes (circulares del PJ, CJPPU, DGI); el disparador temprano es la circular, no IMPO.
- **Compresión:** aceptar y descomprimir gzip siempre. El BPS lo manda aunque no se pida (sección 7).
- **Validar el contenido, no solo el status** (sección 2): título, `Content-Type` y que el cuerpo parsee.

## Resumen de la estrategia por gravamen

| Gravamen | Cómo detectar | De dónde extraer | Cómo validar | Revisar |
|---|---|---|---|---|
| Tasa judicial | Listado de circulares, título "Tasa Judicial – cuatrimestre" | Bajada del nodo o PDF | Número vs letras; variación según IPC; AEU | Semanal; diario del 25 al 10 en ene, may y set |
| Impuesto judicial | Recorrido de decretos en IMPO (`harness/decrees.ts`) o circular "Impuesto Judicial" de enero | Decreto en IMPO (JSON) o PDF de Presidencia | Tramos crecientes; variación según IPC | Días 1 y 16 (recorrido de IMPO) |
| Legalizaciones | Recorrido de decretos en IMPO (`harness/decrees.ts`) o circular "Timbre Registro de Testamento" de ene y jul | Decreto en IMPO o PDF de Presidencia | Número vs letras; recalcular con el IPC del RESULTANDO | Días 1 y 16 (recorrido de IMPO) |
| Timbres CJPPU | Cambio en los valores de la página de DGI (no en su hash: cambia solo) | Tablas HTML | Variación según IMS; contraste con el PDF de la CJPPU | Diario del 1 al 31 de enero |
| UR | Fila nueva en IMPO /valores | Tabla HTML | Monotonía aproximada; decreto enlazado | Mensual |
| Montepío y Fondo Gremial | Página de la Caja Notarial (pendiente) o UR nueva de junio/diciembre | Página de la Caja o cálculo | Cálculo propio vs tabla | Diario del 1 al 31 de ene y jul |
| Tasas registrales | Cambio de hash de la página de la AEU | Tabla de la AEU | Solo `unconfirmed` hasta tener fuente oficial | Mensual |
