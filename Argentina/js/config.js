/* Configuración del país: lo que cambia entre módulos (el motor del mapa es común). */
(function () {
  const EC = (window.EC = window.EC || {});
  EC.CFG = {
    country: 'Argentina',
    demonym: 'argentina',
    division: 'provincia',
    regionOrder: ['noa', 'nea', 'cuyo', 'pampeana', 'patagonia'],
    // Imagen de relieve: cubre todo el lienzo (lon -74 a -52, lat -20,5 a -56)
    relief: { href: 'assets/relief-main.webp', x: 0, y: 0, w: 2080, h: 4260 },
    // Vistas (en unidades del lienzo)
    views: { all: { x: 0, y: 0, w: 2080, h: 4260 } },
    minW: 10, maxW: 6800,
    // Línea de referencia (en Ecuador, el ecuador; aquí, el Trópico de Capricornio)
    refLine: { lat: -23.4378, lon: -73.8, label: 'TRÓPICO DE CAPRICORNIO · 23° 26′ S', anchor: 'start' },
    gratStep: 5,
    regionLabels: [
      ['noa', 'NOROESTE', -66.2, -24.3], ['nea', 'NORESTE', -58.9, -26.2], ['cuyo', 'CUYO', -67.9, -32.6],
      ['pampeana', 'PAMPEANA', -62.3, -35.0], ['patagonia', 'PATAGONIA', -69.8, -46.4],
    ],
    contextLabels: [
      ['CHILE', -72.6, -34.0, 'land'], ['BOLIVIA', -65.3, -20.9, 'land'], ['PARAGUAY', -57.2, -22.1, 'land'],
      ['BRASIL', -52.9, -26.0, 'land'], ['URUGUAY', -55.9, -32.9, 'land'], ['ISLAS MALVINAS', -59.4, -50.5, 'land'], ['OCÉANO', -57.0, -41.5, 'sea'], ['ATLÁNTICO', -57.0, -42.2, 'sea'],
    ],
    borderNames: { Chile: 'Chile', Bolivia: 'Bolivia', Paraguay: 'Paraguay', Brasil: 'Brasil', Uruguay: 'Uruguay' },
    atlanticCoast: ['buenos-aires', 'rio-negro', 'chubut', 'santa-cruz', 'tierra-del-fuego'],
  };
})();
