# Argentina · Provincia, ciudad y sector

Guía de consulta para ubicar direcciones. Mismo formato que Ecuador: una introducción breve y tres secciones.

1. **Provincia**: las 23 provincias y la Ciudad Autónoma de Buenos Aires, cada una con su color, con capital, región, población (Censo 2022), ciudades principales y limítrofes.
2. **Ciudad**: 50 ciudades principales (las 24 capitales y las más pobladas fuera del Gran Buenos Aires), con su provincia y su departamento o partido.
3. **Sector**: Buenos Aires, Córdoba y Rosario divididas en zonas de colores con sus barrios más comunes y sus límites.
   - Buenos Aires: centro, norte, oeste y sur, por lista de barrios.
   - Rosario: los seis distritos municipales.
   - Córdoba: zona según la posición del barrio respecto de la plaza San Martín.

La portada explica, como agregado, qué es un departamento (partido en Buenos Aires, comuna en CABA), una localidad y un barrio.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5192` y entrar a http://localhost:5192.

## Diferencias con Ecuador
- No hay reporte de casos: las listas se ordenan por nombre (provincias) o por población aproximada (ciudades).
- El mapa no incluye la Antártida ni las islas del Atlántico Sur (se aclara en la portada).
- `js/config.js` guarda lo propio del país (proyección, regiones, línea del Trópico de Capricornio). `tools/patch-engine.js` adapta el motor de Ecuador (`js/ec-map.js`, `js/ec-util.js`) cuando se actualiza.

## Regenerar datos
`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js     # geoBoundaries ADM2, GeoNames cities15000 y barrios de OpenStreetMap
node tools/parse-provincias.js  # tabla de provincias → tools/data/provincias.json
node tools/build-guia.js        # ciudades principales con departamento o partido
node tools/build-sectores.js    # zonas y barrios (agrupación en tools/zonas-sectores.json)
node tools/build-geo.js         # provincias (solo si cambian)
node tools/build-relief.js      # relieve (solo si cambia)
```

## Fuentes
- Límites de provincias: Natural Earth (dominio público), referenciales; no sustituyen la cartografía oficial del IGN.
- Departamentos y partidos: geoBoundaries. Ciudades: GeoNames (CC BY 4.0); población aproximada.
- Barrios: © colaboradores de OpenStreetMap (ODbL).
- Población y superficie por provincia: INDEC, Censo 2022 (vía Wikipedia).
- Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
