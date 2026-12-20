# Fuentes: formato real y estrategia de extracción

Pruebas hechas el 7/10/2026 en la fase 0. Cada sección dice qué se probó y qué quedó por probar en Claude Code con `curl` directo.

Actualizado el 11/12/2026 con lo que documenta el proyecto Uruleyes (sección 8), que scrapea IMPO y el Parlamento a diario. Esos datos están marcados **"según Uruleyes"**: son observaciones de otro proyecto, no pruebas nuestras, y se confirman en el spike.

| Fuente | Qué aporta | Formato | Estado de la prueba |
|---|---|---|---|
| Poder Judicial: circulares | Tasa judicial, avisos de IJ y legalizaciones, normas de pago | Drupal 10, HTML + PDF con capa de texto | Probado |
| IMPO: normas | Texto de leyes, decretos y Constitución por artículo | JSON oficial (`?json=true`), ISO-8859-1 | Probado |
| IMPO: UR | UR mensual con su decreto | HTML, tabla por año | Probado |
| Presidencia: decretos del MEF | Legalizaciones (semestral) e impuesto judicial (anual) | PDF con OCR ruidoso | Probado por extracto |
| DGI: timbres CJPPU | Timbres profesionales (anual) | HTML de gub.uy con tablas | Probado por extracto |
| Caja Notarial | Montepío y Fondo Gremial (semestral) | innovaportal, HTML | **No accesible desde mi entorno** |
| AEU | Contraste: tasa, registrales, montepío | HTML | No probado |
| BPS | BPC (base de la vicésima mínima) | HTML | No probado |

## 1. Poder Judicial: circulares

**Listado.** `https://www.poderjudicial.gub.uy/circulares`
- Drupal 10, tabla de dos columnas: `Año | título enlazado`. 20 filas por página y paginación con `?page=N`; al 7/10/2026 eran unas 4.238 circulares en 212 páginas.
- Orden aproximado por número descendente, pero no estricto (108/2026 aparece debajo de 105/2026). No hay que asumir orden: hay que leer el número del título.
- Formato del título: `NNN/YYYY - Asunto`. Al 7/10/2026 la última publicada era la 114/2026.
- Filtros expuestos "Tema o Número" y "Año": falta descubrir los nombres de los parámetros GET.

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

- Clasificar por la línea `REF:`. Validar que el monto en números coincida con el monto en letras.
- Guardar el **CVE** como evidencia: permite verificar la autenticidad en `validaciones.poderjudicial.gub.uy`.

**Trampas.**
- Las circulares de Testamentos y Legalizaciones (por ejemplo, la 76/2026) **no traen el monto en el texto**: solo comunican el decreto, que viene adjunto como imagen escaneada. El monto se saca del PDF de Presidencia (sección 3).
- **Al 20/12/2026 sigue sin aparecer la circular de tasa judicial de setiembre–diciembre 2026.** La 96/2026 trata del cobro por la Ventanilla Única (Resolución DGSA 1379/2026, del 31/8/2026), no del monto. El harness tiene que tolerar una circular faltante: abrir un issue, dejar el valor en `unconfirmed` y contrastar con la AEU.
- **El período que dice una circular puede estar mal.** La circular 4/2026 comunica el Decreto 3/026 "para el período comprendido entre el 1º de enero y el 30 de junio de 2026", pero el propio decreto dice que el art. 95 de la Ley 16.134 manda actualizar el impuesto judicial **una vez por año, con vigencia al 1º de enero** (RESULTANDO I, leído en IMPO el 20/12/2026). La vigencia se toma siempre de la ley o del decreto, nunca del texto de la circular. Si difieren, el harness lo anota en la evidencia del PR.

**Fixtures conocidos.**

| Circular | Contenido | Monto |
|---|---|---|
| 062/2025 | Tasa mayo–agosto 2025 | $ 712 |
| 118/2025 | Tasa setiembre–diciembre 2025 ("se mantiene") | $ 712 |
| 001/2026 | Tasa enero–abril 2026 | Sin leer; Baygarde informa $ 718 |
| 047/2026 | Tasa mayo–agosto 2026 | $ 730 |
| 003/2026 | Legalizaciones, 1er semestre 2026 (comunica el Decreto 4/026) | En el decreto: $ 2.680 |
| 076/2026 | Legalizaciones, 2º semestre 2026 (comunica el decreto del 8/7/2026) | En el decreto: $ 2.757 |
| 004/2026 | Impuesto judicial 2026 (comunica el Decreto 3/026) | Escala |
| 007/2026 | Control de la tasa en la Ventanilla Única (Acordadas 7224 y 8248) | No aplica |
| 084/2025 | Legalizaciones: solo pago electrónico desde el 1/1/2026 | No aplica |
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
- La norma completa es pesada: la Constitución entera son cientos de KB. **Probar en el spike si `/bases/leyes/17738-2004/71?json=true` devuelve solo el artículo**; si no, cachear la norma completa una vez y cortar localmente.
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
- 2026 hasta hoy: junio $ 1.921,36 (Dto. 139/026), julio $ 1.922,68 (Dto. 187/026), agosto $ 1.923,44 (Dto. 195/026), setiembre $ 1.940,77 (Dto. 229/026).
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
- **(b) Recorrer IMPO por número.** Uruleyes lo hace a diario: pide `/bases/decretos/{N}-{AÑO}` con N = 1, 2, 3… y se detiene donde empiezan las páginas de login. Para nosotros alcanza con seguir desde el último número visto del año en curso y filtrar por título ("Timbre Registro de Testamentos", "Impuesto Judicial"). Es la opción más prometedora: el decreto queda en IMPO, con texto limpio y URL estable, y el PDF de Presidencia pasa a ser la evidencia de respaldo.
- (c) Revisar el listado de normativa de gub.uy/presidencia.

