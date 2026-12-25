# Glosario y nombres en el código

Es la única fuente de traducciones. Si aparece un concepto nuevo, se agrega acá en el mismo PR que lo usa.

## Términos del dominio

| Término | Qué es |
|---|---|
| Timbre profesional | Prestación a favor de la CJPPU (Ley 17.738, art. 71), que paga el usuario del servicio. Montos fijos, anuales desde 2026 (Ley 20.410, art. 18) |
| Vicésima | 5 % del honorario de arancel de los profesionales en cada instancia judicial (art. 71 B). Mínimo actual: $ 1.030 (5 % de 3 BPC; falta confirmar la base normativa del BPC) |
| Montepío notarial | Aporte del escribano a la Caja Notarial: 19 % del honorario de arancel (Ley 17.437 y Ley 19.826). Se paga con timbre o con formulario |
| Fondo Gremial | Escala en UR de la Caja Notarial para actuaciones de más de 5 UR |
| Tasa judicial | Ley 16.462, art. 149. Se ajusta por cuatrimestre (enero, mayo y setiembre) con una circular del Poder Judicial. Pago digital por la Ventanilla Única en Montevideo desde 2026; híbrido (físico o digital) en el Interior, Aduana y escritos sin SIDEJU hasta el 31/12/2026; solo digital en todo el país desde el 1/1/2027 (Acordada 8276, Res. DGSA 1379/2026) |
| Impuesto judicial (IJ) | Ley 16.134, arts. 87–98. Escala por monto del asunto. Se actualiza una vez por año, el 1 de enero, por decreto |
| Timbre Testamentos y Legalizaciones | Ley 17.707, art. 21. Semestral (1/1 y 1/7), por decreto del MEF. Legalizaciones: híbrido hasta el 31/12/2026 y solo electrónico desde el 1/1/2027 (circular 31/2026, que prorrogó la 84/2025 y la 187/2025). Solicitudes al Registro de Testamentos: solo electrónico desde el 1/1/2024 (circular 96/2023) |
| Impuesto a las ejecuciones | 1 % del capital e intereses (Ley 16.170, art. 480). Se paga por depósito, no con timbre del kiosco |
| Tasas registrales | Certificados e inscripciones de la DGR. Hoy la única fuente es la AEU |
| Norma | Cualquier instrumento jurídico: Constitución, ley, decreto, circular, acordada, resolución o tabla oficial |
| UR | Unidad Reajustable, mensual. **Trampa:** para un mismo mes hay una UR "vigente" y una "correspondiente". Ver `legal-framework.md` |
| BPC, IPC, IMS | Base de Prestaciones y Contribuciones, Índice de Precios del Consumo, Índice Medio de Salarios |

## Traducciones fijas para identificadores

| Concepto | Identificador |
|---|---|
| Gravamen (impuesto, tasa o contribución) | `levy` |
| Monto de un gravamen con su vigencia | `levy_amount` |
| Norma / artículo de una norma | `norm` / `norm_article` |
| Organismo | `agency` |
| Trámite / componente de un trámite | `procedure` / `procedure_item` |
| Vigencia | `validity` (`daterange`) |
| Estado: con fuente oficial / a confirmar / propuesto (D-022: no hay "verificado") | `status`: `sourced` / `unconfirmed` / `proposed` |
| Evidencia | `evidence` |
| Naturaleza: impuesto / tasa / contribución especial de seguridad social | `legal_nature`: `tax` / `fee` / `social_security_contribution` |
| Periodicidad de ajuste: anual / semestral / cuatrimestral / mensual / fijo / calculado | `adjustment_period`: `annual` / `semiannual` / `four_monthly` / `monthly` / `fixed` / `computed` |
| Forma de pago: timbre físico / electrónico / mixto / depósito | `method` (en `levy_payment`, por vigencia y alcance): `physical_stamp` / `electronic` / `mixed` / `deposit` |
| Alcance de una forma de pago (todo el país, Interior, Montevideo, una sede) | `scope` |
| Exención (quién o qué no paga un gravamen, y por qué artículo) | `levy_exemption` (`scope`, `norm_id`, `article`) |
| Exención que se muestra junto al monto de una celda | `procedure_item_exemption` |
| Sede: Suprema Corte / Tribunales de Apelaciones / Juzgados Letrados / Juzgados de Paz | `courts`: `supreme-court` / `appeals-court` / `first-instance-court` / `peace-court` |
| Si el gravamen corresponde al trámite: con fuente / a confirmar | `applies`: `sourced` / `unconfirmed` |
| Monto mínimo del arancel (el profesional puede cobrar más) | `amount_role`: `minimum` |
| Monto que decía la planilla impresa antes de corregirlo | `printed_amount` |
| Hallazgo de revisión (R1, R2…) | `review` |
| Tipo de nota: condición (cambia qué se paga) / alcance (aclara) | `note_kind`: `condition` / `scope` |
| Gravamen que corresponde pero no se muestra: sin fuente oficial / sin modelar | `procedure_gap` (`reason`: `no_source` / `not_modeled`) |
| Tipo de norma: constitución / ley / decreto / circular / acordada / resolución / tabla oficial | `kind`: `constitution` / `law` / `decree` / `circular` / `court_rule` / `resolution` / `official_table` |
| Base legal (norma y artículo que crean el gravamen) | `basis_norm_id`, `basis_article` |
| Norma que fija el monto | `source_norm_id` |
| CVE de las circulares del Poder Judicial | `validation_code` |
| Índice económico (UR, BPC, IPC, IMS) | `economic_index` |
| Mes de vigencia / mes correspondiente | `effective_month` / `reference_month` |
| Instancia (local que usa el proyecto) | `instance` |
| Columna de una hoja de la planilla | `heading` (`court-fee`, `court-tax`, `professional-stamp`, `vicesima`, `montepio`, `stamp`) |
| Origen de una fila: impresa en la planilla / agregada | `origin`: `printed` / `added` |
| Sinónimos de un trámite para la búsqueda | `aliases` |
| Descripción corta de un trámite | `description` |
| Gravamen porcentual (tasa, base, mínimo, máximo) | `levy_rate` (`rate`, `base`, `minimum_amount`, `minimum_factor`, `minimum_series`, `maximum_amount`) |
| Cantidad (por ejemplo, UR de un acto notarial) | `quantity` |
| Hojas de la planilla: Abogados, Escribanos, Público | `lawyers` / `notaries` / `public` |
| Agente oficial de venta de valores (timbres) de un organismo; su ubicación, de dónde sale y qué tan precisa es | `sales_agent` (`location_source`: `agency` / `nominatim`; `location_precision`: `exact` / `street` / `locality`) |
| Secciones de una hoja: resumen y detalle por acto (Abogados); actos, registrales, profesionales y judiciales (Escribanos) | `section`: `summary` / `detail`; `acts` / `registry` / `professional` / `judicial` |

Los nombres de instituciones se usan como slug, sin traducir: `cjppu`, `caja-notarial`, `impo`, `dgi`, `aeu`, `bps`, `presidencia`. Los términos jurídicos sin equivalente exacto se transliteran dentro del id: `notarial-montepio-1ur`, `vicesima-minimum`.
