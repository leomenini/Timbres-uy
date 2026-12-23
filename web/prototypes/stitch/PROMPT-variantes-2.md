# Stitch: ronda 2, pensada para quien busca un trámite

## Bloque común

Diseñá "Timbres UY", un buscador público que responde una sola pregunta: "¿qué timbres lleva este trámite y cuánto pago?". Tiene que verse profesional y moderno, al nivel de un producto bien hecho: tipografía cuidada (Inter o similar), buen espaciado, jerarquía clara, un solo color de acento azul (cercano a #1F5F7A) y **modo claro y modo oscuro** con la misma estructura. Nada de aspecto de planilla ni de formulario estatal. Español rioplatense.

Qué NO mostrar: normas, leyes, decretos, fechas de vigencia, organismos en cada tarjeta, etiquetas de estado con texto, pestañas Abogados / Escribanos / Público. Nada de llenar las tarjetas de datos: solo el nombre del trámite y lo que se paga.

Estado de cada monto: solo un ícono chico junto al monto. Una palomita (✓) si está confirmado, un reloj (pendiente) si no. Sin texto.

Lo que sí tiene:
- Un buscador grande como protagonista.
- Ejemplos de búsqueda tocables: "demanda civil", "carta poder", "declaración jurada", "certificado médico", "sucesión".
- Filtros: **tipo de trámite** (Judiciales, Notariales, Certificados y recetas, Declaraciones y registros) y **organismo** (Poder Judicial, Caja de Profesionales, Caja Notarial).
- Un campo opcional **"Monto del asunto (aproximado)"**. Si se completa, el sitio calcula el escalón del impuesto judicial y muestra el monto real a pagar, no "según escala".
- Donde aparezca "según escala" o un monto que sale de una escala, al pasar el mouse o tocar se abre una **vista previa de la escala ahí mismo** (popover), con la fila que corresponde resaltada. Nunca lleva a otra página.
- Pie discreto: "No es una fuente oficial. Valores al 22/12/2026."

Datos (usá exactamente estos):
- Demanda civil (monto del asunto $ 300.000): Tasa judicial $ 742 ✓ · Impuesto judicial $ 575 ✓ (calculado por el monto) · Timbre profesional $ 270 ✓ · Vicésima 5 % del honorario, mín. $ 1.030 ✓.
- Sucesión: Tasa judicial $ 742 ✓ · Impuesto judicial según escala ✓ · Timbre profesional $ 270 ✓ · Vicésima 5 %, mín. $ 1.030 ✓.
- Carta poder automotor: Montepío $ 1.460 (4 UR) pendiente.
- Carta poder motos: Montepío $ 1.095 (3 UR) pendiente.
- Declaración jurada: Timbre profesional $ 270 ✓.
- Certificado médico: Timbre profesional $ 170 ✓.

Escala del impuesto judicial (para la vista previa): hasta $ 115.969 → $ 130 · hasta $ 227.802 → $ 388 · hasta $ 574.899 → $ 575 · hasta $ 1.161.396 → $ 789 · hasta $ 2.312.769 → $ 901 · hasta $ 5.798.630 → $ 1.190 · más de $ 5.798.630: $ 1.190 + $ 309 por cada $ 2.312.769 o fracción que exceda.

Escala notarial (montepío por UR, para la vista previa): 0,5 UR $ 183 · 1 UR $ 365 · 2 UR $ 730 · 3 UR $ 1.095 · 4 UR $ 1.460 · 6 UR $ 2.191 · 12 UR $ 4.381.

Pantallas por variante (3), todas de escritorio, 1280 px:
1. Portada con el buscador, los ejemplos y los filtros.
2. Resultados de "demanda civil" con el monto del asunto $ 300.000 completado; el impuesto judicial muestra $ 575 y su vista previa de la escala abierta, con el escalón resaltado.
3. Resultados de "carta poder"; el montepío de "Carta poder automotor" con la vista previa de la escala notarial abierta, 4 UR resaltado.

## Las 6 variantes

Eje A, dónde van los filtros: **A1 chips debajo del buscador** · **A2 columna lateral de filtros** a la izquierda de los resultados.

Eje B, cómo se ven los resultados: **B1 lista compacta** (una fila por trámite, montos en línea) · **B2 tarjetas** (una por trámite, montos como líneas nombre → monto) · **B3 resultado destacado** (el primero grande y desplegado, los demás compactos debajo).

| Variante | Pedido |
|---|---|
| V1 | A1 + B1 |
| V2 | A1 + B2 |
| V3 | A1 + B3 |
| V4 | A2 + B1 |
| V5 | A2 + B2 |
| V6 | A2 + B3 |