Pendiente del spike: medir cuántos días tarda un decreto en aparecer en IMPO después de su PDF en Presidencia. Si tarda mucho, (a) sirve como disparador y (b) como extracción.

Primer dato (20/12/2026): el Decreto 157/026 de legalizaciones se promulgó el 8/7/2026, la circular PJ 76/2026 que lo comunica es del 17/7 y IMPO lo muestra con fecha de publicación 28/7. Son unos 20 días entre la promulgación y la publicación, así que la circular llegó antes que IMPO. Falta ver cuándo apareció efectivamente la página en IMPO.

## 4. DGI: timbres de la CJPPU

**URL.** `https://www.gub.uy/direccion-general-impositiva/datos-y-estadisticas/datos/valor-timbres`
- HTML de la plataforma gub.uy, con tablas por inciso del art. 71 y encabezado de vigencia "1º.01.2026 a 31.12.2026".
- Cita la base legal en la misma página: arts. 71 y 131 de la Ley 17.738, Decreto 67/005, art. 18 de la Ley 20.410 y art. 11 del Decreto 244/025.
- Es anual desde 2026, así que se revisa en enero.
- Contraste: la CJPPU publica "Valores de los timbres vigentes" en PDF (también en el Diario Oficial). Hay copias de años anteriores en poderjudicial.gub.uy.

**Exoneraciones vistas al pasar (verificar en la fase 1):**
- Ley 18.078, art. 1: exonera "de toda clase de timbres judiciales y profesionales" a cierto grupo que el extracto no deja ver. Leer el artículo completo en IMPO.
- Circular PJ 60/07: las actuaciones de profesionales que representan al INAU están exoneradas del timbre profesional y de la vicésima.

## 5. Caja Notarial

**URL.** `https://www.cajanotarial.org.uy/innovaportal/v/1064/1/innova.front/actualizacion_semestral_del_arancel.html`, CMS innovaportal.

**No pude acceder:** el buscador no la indexa y la herramienta no deja bajar URLs que no aparecieron en una búsqueda. **Primera tarea del spike:** `curl -A "<UA con contacto>" <url>`, para ver si responde, si bloquea bots y qué estructura tiene la tabla.

**Lo que se sabe por la investigación:**
- El 2º semestre usa la UR vigente en junio ($ 1.921,36) y el 1er semestre la vigente en diciembre ($ 1.841,56 en 2026).
- Montepío del 2º semestre 2026: 0,5 UR $ 183, 1 UR $ 365, 2 UR $ 730, 6 UR $ 2.191 y 12 UR $ 4.381.
- **Revisar el de 6 UR:** con $ 1.921,36 da $ 2.190,35, así que hay que confirmar si la tabla dice 2.190 o 2.191 y por qué.

**Plan B si la página bloquea:** cálculo propio, $M = \mathrm{round}(0{,}19 \cdot n_{UR} \cdot UR_{\text{vig}})$, con estado `unconfirmed`, más contraste con la AEU.

## 6. AEU (Asociación de Escribanos del Uruguay), fuente secundaria

**URL.** `https://www.aeu.org.uy/Herramientas/Valores-de-los-timbres-uc1012`. No se probó el HTML en esta fase.

**En el repo público** no se guarda el HTML de la AEU: solo valor, URL, fecha de captura y hash, porque es una fuente privada (ver la sección 6.9 del brief, "Repository").

**Uso:**
- Contraste general.
- Única fuente actual para las tasas registrales ($ 1.265 / $ 2.530 / $ 422 / $ 3.812).
- Única fuente para la tasa judicial de setiembre–diciembre 2026 ($ 742). El valor cambió de $ 730 a $ 742, lo que encaja con el cambio de cuatrimestre.

## 7. BPS: BPC

**URL.** `https://www.bps.gub.uy/bps/valores.jsp?contentid=5478`, el link que ya tiene la planilla. No probado. Lo necesita la vicésima mínima ($5\% \cdot 3 \cdot BPC$).

