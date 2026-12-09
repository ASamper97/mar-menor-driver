// Identidad territorial (fase 3): familias de arquitectura y ambientación reutilizables, elegidas por zona.
// Cada edificio toma la familia de la zona más pequeña que lo contiene; sin zona, «pueblo costero» junto al mar
// y «campo» tierra adentro. La familia cambia paletas (muros, carpintería, toldos, barandillas), el tratamiento de la
// fachada en el sombreador (sillería, pilastras, ladrillo, zócalo pintado, esquinas de piedra, terrazas) y piezas del
// kit 3D (miradores). Las zonas salen del inventario de docs/TERRITORIAL_PLAN.md (coordenadas del juego, en metros).

export const FAM = { COSTERO: 0, HISTORICO: 1, URBANO: 2, TURISTICO: 3, RURAL: 4, MINERO: 5 };
export const FAM_NAMES = ['pueblo costero', 'casco histórico y modernista', 'barrio urbano', 'urbanización turística', 'pueblo del campo', 'pueblo minero'];

// [nombre, x, z, radio, familia]; las zonas pequeñas ganan a las grandes que las contienen
export const ZONES = [
  // Cartagena
  ['Cartagena: casco antiguo', -11346, 11372, 760, FAM.HISTORICO],
  ['Cartagena: Calle Mayor y Puertas de Murcia', -11480, 11150, 380, FAM.HISTORICO],
  ['Cartagena: Ensanche', -11624, 10241, 600, FAM.URBANO],
  ['Cartagena: barrios', -12500, 9000, 2600, FAM.URBANO],
  ['Cartagena: Santa Lucía y Los Mateos', -10200, 11550, 520, FAM.URBANO],
  // Sierra Minera y La Unión
  ['La Unión: centro', -2012, 9710, 650, FAM.MINERO],
  ['La Unión', -2100, 9500, 1500, FAM.MINERO],
  ['Roche', -6000, 8700, 700, FAM.MINERO],
  ['Portmán', 199, 12585, 550, FAM.MINERO],
  ['Llano del Beal', 1648, 8984, 480, FAM.MINERO],
  ['El Beal', 1205, 7652, 380, FAM.MINERO],
  ['El Estrecho de San Ginés', 2226, 8298, 380, FAM.MINERO],
  ['Alumbres', -5255, 10943, 560, FAM.MINERO],
  // La Manga y costa de Cartagena
  ['La Manga (franja)', 10500, -1500, 9000, FAM.TURISTICO], // se recorta a la franja en familyAt
  ['Cabo de Palos', 13442, 7918, 750, FAM.COSTERO],
  ['Cala Flores y Cala Reona', 12900, 8950, 450, FAM.TURISTICO],
  ['Playa Honda', 10648, 8451, 650, FAM.TURISTICO],
  ['Playa Paraíso', 11124, 8191, 450, FAM.TURISTICO],
  ['Mar de Cristal', 8181, 7270, 480, FAM.TURISTICO],
  ['Islas Menores', 7735, 6788, 480, FAM.TURISTICO],
  ['Los Nietos', 6028, 6150, 520, FAM.COSTERO],
  ['Los Nietos Viejos', 5662, 6664, 320, FAM.COSTERO],
  ['Los Urrutias', 2217, 2832, 520, FAM.COSTERO],
  ['Urbanización Estrella del Mar', 2460, 3806, 380, FAM.TURISTICO],
  ['El Carmolí y Punta Brava', 1050, 1420, 520, FAM.COSTERO],
  ['La Manga Club y Atamaría', 4500, 11900, 900, FAM.TURISTICO],
  ['Los Belones', 6775, 9070, 520, FAM.RURAL],
  // Los Alcázares
  ['Los Alcázares', 299, -3760, 1100, FAM.COSTERO],
  ['Los Narejos y Punta Calera', 1500, -6100, 750, FAM.TURISTICO],
  ['Urbanización Bahía Bella', -894, -1450, 400, FAM.TURISTICO],
  ['Roda Golf', -342, -7206, 550, FAM.TURISTICO],
  // San Javier y Santiago de la Ribera
  ['San Javier', 1801, -11163, 900, FAM.URBANO],
  ['Santiago de la Ribera', 4173, -10963, 750, FAM.TURISTICO],
  ['Colonia Julio Ruiz de Alda', 4934, -11756, 420, FAM.COSTERO],
  // San Pedro del Pinatar y Lo Pagán
  ['San Pedro del Pinatar', 5900, -14300, 1100, FAM.URBANO],
  ['Lo Pagán', 5917, -12600, 650, FAM.COSTERO],
  ['Villa Nanitos', 6684, -12853, 450, FAM.TURISTICO],
  ['El Mojón (San Pedro)', 7889, -15361, 520, FAM.TURISTICO],
  // Campo de Cartagena
  ['Torre-Pacheco', -8699, -4195, 1000, FAM.URBANO],
  ['Urbanización Mar Menor Golf', -5197, -4285, 800, FAM.TURISTICO],
  ['Urbanización La Torre Golf', -13184, -12753, 650, FAM.TURISTICO],
  ['Sierra Golf', -11494, -16878, 500, FAM.TURISTICO],
];

