# Bolivia · Departamento, municipio y zona

Guía de consulta para ubicar direcciones. En Bolivia la dirección se pregunta así: **departamento, municipio y zona** (o localidad, fuera de las ciudades). Los tres niveles están en **un solo mapa** que se acerca al hacer clic, sin cambiar de página.

1. **Mapa** (`#/mapa/departamento/municipio/lugar`):
   - **País**: los 9 departamentos.
   - **Departamento**: sus municipios, con población, capital y limítrofes.
   - **Municipio**: sus ciudades y pueblos de 300 habitantes o más y, en las ciudades grandes, sus barrios. La provincia va como dato: casi no se usa en una dirección.
   - **Localidad o barrio**: municipio, zona, lugares cercanos y los que se llaman igual en otro lado.

   El buscador encuentra todos los niveles, con o sin tildes, y también por provincia («Chapare») y por otros nombres («Tiahuanaco»).

2. **Ciudades** (`#/ciudades/ciudad/zona`): Santa Cruz de la Sierra por **anillos**, La Paz por **macrodistritos**, El Alto **al norte y al sur de La Ceja**, y Cochabamba por **comunas**.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5196` y entrar a http://localhost:5196.

## Qué tener en cuenta
- Son **340 municipios**. La capa de límites trae además dos territorios indígenas autónomos que no son municipios (Raqaypampa y Jatun Ayllu Yura): su población es la diferencia entre el total oficial del departamento y la suma de sus municipios. En Beni pasa lo mismo con el Territorio Indígena Multiétnico (3 973 hab.), que no tiene área en la capa.
- **Anillos de Santa Cruz**: se trazan con las avenidas de OpenStreetMap, midiendo su distancia a la plaza 24 de Septiembre; donde falta un tramo, la línea es aproximada. Fuera del 4.º anillo, los barrios se agrupan por rumbo y el borde exterior es orientativo.
- **El Alto**: ninguna fuente abierta trae completos sus 14 distritos; por eso se separa solo por la posición respecto de La Ceja.
- La lista de barrios es la de OpenStreetMap: puede no estar completa.
- `js/guia-data.js` (notas) y los textos de `js/content-departamentos.js` están escritos a mano.
- Todavía no hay reporte de casos: las listas se ordenan por población.
- El motor del mapa es el mismo de los otros países; internamente llama «provincias» a los departamentos y «partidos» a los municipios.

## Datos
| Archivo | Contenido |
|---|---|
| `js/geo-data.js` | departamentos, capitales, países vecinos |
| `js/partidos-data.js` | municipios; se carga aparte |
| `js/localidades-data.js` | ciudades, pueblos y barrios |
| `js/ciudades-data.js` | zonas de las cuatro ciudades; se carga aparte |

`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js                          # fuentes
node tools/fetch-osm.js                              # barrios, zonas y anillos (reintenta si el servidor está cargado)
node --max-old-space-size=6000 tools/build-geo.js     # todos los datos (avisa lo que no cruza)
node tools/build-relief.js                           # relieve (solo si cambia el lienzo)
PORT=5196 node tools/flow.js                         # prueba de flujos (con el servidor andando)
```

`tools/correcciones.json` guarda los nombres que cambian entre fuentes, los otros nombres y el total oficial de cada departamento, que sirve de control.

## Fuentes
- Límites: Ministerio de Planificación del Desarrollo, vía OCHA (CC BY-IGO), simplificados; referenciales.
- Población: INE, Censo 2024. Municipios según Wikidata (CC0); localidades según OpenStreetMap. Código y provincia: Wikipedia.
- Localidades, barrios, macrodistritos, comunas y avenidas: © colaboradores de OpenStreetMap (ODbL). Cabeceras faltantes: GeoNames (CC BY 4.0).
- Países vecinos: geoBoundaries. Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
