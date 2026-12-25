# Marco legal y valores del 2º semestre 2026

Fuente principal: la investigación de la fase 0, con IMPO, Poder Judicial, Presidencia y DGI. Cada dato dice si está **verificado** (leído en la fuente oficial) o **a confirmar**.

## Constitución

Texto tomado del JSON oficial de IMPO (`/bases/constitucion/1967-1967?json=true`), leído el 7/10/2026.

- **Art. 85, num. 4º.** A la Asamblea General compete: "Establecer las contribuciones necesarias para cubrir los presupuestos, su distribución, el orden de su recaudación e inversión, y suprimir, modificar o aumentar las existentes." Es la base del principio de legalidad: cada gravamen tiene que tener una ley que lo cree.
- **Art. 87.** "Para sancionar impuestos se necesitará el voto conforme de la mayoría absoluta del total de componentes de cada Cámara." Rige para los impuestos en sentido estricto (el impuesto judicial, el impuesto a las ejecuciones), no para las tasas.
- **Art. 67, inc. 3º.** Las jubilaciones y pensiones "se financiarán sobre la base de: A) Contribuciones obreras y patronales y demás tributos establecidos por ley. Dichos recursos no podrán ser afectados a fines ajenos a los precedentemente mencionados; y B) La asistencia financiera que deberá proporcionar el Estado, si fuere necesario." Es el fundamento de los recursos de la CJPPU y de la Caja Notarial.
- **Art. 79, inc. 2º.** El referéndum y la iniciativa popular "no son aplicables con respecto a las leyes que establezcan tributos."
- **Art. 133** (iniciativa privativa del Poder Ejecutivo para las exoneraciones tributarias): citado en la investigación, **falta copiar el texto literal desde IMPO**.
- **Art. 168, ord. 4º** (potestad reglamentaria): la invocan los decretos reglamentarios, como el Decreto 67/005. **A confirmar** el texto literal.

## Código Tributario (Decreto-Ley 14.306)

Los arts. 2 (legalidad), 10 (tributo), 11 (impuesto), 12 (tasa) y 13 (contribución especial, incluida la de seguridad social) se usaron parafraseados en la investigación. **Fase 1: copiar el texto literal desde IMPO y guardarlo en `norm_article`.**

## Gravámenes: creación, monto vigente y estado