// La Manga: la franja entre los dos mares, de El Estacio al cabo
const inManga = (x, z) => z < 6400 && z > -9800 && x > 8600 + Math.max(0, (z + 2000) * 0.08) && x < 12700;

const MANGA_I = ZONES.findIndex(q => q[0].startsWith('La Manga ('));
export function familyAt(x, z, nearSea) {
  let best = -1, br = Infinity;
  for (let i = 0; i < ZONES.length; i++) {
    const [, zx, zz, r] = ZONES[i];
    const dx = x - zx, dz = z - zz;
    if (dx * dx + dz * dz > r * r || r >= br) continue;
    if (i === MANGA_I && !inManga(x, z)) continue;
    best = i; br = r;
  }
  if (best >= 0) return ZONES[best][4];
  return nearSea ? FAM.COSTERO : FAM.RURAL;
}

// paletas por familia (sRGB); los tipos que no aparecen usan las generales de world.js
export const FAM_WALLS = [
  null, // costero: las generales (encalado, crema, tierra suave)
  { // casco histórico y modernista de Cartagena: almagra, ocres, rosas, crema y gris azulado
    house: ['#e6c9a0', '#d9a77f', '#e8d6b3', '#c98b6a', '#efe2c8', '#d8b48a', '#c6c2b6', '#e3bfa9'],
    apartments: ['#e2c296', '#d09a72', '#ead9b9', '#bf7f62', '#ece0c9', '#d6ae84', '#bdbbb2', '#ddb8a1', '#c9a57c'],
    tower: ['#e6dccb', '#d8c4a4', '#cfc8bb'],
  },
  { // barrio urbano: ladrillo, crema y blancos sucios de los setenta y ochenta
    house: ['#ece4d3', '#e3d2b4', '#f0ebe1', '#d6c3a5', '#e8d9bf', '#cdbca2'],
    apartments: ['#e4d6be', '#d8c2a0', '#ece6da', '#c9b393', '#dccbb0', '#b9a587', '#e9e1d2'],
  },
  { // urbanización turística: blancos, crema, salmón y algún azul o verde agua
    house: ['#f6f4ee', '#f4ece0', '#f1e3d0', '#efd5c2', '#f4f1e9', '#e9ddc9', '#dfe9ea', '#f2e6c9'],
    apartments: ['#f5f2ea', '#f0e6d6', '#ecd8c5', '#f3efe6', '#e6ded0', '#d9e4e6', '#f1e2c6'],
    tower: ['#f4f1ea', '#ece6da', '#e5e9ea', '#f1e7d6'],
  },
  { // pueblo del campo: cal blanca y crema (el color va en el zócalo y los recercados)
    house: ['#f4f1e8', '#f1ebdc', '#efe6d0', '#f5f3ec', '#ebe2cc', '#e9dcc0'],
    apartments: ['#efe8d8', '#e8dcc4', '#f1ede3', '#e2d3b6'],
    small: ['#eee7d6', '#e6dbc4', '#ddd2bc'],
  },
  { // pueblo minero: tierras, almagra, mostaza y ocre de la sierra
    house: ['#d9b27c', '#c98d5f', '#e2c38f', '#b9764f', '#e8d4ac', '#cfa06a', '#d7b99a', '#a86a48'],
    apartments: ['#d8b585', '#c79466', '#e2cba0', '#b98563', '#dcc6a6'],
  },
];

