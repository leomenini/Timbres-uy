# Filas para agregar a la planilla (propuesta para aprobar)

Fecha: 2026-12-20. Base: [`research/2026-12-20-agy.md`](research/2026-12-20-agy.md) + `verify/verification.md`. Todas se cargarían con `origin: added` (van después de las impresas y se marcan). Ningún monto figura acá: salen de `data/`.

Convenciones:
- Celda: `heading → levy` (y `× n` = cantidad de UR en notarías).
- `cjppu-construction-plans-*`, `cjppu-survey-plans-*` y `cjppu-*-instruments`: el sufijo exacto lo define Leo al cargar los gravámenes porcentuales.
- Las notas son para el mostrador y para el PR; ninguna lleva montos.
- "calculado" en el veredicto = el monto sale de una fórmula sobre la UR, no de una publicación oficial. Los montepíos salen del Arancel de la AEU (fuente gremial), así que quedan `unconfirmed` (§6.9).

## 1. Se pueden agregar ahora (40)

| # | hoja destino | nombre propuesto | celdas | § investigación | veredicto verification.md | nota |
|---|---|---|---|---|---|---|
| 1 | public | Certificados odontológicos | stamp → `cjppu-medical-certificate` | 2.1 | ya cargado; coherente | Mismo gravamen que "Certificados médicos". El odontólogo que certifica por función ya está en "Certificados médicos (empleados públicos)" |
| 2 | public | Certificados psicológicos y de otros profesionales de la salud | stamp → `cjppu-psychological-certificate` | 2.1 | ya cargado; coherente | El gravamen existe en `levies.yaml` y no lo usa ninguna fila |
| 3 | public | Análisis de laboratorio | stamp → `cjppu-lab-results` | 2.2 | confirmado (Ley 17.738 art. 71 A; Ley 19.924 art. 772) | Nota: exentos los pacientes internados |
| 4 | public | Estudios de diagnóstico (radiografías, ECG, tomografías, resonancias) | stamp → `cjppu-diagnostic-results` | 2.3 | confirmado | Nota: exentos los pacientes internados |
| 5 | public | Cirugía mayor | stamp → `cjppu-major-surgery` | 2.7 | confirmado (art. 71 C); ya cargado | Nota: exceptúa asistencia gratuita estatal |
| 6 | public | Cirugía menor | stamp → `cjppu-minor-surgery` | 2.7 | confirmado (art. 71 C); ya cargado | Ídem |
| 7 | public | Partos en sanatorio, clínica o IAMC | stamp → `cjppu-childbirth` | 2.7 | confirmado (art. 71 C); ya cargado | Nota: exceptúa los partos dispuestos por BPS |
| 8 | public | Libro recetario de farmacia (mensual) | stamp → `cjppu-pharmacy-prescription-book` | 2.8 | ya cargado | Solo el libro; las habilitaciones ante MSP quedan afuera (ver tabla 2) |
| 9 | public | Guías de propiedad y tránsito de semovientes | stamp → `cjppu-livestock-declaration` | 3.12 | ya cargado | — |
| 10 | public | Certificados veterinarios y documentos de agrónomo o químico | stamp → `cjppu-agronomy-document` | 3.12 | ya cargado | El gravamen cubre agrónomos, veterinarios, químicos e ingenieros industriales |
| 11 | public | Certificado de ingresos de contador | stamp → `cjppu-general-filing` | 3.1 | parcial | Encaja en el art. 71 A (documento no previsto), no en el G, salvo que sea DDJJ o estado contable. Si es DDJJ ante banco, va en "Declaraciones juradas" |
| 12 | public | Estados contables e inspecciones contables | stamp → `cjppu-accounting-filing` | 3.2 | coherente con art. 71 G | — |
| 13 | public | Proyectos de inversión, informes de auditoría y estudios actuariales | stamp → `cjppu-investment-audit-actuarial` | 3.5 / 8.5 | confirmado; coherente | La reducción PYME (50 %) es regla confirmada pero todavía no está modelada: la fila muestra el monto pleno |
| 14 | public | Informe de compilación y revisión limitada | stamp → `cjppu-general-filing` | 8.5 | coherente (tabla CJPPU solo grava "auditoría" con el monto alto; el resto cae en general) | Aclarar en el mostrador que no es auditoría |
| 15 | public | Recursos administrativos y peticiones ante organismos | stamp → `cjppu-general-filing` | 3.11 | coherente con art. 71 A | No se leyeron los arts. 317 y 318 de la Constitución (no crean gravámenes) |
| 16 | public | Traducción pública | stamp → `cjppu-general-filing` | 1.1 | coherente; montos ya cargados | Si se legaliza ante el Poder Judicial se suma la fila "Legalizaciones" de notarías |
| 17 | public | Impuesto al Patrimonio (DDJJ de empresas) | stamp → `cjppu-net-worth-return` | 3.6 | confirmado (art. 71 G; tablas CJPPU 2026 y 2027) | Porcentaje con tope. Excluye personas físicas, núcleos familiares, sucesiones indivisas y cuentas impersonales |
| 18 | public | Planos de obra (arquitectura) | stamp → `cjppu-construction-plans-*` (variante arquitectura) | 7.1 | confirmado (art. 71 E) | Porcentaje sobre mano de obra imponible; se recauda con el Aporte Unificado de la Construcción |
| 19 | public | Planos de obra (ingeniería y otras obras) | stamp → `cjppu-construction-plans-*` (variante demás casos) | 7.1 | confirmado (art. 71 E) | Ídem |
| 20 | public | Plano de mensura y fraccionamiento | stamp → `cjppu-survey-plans-*` (variante mensura) | 7.2 | confirmado (art. 71 F) | Por mil del valor real; en fraccionamiento hay recargo por parcela resultante. Lo exige Catastro |
| 21 | public | Plano de incorporación a propiedad horizontal | stamp → `cjppu-survey-plans-*` (variante PH) | 7.2 / 5.10 | confirmado (art. 71 F) | — |
| 22 | public | Otros planos de edificios | stamp → `cjppu-survey-plans-*` (variante otros edificios) | 7.2 | confirmado (art. 71 F) | — |
| 23 | public | Traslación de dominio con plano de mensura | stamp → `cjppu-survey-plans-*` (variante sobre ITP) | 5.8 | confirmado, con alcance corregido (art. 71 F) | Solo si la traslación se hace con referencia a un plano de mensura; evidence.md lo generaliza. Lo controla el Registro de la Propiedad |
| 24 | public | Específicos de uso humano | stamp → `cjppu-human-use-medicines` | 7.3 | confirmado (art. 71 D) | Fuera del mostrador: liquidación mensual ante la CJPPU |
| 25 | public | Importación de instrumental médico | stamp → `cjppu-*-instruments` (médico) | 7.3 | confirmado (art. 71 H) | Lo controla Aduanas; la venta por el fabricante tiene tasa menor |
| 26 | public | Importación de instrumental y material odontológico | stamp → `cjppu-*-instruments` (odontológico) | 7.3 | confirmado (art. 71 H) | Ídem |
| 27 | notaries | Testamento (otorgamiento) | montepío → `notarial-montepio` × 12 | 5.7 | confirmado (Arancel art. 3); calculado | Es el mínimo: el escribano fija entre 12 y 80 UR. El timbre de Testamentos no va acá (ver fila 28) |
| 28 | notaries | Certificado del Registro de Testamentos | stamp → `wills-and-legalizations-stamp` | 5.7 | parcial (Ley 17.707 art. 21) | La ley grava "cada información o legalización"; las inscripciones no aparecen. Se carga solo el certificado |
| 29 | notaries | Poder general o especial (escritura pública) | montepío → `notarial-montepio` × 12 | 5.2 | confirmado (Arancel art. 2 F); calculado | Sin inscripción DGR ni Fondo Gremial (ambos fuera de `data/`). Ref. 2F, igual que las cartas poder impresas |
| 30 | notaries | Mandatos recíprocos | montepío → `notarial-montepio` × 18 | 5.2 | confirmado (art. 2 F, honorario más 50 %); calculado | — |
| 31 | notaries | Capitulaciones matrimoniales | montepío → `notarial-montepio` × 12 | 5.3 | confirmado (Arancel art. 2 B); calculado | Sin DGR ni Fondo Gremial |
| 32 | notaries | Constitución de bien de familia | montepío → `notarial-montepio` × 12 | 5.3 | confirmado (Arancel art. 2 C); calculado | Sin DGR ni Fondo Gremial |
| 33 | notaries | Acta notarial (comprobación, protesto, intimación, inventario, sorteo) | montepío → `notarial-montepio` × 6 | 5.5 / 10.2 | confirmado (Arancel art. 11); calculado | Mínimo; el escribano puede cobrar más, hasta 200 UR. evidence.md redondea mal ($ 2.191): el cálculo da $ 2.190 |
| 34 | notaries | Protocolización de documento privado (hasta 10 fojas) | montepío → `notarial-montepio` × 6 | 5.6 | confirmado (Arancel art. 10 A); calculado | Cada foja siguiente suma aparte. Exentas las protocolizaciones preceptivas de automotores (10 C) y la constitución de SAS por el mismo escribano que certificó firmas (10 E). Mismo redondeo que la fila 33 |
| 35 | notaries | Fideicomiso, solo certificación de firmas (mínimo) | montepío → `notarial-montepio` × 40 | 5.11 | confirmado (Arancel art. 20 U y 18); calculado | Es el mínimo: por encima rige un porcentaje con tope. Por escritura es otro arancel y no se carga |
| 36 | notaries | Carta de pago de hipoteca (monto menor a 350 UR) | montepío → `notarial-montepio` × 6 | 5.9 | parcial: corrige la evidencia (decía 12 UR) | Base: Arancel art. 20 M. Sin la inscripción de la cancelación en DGR |
| 37 | lawyers | Ejecución hipotecaria, prendaria o cambiaria (cheque, vale, pagaré) | court-fee → `court-fee`; court-tax → `enforcement-tax`; professional-stamp → `cjppu-court-filing`; vicesima → `vicesima` | 6.6 | confirmado (Ley 16.170 arts. 480 a 482); coherente salvo "en lugar del IJ" | Como `enforcement-tax` no tiene columna propia, va en "Impuesto judicial" con nota. No se afirma que reemplace al IJ: ningún texto leído lo dice y el art. 88 B de la Ley 16.134 grava la demanda monitoria. Hay que decidir si esta fila corrige la impresa "Ejecuciones" (que hoy tiene `R6`) |
| 38 | lawyers | Escritos ante tribunal arbitral | professional-stamp → `cjppu-general-filing`; vicesima → `vicesima` | 6.3 | confirmado (art. 71 A y B) | El art. 71 A grava los escritos "ante tribunales arbitrales" y el B, el arbitraje. Sin tasa ni IJ en la evidencia |
| 39 | lawyers | Proceso penal (defensa particular) | professional-stamp → `cjppu-court-filing`; vicesima → `vicesima` | 6.3 | confirmado (art. 71 B grava la jurisdicción penal); coherente | Nota: la defensa de oficio queda exenta del IJ (Ley 16.134 art. 93); la exención del timbre y la vicésima no está leída. Sin IJ: el art. 88 no lo incluye. Confirmar que corresponde el timbre chico |
| 40 | lawyers | Liquidación de sociedades y concordatos | court-fee → `court-fee`; court-tax → `court-tax`; professional-stamp → `cjppu-general-filing`; vicesima → `vicesima` | 6.7 | confirmado (Ley 16.134 art. 89); montos ya cargados | Misma composición que "Concurso de acreedores". Nota: el IJ es el de la sede o el monto que fije el juez |

