/* Contenido: regiones y jurisdicciones de la Argentina (23 provincias y la Ciudad Autónoma de Buenos Aires).
   Población: INDEC, Censo 2022. Superficie: tabla de provincias (Wikipedia, a partir de INDEC/IGN); Tierra del Fuego sin
   la Antártida ni las islas del Atlántico Sur. Altitudes de las capitales: aproximadas (GeoNames). */
(function () {
  const EC = (window.EC = window.EC || {});
  const G = window.EC_GEO;

  EC.REGIONS = {
    noa: { id: 'noa', name: 'Noroeste', alt: 'NOA', color: 'var(--noa)' },
    nea: { id: 'nea', name: 'Noreste', alt: 'NEA', color: 'var(--nea)' },
    cuyo: { id: 'cuyo', name: 'Cuyo', alt: 'Cuyo', color: 'var(--cuyo)' },
    pampeana: { id: 'pampeana', name: 'Pampeana', alt: 'Centro', color: 'var(--pampeana)' },
    patagonia: { id: 'patagonia', name: 'Patagonia', alt: 'Sur', color: 'var(--patagonia)' },
  };

  // [id, región, capital, superficie km², población 2022, etiqueta en líneas, resumen]
  const T = [
    ['buenos-aires', 'pampeana', 'La Plata', 307571, 17523996, ['Buenos Aires'], 'La provincia más poblada: reúne el 38 % de los habitantes del país, la mayoría en el conurbano que rodea a la Ciudad de Buenos Aires. Se divide en partidos, no en departamentos.'],
    ['caba', 'pampeana', 'Buenos Aires', 200, 3121707, ['CABA'], 'Capital del país; no pertenece a ninguna provincia. Se divide en 15 comunas y 48 barrios.'],
    ['catamarca', 'noa', 'San Fernando del Valle de Catamarca', 102602, 429562, ['Catamarca'], 'Provincia del noroeste, de valles, sierras y puna, con frontera con Chile.'],
    ['chaco', 'nea', 'Resistencia', 99633, 1129606, ['Chaco'], 'Llanura del Gran Chaco, en el noreste. Resistencia y Corrientes están frente a frente, a uno y otro lado del río Paraná.'],
    ['chubut', 'patagonia', 'Rawson', 224686, 592621, ['Chubut'], 'Patagonia central, de la cordillera al Atlántico. La capital es Rawson, pero las ciudades más grandes son Comodoro Rivadavia y Trelew.'],
    ['cordoba', 'pampeana', 'Córdoba', 165321, 3840905, ['Córdoba'], 'Segunda provincia por población, en el centro del país; su capital es una de las ciudades más grandes de la Argentina.'],
    ['corrientes', 'nea', 'Corrientes', 88199, 1212696, ['Corrientes'], 'Noreste, entre los ríos Paraná y Uruguay; limita con Paraguay, Brasil y Uruguay.'],
    ['entre-rios', 'pampeana', 'Paraná', 78781, 1425578, ['Entre Ríos'], 'Entre los ríos Paraná y Uruguay; al este limita con Uruguay. Su capital es la ciudad de Paraná.'],
    ['formosa', 'nea', 'Formosa', 72066, 607419, ['Formosa'], 'Noreste, en el Gran Chaco; frontera con Paraguay a lo largo de los ríos Pilcomayo y Paraguay.'],
    ['jujuy', 'noa', 'San Salvador de Jujuy', 53219, 811611, ['Jujuy'], 'Extremo noroeste, frontera con Bolivia y Chile; allí están la Quebrada de Humahuaca y la puna.'],
    ['la-pampa', 'pampeana', 'Santa Rosa', 143440, 361859, ['La Pampa'], 'Centro del país, entre la llanura pampeana y la Patagonia; es de las menos pobladas.'],
    ['la-rioja', 'noa', 'La Rioja', 89680, 383865, ['La Rioja'], 'Noroeste, de sierras y valles áridos, con frontera con Chile.'],
    ['mendoza', 'cuyo', 'Mendoza', 148827, 2043540, ['Mendoza'], 'La provincia más poblada de Cuyo, al pie de los Andes; en su territorio está el Aconcagua (6 961 m).'],
    ['misiones', 'nea', 'Posadas', 29801, 1278873, ['Misiones'], 'Noreste, entre Paraguay y Brasil; allí están las Cataratas del Iguazú.'],
    ['neuquen', 'patagonia', 'Neuquén', 94078, 710814, ['Neuquén'], 'Norte de la Patagonia, con frontera con Chile; su capital es la ciudad más poblada de la región.'],
    ['rio-negro', 'patagonia', 'Viedma', 203013, 750768, ['Río Negro'], 'Norte de la Patagonia, de los Andes al Atlántico. La capital es Viedma; Bariloche y el Alto Valle (General Roca, Cipolletti) son sus zonas más pobladas.'],
    ['salta', 'noa', 'Salta', 155488, 1441351, ['Salta'], 'Noroeste, con frontera con Chile, Bolivia y Paraguay; su capital es la mayor ciudad de la región después de Tucumán.'],
    ['san-juan', 'cuyo', 'San Juan', 89651, 822853, ['San Juan'], 'Cuyo, al pie de los Andes y con frontera con Chile.'],
    ['san-luis', 'cuyo', 'San Luis', 76748, 542069, ['San Luis'], 'Cuyo oriental; sus ciudades principales son San Luis y Villa Mercedes.'],
    ['santa-cruz', 'patagonia', 'Río Gallegos', 243943, 337226, ['Santa Cruz'], 'Sur de la Patagonia y segunda provincia más extensa; allí están el glaciar Perito Moreno y El Calafate.'],
    ['santa-fe', 'pampeana', 'Santa Fe', 133007, 3544908, ['Santa Fe'], 'Pampeana, sobre el río Paraná. La capital es Santa Fe, pero la ciudad más grande es Rosario.'],
    ['santiago-del-estero', 'noa', 'Santiago del Estero', 136351, 1060906, ['Santiago', 'del Estero'], 'Llanura del noroeste; las ciudades de Santiago del Estero y La Banda forman una sola área urbana.'],
    ['tierra-del-fuego', 'patagonia', 'Ushuaia', 21571, 185732, ['Tierra', 'del Fuego'], 'Extremo sur, en la isla Grande de Tierra del Fuego; sus ciudades son Ushuaia y Río Grande. A la provincia pertenecen también las Islas Malvinas.'],
    ['tucuman', 'noa', 'San Miguel de Tucumán', 22524, 1731820, ['Tucumán'], 'La provincia más pequeña y una de las más densas; su capital es la mayor ciudad del noroeste.'],
  ];

  EC.PROVS = {};
  const geo = {};
  G.provinces.forEach((p) => (geo[p.id] = p));
  for (const [id, region, capital, area, pop, lines, resumen] of T) {
    const pl = G.places.find((x) => x.province === id && x.capital);
    EC.PROVS[id] = { id, region, capital, capitalShort: pl ? pl.name : capital, capitalAlt: pl ? pl.alt : null, area, pop, dens: pop / area, lines, resumen, name: geo[id].name };
  }
  EC.PROV_IDS = Object.keys(EC.PROVS).sort((a, b) => EC.PROVS[a].name.localeCompare(EC.PROVS[b].name, 'es'));

  EC.STATS = { total: { area: 0, pop: 0, n: 0 } };
  for (const k of Object.keys(EC.REGIONS)) EC.STATS[k] = { area: 0, pop: 0, n: 0, ids: [] };
  for (const id of EC.PROV_IDS) {
    const p = EC.PROVS[id];
    for (const s of [EC.STATS[p.region], EC.STATS.total]) { s.area += p.area; s.pop += p.pop; s.n++; }
    EC.STATS[p.region].ids.push(id);
  }

  EC.SETS = { coast: EC.CFG.atlanticCoast.concat(['caba']) };
})();
