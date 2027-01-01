# Verificaciones pendientes

Relevamiento del 25/12/2026, sacado de `data/` y de `out/data.json` (estados, evidencia, notas, huecos y precisión de ubicación). Es una lista de tareas: marcá cada ítem cuando lo cierres.

Orden: primero lo que cambia un monto que el sitio muestra hoy, después condiciones, exenciones y forma de pago, después textos, trazabilidad y agentes.

Cada ítem abierto tiene su issue en GitHub, agrupado por tema en el milestone [Phase 2: Site](https://github.com/leomenini/Timbres-uy/milestone/1). El seguimiento se hace en el issue; acá quedan el detalle y las notas de la verificación manual.

Fuera de esta lista: lo que vence el 31/12/2026 y espera los decretos de enero (ciclo del 1/1/2027, ver §7 de `CLAUDE.md`). Para ver eso en el momento, `npm run pending [AAAA-MM-DD]` lista los gravámenes sin valor con fuente en esa fecha (vencidos, sin fuente o sin cargar) y si falta la UR del mes o la BPC del año. Es la causa de fondo: el sitio además marca "A confirmar" las condiciones sin confirmar y lo que depende de un índice faltante, como la vicésima.

## Resumen

| Clase | Qué es | Ítems |
|---|---|---|
| Sin gravamen cargado | Trámites que el sitio muestra sin ningún monto, o con un gravamen que se sabe que falta (16 trámites) | 12 |
| Sin fuente oficial | Sin norma ni documento oficial: `unconfirmed`, solo AEU, sin norma, huecos `no_source` | 8 |
| Posible error | Algo no cierra: monto, regla, norma, fecha o fila contradictoria | 19 |
| Relleno a revisar | Texto redactado, no copiado de una fuente: descripciones, alias, notas, alcances | 5 |
| No trazable | Sin hash, sin fixture en `harness/fixtures/manifest.tsv` o con evidencia propia | 6 |
| Ubicación | Agentes ubicados en el centro de la localidad o sin ubicación | 4 |
| **Total** | | **54** |

Al cerrar un ítem, si cambia un monto o un estado: PR con URL, hash, extracto y tabla antes/después (§6.9 del brief).

## 0. Trámites sin gravamen cargado

La tarjeta de estos trámites no muestra ningún monto: solo "No incluye: …". Para quien busca, parece que el trámite no lleva timbres. Revisar primero.

Cómo cerrar cada uno:
1. Identificar qué gravamen corresponde y con qué norma (IMPO, la tabla de la CJPPU, la Caja Notarial, el Poder Judicial, la DGR).
2. Si el gravamen ya existe en `data/levies.yaml`, agregar el ítem en `data/procedures/<hoja>.yaml` (`heading` y `levy`) y borrar el hueco (`gaps`). Si no existe, crearlo con su base legal y sus montos.
3. Si corresponde solo en algunos casos, usar `note` con `note_kind: condition`. Si no está confirmado que corresponda, usar `applies: unconfirmed`.

### Sin ningún gravamen

- [ ] **Apertura o cierre de empresas** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`pub-company-opening-closing`, hoja Público). Hoy: hueco "Sin fila equivalente en la tabla oficial de la CJPPU" (`no_source`). Pista de Leo (25/12/2026): cuenta como declaración jurada. Verificar que el trámite encaje en el art. 71 G de la Ley 17.738 (declaraciones juradas) y, si encaja, cargar `levy: cjppu-tax-return-filing` y revisar sus exenciones (IRPF, pasivos, Ley 18.930, Ley 19.535).
  - Revisado el 1/1/2027, sigue abierto. Confirmado: el art. 71 G grava "declaraciones juradas ante oficinas públicas" (`harness/fixtures/impo/ley-17738-2004-art71.json`), las exenciones están en el Compendio de la CJPPU (`harness/fixtures/cjppu/compendio-informativo.pdf`, sha256 `1a0d9063…`) y gub.uy lo exige en un trámite que es una declaración jurada (`harness/fixtures/gub-uy/tramite-envases-declaracion-jurada-no-alcance.html`, sha256 `406f6b68…`). El valor 2027 es $ 290 (grupo 1, ya cargado). Falta una fuente oficial que diga que abrir o cerrar una empresa es una declaración jurada, y ante qué organismo: el handoff del 29/12 lo afirma sin fuente.
- [X] **Inscripción de infantes en el Registro Civil** (`pub-infant-registration`, Público, hallazgo R10). Hoy: hueco `no_source`. Buscar si la inscripción lleva algún timbre profesional (por ejemplo, el certificado médico de nacido vivo) o si es gratuita. Si es gratuita, decidir si la fila sigue en la hoja.
  - Cerrado el 1/1/2027: la inscripción es gratuita y el Certificado de Nacido Vivo lleva timbre profesional "excepto en nacimientos ocurridos en hospitales públicos" (https://www.gub.uy/tramites/inscripcion-nacimiento). El gravamen es el del certificado médico (grupo 2): los $ 140 de la página de Maldonado (https://www.gub.uy/tramites/inscripcion-nacimiento-registro-civil-maldonado) son el valor del grupo 2 del 2.º semestre de 2023 o del 1.º de 2024 (`harness/fixtures/cjppu/valores-timbres-profesionales-historicos.pdf`). Cargado `cjppu-medical-certificate` con la condición. La página quedó como fixture el 1/1/2027: `harness/fixtures/gub-uy/tramite-inscripcion-nacimiento.html` (sha256 `9f272e2d…`). La de Maldonado, también: `harness/fixtures/gub-uy/tramite-inscripcion-nacimiento-maldonado.html` (sha256 `17485bfd…`). Los $ 141 de Salto son el timbre para pedir una partida, no el de la inscripción.
- [X] **Escritos** (`pub-filings`, Público, R10). Hoy: hueco `not_modeled`, "depende del caso". Separar en dos casos con `note_kind: condition`: escrito judicial sin impuesto judicial (`cjppu-court-filing` y `court-fee`) y escrito ante una oficina pública (`cjppu-general-filing`). Confirmar con la tabla de la CJPPU.
  - Cerrado el 1/1/2027 con la tabla 2027 de la CJPPU (`harness/fixtures/cjppu/valores-timbres-profesionales-2027.pdf`): los escritos ante órganos jurisdiccionales "no comprendidos en el art. 88 Ley 16.134" son grupo 3 ($ 47); el escrito ante órganos públicos es grupo 1 ($ 290). El histórico 2005–2025 confirma la misma división ("Escr.Jurisdisc. No Art.88" en el grupo 3). Cargados los tres ítems con su condición; el escrito judicial que sí paga impuesto judicial remite a Abogados. Pendiente: que la tasa judicial corresponda a todo escrito ante un juzgado sale de la fila "Tasa judicial" de Escribanos, no de una norma revisada para este caso.
- [x] **Audiencia** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`not-judicial-hearing`, Escribanos). Hoy: hueco "Impuesto judicial" `not_modeled`. Falta saber qué impuesto judicial: con estimación (escala `court-tax`), sin estimación (`court-tax-no-estimate`) o Juzgado de Paz. Revisar la Ley 16.134 (arts. 87 a 95) y el decreto anual del impuesto judicial.
  - Cerrado el 1/1/2027: el art. 88 E de la Ley 16.134 grava la "Comparecencia en la audiencia preliminar o complementaria en primera instancia" con la escala del art. 87 (`harness/fixtures/impo/ley-16134-1990-art88.json`, sha256 `3190afc3…`). Cargados `court-tax` con esa condición y `court-tax-no-estimate`, como en "Demanda principal y contestación" de Abogados, y el art. 88 en `data/norms.yaml`. El handoff decía lo contrario ("la audiencia en sí no genera un nuevo impuesto") y citaba el art. 91 (materia penal) y el 92 (exoneración del trabajador) como "sin estimación" y "Juzgado de Paz". Pendiente: el Juzgado de Paz (`court-tax-no-estimate-peace-court`) no se cargó; la audiencia preliminar de primera instancia es ante un Juzgado Letrado.