## 2. Ya está en la planilla (no se agrega)

| § investigación | trámite | fila impresa que lo cubre | comentario |
|---|---|---|---|
| 3.4 / 3.3 / 8.1 / 8.6 | DDJJ ante DGI, JUTEP, BPS (FONASA), zonas francas | `pub-tax-returns` (Declaraciones juradas, ante cualquier organismo) | Coherente con el art. 71 G. Las exoneraciones (IRPF, pasivos, Ley 18.930, Ley 19.535) no se modelan acá; ver tabla 3 |
| 8.11 | Monotributo y Literal E | `pub-company-opening-closing` | Sigue sin fila única en la tabla CJPPU |
| 2.1 | Certificado médico | `pub-medical-certificates` | Cubierto; el odontológico y el psicológico van como filas 1 y 2 |
| 6.4 | Divorcio, tenencia y visitas, curatela, venia, rectificación de partidas | `lf-lawsuits-civil-family`, "Escrito de iniciación de procesos voluntarios" (lawyers) | Composición coherente con las filas impresas |
| 6.5 | Prescripción adquisitiva | `lf-lawsuits-civil-family` (Demandas letradas) | Falta la inscripción de la sentencia en DGR (sin fuente) |
| 1.2 / 2.5 / 3.7 / 3.9 / 3.10 | Certificado notarial "2 UR" | `not-act-5` (Certificado de firma persona física y jurídica, y bienes) | El Arancel lo fija entre 2 y 15 UR; la fila impresa es el mínimo |

