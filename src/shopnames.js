// Rótulos de los comercios genéricos de planta baja (los que no salen de OpenStreetMap): antes eran bloques de color
// con «letras» de relleno. Ahora son nombres de comercio inventados y genéricos (oficio + nombre propio o apodo
// corriente), sin marcas ni logotipos, dibujados en un atlas que el sombreador de fachadas lee por comercio.
// Si alguno coincide con un negocio real es por casualidad: no se ha copiado de ningún sitio.
import * as THREE from 'three';

export const SHOP_NAMES = [
  'Panadería Rosario', 'Ultramarinos Paco', 'Mercería La Aguja', 'Ferretería El Clavo', 'Frutería La Huerta', 'Peluquería Encarna',
  'Calzados Ginés', 'Droguería Moderna', 'Bar El Rincón', 'Cafetería La Plaza', 'Papelería El Lápiz', 'Carnicería Pepe',
  'Pescadería La Lonja', 'Floristería Azahar', 'Bazar El Puerto', 'Óptica Visión', 'Kiosco Prensa', 'Confitería La Dulce',
  'Electrodomésticos Martínez', 'Tejidos Carmen', 'Estanco nº 3', 'Mueblería Hermanos Sáez', 'Librería Faro', 'Joyería Oro Fino',
  'Heladería Polar', 'Taller de Bicis', 'Asesoría Campo', 'Lavandería Espuma', 'Zapatería Lola', 'Bodega La Barrica',
  'Deportes Mar Menor', 'Regalos Ana',
];
export const SHOP_COLS = 2, SHOP_ROWS = 16;
const CW = 1024, CH = 64;
const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (cv) { cv.width = CW * SHOP_COLS; cv.height = CH * SHOP_ROWS; }
export const shopAtlas = cv ? new THREE.CanvasTexture(cv) : null;
if (shopAtlas) { shopAtlas.colorSpace = THREE.NoColorSpace; shopAtlas.anisotropy = 4; }

// canal rojo: letras; verde: tipo de letra «de rotulista» (1) o de palo seco (0), solo informativo
export function drawShopAtlas() {
  if (!cv) return;
  const x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height); x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
  SHOP_NAMES.forEach((name, i) => {
    const X = (i % SHOP_COLS) * CW, Y = Math.floor(i / SHOP_COLS) * CH;
    const serif = i % 3 === 1;
    const fam = serif ? 'Georgia, "Times New Roman", serif' : i % 3 === 2 ? 'Overpass, Arial, sans-serif' : 'Antonio, "Arial Narrow", sans-serif';
    let s = 46; x.font = `700 ${s}px ${fam}`;
    const text = i % 4 === 0 ? name.toUpperCase() : name;
    while (s > 12 && x.measureText(text).width > CW * 0.42) { s -= 2; x.font = `700 ${s}px ${fam}`; }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, X + CW / 2, Y + CH / 2 + 2);
  });
  shopAtlas.needsUpdate = true;
}
drawShopAtlas();
if (typeof document !== 'undefined' && document.fonts) document.fonts.ready.then(drawShopAtlas).catch(() => {});

export const SHOP_GLSL = /* glsl */`
  uniform sampler2D uShopAtlas;
  // letras del rótulo n.º idx (0..31) en las coordenadas locales del rótulo (0..1)
  float shopLetters(float idx, vec2 su) {
    vec2 cell = vec2(mod(idx, ${SHOP_COLS}.0), floor(idx / ${SHOP_COLS}.0));
    vec2 uv = (cell + vec2(su.x, 1.0 - su.y)) / vec2(${SHOP_COLS}.0, ${SHOP_ROWS}.0);
    return texture2D(uShopAtlas, vec2(uv.x, 1.0 - uv.y)).r;
  }`;