- [ ] **Tasas registrales** ([#4](https://github.com/leomenini/Timbres-uy/issues/4)) (`not-registry-single-fee`, `not-registry-document`, `not-registry-extension`, `not-registry-urgent`, Escribanos, R12). Hoy: hueco "Tasa registral" `no_source`. Los gravámenes `registry-*` existen pero sin fuente oficial (issue #4). Buscar la norma de las tasas de la DGR (Ley 16.871 o el decreto que fija los montos) y, con ella, cargar los ítems y pasar los montos a `sourced`.
  - Revisado el 1/1/2027, sigue abierto. El handoff no trajo la norma: solo dice "buscar el decreto". Da la Ley 16.871 como "de 29/12/2006", pero en IMPO es del 28/09/1997 ("Ley de Registros Públicos"); la URL `16871-2006` devuelve la página de login. Los seis montos que muestra el portal de la DGR (`harness/fixtures/dgr/tasas.html`) son los que ya están cargados como `unconfirmed`, sin norma ni vigencia.

### Con gravamen, pero falta otro que se sabe que corresponde

Estos muestran montos, pero el total que paga la persona es mayor. Hoy la tarjeta lo avisa con "No incluye".

Revisados el 1/1/2027 contra el handoff del 29/12, los cinco siguen abiertos: el handoff no trae montos con fuente, solo rangos ("~$ 300-500", "10-15 %"), y para el fideicomiso y la farmacia cita leyes que son otra cosa (ver la tabla al final de esta sección).

- [ ] **Poder general o especial** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)), **Capitulaciones matrimoniales**, **Constitución de bien de familia** (`add-not-power-of-attorney`, `add-not-marriage-agreements`, `add-not-family-home`): faltan la inscripción en la DGR y el Fondo Gremial. Fuente a buscar: la Caja Notarial (Fondo Gremial, arancel art. 27) y la DGR.
  - Pista del 1/1/2027: Bocchi publica la escala del Fondo Gremial vigente desde el 1/1/2026 (UR $ 1.841,56): hasta 5 UR exonerado, y después de 0,1 a 2 UR según el tramo del acto (`docs/sources.md`, sección 9). Es una fuente privada: sirve para saber qué buscar, y sola dejaría el monto en `unconfirmed`. Falta la norma o la tabla oficial.
