# Agentes oficiales de venta

Relevamiento del 23/12/2026. Cada organismo publica quién vende sus valores (timbres, papel, formularios). El sitio los muestra en un mapa, con un color por organismo. Los datos están en `data/sales-agents/` y en la tabla `sales_agent` (D-003).

## Fuentes

| Organismo | Fuente | Formato | Agentes | Coordenadas | Fixture |
|---|---|---|---|---|---|
| CJPPU | Mapa "Agentes oficiales de venta de valores" en `cjppu.org.uy/timbres.php`, hecho con Google My Maps (`mid=1LqoecJ1m4MvnYRt-9gktMfypbGgOPyw`) | KML por `https://www.google.com/maps/d/kml?mid=…&forcekml=1`, sin clave. Cada `Placemark` trae `Ag. <número>-<nombre>` y `DIRECCIÓN`, `LOCALIDAD`, `DEPARTAMENTO` | 212 | Solo 12 traen `<coordinates>`; al resto lo ubica Google al mostrar el mapa | `cjppu/agentes-oficiales.kml` |
| Caja Notarial | "Agencias de ventas de valores notariales", páginas Montevideo (`/innovaportal/v/5044/…`) e Interior (`/innovaportal/v/5045/…`) | Tabla HTML. Montevideo: nombre, dirección, esquina, teléfono, agrupado por barrio. Interior: nombre, dirección, ciudad, teléfono, agrupado por departamento | 70 | Ninguna | `caja-notarial/agencias-montevideo.html`, `caja-notarial/agencias-interior.html` |
| Caja Notarial | Tercera sección: "AEU y sus filiales", que enlaza a la página de contactos de la AEU | Página de la AEU, fuente gremial | Sin cargar | — | — |
| Poder Judicial | No se encontró una lista oficial de puntos de venta. La tasa judicial pasa a ser solo electrónica (Ventanilla Única); el impuesto judicial y el de ejecuciones siguen en timbre físico, sin lista publicada de vendedores | — | 0 | — | — |

## Ubicación

- Cuando la fuente trae coordenadas, se usan: `location.source: agency`, `precision: exact`.
- Si no, se geocodifica con **Nominatim (OpenStreetMap)**: `https://nominatim.openstreetmap.org/search?q=<dirección>, <localidad>, <departamento>, Uruguay&countrycodes=uy&limit=1`, con el User-Agent del proyecto y 1 consulta por segundo. Antes de consultar se quitan de la dirección "local", "esquina", "entre", "s/n" y similares.
- Si la dirección no da resultado, se usa el centro de la localidad: `precision: locality`.
- `precision` sale del `addresstype` de Nominatim: un edificio o comercio es `exact`, una calle sin número es `street`, el resto es `locality`.
- No se usa el geocodificador de Google: sus condiciones no permiten guardar ni redistribuir las coordenadas, y `data/` es abierto.
- Las coordenadas de OpenStreetMap están bajo la licencia ODbL y piden atribución: el mapa la muestra.

| Precisión | CJPPU | Caja Notarial |
|---|---|---|
| `exact` (12 de la CJPPU con coordenadas propias, el resto por Nominatim) | 131 | 48 |
| `street` | 0 | 0 |
| `locality` | 80 | 21 |
| Sin ubicación | 1 | 1 |
| **Total** | **212** | **70** |

El sitio muestra 280 agentes ubicados: 211 de la CJPPU y 69 de la Caja Notarial. Las dos tablas de la Caja Notarial (Montevideo e Interior) traían su fila de encabezado ("Nombre", "Dirección"), que se había cargado como agente; se sacaron las dos.

La AEU figura en la lista de la CJPPU con un mismo número de agente (50062) para todas sus filiales. Cada filial queda como un agente distinto: `cjppu-50062`, `cjppu-50062-2`, etc.

## En el mapa

- Rojo: CJPPU. Púrpura: Caja Notarial. Verde: Poder Judicial (sin datos por ahora).
- Los agentes cercanos se juntan en un solo punto con los colores de cada organismo.
- Se ve en `/agentes-oficiales/` y, más chico, en la columna derecha de la búsqueda. Usa Leaflet con mosaicos de OpenStreetMap, un selector de localidad con la cantidad de agentes y filtros por organismo (`web/src/scripts/map.ts`, `place-picker.ts`).
- La ficha del agente puede abrirse con `?agente=<id>`; el crédito a Kiosco Orión en "Sobre nosotros" enlaza a su punto.

## Qué no se guarda

- Teléfonos: no hacen falta para ubicar el punto.
- Nada de lo que vende o tiene en stock cada agente.

## Pendiente

- Fuente oficial de puntos de venta del Poder Judicial.
- Filiales de la AEU, que la Caja Notarial lista como agentes.
- Revisar a mano los puntos `locality`.
- El mapa de la CJPPU cambia sin aviso: el harness debería volver a bajar el KML y abrir un PR cuando cambie.
