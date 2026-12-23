# Stitch: 6 variantes comparables

Pegá el bloque común una vez y después pedí cada variante con su línea. Las 6 comparten datos, estilo y pantallas; solo cambian dos ejes, así se pueden comparar.

## Bloque común

Diseñá un sitio de consulta pública: "Timbres UY". Muestra cuánto cuesta hoy cada timbre o tasa uruguaya de un trámite y qué norma lo respalda. No es un sitio oficial ni de un comercio: sin logos de marca, sin carrito, sin calculadora de totales. Español rioplatense.

Reglas de diseño (iguales en todas las variantes):
- Sobrio: fondo claro, grises neutros, **un solo color de acento** (azul petróleo #1F5F7A). Sin degradés, sombras grandes, ilustraciones ni animaciones. Tablas densas.
- Hecho con tablas HTML y CSS común. Nada que necesite JavaScript pesado.
- Montos: alineados a la derecha, cifras de ancho fijo (`tabular-nums`), 18 px o más; en el mostrador se leen a un brazo de distancia. Formato `$ 1.460`.
- Cada monto muestra su vigencia abajo, en chico: `01/09/2026 – 31/12/2026`.
- Estado de cada monto con **ícono + palabra**, nunca solo color:
  - ✓ Verificado (check)
  - ? A confirmar (signo de pregunta en círculo punteado)
  - ◷ Pendiente (reloj), con "último valor conocido" y hasta cuándo valió.
- La norma se abre con **un toque** sobre el monto (no hover): panel debajo o hoja inferior con norma que crea el gravamen, norma que fija el monto, vigencia, estado y enlace "Ver en IMPO".
- Las tres hojas (Abogados, Escribanos, Público) están siempre a un toque: pestañas o control segmentado arriba.
- Pie fijo: "Este sitio no es una fuente oficial. Ante cualquier diferencia, vale la norma publicada. Datos al 22/12/2026."
- Fecha de consulta: 22/12/2026. Además del valor vigente, si ya se conoce el de 2027, mostralo como "Desde 01/01/2027".

Datos (usá exactamente estos, no inventes otros):

Hoja Abogados. Columnas: Tasa judicial · Impuesto judicial · Timbre profesional · Vicésima.
"Demandas letradas, civil, familia", monto del asunto $ 300.000:
| Columna | Vigente | Vigencia | Estado | Norma que lo crea / que fija el monto | Desde 01/01/2027 |
|---|---|---|---|---|---|
| Tasa judicial | $ 742 | 01/09/2026 – 31/12/2026 | Verificado | Ley 16.462 art. 149 / Circular SCJ 88/2026 | $ 754 hasta 30/04/2027, Verificado (Circular 146/2026) |
| Impuesto judicial | $ 575 (tramo $ 227.802 a $ 574.899) | 01/01/2026 – 31/12/2026 | Verificado | Ley 16.134 art. 87 / Decreto 3/026 | Pendiente: el decreto 2027 llega a mediados de enero |
| Timbre profesional | $ 270 | 01/01/2026 – 31/12/2026 | Verificado | Ley 17.738 art. 71 / Diario Oficial Nº 31.802 | $ 290 hasta 31/12/2027, Verificado (Diario Oficial Nº 32.045) |
| Vicésima | 5 % del honorario, mínimo $ 1.030 | mínimo: 01/01/2026 – 31/12/2026 | Verificado | Ley 17.738 art. 71 | Mínimo 2027: Pendiente |

La escala del impuesto judicial (2026, Decreto 3/026): hasta $ 115.969: $ 130 · hasta $ 227.802: $ 388 · hasta $ 574.899: $ 575 · hasta $ 1.161.396: $ 789 · hasta $ 2.312.769: $ 901 · hasta $ 5.798.630: $ 1.190. Al escribir el monto del asunto se resalta el tramo; no se suma nada.

Hoja Escribanos. Columnas: Montepío · Timbre.
"Carta poder automotor": Montepío 4 UR = **$ 1.460**, 01/07/2026 – 31/12/2026, **A confirmar**. Cálculo a la vista: 19 % × 4 UR × UR vigente en junio ($ 1.921,36). Norma: Ley 10.062 art. 18 / tabla de la Caja Notarial. Desde 01/01/2027: Pendiente (se calcula con la UR de diciembre).

Hoja Público. Columna: Timbre.
"Declaraciones juradas (ante cualquier organismo)": Timbre profesional $ 270, 01/01/2026 – 31/12/2026, Verificado, Ley 17.738 art. 71 / Diario Oficial Nº 31.802. Desde 01/01/2027: $ 290, Verificado.

Pantallas por variante (3):
1. **Celular 375 px**: Abogados → "Demandas letradas, civil, familia" con $ 300.000 escrito; se ven las 4 columnas; el impuesto judicial está tocado y su panel de norma abierto.
2. **Celular 375 px**: Escribanos → "Carta poder automotor"; el montepío muestra "A confirmar" y su cálculo en UR.
3. **Escritorio 1280 px**: la pantalla de entrada, con "declaración jurada" buscado y el resultado de Público a la vista.

## Las 6 variantes

Eje A, qué se ve primero: **A1 buscador primero** (la entrada es una caja de búsqueda grande; los resultados muestran la fila completa con todas sus columnas) · **A2 hoja primero** (la entrada es la tabla de la hoja elegida, como la planilla impresa; la búsqueda filtra filas arriba).

Eje B, cómo entran las 4 columnas en 375 px: **B1 tarjeta** (una tarjeta por trámite, columnas en grilla de 2 × 2) · **B2 tabla con scroll horizontal** (primera columna fija con el nombre del trámite) · **B3 filas apiladas** (una línea por gravamen: nombre a la izquierda, monto a la derecha).

| Variante | Pedido a Stitch |
|---|---|
| V1 | Aplicá el bloque común. Variante A1 + B1: buscador primero, tarjetas 2 × 2 en celular. |
| V2 | Aplicá el bloque común. Variante A1 + B2: buscador primero, tabla con scroll horizontal y primera columna fija. |
| V3 | Aplicá el bloque común. Variante A1 + B3: buscador primero, una línea por gravamen. |
| V4 | Aplicá el bloque común. Variante A2 + B1: hoja primero, tarjetas 2 × 2 en celular. |
| V5 | Aplicá el bloque común. Variante A2 + B2: hoja primero, tabla con scroll horizontal y primera columna fija. |
| V6 | Aplicá el bloque común. Variante A2 + B3: hoja primero, una línea por gravamen. |

## Cómo compararlas

Las tres tareas cronometradas, en el celular:
1. "Demanda civil por $ 300.000: ¿qué timbres llevo?" Esperado: $ 742 · $ 575 · $ 270 · 5 % (mín. $ 1.030).
2. "Carta poder de auto: ¿cuánto es el montepío?" Esperado: $ 1.460, a confirmar.
3. "Declaración jurada: ¿qué timbre lleva?" Esperado: timbre profesional $ 270.

Si una variante cambia algo fuera de su eje (color, datos, estados), se descarta o se pide de nuevo.