| Gravamen | Creado por | Naturaleza | Monto 2º sem. 2026 | Norma que fija el monto | Estado |
|---|---|---|---|---|---|
| Timbre profesional, escrito o acta general | Ley 17.738, art. 71 A | Contribución especial de seguridad social (interpretación) | $ 270 | Tabla de DGI 1/1–31/12/2026 (Ley 20.410, art. 18; Decreto 244/025, art. 11) | Verificado |
| Timbre profesional, escrito judicial sin IJ y alimentos de menores | Ley 17.738, art. 71 A | ídem | $ 44 | ídem | Verificado |
| Certificado médico / con función de certificar | Ley 17.738, art. 71 A | ídem | $ 170 / $ 44 | ídem | Verificado |
| Receta | Ley 17.738, art. 71 A; Decreto 67/005 | ídem | $ 44 | ídem | Verificado |
| Declaración jurada, estados contables | Ley 17.738, art. 71 G | ídem | $ 270 | ídem | Verificado |
| Libros de comercio | Ley 17.738, art. 71 G | ídem | $ 1.690 | ídem | Verificado |
| Agrónomo, veterinario, químico, ingeniero químico o industrial | Ley 17.738, art. 71 A | ídem | $ 650 | ídem | Verificado |
| Vicésima (mínimo) | Ley 17.738, art. 71 B | ídem | $ 1.030 | 5 % de 3 BPC | **A confirmar** la base BPC |
| Montepío notarial | Ley 10.062, art. 18 A; Ley 17.437, arts. 29–30; Ley 19.826 (tasa 17,5–19,5 %) | Contribución especial de seguridad social | 19 % del arancel: $ 183 / $ 365 / $ 730 / $ 2.191 / $ 4.381 (0,5 / 1 / 2 / 6 / 12 UR) | Tabla de la Caja Notarial ("Datos para la aportación"), UR vigente en junio $ 1.921,36 | Verificado (0,5, 1, 2, 6 y 12 UR, 2º semestre 2026) con la tabla de la Caja. El de 6 UR da $ 2.191 porque la Caja redondea el honorario hacia arriba antes del 19 %. El de 3 UR solo lo publica la AEU: queda a confirmar |
| Tasa judicial | Ley 16.462, arts. 149–150 | Tasa | $ 742 (set–dic) | Circular PJ 88/2026 ($ 742, set–dic 2026); ene–abr 2027: circular 146/2026, $ 754 | Verificado (spike 20/12/2026) |
| Tasa judicial, cuatrimestre anterior | ídem | Tasa | $ 730 (may–ago) | Circular PJ 47/2026 | Verificado |
| Impuesto judicial | Ley 16.134, arts. 87–98 (texto según la Ley 16.226) | Impuesto | Escala de $ 130 a $ 1.190, más $ 309 por cada $ 2.312.769 por encima de $ 5.798.630 | Decreto 3/026 | Verificado |
| Timbre Testamentos y Legalizaciones | Ley 17.707, art. 21 | Tasa | $ 2.757 | Decreto 157/026 (MEF, 8/7/2026; PDF `mef_412`); circular PJ 76/2026 | Verificado |
| Impuesto a las ejecuciones | Ley 16.170, arts. 480–482 (texto según la Ley 17.996) | Impuesto | 1 % del capital e intereses | La propia ley | Verificado (norma) |
| Tasas registrales (DGR) | Decreto-Ley 15.167, art. 83 (ver "Cadena de la DGR") | Impuesto "Servicios Registrales" | $ 1.265 / $ 2.530 / $ 422 / $ 3.812 | Tabla del sitio de la DGR; no se encontró la resolución del MEC | **A confirmar** |

La "naturaleza" de cada gravamen es una calificación propia, fundada en el Código Tributario y en el nombre que le da la ley. No es un pronunciamiento judicial: en el sitio se presenta como orientativa.

### Escala del impuesto judicial 2026 (Decreto 3/026)

| Monto del asunto | Impuesto |
|---|---|
| Hasta $ 115.969 | $ 130 |
| Más de $ 115.969 hasta $ 227.802 | $ 388 |
| Más de $ 227.802 hasta $ 574.899 | $ 575 |
| Más de $ 574.899 hasta $ 1.161.396 | $ 789 |
| Más de $ 1.161.396 hasta $ 2.312.769 | $ 901 |
| Más de $ 2.312.769 hasta $ 5.798.630 | $ 1.190 |
| Más de $ 5.798.630 | $ 1.190 + $ 309 por cada $ 2.312.769 o fracción |
| Sin monto: Juzgado de Paz / Letrados, Tribunales de Apelaciones y SCJ | $ 130 / $ 789 |
| Art. 90: intimación de pago de alquiler (hasta $ 13.835 / más) | $ 130 / $ 388 |
| Art. 90: intimación de desalojo | $ 388 |

Para un monto $m > 5.798.630$:

$$IJ(m) = 1190 + 309 \cdot \left\lceil \frac{m - 5\,798\,630}{2\,312\,769} \right\rceil$$

## La trampa de la UR