- [ ] **Carta de pago de hipoteca** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`add-not-mortgage-release`): falta la inscripción de la cancelación en la DGR.
- [ ] **Certificado del Registro de Testamentos** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`add-not-will-registry-certificate`): faltan las inscripciones.
- [ ] **Fideicomiso, solo certificación de firmas** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`add-not-trust-signature-certification`): falta el arancel por escritura.
- [ ] **Libro recetario de farmacia** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) (`add-pharmacy-prescription-book`): faltan las habilitaciones ante el MSP.
- [x] **Proyectos de inversión, auditoría y estudios actuariales** ([#18](https://github.com/leomenini/Timbres-uy/issues/18)) (`add-investment-audit-actuarial`): falta modelar la reducción para PYME (la tarjeta muestra el monto pleno).
  - Cerrado el 1/1/2027: la tabla 2027 de la CJPPU dice "En caso de PYMES la prestación será del 50%" (`harness/fixtures/cjppu/valores-timbres-profesionales-2027.pdf`). Cargado como condición de la celda, sin monto fijo para que no quede viejo; no hay un campo para "la mitad del monto" y agregarlo sería un cambio de esquema.

### Leyes que cita mal el handoff del 29/12

Comprobadas en IMPO el 1/1/2027 con `get()` e `impoJson()` de `harness/lib.ts`. No usarlas como fuente.

| Cita del handoff | Lo que es en IMPO | La que corresponde |
|---|---|---|
| Ley 16.871 "de 2006", registros | `16871-2006` no existe (página de login) | Ley 16.871 de 28/09/1997, Ley de Registros Públicos |
| Ley 14.948, registros | `14948-1979` no existe (página de login) | sin confirmar |
| Ley 17.686, fideicomiso | salida de una delegación del Ejército | Ley 17.703 de 27/10/2003, Ley de Fideicomiso |
| Ley 17.234, farmacias | Sistema Nacional de Áreas Naturales Protegidas | sin confirmar |
| Ley 17.696, "Impuesto a las Grandes Empresas" | contratación de zafrales del INAME | ese impuesto no existe |
| Ley 17.279, fomento de inversiones | aprobación del Protocolo de Kioto | Ley 16.906 de 07/01/1998, Ley de Inversiones |
| Ley 19.075, tasas judiciales | matrimonio igualitario | Ley 16.134 |
| Ley 16.134, art. 91, "sin estimación" | materia penal | art. 87 (la escala) |
| Ley 16.134, art. 92, "Juzgado de Paz" | exoneración del trabajador | art. 87 (la escala) |

Además, el handoff trata los $ 38 del art. 71 como un "valor actualizado": son la base de 2004. Y no pudimos leer los dos pliegos de Compras Estatales que cita (HTTP 403).

### Valor vigente sin fuente oficial

- [ ] **Montepío notarial en 20 trámites de Escribanos** ([#13](https://github.com/leomenini/Timbres-uy/issues/13)) (por ejemplo, Carta poder motos y Título automotor de 201 a 400 UR): son cantidades que la tabla de la Caja no publica, así que se calculan con la tasa del 19 %, que no tiene norma cargada. Ver el ítem de la tasa en la sección 1.

## 1. Montos que el sitio muestra hoy

### Montepío notarial

- [ ] **Posible error. Tasa del 19 % con una norma que dice 18 %.** ([#13](https://github.com/leomenini/Timbres-uy/issues/13)) `notarial-montepio` (Montepío notarial), `data/rates/notarial-montepio.yaml`, `rates[0]` y `rates[1]`, `status: unconfirmed`, `source_norm: law-10062`.
  - Por qué: la Ley 10.062, art. 18, dice 18 %. La Ley 19.826, art. 9 (texto del art. 30 de la Ley 17.437), dice 18,5 % para escribanos activos. La Caja publica 19 %. La norma que fija el 19 % no está cargada. Todos los montepíos calculados dependen de esta tasa.
  - Verificar: fuente a buscar. En IMPO, el acto de la revisión cuatrienal del art. 31 de la Ley 17.437 (texto de la Ley 19.826, art. 10). En la Caja Notarial, las resoluciones del Directorio sobre la tasa de aportación. La fixture `caja-notarial/tasas-de-aportacion-y-frl.html` no sirve: trae la de los empleados de escribanía (18,5 %).
  - Cambiar: `source_norm` a la norma encontrada y `status: sourced`. Si no aparece, queda `unconfirmed` y se abre un issue.

- [ ] **Posible error. Regla de redondeo inferida.** ([#13](https://github.com/leomenini/Timbres-uy/issues/13)) `notarial-montepio`, `data/rates/notarial-montepio.yaml`, `base_rounding: up` y `evidence.rounding`.
  - Por qué: la regla (honorario = ⌈n × UR⌉, aporte = round(0,19 × honorario)) sale de los 10 valores de la tabla de la Caja, no de una norma. Hoy da 18 montos del 2º semestre que el sitio muestra como calculados: 4 UR (`not-act-2`), 8 UR (`not-act-9`), 18 UR (`add-not-reciprocal-mandates`), 40 UR (`add-not-trust-signature-certification`) y los testimonios de cada foja siguiente y de 3 a 16 fojas, salvo el de 7 (`not-act-13` a `not-act-27`, menos `not-act-18`).
  - Verificar: preguntar a la Caja Notarial si existe una norma o resolución que fije el redondeo del honorario hacia arriba. Revisar también sus "Preguntas frecuentes sobre arancel" (`/innovaportal/v/5070/1/caja2026/...`).
  - Cambiar: si aparece, citarla en `evidence.rounding`. Los montos calculados siguen `unconfirmed` mientras la tasa lo esté.

- [ ] **Sin fuente oficial. Montepío de 3 UR, 2º semestre 2026: $ 1.095.** ([#13](https://github.com/leomenini/Timbres-uy/issues/13)) `data/amounts/notarial-montepio.yaml`, `quantity: 3`, `status: unconfirmed`. Lo usan `not-act-1` (Carta poder motos) y `not-act-6` (Certificado de firma prenda de automotores).
  - Por qué: solo lo publica la AEU. La tabla de la Caja no trae 3 UR.
  - Verificar: con la regla de arriba da ⌈3 × 1.921,36⌉ = 5.765 y 0,19 × 5.765 = 1.095,35, o sea $ 1.095: coincide. Pedirle a la Caja la tabla completa, o una confirmación escrita.
  - Cambiar: si la Caja lo confirma, `source_norm: caja-notarial-contribution-table-2026` (o la que corresponda), evidencia nueva y `status: sourced`. Si no, queda como está.

- [ ] **Sin fuente oficial. Cantidad de UR de cada acto notarial.** ([#14](https://github.com/leomenini/Timbres-uy/issues/14)) `data/procedures/notaries.yaml`, campo `quantity` de 37 filas (28 impresas y 9 agregadas).
  - Por qué: la cantidad no tiene evidencia en `data/`. Solo está la referencia al artículo del Arancel (`reference`: 2F, 6B, 20Ñ…), y las 16 filas de testimonio (`not-act-13` a `not-act-28`) ni eso. El Arancel lo sanciona la AEU, así que es fuente gremial (`docs/sources.md`, sección 5).
  - Verificar: abrir el Arancel Oficial de la Caja (`/innovaportal/file/3523/5/arancel_notarial_oficial_actualizado_a_octubre_de_2025.pdf`, sha256 `880da854…` en `docs/sources.md`) y comparar artículo por artículo:
    - [ ] `not-act-1` 2F, 3 UR; `not-act-2` 2F, 4 UR; `add-not-power-of-attorney` 2F, 12 UR; `add-not-reciprocal-mandates` 2F, 18 UR. La misma referencia da cuatro valores: confirmar que son literales distintos.
    - [ ] `not-act-3` I, 0,5 UR; `not-act-4` 6B, 1 UR; `not-act-5` 6D-6E, 2 UR; `not-act-6` 20C, 3 UR.
    - [ ] `not-act-7` 20N, 6 UR; `not-act-8` a `not-act-10` 20Ñ, 6, 8 y 12 UR; `not-act-11` 1-II-A, 12 UR.
    - [ ] `not-act-12` art. 8, 0,5 UR por 2 fojas; `not-act-13` 0,1 UR por foja siguiente; `not-act-14` a `not-act-28`, de 0,6 a 2 UR.
    - [ ] Agregadas: `add-not-will` art. 3, 12 UR (mínimo); `add-not-marriage-agreements` 2B, 12 UR; `add-not-family-home` 2C, 12 UR; `add-not-notarial-record` art. 11, 6 UR (mínimo); `add-not-private-document-protocolization` 10A, 6 UR; `add-not-trust-signature-certification` 20U y 18, 40 UR (mínimo); `add-not-mortgage-release` 20M, 6 UR.
  - Cambiar: corregir `quantity` o `reference` donde no coincida. El estado del montepío no cambia por esto.

- [ ] **Posible error. "máx. 30 UR" contra 20 UR.** ([#14](https://github.com/leomenini/Timbres-uy/issues/14)) `not-act-3` (Certificado carta poder BPS, máx. 30 UR), `data/procedures/notaries.yaml`.
  - Por qué: la exención registral de cartas poder para cobrar jubilaciones y pensiones (`exemption-registry-pension-power-of-attorney-*`, Decreto 553/986, art. 8) pone el tope en 20 UR. Puede ser otro tope, el del Arancel, pero no está verificado.
  - Verificar: literal I del Arancel Oficial. Comparar el tope con el nombre de la fila.
  - Cambiar: el `name` si el tope es otro.

- [ ] **Posible error. Fila duplicada.** ([#14](https://github.com/leomenini/Timbres-uy/issues/14)) `not-act-11` (Título automotor, ref. 1-II-A, 12 UR) y `not-act-10` (Título automotor de más de 401 UR, ref. 20Ñ, 12 UR), `data/procedures/notaries.yaml`.
  - Por qué: mismo nombre y mismo monto, con dos referencias distintas. La búsqueda devuelve las dos.
  - Verificar: qué acto cubre el art. 1-II-A del Arancel (¿título por escritura?) y si se distingue del 20Ñ.
  - Cambiar: renombrar `not-act-11` según el Arancel. Marcarla como corrección si cambia el nombre impreso.

### Abogados: filas que se contradicen (hallazgos R6 a R9 de la planilla impresa)

- [ ] **Posible error. R9, Escritos en general.** ([#15](https://github.com/leomenini/Timbres-uy/issues/15)) `ld-filings-general`, `data/procedures/lawyers.yaml`.
  - Por qué: lleva impuesto judicial (escala y sin monto) y timbre de $ 44 (`cjppu-court-filing`). Ese timbre es, por su nombre, el de los escritos "no comprendidos en el art. 88 de la Ley 16.134", o sea sin impuesto judicial: la fila se contradice sola. La fila del frente (sin IJ, $ 44) se fusionó en esta en `ab7a48d`, así que el sitio muestra solo la versión dudosa.
  - Verificar: Ley 16.134, art. 88 (en IMPO, `/bases/leyes/16134-1990/88`; no está en las fixtures) contra la Ley 17.738, art. 71 A (fixture `impo/ley-17738-2004-art71.json`).
  - Cambiar: o se sacan las dos celdas `court-tax`, o el timbre pasa a `cjppu-general-filing`. Lo decide Leo.

- [ ] **Posible error. R6, Ejecuciones: $ 44 o $ 270.** ([#15](https://github.com/leomenini/Timbres-uy/issues/15)) `ls-executions`, `ld-executive-lawsuit-credits` y `add-ld-enforcement-lawsuit` usan `cjppu-court-filing` ($ 44); `ld-credit-enforcement-lawsuit` usa `cjppu-general-filing` ($ 270). Las cuatro pagan impuesto a las ejecuciones, no impuesto judicial.
  - Por qué: la planilla impresa ya era inconsistente y la carga lo copió. Además, la marca `review: [R6]` está en la celda de la tasa, no en la del timbre profesional.
  - Verificar: si la ejecución queda "no comprendida en el art. 88" (Ley 16.134, art. 88; Ley 16.170, arts. 480 a 482). Si hace falta, consultar a la CJPPU.
  - Cambiar: unificar el timbre de las cuatro filas y mover `review: [R6]` a la celda `professional-stamp`.

- [ ] **Posible error. R8, Intimaciones de pago.** ([#15](https://github.com/leomenini/Timbres-uy/issues/15)) `ls-payment-demands` (tasa y $ 44) contra `ld-payment-demand-court` (tasa, escala, $ 270 y vicésima) y `ld-payment-demand-bailiff` (tasa y $ 270).
  - Por qué: frente y dorso de la planilla no coinciden, y el sitio muestra las tres.
  - Verificar: Ley 16.134, arts. 88 y 90 (IMPO; el 90 no tiene fixture) y Ley 17.738, art. 71 A y B.
  - Cambiar: alinear las celdas o aclarar en el `name` en qué se diferencia cada fila.

- [ ] **Posible error. R7, Vicésima en inconstitucionalidad.** ([#15](https://github.com/leomenini/Timbres-uy/issues/15)) `ls-unconstitutionality` lleva vicésima ($ 1.030); `ld-unconstitutionality-lawsuit` no.
  - Verificar: Ley 17.738, art. 71 B (fixture `impo/ley-17738-2004-art71.json`): la vicésima grava "todas las instancias de cada procedimiento de jurisdicción contenciosa o voluntaria o penal". Definir si la acción de inconstitucionalidad entra. Si no queda claro, consultar a la CJPPU.
  - Cambiar: agregar o sacar la celda `vicesima` en una de las dos filas.

- [ ] **Sin fuente oficial. Proceso penal, defensa particular.** ([#16](https://github.com/leomenini/Timbres-uy/issues/16)) `add-ld-criminal-proceedings`, celda `professional-stamp` con `applies: unconfirmed`.
  - Por qué: que corresponda el timbre de $ 44 no está leído en ninguna norma.
  - Verificar: Ley 17.738, art. 71 A (escritos ante órganos jurisdiccionales no comprendidos en el art. 88) y Ley 16.134, art. 88. Consultar a la CJPPU.
  - Cambiar: `applies: sourced` con evidencia, o cambiar el gravamen.

### Público: filas de la planilla con hallazgo R10

- [ ] **Posible error. Certificación de receta médica: $ 170 impreso, $ 44 en el sitio.** ([#17](https://github.com/leomenini/Timbres-uy/issues/17)) `pub-medical-prescriptions`, `data/procedures/public.yaml`, `printed_amount: "170"`, gravamen `cjppu-prescription`.
  - Verificar: en la tabla CJPPU 2026 (fixture `cjppu/valores-timbres-profesionales-2026.pdf`), si "certificación de receta" es receta ($ 44) o certificado ($ 170).
  - Cambiar: el gravamen si corresponde certificado. Si no, se deja y la corrección queda marcada.

- [ ] **Posible error. Receta óptica como "producto medicamentoso".** ([#17](https://github.com/leomenini/Timbres-uy/issues/17)) `pub-optical-prescriptions`, gravamen `cjppu-prescription` (Recetas de productos medicamentosos).
  - Por qué: una receta de lentes no receta un medicamento.
  - Verificar: qué inciso del art. 71 cubre la receta óptica, en la tabla CJPPU 2026 o consultando a la CJPPU.
  - Cambiar: el gravamen, o anotarlo con `note_kind: scope` si la CJPPU lo confirma así.

- [ ] **Posible error. Certificados médicos "de empleados públicos".** ([#17](https://github.com/leomenini/Timbres-uy/issues/17)) `pub-medical-certificates-public-employees`, gravamen `cjppu-certifier-medical-certificate` ($ 44).
  - Por qué: el gravamen es el certificado de quien certifica por función, es decir, el médico que certifica como parte de su cargo. La descripción dice otra cosa: "certificado médico que presentan los funcionarios públicos".
  - Verificar: texto del art. 71 A (fixture `impo/ley-17738-2004-art71.json`) y la tabla CJPPU 2026.
  - Cambiar: `name` (marcado como corrección) y `description`.

- [ ] **Sin fuente oficial. Trámites sin fila en la tabla de la CJPPU.** ([#19](https://github.com/leomenini/Timbres-uy/issues/19)) `pub-infant-registration` (Inscripción de infantes en el Registro Civil, R10) y `pub-company-opening-closing` (Apertura o cierre de empresas): huecos con `reason: no_source`.
  - Verificar: preguntar a la CJPPU qué inciso aplica. Para la inscripción, preguntar también a la DGREC si exige timbre.
  - Cambiar: reemplazar el hueco por un ítem con el gravamen, o dejarlo así.

### Vicésima y tasa judicial

- [ ] **Posible error. Redondeo de la vicésima mínima no documentado.** ([#20](https://github.com/leomenini/Timbres-uy/issues/20)) `vicesima`, `data/rates/vicesima.yaml`, `minimum_factor: 0.15`, `minimum_series: BPC`. Aparece en 33 celdas.
  - Por qué: 0,15 × 6.864 = 1.029,60 y el sitio muestra $ 1.030. La regla de redondeo no está escrita (§6.9: el redondeo se documenta por gravamen). Además, `docs/legal-framework.md` todavía dice "A confirmar la base BPC", y el dato está `sourced`.
  - Verificar: Decreto 244/025, art. 11 (fixture `impo/decreto-244-2025.json`): si la regla del 5/4 alcanza al mínimo de la vicésima. Comparar con la tabla CJPPU 2026.
  - Cambiar: agregar `rounding` a la evidencia y actualizar la tabla de `docs/legal-framework.md`.

- [ ] **Posible error. La vigencia de la tasa judicial sale de circulares.** ([#21](https://github.com/leomenini/Timbres-uy/issues/21)) `court-fee`, `data/amounts/court-fee.yaml`, `source_norm` = `pj-circular-47-2026`, `pj-circular-88-2026` y `pj-circular-146-2026`.
  - Por qué: §6.9 dice que la vigencia sale de la ley o del decreto, nunca de la circular que la anuncia.
  - Verificar: si cada circular cita una acordada o resolución de la SCJ que fija el monto. Fuente a buscar: Poder Judicial, acordadas.
  - Cambiar: `source_norm` a esa acordada. Si la circular es el único acto, anotar la excepción en `docs/legal-framework.md`.

### Tasas registrales (hoy no se muestran)

- [ ] **Sin fuente oficial. Seis tasas de la DGR.** ([#4](https://github.com/leomenini/Timbres-uy/issues/4)) `registry-certificate` ($ 1.265), `registry-filing` ($ 2.530), `registry-certificate-extension` ($ 422), `registry-certificate-urgent` ($ 3.812), `registry-commerce-books` ($ 1.265) y `registry-priority-reservation` ($ 1.265), en `data/amounts/registry-*.yaml`, `status: unconfirmed`. Issue #4.
  - Por qué: los pesos salen de la portada del portal de la DGR. La resolución del MEC que fija la equivalencia no se encontró. El sitio no las muestra: `not-registry-single-fee`, `not-registry-document`, `not-registry-extension` y `not-registry-urgent` tienen hueco `no_source` (R12).
  - Verificar: fuente a buscar. En IMPO, resoluciones del MEC sobre "Servicios Registrales" (Ley 16.736, art. 368: equivalencia cada cuatro meses). En la DGR, su normativa. Si no aparecen, pedido de acceso a la información pública a la DGR.
  - Cambiar: `source_norm`, `from` con la fecha de la resolución, `status: sourced`; después, cambiar los huecos de las cuatro filas por ítems.

- [ ] **Posible error. La equivalencia de la DGR no cuadra con la UR.** ([#4](https://github.com/leomenini/Timbres-uy/issues/4)) Mismos archivos.
  - Por qué: la Ley 16.736, art. 368, fija 3 UR por acto a inscribir, 1,5 UR por certificado y 0,5 UR por ampliación. Los pesos cargados dan $ 843,33 por UR (2.530 / 3; 1.265 / 1,5; 422 / 0,5), cuando la última UR cargada (noviembre 2026) es $ 1.948,97. Además, `from: 2026-12-20` es la fecha en que se vio la página, no una vigencia legal.
  - Verificar: qué valor de UR usa el MEC para la equivalencia, en la misma resolución del ítem anterior.
  - Cambiar: `from` y, si hace falta, los montos.

### Índices

- [ ] **Posible error. Dos saltos raros en la serie de la UR.** ([#22](https://github.com/leomenini/Timbres-uy/issues/22)) `data/indices.yaml`.
  - Por qué: agosto 2025 ($ 1.829,02) queda por debajo de julio 2025 ($ 1.829,06), y marzo 2026 sube 3,2 % en un mes ($ 1.851,83 → $ 1.911,53). Puede estar bien, pero conviene descartar un error de tipeo. Impacto bajo: el montepío solo usa diciembre 2025 y junio 2026.
  - Verificar: Decretos 168/025 y 71/026 en IMPO, y la fixture `impo/valores.html`.
  - Cambiar: `value` si no coincide.

## 2. Condiciones, exenciones y forma de pago

- [ ] **Sin fuente oficial. Escribanos exentos de la vicésima.** ([#20](https://github.com/leomenini/Timbres-uy/issues/20)) `exemption-notaries-vicesima`, `data/exemptions.yaml`, sin `norm`, evidencia = planilla impresa. Lo usa `ld-voluntary-proceedings`.
  - Verificar: si la excepción a los escribanos del art. 71 (fixture `impo/ley-17738-2004-art71.json`, la misma de `exemption-notaries-cjppu-general-filing`) alcanza también al literal B. Si no queda claro, consultar a la CJPPU.
  - Cambiar: `norm: law-17738`, `article: "71"`, evidencia de la fixture y `status: sourced`. Si no alcanza, se borra la exención (avisando qué se borró).

- [ ] **Sin fuente oficial. Escribanos exentos del impuesto judicial en Juzgado de Paz.** ([#21](https://github.com/leomenini/Timbres-uy/issues/21)) `exemption-notaries-court-tax-no-estimate-peace-court`, `data/exemptions.yaml`, sin `norm`, evidencia = planilla impresa. Lo usan `ld-unconstitutionality-exception` y `ld-counterclaim`.
  - Por qué: el art. 93 de la Ley 16.134 (fixture `impo/ley-16134-1990-art93.json`) no nombra a los escribanos. Además, en la planilla el `**` puede valer para toda la celda del IJ ($ 789 y $ 130), y en `data/` solo se cargó para Paz.
  - Verificar: Ley 16.134, arts. 87 a 98, en IMPO; circulares del Poder Judicial.
  - Cambiar: norma y `status: sourced`, o borrar la exención.

- [ ] **Sin fuente oficial. Cómo se paga el impuesto judicial.** ([#21](https://github.com/leomenini/Timbres-uy/issues/21)) `court-tax`, `court-tax-eviction`, `court-tax-no-estimate`, `court-tax-no-estimate-peace-court` y `court-tax-rent-demand`, en `data/payments/*.yaml`, `method: physical_stamp`, `status: unconfirmed`.
  - Por qué: la tasa judicial pasa a ser solo digital en 2027. Para el IJ no se encontró norma que lo lleve a la Ventanilla Única.
  - Verificar: Acordada 8276 (fixture `poder-judicial/94-2026.pdf`) y Resolución DGSA 1379/2026 (fixture `poder-judicial/96-2026.pdf`): si nombran el impuesto judicial.
  - Cambiar: `status: sourced` con la norma que lo diga. Si pasa a digital, una fila de pago nueva con su `from`.

- [ ] **Posible error. R2, "Legalizaciones (solo pago electrónico)".** ([#23](https://github.com/leomenini/Timbres-uy/issues/23)) `not-judicial-legalizations`, `data/procedures/notaries.yaml`.
  - Por qué: el nombre dice solo electrónico, pero `data/payments/wills-and-legalizations-stamp.yaml` dice pago mixto hasta el 31/12/2026 (circular 31/2026) y solo electrónico desde el 1/1/2027. Hasta fin de año el nombre está mal.
  - Verificar: circular 31/2026 (fixture `poder-judicial/31-2026.pdf`).
  - Cambiar: nada si se acepta el desfase de unos días. Si no, sacar "(solo pago electrónico)" del `name` y dejar que lo diga la forma de pago.

- [ ] **Posible error. La nota de la reconvención habla de "la excepción".** ([#23](https://github.com/leomenini/Timbres-uy/issues/23)) `ld-counterclaim`, celda `professional-stamp`, `note`: "Si la excepción va en el mismo escrito que la contestación de la demanda, no se tributa dos veces".
  - Por qué: es el `***` de la planilla, que se aplicó a la excepción de inconstitucionalidad y a la reconvención. Para la reconvención, el texto no encaja.
  - Verificar: preguntarle a quien armó la planilla, o leer el CGP (IMPO) sobre la reconvención en la contestación.
  - Cambiar: reescribir la nota para la reconvención, o sacarla.

- [ ] **Relleno a revisar. Notas de las filas agregadas.** ([#23](https://github.com/leomenini/Timbres-uy/issues/23)) 16 notas (`note`, `note_kind`) salidas de la investigación de agy (`docs/research/2026-12-20-agy.md`), no de una norma leída. El sitio las muestra. Primero las que afirman algo legal:
  - [ ] `add-not-private-document-protocolization`: exentas las protocolizaciones preceptivas de automotores (10 C) y la constitución de SAS (10 E). Comparar con el Arancel, art. 10.
  - [ ] `add-net-worth-return`: excluye personas físicas, núcleos familiares, sucesiones indivisas y cuentas impersonales. Comparar con la tabla CJPPU 2026 y el art. 71 G.
  - [ ] `add-not-will-registry-certificate`: "Se paga por cada información o legalización". Comparar con la Ley 17.707, art. 21 (sin fixture).
  - [ ] `add-not-trust-signature-certification`: "Por encima del mínimo rige un porcentaje con tope". Arancel, arts. 18 y 20 U.
  - [ ] `add-not-reciprocal-mandates`: "Honorario de poder más 50 %". Arancel, art. 2 F.
  - [ ] `add-accountant-income-certificate`: encaja en el 71 A y no en el G. Tabla CJPPU 2026.
  - [ ] `add-human-use-medicines`: "Se liquida mensualmente ante la CJPPU". Ley 17.738, art. 71 D, y Decreto 67/005.
  - [ ] `add-construction-plans-architecture` y `add-construction-plans-other`: "Se recauda con el Aporte Unificado de la Construcción". Art. 71 E; BPS.
  - [ ] `add-survey-plans`: recargo por parcela en fraccionamiento (no modelado) y "Lo exige Catastro". Art. 71 F.
  - [ ] `add-transfer-with-survey-plan`: "Lo controla el Registro de la Propiedad". Art. 71 F.
  - [ ] `add-medical-instruments-import` y `add-dental-instruments-import`: "Lo controla Aduanas". Art. 71 H. Que la venta del fabricante tenga una tasa menor sí cierra con `data/rates/` (1 % y 2 %; 5 % y 10 %).
  - [ ] `add-public-translation`: si se legaliza ante el Poder Judicial, se suma la legalización. Fuente: Poder Judicial, legalizaciones.
  - [ ] `add-dental-certificates` y `add-agronomy-veterinary-documents`: aclaraciones de alcance; confirmar contra el nombre del gravamen.
  - Cambiar: corregir o sacar la nota. Si una nota cambia lo que se paga, pasa a `note_kind: condition`.

- [ ] **Relleno a revisar. Alcance de las exenciones parafraseado.** ([#23](https://github.com/leomenini/Timbres-uy/issues/23)) `data/exemptions.yaml`, campo `scope` de 42 exenciones `sourced` (16 textos distintos). El sitio muestra el `scope`, no el extracto. Comparar cada `scope` con su `evidence.excerpt` y la fixture, empezando por los más largos:
  - [ ] Ley 16.134, art. 93 (`exemption-court-tax-*-art93`, 5 exenciones): lista de siete supuestos resumida.
  - [ ] Ley 16.462, art. 149, con remisión a la Ley 16.320, art. 364 (`exemption-court-fee-art364`): la lista sale del art. 364, que el extracto no muestra. Fixture `impo/ley-16320-1992-art364.json`.
  - [ ] Ley 17.738, art. 71, escribanos y BPS civil (`exemption-notaries-cjppu-general-filing`): la salvedad del art. 185 de la Constitución.
  - [ ] Ley 17.738, art. 71, asistencia gratuita e IAMC (`exemption-public-free-care-*`).
  - [ ] Ley 18.078, art. 1 (`exemption-free-legal-clinics-*`, 8 exenciones): "sujeto a las condiciones que fije el Poder Ejecutivo".
  - [ ] Ley 16.134, art. 92 (`exemption-labour-*`, 5 exenciones): la parte del empleador condenado con costos.
  - [ ] Decreto 553/986, art. 8, y Leyes 17.296, art. 316, y 16.736, art. 368 (`exemption-registry-*`).
  - Cambiar: ajustar `scope` al texto de la norma. No cambia el estado.

## 3. Descripciones y alias

- [ ] **Posible error. La vicésima "solo en procesos contenciosos".** ([#20](https://github.com/leomenini/Timbres-uy/issues/20)) `not-professional-vicesima`, `description`: "se paga en los escritos judiciales de procesos contenciosos".
  - Por qué: el extracto de `data/rates/vicesima.yaml` (Ley 17.738, art. 71 B) dice "jurisdicción contenciosa o voluntaria o penal, arbitraje o consultoría".
  - Cambiar: la `description`, según ese texto.

- [ ] **Posible error. "Libros" como rúbrica.** ([#24](https://github.com/leomenini/Timbres-uy/issues/24)) `not-professional-books` (Libros), `description`: "Rúbrica de los libros de comercio de una empresa".
  - Por qué: el gravamen es `cjppu-commerce-books`, "Certificación de libros de comercio y registros contables" (CJPPU). La rúbrica es un acto de la DGR (`registry-commerce-books`).
  - Verificar: art. 71 G y la tabla CJPPU 2026.
  - Cambiar: la `description`.

- [ ] **Relleno a revisar. Descripciones con afirmaciones legales.** ([#24](https://github.com/leomenini/Timbres-uy/issues/24)) Las redactó una IA (`7c457b2`, "AI-drafted, under review"). Revisar estas primero, contra la fuente que se indica:
  - [ ] `ld-jactancia-lawsuits` (Jactancias): "contra quien afirma públicamente tener un derecho sobre otro". Fuente: CGP, en IMPO; buscar el artículo de la jactancia.
  - [ ] `ld-other-executive-lawsuits` (monitorias): "el juez ordena pagar antes de oír al deudor". Fuente: CGP, proceso monitorio.
  - [ ] `not-act-12` (Testimonio por exhibición): "copia que el escribano certifica como fiel al original". Fuente: Arancel, art. 8.
  - [ ] `not-professional-itp` (Pago de ITP): "se presenta al comprar o vender un inmueble". El ITP también alcanza otras transmisiones. Fuente a buscar: DGI, texto ordenado del ITP.
  - [ ] `add-not-family-home` (Bien de familia): "no pueda embargarse ni venderse libremente". Fuente a buscar: ley de bien de familia, en IMPO.
  - [ ] `not-judicial-legalizations`: "para que el documento valga en el exterior o ante otros organismos". La apostilla es de Cancillería. Fuente: Poder Judicial, legalizaciones.
  - [ ] `add-not-will-registry-certificate`: "si una persona fallecida dejó testamento registrado". Fuente: Ley 17.707, art. 21.
  - [ ] `add-human-use-medicines`: "venta por el fabricante o importador a los distribuidores". Fuente: Ley 17.738, art. 71 D.
  - [ ] `ls-conciliations`: "ante un juez"; `ld-prior-conciliation-petition` y `ld-conciliation-hearing`. Fuente: CGP, conciliación previa.
  - [ ] `ls-departmental-peace-courts`: "atiende asuntos de menor monto". Fuente: Poder Judicial, competencia de los Juzgados de Paz.
  - [ ] `ls-tca-filings`: "juzga reclamos contra actos del Estado". Fuente: Constitución, sección del Tribunal de lo Contencioso Administrativo (IMPO).
  - [ ] `ls-executions` y `ld-credit-enforcement-lawsuit`: qué es ejecución y qué es ejecutivo. Fuente: CGP.
  - [ ] `not-registry-urgent`: "entregado en menos tiempo". Fuente: Ley 16.226, art. 261 (fixture `impo/ley-16226-1991-art261.json`).
  - Cambiar: corregir la `description`. Sin cambio de estado: las descripciones no tienen.

- [ ] **Relleno a revisar. El resto de las descripciones.** ([#24](https://github.com/leomenini/Timbres-uy/issues/24)) 124 en total: 53 en `lawyers.yaml`, 36 en `notaries.yaml` y 35 en `public.yaml`. Las 16 de testimonio por fojas no tienen. Leerlas de una vez, buscando términos mal usados o ejemplos que no correspondan al trámite.

- [ ] **Relleno a revisar. Alias de búsqueda.** ([#24](https://github.com/leomenini/Timbres-uy/issues/24)) 13 filas con `aliases`: `ls-lawsuits-civil-family` (divorcio, juicio, tenencia), `ls-successions` (herencia), `ls-precarious-evictions`, `ls-evictions` y `ld-eviction-lawsuit` (alquiler, arrendamiento, inquilino), `ls-labor` (despido, juicio laboral, trabajo), `ls-alimony` (alimentos, pensión), `ld-main-lawsuit` (juicio), `not-act-7` a `not-act-11` (compraventa).
  - Por qué: "pensión" también lleva a la jubilación (BPS) y "compraventa" de inmuebles cae en títulos de vehículos.
  - Cambiar: sacar o precisar los alias que lleven a una fila equivocada.

## 4. Trazabilidad

Para bajar un documento oficial como fixture: `npm run harness:fixture <url>` (chequea la página de login de IMPO, anota el manifest e imprime el bloque `evidence`).

- [ ] **No trazable. Extractos que resumen una tabla en lugar de citarla** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) (D-022; el test `db/evidence.test.ts` los tiene en una lista y no acepta nuevos). `data/amounts/court-tax-eviction.yaml`, `court-tax-no-estimate.yaml` y `data/brackets/court-tax-rent-demand.yaml`, `court-tax.yaml` (Decreto 3/026), y `data/amounts/notarial-montepio.yaml` #1 (tabla de la Caja Notarial).
  - Verificar: abrir el fixture (`harness/fixtures/impo/decreto-3-2026.json`, `caja-notarial/datos-para-la-aportacion.html`) y copiar el texto literal que contiene el valor.
  - Cambiar: reemplazar `excerpt` por la cita literal (se puede saltear texto con `[...]`) y sacar la fila de la lista `PARAPHRASED` del test.
- [ ] **No trazable. Valores `sourced` sin fixture.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) `data/rates/enforcement-tax.yaml` (Ley 16.170, art. 480). Resuelto el 27/12/2026: `wills-and-legalizations-stamp.yaml` #1 y #2 (fixtures `impo/decreto-144-2025.json` y `decreto-4-2026.json`, con el mismo hash que la evidencia).
  - Verificar: bajar cada documento de IMPO con `?json=true`, guardarlo en `harness/fixtures/impo/` y anotarlo en `manifest.tsv` con su sha256.
  - Cambiar: que el `sha256` de la evidencia coincida con el del manifest; el test lo comprueba.

- [ ] **No trazable. Índices sin evidencia.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) `data/indices.yaml`: 24 valores (6 BPC y 18 UR) con `norm`, sin hash ni fixture.
  - Por qué: los que pesan hoy no tienen fixture: la UR de junio 2026 (Decreto 139/026, montepío del 2º semestre) y la de diciembre 2025 (Decreto 299/025, 1er semestre). La BPC 2026 ya tiene fixture (`impo/decreto-11-2026.json`, 27/12/2026); faltan las de 2025 y anteriores a 2021.
  - Verificar: bajar el JSON de IMPO (`/bases/decretos/{n}-{año}?json=true`, chequeando que no sea la página de login), guardarlo en `harness/fixtures/impo/` y anotarlo en `manifest.tsv`.
  - Cambiar: si el esquema de índices no admite evidencia, alcanza con la fixture.

- [ ] **No trazable. Normas que crean gravámenes, sin fixture.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) Enlaces de `data/norms.yaml` sin copia en `harness/fixtures/`:
  - [x] Ley 17.707, art. 21 (crea el timbre de Testamentos y Legalizaciones). Fixture `impo/ley-17707-2003-art21.json` (27/12/2026).
  - [ ] Ley 16.134, arts. 87, 90 y 95 (impuesto judicial), y el 88, que se cita en filas y nombres pero no está cargado como norma.
  - [ ] Ley 10.062, art. 18 (montepío).
  - [ ] Ley 17.856, art. 1 (BPC en lugar del salario mínimo, base de la vicésima mínima).
  - [ ] Ley 16.170, art. 480 (impuesto a las ejecuciones).
  - Verificar: bajar cada artículo en JSON de IMPO y confirmar que el `<title>` no sea "Ingreso - IMPO" (IMPO devuelve 200 con login: `docs/sources.md`). Agregarlo a `manifest.tsv`.

- [ ] **No trazable. Hashes de evidencia que no están en el manifiesto.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25))
  - [ ] `data/rates/enforcement-tax.yaml`: Ley 16.170, art. 480, sha256 `ec2cf773…`.
  - [ ] `data/rates/notarial-montepio.yaml`, `also[0]`: Ley 10.062, art. 18, sha256 `c9455427…`, sin `captured_at`.
  - [ ] `data/rates/vicesima.yaml`, `minimum_basis`: Ley 17.856, art. 1, sha256 `077913df…`, sin `captured_at`. Además, el `excerpt` es una paráfrasis armada con dos normas, no texto literal.
  - [x] `data/amounts/wills-and-legalizations-stamp.yaml`: Decretos 144/025 y 4/026 en JSON de IMPO. Fixtures agregadas el 27/12/2026; los hashes coinciden. En el manifiesto están los PDF de Presidencia `2025-07-mef_78.pdf`, `2026-01-mef_240.pdf` y `2026-01-mef_242.pdf`: confirmar que son esos decretos y apuntar la evidencia ahí, o agregar los JSON.
  - Cambiar: agregar la fixture y la fila del manifiesto, completar `captured_at` y reemplazar el extracto parafraseado por texto literal.

- [ ] **No trazable. Un hash para dos artículos.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) `data/rates/notarial-montepio.yaml`, `also[1]` y `also[2]`: Ley 19.826, arts. 9 y 10, con el mismo sha256 `232f19bb…`, que es el de la ley entera (`impo/ley-19826-2019.json`). Sin `captured_at`.
  - Cambiar: apuntar la URL a la ley entera, o bajar cada artículo y usar su hash.

- [ ] **No trazable. La planilla impresa como evidencia.** ([#25](https://github.com/leomenini/Timbres-uy/issues/25)) `exemption-notaries-vicesima` y `exemption-notaries-court-tax-no-estimate-peace-court` citan `docs/printed-sheet/printed-sheet-2026-h2.md` en GitHub. Es un documento propio, no una fuente, y la URL apunta a `main`, que cambia. Sin `captured_at`.
  - Cambiar: se resuelve con los dos ítems de la sección 2. Mientras tanto, completar `captured_at`.

- [ ] **No trazable. Los códigos de hallazgo no están definidos.** ([#26](https://github.com/leomenini/Timbres-uy/issues/26)) `review: [R2]`, `[R6]` a `[R10]` y `[R12]` en `data/procedures/*.yaml`. Ningún documento del repo dice qué es cada uno (`docs/glossary.md` solo da el término).
  - Cambiar: una tabla código → hallazgo en `docs/legal-framework.md`, sección "Correcciones a la planilla impresa".

Sin acción, por diseño: los `avisos.pdf` del Diario Oficial (valores CJPPU 2026 y 2027) y la página de la AEU no se guardan como fixture. Quedan URL, hash y extracto (`docs/sources.md`), y los hashes coinciden.

## 5. Agentes de venta

Cómo arreglar un punto `locality`: limpiar la dirección y volver a geocodificar con Nominatim según `docs/sales-agents.md`. Si no da, ubicarlo a mano en OpenStreetMap, o pedirle al organismo la dirección exacta. Después, `precision: exact` (o `street`) y `source` según de dónde salió. Las coordenadas de Google no se pueden copiar.

- [ ] **Ubicación. CJPPU: 80 agentes en el centro de la localidad.** ([#27](https://github.com/leomenini/Timbres-uy/issues/27)) `data/sales-agents/cjppu.yaml`, `location.precision: locality`.

  | Departamento | Agentes |
  |---|---|
  | Canelones | 20 |
  | Montevideo | 12 |
  | Maldonado | 12 |
  | Treinta y Tres | 5 |
  | Colonia, Rocha, San José | 4 cada uno |
  | Soriano, Tacuarembó | 3 cada uno |
  | Artigas, Florida, Lavalleja, Salto | 2 cada uno |
  | Cerro Largo, Durazno, Flores, Paysandú, Río Negro | 1 cada uno |

  <details><summary>Ids</summary>

  - Artigas: `cjppu-56402` `cjppu-56120`
  - Canelones: `cjppu-56401` `cjppu-50062-3` `cjppu-57860` `cjppu-56144` `cjppu-56340` `cjppu-50062-13` `cjppu-50134` `cjppu-50062-4` `cjppu-57857` `cjppu-56231` `cjppu-57852` `cjppu-50141` `cjppu-50062-23` `cjppu-50191` `cjppu-50200` `cjppu-57873` `cjppu-58907` `cjppu-50107` `cjppu-56396` `cjppu-57415`
  - Cerro Largo: `cjppu-58078`
  - Colonia: `cjppu-56151` `cjppu-58642` `cjppu-50199` `cjppu-56159`
  - Durazno: `cjppu-56242`
  - Flores: `cjppu-50062-10`
  - Florida: `cjppu-56322` `cjppu-57717`
  - Lavalleja: `cjppu-56298` `cjppu-57868`
  - Maldonado: `cjppu-56325` `cjppu-56324` `cjppu-56382` `cjppu-50222` `cjppu-50062-15` `cjppu-50062-14` `cjppu-50123` `cjppu-57406` `cjppu-50218` `cjppu-50118` `cjppu-50287` `cjppu-56299`
  - Montevideo: `cjppu-50063` `cjppu-50227` `cjppu-50180` `cjppu-50225` `cjppu-56225` `cjppu-50209` `cjppu-55314` `cjppu-50150` `cjppu-56180` `cjppu-56182` `cjppu-50303` `cjppu-50195`
  - Paysandú: `cjppu-50182`
  - Río Negro: `cjppu-56350`
  - Rocha: `cjppu-56146` `cjppu-56375` `cjppu-55678` `cjppu-56103`
  - Salto: `cjppu-56403` `cjppu-50201`
  - San José: `cjppu-56423` `cjppu-50240` `cjppu-57853` `cjppu-57380`
  - Soriano: `cjppu-50259` `cjppu-56155` `cjppu-56404`
  - Tacuarembó: `cjppu-50062-25` `cjppu-56383` `cjppu-50117`
  - Treinta y Tres: `cjppu-50297` `cjppu-50149` `cjppu-56166` `cjppu-50062-26` `cjppu-50138`

  </details>

- [ ] **Ubicación. Caja Notarial: 21 agentes en el centro de la localidad.** ([#27](https://github.com/leomenini/Timbres-uy/issues/27)) `data/sales-agents/caja-notarial.yaml`. Montevideo 8, Canelones 4, Maldonado 4, San José 2, Colonia 1, Soriano 1 y Tacuarembó 1.

  <details><summary>Ids</summary>

  - Canelones: `caja-notarial-abitab-72-20-ciudad-de-la-costa` `caja-notarial-abitab-72-19-parque-del-plata` `caja-notarial-redpagos-san-luis-san-luis` `caja-notarial-estudio-juridico-camejo-tala`
  - Colonia: `caja-notarial-fodere-maria-veronica-ombues-de-lavalle`
  - Maldonado: `caja-notarial-kiosco-de-los-argentinos-piriapolis` `caja-notarial-cambio-gales-punta-del-este` `caja-notarial-punta-planos-srl-punta-del-este` `caja-notarial-mini-shop-san-carlos`
  - Montevideo: `caja-notarial-abitab-cooper-montevideo` `caja-notarial-agencia-abitab-13-2-montevideo` `caja-notarial-cambio-gales-montevideo` `caja-notarial-cambio-gales-montevideo-8` `caja-notarial-cambio-gales-montevideo-2` `caja-notarial-el-paquin-ltda-montevideo` `caja-notarial-kiosco-diagonal-montevideo` `caja-notarial-red-rivera-montevideo`
  - San José: `caja-notarial-sep-consultores-ciudad-del-plata` `caja-notarial-marymar-playa-pascual`
  - Soriano: `caja-notarial-papeleria-bellota-dolores`
  - Tacuarembó: `caja-notarial-encendido-informatico-fierro-tacuarembo`

  </details>

- [ ] **Ubicación. Dos agentes sin ubicación, y es el mismo local.** ([#27](https://github.com/leomenini/Timbres-uy/issues/27)) `cjppu-56326` (Gales, "Ruta 8 km 17500, Ed. Biotec L. 07", localidad "Montevide", departamento Montevideo) y `caja-notarial-cambio-gales-zonamerica` ("Ruta 8, km 17,500, edificio Explora, local 007", Zonamérica, departamento Canelones). No salen en el mapa.
  - Por qué: las dos listas no coinciden ni en el edificio ni en el departamento, y "Montevide" está cortado.
  - Verificar: ubicar Zonamérica en OpenStreetMap y preguntarle a Gales, o a cada organismo, el edificio y el local.
  - Cambiar: `location` en los dos y el departamento que corresponda.

- [ ] **Ubicación. Nombres de localidad que parten el selector.** ([#28](https://github.com/leomenini/Timbres-uy/issues/28)) El selector de localidad (`web/src/lib/data.ts`) solo normaliza " Y " en el departamento, así que estas variantes salen como entradas distintas:
  - "Bella Union" y "Bella Unión" (CJPPU, Artigas).
  - "Ciudad del Plata" (Caja) y "Ciudad Del Plata" (CJPPU); lo mismo con "Parque del Plata" y "Punta del Este".
  - "Montevide" (`cjppu-56326`).
  - De paso: "Rodriguez" (Rodríguez), "Colonia Del Sacramento", "Médanos De Solymar", "Santa Clara De Olimar" y "Treinta Y Tres" vienen así de la fuente.
  - Cambiar: corregir `locality` en `data/sales-agents/cjppu.yaml`, o normalizar en el sitio. La decisión es de diseño: preguntar antes.

## Lo que quedó afuera

- Las 44 exenciones tienen `from: 2026-01-01`, que es convencional y no la fecha de cada ley. El sitio no muestra ese campo, así que no entró en la lista.
- Los huecos `not_modeled` (Fondo Gremial, inscripción en DGR, reducción PYME y otros) son cosas que no se modelaron, no datos sin verificar.
- El "Mín. Inc. A" del aviso CJPPU ($ 43 en 2026, $ 46 en 2027) no está en `data/`. Sigue como pregunta abierta en `docs/sources.md`.