## 3. No se pueden agregar todavía

| § investigación | trámite | motivo |
|---|---|---|
| 1.2 | Residencia legal y ciudadanía | Composición no verificable (la evidencia es `gub.uy` genérico). Sus partes sueltas (traducción, certificado notarial) ya tienen filas |
| 1.3 | Permiso de menor | Composición no verificable: el Arancel no lo nombra. El permiso extranjero depende de la protocolización (fila 34) y del timbre de traducción (fila 16) |
| 1.4 | Apostilla y legalización ante Cancillería | Tarifa del MRREE, no timbre; no confirmada. Fuera del alcance |
| 2.4 / 2.5 | Carné de salud, ficha deportiva, libreta profesional, THATA | Composición no verificable. Los timbres que lo integran sí están (filas 1 a 4) |
| 2.6 | Prótesis, órtesis y lentes (BPS) | Composición no verificable: la tabla CJPPU no nombra prótesis ni lentes |
| 2.8 | Habilitación de clínicas, consultorios y farmacias ante MSP | Composición no verificable |
| 3.3 | BPS: DDJJ FONASA y Certificado Especial ("código 113") | Código y facturación automática no verificables. La DDJJ ya está en `pub-tax-returns` |
| 3.4 | Exoneraciones de DDJJ (IRPF, IASS, pasivos, Ley 18.930, Ley 19.535) | Requiere modelar exenciones. IRPF confirmado (Ley 18.083 art. 106); IASS no tiene norma leída |
| 3.7 / 3.8 / 3.9 / 3.10 | RUPE, RNEOP, BCU (beneficiarios finales), MEC, Bomberos, DINACEA, URSEA | Composición no verificable; BCU además necesita SNE (sin fuente pública) |
| 3.8 / 5.13 | Soporte Notarial Electrónico y Papel Notarial | Necesita un gravamen sin fuente oficial pública |
| 4.1 / 4.2 | Reserva de prioridad, reserva de nombre, rúbrica de libros (parte DGR) | Necesita tasas DGR sin fuente oficial (la Ley 16.871 crea las figuras pero no fija montos). La parte CJPPU de la rúbrica ya está en "Libros" |
| 4.3 / 4.5 / 10.1 | Inscripciones y certificados DGR (actos personales, buques, aeronaves, derechos reales) | Necesita tasas DGR sin fuente oficial; composición no verificable |
| 4.4 | Exoneración de cartas poder hasta 20 UR | Sin norma citada ni leída; el 20 UR es un cálculo |
| 5.1 | Fondo Gremial | Necesita un gravamen sin fuente oficial (solo AEU). Además, la evidencia es incorrecta: son montos fijos en UR por tramo (no porcentajes) y alcanza a toda escritura y protocolización, no solo a actos inscribibles |
| 5.2 | Poder: "no devenga Fondo Gremial" | Incorrecto (cae en el tramo de 0,25 UR). La fila 29 se carga sin esa afirmación |
| 5.4 | Certificado de Resultancias de Autos (CRA) | Incorrecto: el CRA está incluido en el honorario de la sucesión (Arancel art. 14 B); el art. 6 D es un rango, no 2 UR fijos |
| 5.8 | Compraventa, donación, permuta, cesión, partición | Necesita porcentaje sobre valor base más tasas DGR sin fuente. La promesa va al 1,5 % (incorrecto en la evidencia) |
| 5.9 | Hipoteca (escritura) y cancelación de prenda | Hipoteca: porcentaje sobre valor y DGR. Cancelación de prenda: incorrecto (con solo certificación de firmas va de 3 a 40 UR, art. 20 C; la evidencia decía 6 a 12) |
| 5.10 | Reglamento de copropiedad | Evidencia incompleta (faltan tope por unidad y reducciones del art. 4); necesita DGR y Fondo Gremial |
| 5.11 | Leasing, arrendamiento, fideicomiso por escritura | Leasing: cita incorrecta (art. 1 II F, al 2 %); arrendamiento: es 2 %, no 3 %; todos necesitan porcentaje sobre valor y DGR |
| 5.12 | Sociedades, reforma de estatutos, cesión de cuotas, enajenación de establecimiento | Reforma: incorrecto para SA (el art. 7 B da 40 UR, o 6 UR dentro de los 120 días; los 12 UR son para otros tipos). Constitución: 5 por mil con mínimo, no 3 %. Necesita DGR |
| 5.13 | Exenciones del Arancel (ampliaciones, subsanaciones, observaciones registrales) | Necesita modelar exenciones; el levantamiento de observaciones no figura en el Arancel |
| 6.1 | Acción de nulidad ante TCA y Juzgados de lo Contencioso Anulatorio | No confirmado: ninguna de las Leyes 20.010, 20.212 y 20.333 leídas fija tributos; el art. 87 de la Ley 16.134 limita el IJ a actos ante el Poder Judicial |
| 6.2 | Laboral, parte demandada | Parcial: tasa del trabajador exenta confirmada, pero no hay norma leída sobre el IJ del empleador |
| 6.8 | Amparo, violencia de género, litis expensas, auxiliatoria, exhortos | Necesita modelar exenciones. IJ y tasa exentos confirmados (Ley 16.134 art. 93; Ley 16.462 art. 149 con Ley 16.320 art. 364), pero queda abierto si el timbre profesional y la vicésima también quedan exentos. Violencia de género: Ley 19.580 art. 97 exonera "todo tributo"; decide Leo |
| 6.3 / 10.3 | Defensa pública y defensa de oficio | Exención solo confirmada para IJ y tasa; para timbre y vicésima no hay norma leída |
| 8.2 / 8.3 / 8.4 / 8.7 / 8.8 / 8.9 / 8.10 | DINAMIGE, DIGEFE, MTSS, Fondo de Solidaridad y reválidas, DGREC, importación especial de vehículos, organismos sectoriales | Composición no verificable (portales genéricos o privados) |
| 8.5 | Peritajes y sindicatura concursal | Composición no verificable. Compilación y revisión limitada sí van (fila 14) |
| 9.1 / 9.2 | Intendencias del interior y timbres municipales | Composición no verificable; los tributos departamentales están fuera del alcance |
| 10.2 | Remates judiciales | Composición no verificable. El protesto está dentro de la fila 33 |
| 10.3 | Cooperativas, Colonización, Vivienda Promovida | Necesita modelar exenciones; Cooperativas no confirmado, Colonización y Vivienda Promovida parciales |
