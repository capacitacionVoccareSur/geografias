# Argentina · Provincias, partido, localidad y Buenos Aires

Guía de consulta para ubicar direcciones. En Argentina la dirección se pregunta así: **provincia, partido y localidad/ciudad**, y esas son las tres secciones.

1. **Provincias**: las 23 provincias y la Ciudad Autónoma de Buenos Aires (primera en la lista), cada una con su color, con capital, región, población (Censo 2022), casos del reporte con sus servicios más repetidos, localidades más pobladas y limítrofes.
2. **Partido**: los 135 partidos de la provincia de Buenos Aires, los departamentos del resto del país y los 48 barrios de la Capital (en la Capital se pregunta el barrio, no la comuna), con sus límites y sus localidades. Se elige la provincia y luego el partido en la lista o en el mapa.
3. **Localidad / ciudad**: 619 localidades de más de 5 000 habitantes con su partido y su provincia, ordenadas por número de casos, con búsqueda y los servicios más repetidos. Buenos Aires, Córdoba y Rosario tienen además sus **barrios por zona** (`#/barrios/…`):
   - Buenos Aires: centro, norte, oeste y sur, por lista de barrios.
   - Rosario: los seis distritos municipales.
   - Córdoba: zona según la posición del barrio respecto de la plaza San Martín.

4. **Buenos Aires**: la diferencia entre la Capital Federal, el Gran Buenos Aires (zonas norte, oeste y sur, los mismos 32 partidos que el sistema llama «GBA») y el interior de la provincia, con los casos de cada uno.

La portada explica, como agregado, que partido, departamento y comuna son lo mismo con distinto nombre, y qué es un barrio.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5192` y entrar a http://localhost:5192.

## Diferencias con Ecuador
- Casos: reporte de asistencias de agosto a octubre de 2026 (8 198 casos, sin los de prueba). Solo se guarda el conteo agregado por lugar y servicio en `tools/data/frecuencia.json`; `tools/build-frecuencia.js` lo cruza con partidos, barrios y localidades.
- En el sistema, Buenos Aires se carga como «BS. AS. CAPITAL FEDERAL», «BS. AS. GBA» o «BS. AS. INTERIOR», con el barrio o el partido; en el resto del país se carga la localidad.
- El mapa no incluye la Antártida ni las islas del Atlántico Sur (se aclara en la portada).
- `js/config.js` guarda lo propio del país (proyección, regiones, línea del Trópico de Capricornio). `tools/patch-engine.js` adapta el motor de Ecuador (`js/ec-map.js`, `js/ec-util.js`) cuando se actualiza.

## Regenerar datos
`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js     # geoBoundaries ADM2, GeoNames (cities15000 y cities5000) y barrios de OpenStreetMap
node tools/parse-provincias.js  # tabla de provincias → tools/data/provincias.json
node tools/build-partidos.js    # partidos (límites) y localidades con su partido
node tools/build-guia.js        # nombres alternativos y notas de las ciudades principales
node tools/build-sectores.js    # zonas y barrios (agrupación en tools/zonas-sectores.json)
node tools/build-frecuencia.js  # casos por lugar y servicio (requiere tools/data/frecuencia.json)
node tools/build-geo.js         # provincias (solo si cambian)
node tools/build-relief.js      # relieve (solo si cambia)
```

## Fuentes
- Límites de provincias: Natural Earth (dominio público), referenciales; no sustituyen la cartografía oficial del IGN.
- Partidos, departamentos y comunas: geoBoundaries ADM2 (límites simplificados; en Tierra del Fuego la fuente trae solo 2 departamentos). Localidades: GeoNames cities5000 (CC BY 4.0); población aproximada.
- Barrios: © colaboradores de OpenStreetMap (ODbL).
- Población y superficie por provincia: INDEC, Censo 2022 (vía Wikipedia).
- Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
