/* Contenido: los 9 departamentos de Bolivia, por gran región, y las zonas de las cuatro ciudades más pobladas.
   Población: INE, Censo 2024 (total oficial del departamento). Las regiones son orientativas: varios departamentos tienen más de una. */
(function () {
  const EC = (window.EC = window.EC || {});
  const G = window.EC_GEO;

  EC.REGIONS = {
    altiplano: { id: 'altiplano', name: 'Altiplano', color: 'var(--altiplano)' },
    valles: { id: 'valles', name: 'Valles', color: 'var(--valles)' },
    llanos: { id: 'llanos', name: 'Llanos', color: 'var(--llanos)' },
  };

  // [id, región, capital, superficie km², población 2024, resumen]
  const T = [
    ['beni', 'llanos', 'Trinidad', 213564, 488260, 'Llanos del norte, en la Amazonía. La capital es Trinidad; Riberalta y Guayaramerín están en el extremo norte, y Rurrenabaque, junto a La Paz.'],
    ['chuquisaca', 'valles', 'Sucre', 51524, 606027, 'Su capital, Sucre, es también la capital de Bolivia. Casi la mitad de sus habitantes vive en esa ciudad; Monteagudo y Camargo son otras localidades.'],
    ['cochabamba', 'valles', 'Cochabamba', 55631, 2016357, 'En el centro del país. La ciudad de Cochabamba está unida a Sacaba, Quillacollo, Colcapirhua, Tiquipaya y Vinto, que son municipios distintos. Hacia el norte está el Chapare (Villa Tunari, Chimoré).'],
    ['la-paz', 'altiplano', 'La Paz', 133985, 3030917, 'La ciudad de La Paz es la sede de gobierno. A su lado, pero en otro municipio, está El Alto, que tiene más habitantes. El departamento va del lago Titicaca a los Yungas y la Amazonía.'],
    ['oruro', 'altiplano', 'Oruro', 53588, 571471, 'En el altiplano, junto a Chile. Más de la mitad de sus habitantes vive en la ciudad de Oruro; Challapata, Caracollo y Huanuni son otras localidades.'],
    ['pando', 'llanos', 'Cobija', 63827, 134194, 'Extremo norte, en la Amazonía; el departamento menos poblado. Su capital, Cobija, está en la frontera con Brasil.'],
    ['potosi', 'altiplano', 'Potosí', 118218, 861292, 'Sur del altiplano, con el salar de Uyuni. Además de la capital, sus ciudades son Villazón (en la frontera con Argentina), Tupiza, Llallagua y Uyuni.'],
    ['santa-cruz', 'llanos', 'Santa Cruz de la Sierra', 370621, 3122605, 'El departamento más extenso y el más poblado. La capital está unida a La Guardia, Cotoca y Warnes; Montero está un poco más al norte.'],
    ['tarija', 'valles', 'Tarija', 37623, 534210, 'Extremo sur, junto a Argentina y Paraguay. Yacuiba y Bermejo están en la frontera con Argentina, y Villa Montes, en el Chaco.'],
  ];

  EC.PROVS = {};
  const geo = {}, alt = {};
  G.provinces.forEach((p) => (geo[p.id] = p));
  G.places.forEach((p) => (alt[p.province] = p.alt));
  for (const [id, region, capital, area, pop, resumen] of T) EC.PROVS[id] = { id, region, capital, capitalAlt: alt[id], area, pop, lines: [geo[id].name], resumen, name: geo[id].name };
  EC.PROV_IDS = T.map((t) => t[0]); // orden alfabético
  EC.TOTAL = { pop: T.reduce((a, t) => a + t[4], 0) };

  const C = ['#c75b3c', '#d9a02f', '#5f8f55', '#3f7da6', '#9468ad', '#8a5a2b', '#3e9d93', '#a89a4c'];
  // Las cuatro ciudades más pobladas. Las zonas dibujadas vienen en js/ciudades-data.js, con el mismo id
  EC.CIUDADES = [
    { id: 'santa-cruz', name: 'Santa Cruz de la Sierra', short: 'Santa Cruz', prov: 'santa-cruz', muni: 'santa-cruz-de-la-sierra', unidad: 'anillo',
      txt: 'La ciudad crece en <b>anillos</b>: avenidas que rodean el centro y se cuentan desde adentro. Las direcciones se dan con el anillo y la avenida que lo cruza («4.º anillo y Banzer»), y con el <b>barrio</b>.',
      pregunta: '¿En qué anillo o entre qué anillos está, y sobre qué avenida?',
      nota: 'Los anillos están trazados a partir de sus avenidas en OpenStreetMap; donde falta un tramo, la línea es aproximada. Fuera del 4.º anillo los barrios se agrupan por rumbo desde el centro.',
      zonas: [
        ['anillo-1', 'Dentro del 1.er anillo', 'El centro: la plaza 24 de Septiembre y el casco viejo.'],
        ['anillo-2', 'Entre el 1.º y el 2.º', 'Alrededor del centro: La Ramada, Máquina Vieja, El Pari…'],
        ['anillo-3', 'Entre el 2.º y el 3.º', 'Urbarí, El Trompillo, Petrolero Norte, Santa Rosita…'],
        ['anillo-4', 'Entre el 3.º y el 4.º', 'Las Palmas, Sirari, Hamacas, La Morita…'],
        ['fuera-norte', 'Fuera del 4.º · norte', 'Hacia Warnes y el aeropuerto Viru Viru, por la avenida Cristo Redentor.'],
        ['fuera-este', 'Fuera del 4.º · este', 'Hacia Cotoca: <b>Plan 3000, Villa 1 de Mayo, Pampa de la Isla</b>, Guapurú…'],
        ['fuera-sur', 'Fuera del 4.º · sur', 'El Palmar del Oratorio, Nuevo Palmar, Palmasola…'],
        ['fuera-oeste', 'Fuera del 4.º · oeste', 'Hacia el río Piraí y La Guardia: El Bajío, Los Bosques…'],
      ] },
    { id: 'la-paz', name: 'La Paz', short: 'La Paz', prov: 'la-paz', muni: 'la-paz', unidad: 'macrodistrito',
      txt: 'La ciudad se divide en <b>7 macrodistritos urbanos</b>. Al cliente se le pregunta la <b>zona</b> (Sopocachi, Miraflores, Calacoto…), que es como la gente la nombra.',
      pregunta: '¿En qué zona está? ¿Es La Paz o El Alto?',
      nota: 'Límites de los macrodistritos: geo.gob.bo, vía OpenStreetMap.',
      zonas: [
        ['centro', 'Centro', 'El casco viejo, El Rosario, San Sebastián y <b>Miraflores</b>.'],
        ['cotahuma', 'Cotahuma', '<b>Sopocachi</b>, Tembladerani, Pasankeri, Bajo Llojeta…'],
        ['max-paredes', 'Max Paredes', 'Gran Poder, El Tejar, Munaypata, Pura Pura, La Portada…'],
        ['periferica', 'Periférica', '<b>Villa Fátima</b>, Achachicala, Vino Tinto, Las Delicias…'],
        ['san-antonio', 'San Antonio', 'Villa Copacabana, Pampahasi, Villa Armonía, Valle Hermoso…'],
        ['sur', 'Sur', 'La «zona sur»: <b>Obrajes, Calacoto, San Miguel, Irpavi, Achumani, Cota Cota</b>…'],
        ['mallasa', 'Mallasa', 'La salida hacia el sur: Mallasa, Mallasilla, Amor de Dios…'],
      ] },
    { id: 'el-alto', name: 'El Alto', short: 'El Alto', prov: 'la-paz', muni: 'el-alto', unidad: 'parte',
      txt: 'Es <b>otra ciudad</b>, con su propio municipio, pegada a La Paz. El punto de referencia es <b>La Ceja</b>: la gente ubica su dirección al norte o al sur de ella, y por la <b>urbanización o villa</b>. Muchas llevan número de sección o unidad vecinal.',
      pregunta: '¿Qué villa o urbanización es, y qué sección o unidad vecinal?',
      nota: 'El Alto tiene 14 distritos municipales, pero ninguna fuente abierta los trae completos: aquí los barrios se separan solo por su posición al norte o al sur de La Ceja.',
      zonas: [
        ['norte', 'Al norte de La Ceja', '<b>16 de Julio, Alto Lima, Villa Ingenio, Río Seco</b>, Ballivián, Huayna Potosí…'],
        ['sur', 'Al sur de La Ceja', '<b>Ciudad Satélite, Senkata, Cosmos 79</b>, Charapaqui, El Kenko, Copacabana…'],
      ] },
    { id: 'cochabamba', name: 'Cochabamba', short: 'Cochabamba', prov: 'cochabamba', muni: 'cochabamba', unidad: 'comuna',
      txt: 'El municipio se divide en <b>6 comunas</b>. Al cliente se le pregunta la <b>zona o el barrio</b>, y si es Cochabamba o uno de los municipios unidos a ella: <b>Sacaba, Quillacollo, Colcapirhua, Tiquipaya o Vinto</b>.',
      pregunta: '¿Es Cochabamba, Sacaba, Quillacollo, Colcapirhua, Tiquipaya o Vinto?',
      nota: 'Límites de las comunas: OpenStreetMap.',
      zonas: [
        ['adela-zamudio', 'Adela Zamudio', 'El <b>centro histórico</b>, Queru Queru, Recoleta, Tupuraya, Muyurina…'],
        ['tunari', 'Tunari', 'Al norte, hacia la cordillera: Temporal, Aranjuez, Tirani, Taquiña…'],
        ['molle', 'Molle', 'Al oeste: Sarco, Sarcobamba, Chimba, Hipódromo…'],
        ['alejo-calatayud', 'Alejo Calatayud', 'Al sur del centro: Jaihuayco, Villa Loreto, el aeropuerto…'],
        ['valle-hermoso', 'Valle Hermoso', 'Al sureste: Valle Hermoso, Villa Sebastián Pagador, Alalay…'],
        ['itocta', 'Itocta', 'El extremo sur: Itocta, Arrumani, La Tamborada, Pucarita…'],
      ] },
  ].map((c) => ({ ...c, zonas: c.zonas.map(([id, name, txt], i) => ({ id, name, txt, i, color: C[i] })) }));
})();
