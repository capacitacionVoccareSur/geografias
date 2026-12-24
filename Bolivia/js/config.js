/* Configuración del país: lo que cambia entre módulos (el motor del mapa es común). */
(function () {
  const EC = (window.EC = window.EC || {});
  EC.CFG = {
    country: 'Bolivia',
    demonym: 'boliviana',
    division: 'departamento',
    regionOrder: ['altiplano', 'valles', 'llanos'],
    // Imagen de relieve: cubre todo el lienzo (lon −80 a −47, lat −7,5 a −25)
    relief: { href: 'assets/relief-main.webp', x: 0, y: 0, w: 7574, h: 4200 },
    views: { all: { x: 0, y: 0, w: 7574, h: 4200 } },
    minW: 8, maxW: 7574,
    // no se muestra; el motor la necesita definida
    refLine: { lat: -17, lon: -79, label: 'PARALELO 17° S', anchor: 'start' },
    gratStep: 5,
    regionLabels: [],
    contextLabels: [
      ['PERÚ', -71.4, -14.2, 'land'], ['BRASIL', -58.4, -13.0, 'land'], ['PARAGUAY', -60.2, -21.6, 'land'], ['ARGENTINA', -64.6, -23.6, 'land'], ['CHILE', -69.4, -21.6, 'land'],
      ['OCÉANO', -72.6, -19.4, 'sea'], ['PACÍFICO', -72.6, -19.9, 'sea'],
    ],
  };
})();