IMPO publica la UR por **mes de vigencia** (https://www.impo.com.uy/valores). Los decretos, en cambio, la nombran por **mes correspondiente**, que es el mes anterior a su vigencia.

| Nombre en el decreto | Mes de vigencia | Valor | Decreto |
|---|---|---|---|
| UR correspondiente a mayo 2026 | junio 2026 | $ 1.921,36 | 139/026 |
| UR correspondiente a junio 2026 | julio 2026 | $ 1.922,68 | 187/026 |

La Caja Notarial calcula el arancel del 2º semestre con la UR **vigente en junio** ($ 1.921,36) y el del 1er semestre con la vigente en diciembre del año anterior ($ 1.841,56 en 2026). La planilla usa $ 1.922,68, así que la diferencia es de $ 1,32 por UR: en los honorarios va de $ 1 (1 UR) a $ 16 (12 UR), y en el montepío, de $ 0 a $ 3.

Por eso `economic_index` guarda siempre `effective_month` y `reference_month`, y cada cálculo declara cuál de los dos usa (D-008).

## Calendario de cambios de valores

| Fecha | Qué cambia | Fuente |
|---|---|---|
| 1 de enero | Timbres CJPPU (anual), impuesto judicial (anual), montepío y Fondo Gremial (UR vigente en diciembre), legalizaciones (1er semestre), tasa judicial (enero–abril) | DGI, decreto del IJ, Caja Notarial, decreto del MEF, circular del PJ |
| 1 de mayo | Tasa judicial (mayo–agosto) | Circular del PJ |
| 1 de julio | Montepío y Fondo Gremial (UR vigente en junio), legalizaciones (2º semestre). Los timbres CJPPU no cambian | Caja Notarial, decreto del MEF |
| 1 de setiembre | Tasa judicial (setiembre–diciembre) | Circular del PJ |

## Exoneraciones conocidas (completar en la fase 1)

- Art. 71 de la Ley 17.738:
  - Escribanos amparados por la Caja Notarial.
  - Profesionales del BPS civil.
  - Pacientes internados (Ley 19.924, art. 772).
  - Prestaciones de salud pública gratuitas y de IAMC por obligación.
  - Partos dispuestos por el BPS.
- Ley 18.078, art. 1 (19/12/2006): exonera "de toda clase de timbres judiciales y profesionales" a los juicios de consultorios jurídicos gratuitos de instituciones sin fines de lucro con convenio estatal o municipal, que atienden poblaciones carenciadas. Las condiciones las fija el Poder Ejecutivo y se pueden revocar (arts. 2 y 3). Cargada como exención de la tasa, el impuesto judicial y los timbres CJPPU de escritos.
- Ley 19.580, art. 97: exonera sus procedimientos (y los de la Ley 17.514) "de todo tributo nacional o departamental". Se cargó para la tasa y el impuesto judicial. **No se cargó para la CJPPU:** es persona de derecho público no estatal (Ley 17.738, art. 1) y el art. 97 no nombra los timbres profesionales, a diferencia de las leyes que sí los exoneran (18.078 art. 1; 18.083 art. 106; 18.930 art. 14; 19.535 art. 93). No se encontró resolución de la CJPPU ni jurisprudencia. Si un abogado particular actúa en un caso de la Ley 19.580, se cobra el timbre hasta confirmarlo con la CJPPU.
- INAU: sus profesionales están exonerados del timbre profesional y de la vicésima (circular PJ 60/07).

## Correcciones a la planilla impresa (estado al 7/10/2026)

1. **Montepío de escribanos:** la columna está calculada a $ 350 por UR, que era el valor del 1er semestre. Corresponde $ 365 por UR, salvo en las filas de 0,5 y 2 UR, que ya están bien.
2. **UR:** la planilla usa $ 1.922,68 (UR correspondiente a junio) y la Caja usa $ 1.921,36 (UR vigente en junio). La diferencia es de $ 1,32 por UR: en los honorarios va de $ 1 (1 UR) a $ 16 (12 UR), y en el montepío, de $ 0 a $ 3.
3. **Legalizaciones:** figura $ 2.680 y corresponde $ 2.757. Además, el pago es solo electrónico.
4. **Nota de la tasa judicial:** dice "vigente de mayo a setiembre", pero mayo–agosto fue $ 730. Los $ 742 son de setiembre–diciembre.
5. **Nota del impuesto judicial:** dice que se ajusta en enero y julio; se ajusta solo en enero.
6. **Escala del impuesto judicial:** al último tramo le falta el tope de $ 5.798.630 y el adicional de $ 309.
7. **Inconsistencias internas** (las decide Leo):
   - Ejecuciones: $ 44 o $ 270 según la hoja.
   - Vicésima en inconstitucionalidad: aparece en el frente y no en el dorso.
   - Intimaciones de pago: frente y dorso no coinciden.
   - "Escritos en general" del dorso: figura con impuesto judicial y timbre de $ 44.
   - Hoja de público: "certificación de receta médica" a $ 170, cuando la receta es $ 44 y el certificado $ 170.

## Notas de la carga del 20/12/2026

- **Cadena de la DGR.** El Decreto-Ley 15.167, art. 83, crea el impuesto "Servicios Registrales", en la redacción dada por la Ley 15.809, art. 437. La Ley 16.736, art. 368, fija los montos en UR (3 UR por acto a inscribir, 1,5 UR por certificado, 0,50 UR por ampliación) y manda al MEC a fijar la equivalencia en pesos cada cuatro meses. Los pesos salen de la tabla del sitio de la DGR; la resolución del MEC no se encontró, así que los montos quedan "a confirmar". La Ley 16.226, art. 261, habilita la tasa diferencial (certificados en 24 horas, entre otros). El Decreto 553/986, art. 8, y las Leyes 16.736 (art. 368) y 17.296 (art. 316) traen las exoneraciones cargadas.
- **TCA.** Existen el tributo (Ley 16.134, art. 82) y la tasa (Ley 16.462, arts. 182 y 183, extendida a los Juzgados Letrados de lo Contencioso Anulatorio por el art. 463 de la Ley 20.212). No se encontró un monto vigente en pesos: no se cargan.
- **SNE (Soporte Notarial Electrónico).** Ley 19.826, art. 5: $ 20 a valores de enero de 2018, ajustados por el IMS. No se encontró un monto vigente: no se carga.
- **Decreto 184/009 (IASS).** Derogado por el art. 19 del Decreto 232/025: no se carga.
- **Redondeo de la CJPPU.** Decreto 244/025, art. 11, regla del 5/4: las cantidades fijas del art. 71 de la Ley 17.738 se redondean a las decenas si superan $ 100 y a las unidades si son menores. Rige desde el 31/12/2025.

## Puntos abiertos

| Pendiente | Dónde se resuelve |
|---|---|
| ~~Circular de la tasa judicial de setiembre–diciembre 2026~~ | Resuelto: es la 88/2026, del 10/8/2026 (spike 20/12/2026). El harness igual alerta "circular faltante" |
| Página de la Caja Notarial (acceso y tabla) | Spike de la fase 1 con `curl` |
| Resolución del MEC que fija la equivalencia en pesos de las tasas registrales | No se encontró. Hasta entonces los montos de la DGR quedan "a confirmar" |
| Base normativa de la vicésima en BPC | Investigación puntual en la fase 1 |
| Jurisprudencia de la SCJ o el TCA sobre el timbre profesional | Uruleyes indexa la Base de Jurisprudencia Nacional con las citas por ley y artículo: buscar ahí fallos que citen la Ley 17.738, art. 71, y confirmar cada uno en la BJN. Opcional |
| Texto literal de los arts. 133 y 168 de la Constitución y del Código Tributario | IMPO JSON en la fase 1 |
- **Redondeo del montepío (inferido, 20/12/2026):** la tabla de la Caja Notarial (`harness/fixtures/caja-notarial/datos-para-la-aportacion.html`) coincide en sus 10 valores de 2026 con $M = \mathrm{round}(0{,}19 \cdot \lceil n_{UR} \cdot UR \rceil)$: el honorario se redondea hacia arriba al peso (1 UR = $ 1.922 con UR $ 1.921,36) y el aporte, al peso. Eso explica los $ 2.191 de 6 UR. No se encontró la norma que lo fija.
