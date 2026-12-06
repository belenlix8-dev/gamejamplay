// Texturas pixel art generadas por código (chiquitas, sin suavizado).
// Más adelante se pueden reemplazar por PNG dibujados a mano con el mismo tamaño.
import * as THREE from 'three';

// Random con semilla: la misma textura sale igual cada vez.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function makeTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const px = (x, y, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); };
  const rect = (x, y, rw, rh, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); };
  draw({ ctx, px, rect, w, h });
  const tex = new THREE.CanvasTexture(c);
  // Estilo nuevo: las texturas se suavizan un poco al agrandarse (menos "pixelado").
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Pelaje: color base con pixeles más claros y más oscuros.
export function fur(base, dark, light, seed = 1, size = 16) {
  return makeTexture(size, size, ({ rect, px }) => {
    const r = rng(seed);
    rect(0, 0, size, size, base);
    for (let i = 0; i < size * size * 0.18; i++) {
      px(Math.floor(r() * size), Math.floor(r() * size), r() < 0.6 ? dark : light);
    }
  });
}

// Pelaje con manchitas (para la cierva).
export function spottedFur(base, dark, spot, seed = 2, size = 16) {
  return makeTexture(size, size, ({ rect, px }) => {
    const r = rng(seed);
    rect(0, 0, size, size, base);
    for (let i = 0; i < size * size * 0.12; i++) px(Math.floor(r() * size), Math.floor(r() * size), dark);
    const spots = [[3, 3], [10, 5], [6, 10], [13, 12], [2, 13]];
    spots.forEach(([x, y]) => { px(x, y, spot); px(x + 1, y, spot); px(x, y + 1, spot); });
  });
}

export function solid(color, size = 4) {
  return makeTexture(size, size, ({ rect }) => rect(0, 0, size, size, color));
}

// ---------- LOBO (humano disfrazado) ----------

// Frente de la cabeza del disfraz: los agujeros de los ojos dejan ver OJOS HUMANOS (pista).
export function wolfMaskFace() {
  return makeTexture(16, 16, ({ rect, px }) => {
    const r = rng(7);
    rect(0, 0, 16, 16, '#7d828c');
    for (let i = 0; i < 40; i++) px(Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.6 ? '#646873' : '#959aa3');
    // máscara clara alrededor de los ojos
    rect(2, 6, 12, 4, '#b9bcc2');
    // agujeros de los ojos (negros) con ojos humanos adentro
    rect(3, 7, 4, 2, '#1a1a1a');
    rect(9, 7, 4, 2, '#1a1a1a');
    px(4, 7, '#f2efe8'); px(5, 7, '#6b4a2b'); // ojo izquierdo: blanco + iris marrón
    px(10, 7, '#f2efe8'); px(11, 7, '#6b4a2b'); // ojo derecho
    // costura de la máscara arriba
    for (let x = 1; x < 15; x += 2) px(x, 2, '#55585f');
  });
}

// Frente del hocico del disfraz: nariz negra y colmillitos de tela.
export function wolfSnoutFront() {
  return makeTexture(8, 8, ({ rect, px }) => {
    rect(0, 0, 8, 8, '#b9bcc2');
    rect(2, 1, 4, 2, '#151515'); // nariz
    rect(1, 6, 6, 1, '#3a2a2a'); // boca
    px(2, 5, '#f4f1ea'); px(5, 5, '#f4f1ea'); // colmillos de felpa
  });
}

// Espalda del disfraz: el CIERRE se ve (pista).
export function wolfBack() {
  return makeTexture(16, 16, ({ rect, px }) => {
    const r = rng(11);
    rect(0, 0, 16, 16, '#7d828c');
    for (let i = 0; i < 40; i++) px(Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.6 ? '#646873' : '#959aa3');
    for (let y = 1; y < 15; y++) px(8, y, y % 2 ? '#c9c9c9' : '#8e8e8e'); // cierre
    rect(7, 1, 3, 2, '#d8c25a'); // tirador del cierre
  });
}

// Pecho del disfraz: panza clara con un parche cosido.
export function wolfChest() {
  return makeTexture(16, 16, ({ rect, px }) => {
    const r = rng(13);
    rect(0, 0, 16, 16, '#7d828c');
    for (let i = 0; i < 30; i++) px(Math.floor(r() * 16), Math.floor(r() * 16), '#646873');
    rect(4, 3, 8, 12, '#c3c6cc');
    rect(10, 10, 3, 3, '#8a6b8c'); // parche de otro color
    px(10, 10, '#3b2f3c'); px(12, 12, '#3b2f3c');
  });
}

// ---------- CIERVA (la esposa) ----------

export function doeFace() {
  return makeTexture(16, 16, ({ rect, px }) => {
    rect(0, 0, 16, 16, '#b7834f');
    rect(4, 10, 8, 6, '#e8d3b2'); // zona clara del hocico
    // ojos grandes y brillantes
    rect(3, 5, 3, 4, '#1b1410');
    rect(10, 5, 3, 4, '#1b1410');
    px(4, 5, '#ffffff'); px(11, 5, '#ffffff');
    px(4, 6, '#ffffff'); px(11, 6, '#ffffff');
    // pestañas hacia afuera
    px(2, 5, '#1b1410'); px(13, 5, '#1b1410');
    px(2, 6, '#1b1410'); px(13, 6, '#1b1410');
    // cachetes
    px(2, 10, '#e49a8f'); px(13, 10, '#e49a8f');
  });
}

export function doeSnoutFront() {
  return makeTexture(8, 8, ({ rect, px }) => {
    rect(0, 0, 8, 8, '#e8d3b2');
    rect(2, 1, 4, 2, '#2a1d17'); // nariz
    px(3, 5, '#a8645c'); px(4, 5, '#a8645c'); // boquita
  });
}

export function scarf() {
  return makeTexture(8, 8, ({ rect, px }) => {
    rect(0, 0, 8, 8, '#4f8a5b');
    for (let x = 0; x < 8; x += 2) for (let y = 0; y < 8; y += 2) px(x + (y % 4 ? 1 : 0), y, '#f1e6c8');
  });
}
