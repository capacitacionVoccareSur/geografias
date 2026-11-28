/* Configuración del país: lo que cambia entre módulos (el motor del mapa es común). */
(function () {
  const EC = (window.EC = window.EC || {});
  EC.CFG = {
    country: 'Chile',
    demonym: 'chilena',
    division: 'región',
    regionOrder: ['norte-grande', 'norte-chico', 'centro', 'centro-sur', 'sur', 'austral'],
    // Imagen de relieve: cubre todo el lienzo (lon −77,5 a −43, lat −16,2 a −56,3)
    relief: { href: 'assets/relief-main.webp', x: 0, y: 0, w: 3306, h: 4812 },
    // Vistas (en unidades del lienzo)
    views: { all: { x: 0, y: 0, w: 3306, h: 4812 } },
    minW: 8, maxW: 6000,
    // Línea de referencia: el Trópico de Capricornio cruza la región de Antofagasta
    refLine: { lat: -23.4378, lon: -77.2, label: 'TRÓPICO DE CAPRICORNIO · 23° 26′ S', anchor: 'start' },
    gratStep: 5,
    // macrozonas (nombre sobre el mar, al oeste de la costa)
    regionLabels: [
      ['norte-grande', 'NORTE GRANDE', -73.6, -21.2], ['norte-chico', 'NORTE CHICO', -74.1, -28.6], ['centro', 'ZONA CENTRAL', -74.6, -34.0],
      ['centro-sur', 'CENTRO SUR', -75.4, -37.6], ['sur', 'ZONA SUR', -76.2, -40.8], ['austral', 'ZONA AUSTRAL', -77.0, -47.5],
    ],
    contextLabels: [
      ['PERÚ', -70.6, -17.4, 'land'], ['BOLIVIA', -66.0, -19.6, 'land'], ['PARAGUAY', -58.6, -23.0, 'land'], ['BRASIL', -52.6, -25.5, 'land'], ['URUGUAY', -55.9, -32.8, 'land'],
      ['ARGENTINA', -63.8, -30.5, 'land'], ['ARGENTINA', -67.4, -44.0, 'land'],
      ['OCÉANO', -75.6, -25.5, 'sea'], ['PACÍFICO', -75.6, -26.2, 'sea'], ['OCÉANO', -57.5, -46.0, 'sea'], ['ATLÁNTICO', -57.5, -46.7, 'sea'],
    ],
    borderNames: { 'Perú': 'Perú', Bolivia: 'Bolivia', Argentina: 'Argentina' },
    // todas las regiones tienen costa en el Pacífico salvo la Metropolitana; Magallanes también en el Atlántico
    inland: ['metropolitana'],
  };
})();