## 8. Referencia: Uruleyes (proyecto hermano, no es fuente)

**Qué es.** https://github.com/nievasdev/uruleyes, backend de https://uruleyes.com. Buscador de leyes, decretos, artículos y jurisprudencia uruguaya, con scrapers diarios del Parlamento, IMPO y la Base de Jurisprudencia Nacional (BJN). Node/TypeScript y Postgres con pgvector, AGPL-3.0-only, un solo mantenedor (nievasdev), activo desde julio de 2026. Revisado el 11/12/2026.

**Qué no cubre.** Ni timbres, ni la Ley 17.738, ni circulares del Poder Judicial, ni PDF de Presidencia, ni DGI, ni Caja Notarial. No compite con este proyecto: ellos buscan texto legal; nosotros fijamos montos vigentes y su base.

**Qué nos sirve:**
- Las trampas de IMPO de la sección 2 y el recorrido de decretos de la sección 3.
- Las convenciones de red de abajo.
- Su script de Postgres descartable, `scripts/con-pg-efimero.sh` (`initdb` + `pg_ctl` en un directorio temporal, limpieza con `trap EXIT`, sin Docker). Ver D-003.
- **Jurisprudencia.** Su tabla `sentencias_citas` vincula cada fallo de la BJN con la ley y el artículo citados, y su API tiene un endpoint de fallos que citan una norma. Sirve para nuestro pendiente de jurisprudencia sobre el art. 71 de la Ley 17.738 y, a futuro, para un link "ver jurisprudencia" en el popover.

**Por qué no es dependencia del sitio.** Su API restringe CORS al origen de su frontend, puede exigir un secreto de cliente y limita a 30 búsquedas por minuto por IP. Además es un tercero que redistribuye fuentes oficiales: según la jerarquía de fuentes (sección 6.9 del brief), no reemplaza a IMPO. La relación propuesta está en D-017.

## Convenciones de red

Adoptadas de la experiencia de Uruleyes con fuentes estatales uruguayas; se confirman fuente por fuente en el spike.

- **User-Agent descriptivo** con nombre del proyecto y URL de contacto, por ejemplo `TimbresUY/0.1 (+https://github.com/<repo>)`. **Nunca debe contener `bot`:** según Uruleyes, un firewall estatal cortaba la conexión HTTP/2 a cualquier User-Agent con esa palabra.
- **Rechazos de clientes que no son navegador.** Según Uruleyes, desde octubre de 2026 el Parlamento devuelve 403 a cualquier User-Agent que no sea de navegador, y ellos pasaron a usar uno de navegador. No consultamos el Parlamento, pero si otra fuente hace lo mismo, se documenta acá y se decide en un issue; no se cambia el User-Agent en silencio.
- **Timeout** de 30 s por request, con `AbortController`.
- **Reintentos:** hasta 3 con espera exponencial para errores de red, 5xx y 429. Un 4xx no se reintenta.
- **Ritmo:** como máximo 1 request por segundo por fuente, y respeto de `robots.txt`.
- **Charset:** decodificar según el charset declarado. IMPO y la BJN usan ISO-8859-1.
- **Validar el contenido, no solo el status** (sección 2): título, `Content-Type` y que el cuerpo parsee.

## Resumen de la estrategia por gravamen

| Gravamen | Cómo detectar | De dónde extraer | Cómo validar | Revisar |
|---|---|---|---|---|
| Tasa judicial | Listado de circulares, título "Tasa Judicial – cuatrimestre" | Bajada del nodo o PDF | Número vs letras; variación según IPC; AEU | Semanal; diario del 25 al 10 en ene, may y set |
| Impuesto judicial | Recorrido de decretos en IMPO o circular "Impuesto Judicial" de enero | Decreto en IMPO (JSON) o PDF de Presidencia | Tramos crecientes; variación según IPC | Diario del 1 al 31 de enero |
| Legalizaciones | Recorrido de decretos en IMPO o circular "Timbre Registro de Testamento" de ene y jul | Decreto en IMPO o PDF de Presidencia | Número vs letras; recalcular con el IPC del RESULTANDO | Diario del 1 al 31 de ene y jul |
| Timbres CJPPU | Cambio de hash de la página de DGI | Tablas HTML | Variación según IMS; contraste con el PDF de la CJPPU | Diario del 1 al 31 de enero |
| UR | Fila nueva en IMPO /valores | Tabla HTML | Monotonía aproximada; decreto enlazado | Mensual |
| Montepío y Fondo Gremial | Página de la Caja Notarial (pendiente) o UR nueva de junio/diciembre | Página de la Caja o cálculo | Cálculo propio vs tabla | Diario del 1 al 31 de ene y jul |
| Tasas registrales | Cambio de hash de la página de la AEU | Tabla de la AEU | Solo `unconfirmed` hasta tener fuente oficial | Mensual |
