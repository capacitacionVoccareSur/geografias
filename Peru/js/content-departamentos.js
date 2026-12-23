/* Contenido: las cinco macrorregiones, los 24 departamentos más el Callao, y las zonas de Lima y Callao.
   Población: INEI, Censo 2025 (suma de los distritos). Superficie: aproximada, solo ordena los nombres en el mapa.
   Macrorregiones: agrupación que usa el INEI; Lima y Callao van aparte. */
(function () {
  const EC = (window.EC = window.EC || {});
  const G = window.EC_GEO;
  EC.REGIONS = {
    norte: { id: 'norte', name: 'Norte', color: 'var(--norte)' },
    centro: { id: 'centro', name: 'Centro', color: 'var(--centro)' },
    lima: { id: 'lima', name: 'Lima y Callao', color: 'var(--lima)' },
    sur: { id: 'sur', name: 'Sur', color: 'var(--sur)' },
    oriente: { id: 'oriente', name: 'Oriente', color: 'var(--oriente)' },
  };
  // [id, macrorregión, capital, superficie km², etiqueta en líneas, resumen]
  const T = [
    ['amazonas', 'oriente', 'Chachapoyas', 39249, ['Amazonas'], 'Selva alta y sierra del nororiente, en la frontera con Ecuador. Su capital es Chachapoyas, pero Bagua Grande tiene más habitantes.'],
    ['ancash', 'centro', 'Huaraz', 35915, ['Áncash'], 'Costa y sierra al norte de Lima. La capital es Huaraz, en la sierra; la ciudad más grande es Chimbote, en la costa.'],
    ['apurimac', 'sur', 'Abancay', 20896, ['Apurímac'], 'Sierra sur. Sus ciudades principales son Abancay, la capital, y Andahuaylas.'],
    ['arequipa', 'sur', 'Arequipa', 63345, ['Arequipa'], 'Costa y sierra del sur. La ciudad de Arequipa reúne a la mayoría de la población y se reparte en varios distritos.'],
    ['ayacucho', 'centro', 'Ayacucho', 43815, ['Ayacucho'], 'Sierra centro-sur. La ciudad de Ayacucho está en la provincia de Huamanga, y por eso también la llaman así; Huanta es la segunda ciudad.'],
    ['cajamarca', 'norte', 'Cajamarca', 33318, ['Cajamarca'], 'Sierra norte, en la frontera con Ecuador. Cajamarca es la capital; Jaén es la otra ciudad grande.'],
    ['callao', 'lima', 'Callao', 147, ['Callao'], 'Es una Provincia Constitucional: no pertenece a ningún departamento y tiene su propio gobierno regional. Está pegada a Lima; ahí están el puerto y el aeropuerto Jorge Chávez.'],
    ['cusco', 'sur', 'Cusco', 71987, ['Cusco'], 'Sierra sur y selva. La ciudad del Cusco (también escrito Cuzco) se reparte en varios distritos; Sicuani y Quillabamba son las otras ciudades importantes.'],
    ['huancavelica', 'centro', 'Huancavelica', 22131, ['Huanca-', 'velica'], 'Sierra central, sin ciudades grandes. Su capital se llama igual.'],
    ['huanuco', 'centro', 'Huánuco', 36849, ['Huánuco'], 'Sierra y selva alta del centro. Sus ciudades son Huánuco, la capital, y Tingo María.'],
    ['ica', 'centro', 'Ica', 21328, ['Ica'], 'Costa al sur de Lima: Ica, Chincha Alta, Pisco y Nasca.'],
    ['junin', 'centro', 'Huancayo', 44197, ['Junín'], 'Sierra y selva central. La capital es Huancayo; el departamento también tiene una provincia y un distrito llamados Junín.'],
    ['la-libertad', 'norte', 'Trujillo', 25500, ['La Libertad'], 'Costa y sierra norte. La capital es Trujillo, una de las ciudades más pobladas del país, repartida en varios distritos.'],
    ['lambayeque', 'norte', 'Chiclayo', 14231, ['Lambayeque'], 'Costa norte. La capital es Chiclayo; Lambayeque es también una provincia y una ciudad, a pocos kilómetros.'],
    ['lima', 'lima', 'Lima', 34802, ['Lima'], '«Lima» puede ser el departamento, la provincia (Lima Metropolitana, con 43 distritos) o el distrito del centro (el Cercado). Barranca, Huaral, Huacho y Cañete son del departamento, pero no de Lima Metropolitana.'],
    ['loreto', 'oriente', 'Iquitos', 368852, ['Loreto'], 'Selva norte; es el departamento más extenso. A Iquitos se llega por avión o por río. Yurimaguas es la segunda ciudad.'],
    ['madre-de-dios', 'sur', 'Puerto Maldonado', 85301, ['Madre', 'de Dios'], 'Selva sur, en la frontera con Brasil y Bolivia. Casi toda la población vive en Puerto Maldonado y alrededores.'],
    ['moquegua', 'sur', 'Moquegua', 15734, ['Moquegua'], 'Costa y sierra del sur. Sus ciudades son Moquegua, la capital, e Ilo, el puerto.'],
    ['pasco', 'centro', 'Cerro de Pasco', 25320, ['Pasco'], 'Sierra y selva central. La capital es Cerro de Pasco, cuyo distrito se llama Chaupimarca; en la selva está Oxapampa.'],
    ['piura', 'norte', 'Piura', 35892, ['Piura'], 'Costa y sierra del extremo norte. Piura es la capital; Sullana, Talara y Paita son las otras ciudades grandes.'],
    ['puno', 'sur', 'Puno', 71999, ['Puno'], 'Altiplano, a orillas del lago Titicaca. La capital es Puno, pero la ciudad más grande es Juliaca.'],
    ['san-martin', 'oriente', 'Moyobamba', 51253, ['San Martín'], 'Selva alta. La capital es Moyobamba, pero la ciudad más grande es Tarapoto.'],
    ['tacna', 'sur', 'Tacna', 16076, ['Tacna'], 'Extremo sur, en la frontera con Chile. Casi toda la población vive en la ciudad de Tacna, repartida en varios distritos.'],
    ['tumbes', 'norte', 'Tumbes', 4669, ['Tumbes'], 'Extremo norte, en la frontera con Ecuador (Aguas Verdes). Después del Callao, es el de menor superficie.'],
    ['ucayali', 'oriente', 'Pucallpa', 102411, ['Ucayali'], 'Selva central, en la frontera con Brasil. La capital es Pucallpa, repartida en los distritos de Callería, Yarinacocha y Manantay.'],
  ];
  const pop = {}, nd = {};
  window.EC_DISTRITOS.forEach((d) => { if (d.une) return; pop[d.dep] = (pop[d.dep] || 0) + d.pop; nd[d.dep] = (nd[d.dep] || 0) + 1; });
  EC.PROVS = {};
  for (const [id, region, capital, area, lines, resumen] of T) {
    const pl = G.places.find((x) => x.province === id);
    EC.PROVS[id] = { id, region, capital, capitalAlt: pl ? pl.alt : null, area, pop: pop[id], nd: nd[id], lines, resumen, name: G.provinces.find((p) => p.id === id).name };
  }
  EC.PROV_IDS = T.map((t) => t[0]);
  EC.TOTAL = { pop: Object.values(pop).reduce((a, b) => a + b, 0), nd: Object.values(nd).reduce((a, b) => a + b, 0) };

  // Lima Metropolitana (43 distritos) y el Callao (7), por zona
  EC.ZONAS = [
    { id: 'centro', name: 'Lima Centro', color: '#c75b3c', txt: 'El Cercado (distrito de <b>Lima</b>) y los distritos de alrededor: Miraflores, San Isidro, Santiago de Surco, San Borja, Jesús María, La Victoria, San Miguel…' },
    { id: 'norte', name: 'Lima Norte', color: '#3f7da6', txt: 'El «cono norte»: San Martín de Porres, Comas, Los Olivos, Puente Piedra, Carabayllo, Independencia, Ancón y Santa Rosa.' },
    { id: 'este', name: 'Lima Este', color: '#d9a02f', txt: 'El «cono este»: San Juan de Lurigancho (el distrito más poblado del país), Ate, Santa Anita, El Agustino, La Molina, Lurigancho (Chosica), Chaclacayo y Cieneguilla.' },
    { id: 'sur', name: 'Lima Sur', color: '#5f8f55', txt: 'El «cono sur» y los balnearios: Villa El Salvador, San Juan de Miraflores, Villa María del Triunfo, Chorrillos, Lurín, Pachacámac, Punta Hermosa…' },
    { id: 'callao', name: 'Callao', color: '#9468ad', txt: 'La <b>Provincia Constitucional del Callao</b>, con 7 distritos. No es un distrito de Lima: si la dirección es en Ventanilla, Bellavista o La Perla, es <b>Callao</b>.' },
  ];
})();
