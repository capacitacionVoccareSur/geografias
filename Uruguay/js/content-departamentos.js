/* Contenido: los 19 departamentos de Uruguay, por zona, y los municipios de Montevideo.
   Población: INE, Censo 2023. Superficie: tabla de departamentos (Wikipedia). Las zonas del país son orientativas, no una división oficial. */
(function () {
  const EC = (window.EC = window.EC || {});
  const G = window.EC_GEO;

  EC.REGIONS = {
    metropolitana: { id: 'metropolitana', name: 'Metropolitana', color: 'var(--metropolitana)' },
    este: { id: 'este', name: 'Este', color: 'var(--este)' },
    centro: { id: 'centro', name: 'Centro', color: 'var(--centro)' },
    litoral: { id: 'litoral', name: 'Litoral oeste', color: 'var(--litoral)' },
    noreste: { id: 'noreste', name: 'Noreste', color: 'var(--noreste)' },
  };

  // [id, zona, capital, superficie km², población 2023, etiqueta en líneas, resumen]
  const T = [
    ['artigas', 'litoral', 'Artigas', 11928, 77487, ['Artigas'], 'Extremo norte, en la frontera con Brasil y Argentina. Además de la capital, su otra ciudad grande es Bella Unión.'],
    ['canelones', 'metropolitana', 'Canelones', 4536, 608956, ['Canelones'], 'Rodea a Montevideo y es el segundo departamento más poblado. Sus ciudades más grandes no son la capital, sino Ciudad de la Costa y Las Piedras.'],
    ['cerro-largo', 'noreste', 'Melo', 13648, 91025, ['Cerro Largo'], 'Frontera con Brasil. La capital es Melo; Río Branco está en el límite, frente a la ciudad brasileña de Jaguarão.'],
    ['colonia', 'litoral', 'Colonia del Sacramento', 6106, 135797, ['Colonia'], 'Sobre el Río de la Plata, frente a Buenos Aires. Tiene varias ciudades medianas: Carmelo, Juan Lacaze, Nueva Helvecia y Nueva Palmira.'],
    ['durazno', 'centro', 'Durazno', 11643, 62011, ['Durazno'], 'En el centro del país. Fuera de la capital, la población vive en pueblos chicos como Sarandí del Yí.'],
    ['flores', 'centro', 'Trinidad', 5144, 26271, ['Flores'], 'El departamento menos poblado: casi todos sus habitantes viven en Trinidad, la capital.'],
    ['florida', 'centro', 'Florida', 10417, 70325, ['Florida'], 'Al norte de Canelones. Además de la capital, su otra ciudad es Sarandí Grande.'],
    ['lavalleja', 'este', 'Minas', 10016, 59175, ['Lavalleja'], 'Departamento serrano; su capital es Minas. José Pedro Varela y Solís de Mataojo son otras localidades.'],
    ['maldonado', 'este', 'Maldonado', 4793, 212951, ['Maldonado'], 'La costa turística: Punta del Este, Piriápolis, La Barra y José Ignacio. San Carlos es la segunda ciudad.'],
    ['montevideo', 'metropolitana', 'Montevideo', 530, 1302954, ['Montevideo'], 'La capital del país: el departamento más chico y el más poblado. Aquí la dirección se ubica por barrio.'],
    ['paysandu', 'litoral', 'Paysandú', 13922, 121843, ['Paysandú'], 'Sobre el río Uruguay. La capital reúne a la mayoría; Guichón y Quebracho son otras localidades.'],
    ['rio-negro', 'litoral', 'Fray Bentos', 9282, 57334, ['Río Negro'], 'Sobre el río Uruguay. La capital es Fray Bentos; Young, en el interior, es la otra ciudad grande.'],
    ['rivera', 'noreste', 'Rivera', 9370, 109300, ['Rivera'], 'Frontera seca con Brasil: la ciudad de Rivera está unida a Santana do Livramento, del lado brasileño.'],
    ['rocha', 'este', 'Rocha', 10551, 80707, ['Rocha'], 'Costa atlántica y frontera con Brasil: Chuy, Castillos, La Paloma, La Pedrera y Punta del Diablo.'],
    ['salto', 'litoral', 'Salto', 14163, 136197, ['Salto'], 'Sobre el río Uruguay. Su capital, Salto, es la ciudad más poblada fuera de la zona metropolitana.'],
    ['san-jose', 'metropolitana', 'San José de Mayo', 4992, 119714, ['San José'], 'Al oeste de Montevideo. Ciudad del Plata, pegada a la capital del país, y Libertad son sus otras ciudades.'],
    ['soriano', 'litoral', 'Mercedes', 9008, 83684, ['Soriano'], 'La capital es Mercedes, sobre el río Negro; Dolores y Cardona son otras ciudades.'],
    ['tacuarembo', 'noreste', 'Tacuarembó', 15438, 96013, ['Tacuarembó'], 'El departamento más extenso. Además de la capital, su otra ciudad es Paso de los Toros.'],
    ['treinta-y-tres', 'este', 'Treinta y Tres', 9530, 47706, ['Treinta', 'y Tres'], 'Al este, sobre la laguna Merín. Se escribe con letras; la capital se llama igual. Vergara y Santa Clara de Olimar son otras localidades.'],
  ];

  EC.PROVS = {};
  const geo = {};
  G.provinces.forEach((p) => (geo[p.id] = p));
  for (const [id, region, capital, area, pop, lines, resumen] of T) EC.PROVS[id] = { id, region, capital, area, pop, lines, resumen, name: geo[id].name };
  EC.PROV_IDS = T.map((t) => t[0]); // orden alfabético
  EC.TOTAL = { pop: T.reduce((a, t) => a + t[4], 0) };

  // Municipios de Montevideo: agrupan los barrios en el mapa (el de cada barrio viene en sus datos)
  EC.ZONAS = [
    { id: 'b', name: 'Municipio B', lugar: 'Centro', color: '#c75b3c', txt: 'El casco céntrico: <b>Ciudad Vieja, Centro, Cordón</b>, Barrio Sur, Palermo y Parque Rodó.' },
    { id: 'ch', name: 'Municipio CH', lugar: 'Costa céntrica', color: '#d9a02f', txt: 'Al este del Centro, hacia la rambla: <b>Pocitos, Punta Carretas, Buceo</b>, Parque Batlle y La Blanqueada.' },
    { id: 'c', name: 'Municipio C', lugar: 'Centro norte', color: '#9468ad', txt: 'Al norte del Centro, desde la bahía: <b>Prado, Reducto, Capurro</b>, Jacinto Vera, Brazo Oriental…' },
    { id: 'e', name: 'Municipio E', lugar: 'Costa este', color: '#3f7da6', txt: 'La rambla hacia el aeropuerto: <b>Malvín, Punta Gorda y Carrasco</b>; hacia adentro, la Unión.' },
    { id: 'f', name: 'Municipio F', lugar: 'Noreste', color: '#5f8f55', txt: 'Por la avenida 8 de Octubre y Camino Maldonado: <b>Maroñas, Flor de Maroñas, Punta de Rieles</b>, Villa García…' },
    { id: 'd', name: 'Municipio D', lugar: 'Norte', color: '#8a5a2b', txt: 'Hacia el norte: <b>Cerrito, Casavalle, Piedras Blancas, Manga</b>, Las Acacias…' },
    { id: 'g', name: 'Municipio G', lugar: 'Noroeste', color: '#3e9d93', txt: 'Hacia La Paz y Las Piedras: <b>Colón, Peñarol, Sayago, Lezica</b> y la zona rural de Melilla.' },
    { id: 'a', name: 'Municipio A', lugar: 'Oeste', color: '#a89a4c', txt: 'Al otro lado de la bahía: <b>Cerro, La Teja, Paso de la Arena, Nuevo París</b>, Belvedere, Casabó…' },
  ];
})();
