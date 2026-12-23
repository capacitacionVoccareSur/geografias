# Uruguay · Departamento, localidad y barrio

Guía de consulta para ubicar direcciones. En Uruguay la dirección se pregunta así: **departamento y localidad**; en Montevideo, **departamento y barrio**. Todo está en **un solo mapa** que se acerca al hacer clic, sin cambiar de página.

1. **Mapa** (`#/mapa/departamento/lugar`):
   - **País**: los 19 departamentos en orden alfabético, con su capital y su población, y las ciudades más pobladas.
   - **Departamento**: el mapa se acerca y marca todas sus localidades (ciudades, villas, pueblos y balnearios). En Montevideo dibuja los 62 barrios, pintados por municipio.
   - **Localidad o barrio**: su ficha, con otros nombres de uso común, los lugares cercanos y un aviso si el mismo nombre existe en otro departamento o como barrio.

   El buscador encuentra departamentos, localidades y barrios, con o sin tildes y también por otros nombres («Solymar» → Ciudad de la Costa).

2. **Montevideo** (sección aparte): los 62 barrios agrupados por municipio (A, B, C, CH, D, E, F y G).

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5194` y entrar a http://localhost:5194.

## Criterios
- **Barrios:** son los 62 de la división oficial; varios juntan dos nombres («Casabó, Pajas Blancas»). Cada barrio se asigna al municipio que ocupa más de su superficie; la ficha dice si tiene parte en otro.
- **Municipios:** no se usan para tomar direcciones; solo agrupan los barrios. Los municipios del interior no aparecen.
- **Zonas del país** (Metropolitana, Este, Centro, Litoral oeste, Noreste): orientativas, no oficiales.
- **Ciudad de la Costa** es una sola localidad; sus balnearios (Solymar, El Pinar, Lagomar…) se encuentran con el buscador.
- Todavía no hay reporte de casos.
- El motor del mapa (`js/ec-map.js`) es el mismo de los otros países; internamente llama «provincias» a los departamentos y «partidos» a los barrios.

## Regenerar datos
`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js   # descarga las fuentes
node tools/build-geo.js       # departamentos, capitales y vecinos → js/geo-data.js
node tools/build-lugares.js   # barrios y localidades → js/partidos-data.js y js/localidades-data.js
node tools/build-relief.js    # relieve (solo si cambia el lienzo)
PORT=5194 node tools/flow.js  # prueba de flujos (con el servidor andando)
```

`js/content-departamentos.js` tiene los textos y cifras de cada departamento; `js/guia-data.js`, las notas y otros nombres de algunas localidades; `tools/correcciones-localidades.json`, los arreglos a OpenStreetMap.

## Fuentes
- Departamentos: © colaboradores de OpenStreetMap (ODbL), vía geoBoundaries; simplificados y referenciales.
- Localidades: © colaboradores de OpenStreetMap (ODbL), con la población del Censo 2023 (INE) que figura allí. Unas pocas tienen un dato anterior o ninguno.
- Barrios y municipios de Montevideo: Intendencia de Montevideo, datos abiertos.
- Población y superficie por departamento: «Anexo:Departamentos de Uruguay» de Wikipedia (INE, Censo 2023).
- Otros nombres de barrios: GeoNames (CC BY 4.0), ubicados por su posición.
- Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