// carpintería, toldos, barandillas y recercados por familia (sRGB)
export const FAM_KIT = [
  null, // costero: las de facades.js (azul y verde de Cabo de Palos)
  { shut: ['#3f5a3a', '#5a3b26', '#2f4a3a', '#6b4a2e', '#3a4b5c'], trim: ['#efe6d2', '#e2d3b4', '#d7c3a0', '#f3ece0'], rail: ['#1e1e1e', '#262626', '#2a2f2a'], awn: ['#2d5a3f', '#7a2a2a', '#d9cfb4'], mirador: 0.45 },
  { shut: ['#c9c6bf', '#8d8f8c', '#e9e6dd', '#6b4a2e', '#b0a89a'], trim: ['#e9e4d8', '#d9d1c1', '#c9c0ad'], rail: ['#5c5f62', '#262626', '#9a9da1'], awn: ['#2d6a4f', '#c58b2a', '#1f4e79', '#8a8a86'], mirador: 0.12 },
  { shut: ['#e9e6dd', '#d5d8d8', '#2f6f8f', '#3f8a7a', '#e9e6dd'], trim: ['#f6f4ee', '#ece6da'], rail: ['#eeeeea', '#dfe3e5', '#9a9da1'], awn: ['#1f6fa8', '#2a8a6a', '#e07a2a', '#e9e3cf', '#c23a3a'], mirador: 0 },
  { shut: ['#3f6b3a', '#2f5f8a', '#5a3b26', '#4a7a6a', '#6b4a2e'], trim: ['#d8a45a', '#5b86a8', '#e9e2cf', '#c98a5a', '#8aa08a'], rail: ['#1e1e1e', '#262626'], awn: ['#2d6a4f', '#c58b2a', '#d9cfb4'], mirador: 0 },
  { shut: ['#3f5a3a', '#5a3b26', '#6b4a2e', '#4a5a3a'], trim: ['#e8d8b4', '#d9c39a', '#f0e6cf'], rail: ['#1e1e1e', '#2a2f2a'], awn: ['#7a3a2a', '#c58b2a', '#d9cfb4'], mirador: 0.2 },
];

// color de zócalo de los pueblos del campo y mineros (lineal aproximado en el sombreador)
export const TERRITORY_GLSL = /* glsl */`
vec3 famZocalo(float fam, float r){
  if (fam > 4.5) return r < 0.35 ? vec3(0.42,0.22,0.12) : r < 0.7 ? vec3(0.55,0.36,0.18) : vec3(0.35,0.3,0.26);
  return r < 0.3 ? vec3(0.62,0.42,0.16) : r < 0.55 ? vec3(0.17,0.3,0.45) : r < 0.8 ? vec3(0.45,0.45,0.42) : vec3(0.22,0.36,0.24);
}`;

// familia de un edificio (se guarda en él): centro de su caja y distancia al mar del relieve
export function buildingFamily(b, T) {
  if (b.fam !== undefined) return b.fam;
  const bb = b.bbox, x = bb ? (bb[0] + bb[2]) / 2 : b.p[0], z = bb ? (bb[1] + bb[3]) / 2 : b.p[1];
  const sd = T && T.sdAt ? T.sdAt(x, z) : 1e9;
  return (b.fam = familyAt(x, z, sd < 700));
}
