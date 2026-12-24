# Geografías por país

Módulos de consulta sobre la geografía de cada país para ubicar direcciones: mapa interactivo con provincia, ciudad y sector.

Cada país vive en su propia carpeta y es independiente (se abre con su `index.html`).

| País | Carpeta | Estado |
|---|---|---|
| Argentina | `Argentina/` | Provincia, partido y localidad en un solo mapa; sección Buenos Aires |
| Bolivia | `Bolivia/` | Departamento, municipio y localidad en un solo mapa; sección Ciudades: Santa Cruz, La Paz, El Alto y Cochabamba por zona (sin casos todavía) |
| Chile | `Chile/` | Región, comuna y ciudad en un solo mapa; sección Gran Santiago (sin casos todavía) |
| Ecuador | `Ecuador/` | Provincia, ciudad y sector (3 secciones) |
| Perú | `Peru/` | Departamento, provincia y distrito en un solo mapa; sección Lima y Callao (sin casos todavía) |
| Uruguay | `Uruguay/` | Departamento y localidad en un solo mapa; sección Montevideo por barrio (sin casos todavía) |

## Cómo añadir un país

1. Copiar el módulo más parecido (`Argentina/` o `Chile/` tienen el mapa único que se acerca al hacer clic) a `NuevoPaís/`, sin `tools/node_modules` ni `tools/cache`. `Chile/README.md` cuenta cómo se adaptó Argentina.
2. **Geometrías:** obtener los límites de la división de primer nivel del país (geoBoundaries, ADM1, CC0) y regenerar `js/geo-data.js` adaptando `tools/build-geo.js` (identificadores, nombres, capitales, proyección en `PROJ`).
3. **Relieve:** ajustar las cajas de coordenadas en `tools/build-relief.js` y generar `assets/relief-*.webp`.
4. **Contenido:** reescribir `js/content-provincias.js` (datos y textos por división) y `js/content-lecciones.js` (lecciones y preguntas). Los nombres «provincia», «cantón» y «región» pueden cambiar según el país.
5. **Regiones y colores:** definir las regiones en `EC.REGIONS` y sus colores en `css/app.css` (`--costa`, `--sierra`, …).
6. Probar con `node tools/serve.js` y `node tools/flow.js`.

## Qué se reutiliza tal cual
`js/ec-map.js` (mapa), `js/ec-util.js`, `js/ec-views.js`, `js/ec-app.js`, `css/app.css` y `assets/fonts/`. Las tres secciones (provincia, ciudad, sector) y `tools/build-guia.js` son el molde para otros países.

## Qué hay que rehacer por país
Datos geográficos, textos, cifras, preguntas, lecciones y la paleta de regiones. Las cifras deben verificarse con la fuente oficial de cada país.
