# Perú · Departamento, provincia y distrito

Guía de consulta para ubicar direcciones. En el Perú la dirección se pregunta así: **departamento, provincia y distrito**, y los tres niveles están en **un solo mapa** que se acerca al hacer clic, sin cambiar de página.

1. **Mapa** (`#/mapa/departamento/provincia/distrito`):
   - **País**: los 24 departamentos y el Callao.
   - **Departamento**: sus provincias, con capital, población y limítrofes. El Callao tiene una sola provincia: va directo a sus distritos.
   - **Provincia**: sus distritos; las provincias vecinas quedan de fondo y se pueden tocar. En Lima Metropolitana los distritos van pintados por zona.
   - **Distrito**: población, capital, otros nombres y los distritos que se llaman igual en otros lugares.

   El buscador encuentra los tres niveles con o sin tildes, y también por capital («Pucallpa»), sigla («SJL») o zona conocida («Monterrico»).

2. **Lima** (sección aparte): los 43 distritos de Lima Metropolitana y los 7 del Callao, por zona.

**Abrir:** doble clic en `index.html` o `node tools/serve.js 5195` y entrar a http://localhost:5195.

## Qué tener en cuenta
- Son **1892 distritos**. La capa del IGN (2020) no trae los más nuevos: 18 están en las listas y en el buscador, sin límite propio, y su ficha lo aclara. Además trae **Mazamari y Pangoa** unidos en una sola área.
- Santa María de Huachipa figura en el catálogo de UBIGEO, pero no en el Censo 2025: no se lista como distrito; «Huachipa» lleva a Lurigancho.
- La zona de cada distrito de Lima es de uso habitual, no una división oficial (`tools/zonas-lima.json`).
- `js/guia-data.js` (otros nombres y notas) y los resúmenes de `js/content-departamentos.js` están escritos a mano.
- Todavía no hay reporte de casos: las listas se ordenan por población.
- El motor del mapa es el mismo de los otros países; internamente llama «provincias» a los departamentos y «partidos» a las provincias.

## Datos
| Archivo | Contenido |
|---|---|
| `js/geo-data.js` | departamentos, capitales, países vecinos |
| `js/partidos-data.js` | las 196 provincias |
| `js/distritos-data.js` | índice de distritos (para listar y buscar) |
| `js/distritos/<departamento>.js` | límites de los distritos; se carga al acercarse |

`tools/cache/` no se publica.

```bash
node tools/fetch-fuentes.js                          # fuentes
node --max-old-space-size=6000 tools/build-geo.js     # todos los datos (avisa lo que no cruza)
node tools/build-relief.js                           # relieve (solo si cambia el lienzo)
PORT=5195 node tools/flow.js                         # prueba de flujos (con el servidor andando)
```

`tools/correcciones.json` guarda las tildes de las provincias, los nombres que cambian entre fuentes y los distritos nuevos. Los bordes compartidos se simplifican una sola vez, para que las áreas vecinas calcen.

## Fuentes
- Límites: Instituto Geográfico Nacional (IGN), vía OCHA (CC BY-IGO), simplificados; referenciales.
- Población: INEI, Censo 2025, por distrito, según Wikidata (CC0). Provincias y departamentos: suma de sus distritos.
- Códigos y capitales: catálogo de UBIGEO del INEI (recopilado en `jmcastagnetto/ubigeo-peru-aumentado`). Nombres y posiciones: GeoNames (CC BY 4.0).
- Países vecinos: geoBoundaries. Relieve: teselas Terrarium (SRTM/GEBCO) vía AWS Open Data.
