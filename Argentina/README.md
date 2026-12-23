# Argentina · Provincias, partido, localidad y Buenos Aires

Guía de consulta para ubicar direcciones. En Argentina la dirección se pregunta así: **provincia, partido y localidad/ciudad**, y los tres niveles están en **un solo mapa** que se acerca al hacer clic, sin cambiar de página.

1. **Mapa** (`#/mapa/provincia/partido/localidad`):
   - **País**: las 23 provincias y la Ciudad Autónoma de Buenos Aires, cada una con su color, ordenadas por número de casos, y las localidades con más casos.
   - **Provincia**: el mapa se acerca y dibuja sus partidos (Buenos Aires), departamentos (resto del país) o sus 48 barrios (Capital, pintados por zona: centro, norte, oeste y sur). La ficha trae capital, región, población (Censo 2022), casos con sus servicios más repetidos, localidades más pobladas y limítrofes.
   - **Partido**: se resalta, aparecen sus localidades de más de 5 000 habitantes (619 en total) y su ficha de casos.
   - **Localidad**: su ficha con partido y provincia. Córdoba y Rosario muestran además sus **barrios por zona** (Rosario: los seis distritos municipales; Córdoba: zona según la posición del barrio respecto de la plaza San Martín).

   Arriba hay una ruta (Argentina › provincia › partido › localidad) para volver a cualquier nivel; «atrás» del navegador sube un nivel. Un buscador encuentra provincias, partidos y localidades. Las direcciones de las secciones anteriores (`#/provincias`, `#/partidos`, `#/localidades`, `#/barrios`) llevan al mismo lugar del mapa.

2. **Buenos Aires** (sección aparte): la diferencia entre la Capital Federal, el Gran Buenos Aires (zonas norte, oeste y sur, los mismos 32 partidos que el sistema llama «GBA») y el interior de la provincia, con los casos de cada uno.

La portada explica, como agregado, que partido, departamento y comuna son lo mismo con distinto nombre, y qué es un barrio.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5192` y entrar a http://localhost:5192.

## Diferencias con Ecuador
- Casos: reporte de asistencias de agosto a octubre de 2026 (8 198 casos, sin los de prueba). Solo se guarda el conteo agregado por lugar y servicio en `tools/data/frecuencia.json`; `tools/build-frecuencia.js` lo cruza con partidos, barrios y localidades.
- En el sistema, Buenos Aires se carga como «BS. AS. CAPITAL FEDERAL», «BS. AS. GBA» o «BS. AS. INTERIOR», con el barrio o el partido; en el resto del país se carga la localidad.
- Las Islas Malvinas aparecen en Tierra del Fuego (departamento Islas del Atlántico Sur, límites del IGN). El mapa no incluye la Antártida ni las Georgias y Sandwich del Sur, que quedan fuera del lienzo (se aclara en la portada).
- `js/config.js` guarda lo propio del país (proyección, regiones, línea del Trópico de Capricornio). `tools/patch-engine.js` adapta el motor de Ecuador (`js/ec-map.js`, `js/ec-util.js`) cuando se actualiza.

## Regenerar datos
`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js     # IGN (departamentos), Georef (nombres oficiales), GeoNames (cities15000 y cities5000) y barrios de OpenStreetMap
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
- Partidos y departamentos: IGN, capa «departamento» (límites oficiales, simplificados para la web), con nombre y provincia de Georef (datos.gob.ar). Son los 513 del país sin la Antártida: coinciden uno a uno con el IGN.
- Localidades: GeoNames cities5000 (CC BY 4.0; población aproximada), revisadas contra el INDEC (BAHRA): `tools/correcciones-localidades.json` corrige nombres, posiciones y duplicados; el nombre de uso común queda como «también». La provincia y el partido de cada localidad salen del polígono del IGN.
- Barrios: © colaboradores de OpenStreetMap (ODbL).
- Población y superficie por provincia: INDEC, Censo 2022 (vía Wikipedia).
- Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
