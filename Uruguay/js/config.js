/* Configuración del país: lo que cambia entre módulos (el motor del mapa es común). */
(function () {
  const EC = (window.EC = window.EC || {});
  EC.CFG = {
    country: 'Uruguay',
    demonym: 'uruguaya',
    division: 'departamento',
    regionOrder: ['metropolitana', 'este', 'centro', 'litoral', 'noreste'],
    // Imagen de relieve: cubre todo el lienzo (lon −62,5 a −49, lat −28,8 a −36,6)
    relief: { href: 'assets/relief-main.webp', x: 0, y: 0, w: 2717, h: 1872 },
    views: { all: { x: 0, y: 0, w: 2717, h: 1872 } },
    minW: 8, maxW: 2717,
    // no se muestra; el motor la necesita definida
    refLine: { lat: -33, lon: -62.2, label: 'PARALELO 33° S', anchor: 'start' },
    gratStep: 5,
    regionLabels: [],
    contextLabels: [
      ['ARGENTINA', -59.1, -31.6, 'land'], ['BRASIL', -53.2, -30.4, 'land'],
      ['RÍO DE LA PLATA', -57.25, -34.78, 'sea'], ['OCÉANO', -53.2, -35.3, 'sea'], ['ATLÁNTICO', -53.2, -35.55, 'sea'],
    ],
  };
})();
