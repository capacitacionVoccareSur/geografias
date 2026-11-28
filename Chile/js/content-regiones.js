/* Contenido: macrozonas y las 16 regiones de Chile, y las zonas del Gran Santiago.
   Población: INE, Censo 2024 (suma de las comunas). Superficie: suma de las comunas (tabla de comunas, a partir de INE/BCN);
   Magallanes sin el Territorio Chileno Antártico. Altitudes de las capitales: aproximadas. */
(function () {
  const EC = (window.EC = window.EC || {});
  const G = window.EC_GEO;

  EC.REGIONS = {
    'norte-grande': { id: 'norte-grande', name: 'Norte Grande', color: 'var(--norte-grande)' },
    'norte-chico': { id: 'norte-chico', name: 'Norte Chico', color: 'var(--norte-chico)' },
    centro: { id: 'centro', name: 'Zona Central', color: 'var(--centro)' },
    'centro-sur': { id: 'centro-sur', name: 'Centro Sur', color: 'var(--centro-sur)' },
    sur: { id: 'sur', name: 'Zona Sur', color: 'var(--sur)' },
    austral: { id: 'austral', name: 'Zona Austral', color: 'var(--austral)' },
  };

  // [id, macrozona, número, capital, superficie km², población 2024, etiqueta en líneas, resumen]
  const T = [
    ['arica-y-parinacota', 'norte-grande', 'XV', 'Arica', 16873, 244569, ['Arica y', 'Parinacota'], 'Extremo norte, en la frontera con Perú y Bolivia. Casi toda su población vive en la ciudad de Arica.'],
    ['tarapaca', 'norte-grande', 'I', 'Iquique', 42206, 369806, ['Tarapacá'], 'Norte Grande, de desierto y altiplano. Iquique y Alto Hospicio, una junto a la otra, reúnen a casi toda la población.'],
    ['antofagasta', 'norte-grande', 'II', 'Antofagasta', 126049, 635416, ['Antofagasta'], 'La región minera del Norte Grande; sus ciudades principales son Antofagasta y Calama. La cruza el Trópico de Capricornio.'],
    ['atacama', 'norte-chico', 'III', 'Copiapó', 74807, 299180, ['Atacama'], 'Norte Chico, entre el desierto y los valles de Copiapó y del Huasco. Su capital es Copiapó; Vallenar es la segunda ciudad.'],
    ['coquimbo', 'norte-chico', 'IV', 'La Serena', 40968, 832864, ['Coquimbo'], 'Norte Chico. La capital es La Serena, que con Coquimbo forma una sola área urbana; Ovalle e Illapel están en el interior.'],
    ['valparaiso', 'centro', 'V', 'Valparaíso', 15618, 1895053, ['Valparaíso'], 'Costa central: Valparaíso, Viña del Mar, Quilpué y Villa Alemana forman el Gran Valparaíso. También son de esta región la Isla de Pascua y el archipiélago Juan Fernández, que no aparecen en este mapa.'],
    ['metropolitana', 'centro', 'RM', 'Santiago', 15547, 7400741, ['Metropolitana'], 'La región de la capital y la única sin costa. Reúne a cuatro de cada diez habitantes del país, la mayoría en el Gran Santiago.'],
    ['ohiggins', 'centro', 'VI', 'Rancagua', 16583, 987228, ["O'Higgins"], "Su nombre completo es Libertador General Bernardo O'Higgins. Está al sur de Santiago; su capital es Rancagua y en la costa está Pichilemu."],
    ['maule', 'centro', 'VII', 'Talca', 30340, 1122918, ['Maule'], 'Zona central agrícola. La capital es Talca; Curicó y Linares son las otras ciudades grandes.'],
    ['nuble', 'centro-sur', 'XVI', 'Chillán', 13179, 511289, ['Ñuble'], 'La región más nueva: se separó del Biobío en 2018. Su capital es Chillán.'],
    ['biobio', 'centro-sur', 'VIII', 'Concepción', 23890, 1613073, ['Biobío'], 'Su capital, Concepción, encabeza el Gran Concepción (Talcahuano, San Pedro de la Paz, Hualpén, Coronel…); Los Ángeles está en el interior.'],
    ['araucania', 'centro-sur', 'IX', 'Temuco', 31842, 1010423, ['La Araucanía'], 'Centro sur. Su capital es Temuco, unida a Padre Las Casas; hacia la cordillera están Villarrica y Pucón.'],
    ['los-rios', 'sur', 'XIV', 'Valdivia', 18578, 398230, ['Los Ríos'], 'Zona sur; se separó de Los Lagos en 2007. Su capital es Valdivia.'],
    ['los-lagos', 'sur', 'X', 'Puerto Montt', 48583, 890284, ['Los Lagos'], 'Zona sur: Puerto Montt, Osorno, Puerto Varas y la isla de Chiloé (Castro, Ancud, Quellón).'],
    ['aysen', 'austral', 'XI', 'Coyhaique', 107449, 100745, ['Aysén'], 'Su nombre completo es Aysén del General Carlos Ibáñez del Campo. Es la región menos poblada; su capital es Coyhaique.'],
    ['magallanes', 'austral', 'XII', 'Punta Arenas', 132297, 166477, ['Magallanes'], 'Su nombre completo es Magallanes y de la Antártica Chilena. Está en el extremo sur, a ambos lados del estrecho de Magallanes; su capital es Punta Arenas. El Territorio Chileno Antártico no aparece en este mapa.'],
  ];

  EC.PROVS = {};
  const geo = {};
  G.provinces.forEach((p) => (geo[p.id] = p));
  for (const [id, region, num, capital, area, pop, lines, resumen] of T) {
    const pl = G.places.find((x) => x.province === id && x.capital);
    EC.PROVS[id] = { id, region, num, capital, capitalShort: pl ? pl.name : capital, capitalAlt: pl ? pl.alt : null, area, pop, dens: pop / area, lines, resumen, name: geo[id].name };
  }
  // de norte a sur, como se recorre el país
  EC.PROV_IDS = T.map((t) => t[0]);

  EC.STATS = { total: { area: 0, pop: 0, n: 0 } };
  for (const k of Object.keys(EC.REGIONS)) EC.STATS[k] = { area: 0, pop: 0, n: 0, ids: [] };
  for (const id of EC.PROV_IDS) {
    const p = EC.PROVS[id];
    for (const s of [EC.STATS[p.region], EC.STATS.total]) { s.area += p.area; s.pop += p.pop; s.n++; }
    EC.STATS[p.region].ids.push(id);
  }

  // Gran Santiago: las 32 comunas de la provincia de Santiago, Puente Alto y San Bernardo (la zona de cada comuna viene en sus datos)
  EC.ZONAS = [
    { id: 'centro', name: 'Centro', color: '#8a5a2b', txt: 'La comuna de <b>Santiago</b> («Santiago Centro»): el centro histórico, la Plaza de Armas, La Moneda y barrios como Lastarria, Barrio Brasil o Yungay.' },
    { id: 'norte', name: 'Zona Norte', color: '#3f7da6', txt: 'Al norte del río Mapocho: Independencia, Recoleta, Conchalí, Huechuraba y Quilicura.' },
    { id: 'oriente', name: 'Zona Oriente', color: '#9468ad', txt: 'Hacia la cordillera: Providencia, Las Condes, Vitacura, Lo Barnechea, Ñuñoa y La Reina, el «barrio alto».' },
    { id: 'poniente', name: 'Zona Poniente', color: '#5f8f55', txt: 'Hacia el aeropuerto y la costa: Maipú (la segunda comuna más poblada del país), Pudahuel, Estación Central, Quinta Normal, Renca…' },
    { id: 'sur', name: 'Zona Sur', color: '#c75b3c', txt: 'Al sur del centro: San Miguel, La Cisterna, El Bosque, La Pintana, San Bernardo…' },
    { id: 'suroriente', name: 'Zona Suroriente', color: '#d9a02f', txt: 'Puente Alto (la comuna más poblada del país), La Florida, Peñalolén y Macul.' },
  ];
  EC.ZONA_RESTO = { id: 'resto', name: 'Resto de la región', color: '#b9a774' };
})();
