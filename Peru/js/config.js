/* Configuración del país: lo que cambia entre módulos (el motor del mapa es común). */
(function () {
  const EC = (window.EC = window.EC || {});
  EC.CFG = {
    country: 'Perú',
    demonym: 'peruana',
    division: 'departamento',
    regionOrder: ['norte', 'centro', 'lima', 'sur', 'oriente'],
    // Imagen de relieve: cubre todo el lienzo (lon −92 a −58, lat 1,5 a −20,5)
    relief: { href: 'assets/relief-main.webp', x: 0, y: 0, w: 8036, h: 5280 },
    views: { all: { x: 0, y: 0, w: 8036, h: 5280 } },
    minW: 8, maxW: 8036,
    // no se muestra; el motor la necesita definida
    refLine: { lat: 0, lon: -91, label: 'ECUADOR · 0°', anchor: 'start' },
    gratStep: 5,
    regionLabels: [],
    contextLabels: [
      ['ECUADOR', -78.6, -1.3, 'land'], ['COLOMBIA', -73.2, 0.6, 'land'], ['BRASIL', -68.6, -7.2, 'land'], ['BOLIVIA', -66.4, -15.6, 'land'], ['CHILE', -69.3, -19.6, 'land'],
      ['OCÉANO', -80.6, -13.0, 'sea'], ['PACÍFICO', -80.6, -13.7, 'sea'],
    ],
  };
})();
