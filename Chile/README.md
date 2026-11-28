# Chile · Región, comuna y ciudad

Guía de consulta para ubicar direcciones. En Chile la dirección se pregunta así: **región, comuna y ciudad**, y los tres niveles están en **un solo mapa** que se acerca al hacer clic, sin cambiar de página.

1. **Mapa** (`#/mapa/region/comuna/ciudad`):
   - **País**: las 16 regiones de norte a sur, cada una con su color y su número romano (XV, I, II… RM… XII), y las ciudades más pobladas.
   - **Región**: el mapa se acerca y dibuja sus comunas; en la Región Metropolitana, las 34 del Gran Santiago van pintadas por zona. La ficha trae número, capital, macrozona, población (Censo 2024), ciudades más pobladas y limítrofes.
   - **Comuna**: se resalta, con su provincia, su población y sus ciudades y pueblos de más de 5 000 habitantes.
   - **Ciudad**: su ficha con región y comuna; en las ciudades que abarcan varias comunas (Santiago, Concepción, Valparaíso) recuerda que se pregunta la comuna.

   Arriba hay una ruta (Chile › región › comuna › ciudad) para volver a cualquier nivel; «atrás» del navegador sube un nivel. Un buscador encuentra regiones (también por número: «VIII»), comunas y ciudades, con o sin tildes.

2. **Santiago** (sección aparte): las 34 comunas del Gran Santiago por zona (centro, norte, oriente, poniente, sur y suroriente) y el resto de la Región Metropolitana, con la población de cada una.

La portada explica, como agregado, la diferencia entre región, provincia y comuna, y entre comuna y ciudad.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5193` y entrar a http://localhost:5193.

## Diferencias con Argentina
- Todavía no hay reporte de casos: las listas se ordenan de norte a sur (regiones) o por población (comunas y ciudades). Si se agrega `js/frecuencia-data.js` (`window.EC_FREQ`, mismo formato que Argentina) y su `<script>` en `index.html`, las vistas muestran los casos y ordenan por ellos.
- El mapa no incluye la Isla de Pascua, el archipiélago Juan Fernández ni el Territorio Chileno Antártico (se aclara en la portada y en la ficha de su región). Por eso hay 343 comunas en el mapa de las 346 del país.
- El motor del mapa es el mismo (`js/ec-map.js`); internamente llama «provincias» a las regiones y «partidos» a las comunas (`js/partidos-data.js`).
- `js/config.js` guarda lo propio del país (proyección, macrozonas, línea del Trópico de Capricornio). El lienzo llega hasta el Atlántico para que el fondo de relieve cubra lo que se ve: Chile es angosto y el mapa es apaisado.

## Regenerar datos
`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js                          # BCN (geoBoundaries), vecinos, tabla de comunas (Wikipedia) y GeoNames
node tools/parse-comunas.js                          # tabla de comunas → tools/data/comunas.json
node --max-old-space-size=8000 tools/build-geo.js     # regiones, capitales y vecinos → js/geo-data.js
node --max-old-space-size=8000 tools/build-comunas.js # comunas y ciudades → js/partidos-data.js y js/localidades-data.js
node tools/build-relief.js                           # relieve (solo si cambia el lienzo)
PORT=5193 node tools/flow.js                         # prueba de flujos (con el servidor andando)
```

`tools/zonas-santiago.json` define las zonas del Gran Santiago; `js/content-regiones.js`, los textos y cifras de cada región; `js/guia-data.js`, las notas de algunas ciudades.

## Fuentes
- Límites de regiones y comunas: Biblioteca del Congreso Nacional (BCN), vía geoBoundaries (CC BY 3.0 IGO), simplificados para la web; referenciales. La BCN repite el nombre «Tocopilla» en la comuna de Pozo Almonte: se corrige por la posición de su cabecera.
- Comunas: CUT, nombre, provincia, región y población (INE, Censo 2024), de la tabla «Anexo:Comunas de Chile» de Wikipedia.
- Ciudades: GeoNames cities5000 (CC BY 4.0; población aproximada). La región y la comuna de cada ciudad salen del polígono de la BCN.
- Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
