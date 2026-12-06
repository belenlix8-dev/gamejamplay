// Texturas "más reales sin ser reales": 128 px, con ruido, manchas y suciedad.
// Todas se generan por código (sin fotos), así se pueden repetir y teñir.
import * as THREE from 'three';
import { rng } from './textures.js';

const cache = new Map();

function canvasTex(key, size, draw) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size, rng([...key].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = ([r, g, b], k = 1) => `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
// ruido suave: manchas de distintos tamaños
function blotches(g, s, r, base, n, size, spread) {
  for (let i = 0; i < n; i++) {
    const x = r() * s, y = r() * s, rad = size * (0.3 + r());
    g.fillStyle = rgb(base, 1 + (r() - 0.5) * spread);
    g.globalAlpha = 0.25 + r() * 0.3;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    // repetir en los bordes para que la textura no tenga cortes
    if (x < rad) { g.beginPath(); g.arc(x + s, y, rad, 0, 7); g.fill(); }
    if (y < rad) { g.beginPath(); g.arc(x, y + s, rad, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
}
function grain(g, s, r, amount = 0.08) {
  const img = g.getImageData(0, 0, s, s), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const k = 1 + (r() - 0.5) * amount * 2; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(img, 0, 0);
}
// suciedad que chorrea de arriba / se junta abajo
function grime(g, s, r, bottom = true) {
  const grad = g.createLinearGradient(0, bottom ? s * 0.6 : 0, 0, bottom ? s : s * 0.3);
  grad.addColorStop(0, 'rgba(20,16,12,0)'); grad.addColorStop(1, 'rgba(20,16,12,0.35)');
  if (!bottom) { grad.addColorStop(0, 'rgba(20,16,12,0.3)'); grad.addColorStop(1, 'rgba(20,16,12,0)'); }
  g.fillStyle = grad; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(20,16,12,0.12)'; const x = r() * s; g.fillRect(x, 0, 1 + r() * 3, s * (0.2 + r() * 0.5)); }
}

export const TEX = {
  revoque(color = '#8a7a6a') {
    return canvasTex('revoque' + color, 128, (g, s, r) => {
      const b = hex(color); g.fillStyle = rgb(b); g.fillRect(0, 0, s, s);
      blotches(g, s, r, b, 60, 14, 0.25); blotches(g, s, r, b, 200, 3, 0.3);
      grime(g, s, r); grain(g, s, r, 0.07);
      g.strokeStyle = 'rgba(30,24,20,.35)'; g.lineWidth = 1;   // fisuras
      for (let i = 0; i < 3; i++) { g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 14; y += r() * 10; g.lineTo(x, y); } g.stroke(); }
    });
  },
  ladrillo(color = '#7a4636') {
    return canvasTex('ladrillo' + color, 128, (g, s, r) => {
      const b = hex(color); g.fillStyle = '#3a2e28'; g.fillRect(0, 0, s, s);
      const bh = 8, bw = 24;
      for (let y = 0; y < s; y += bh) for (let x = -bw; x < s; x += bw) {
        const ox = (y / bh) % 2 ? bw / 2 : 0;
        g.fillStyle = rgb(b, 0.8 + r() * 0.35); g.fillRect(x + ox + 1, y + 1, bw - 2, bh - 2);
      }
      blotches(g, s, r, b, 80, 6, 0.4); grime(g, s, r); grain(g, s, r, 0.1);
    });
  },
  asfalto() {
    return canvasTex('asfalto', 128, (g, s, r) => {
      g.fillStyle = '#2a2a30'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, [42, 42, 48], 50, 16, 0.35); blotches(g, s, r, [42, 42, 48], 400, 1.5, 0.8);
      g.fillStyle = 'rgba(15,15,18,.6)'; for (let i = 0; i < 3; i++) g.fillRect(r() * s, r() * s, 10 + r() * 30, 8 + r() * 20); // parches
      g.strokeStyle = 'rgba(10,10,12,.7)'; for (let i = 0; i < 4; i++) { g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 16; y += (r() - 0.5) * 16; g.lineTo(x, y); } g.stroke(); }
      grain(g, s, r, 0.12);
    });
  },
  baldosas(color = '#7a7470') {
    return canvasTex('baldosas' + color, 128, (g, s, r) => {
      const b = hex(color); g.fillStyle = '#3a3634'; g.fillRect(0, 0, s, s);
      const t = 32;
      for (let y = 0; y < s; y += t) for (let x = 0; x < s; x += t) {
        g.fillStyle = rgb(b, 0.85 + r() * 0.25); g.fillRect(x + 1, y + 1, t - 2, t - 2);
        for (let k = 0; k < 9; k++) { g.fillStyle = rgb(b, 0.75); g.fillRect(x + 4 + (k % 3) * 10, y + 4 + ((k / 3) | 0) * 10, 4, 4); } // vainillas
      }
      blotches(g, s, r, b, 40, 10, 0.5); grain(g, s, r, 0.1);
    });
  },
  madera(color = '#6a4a32') {
    return canvasTex('madera' + color, 128, (g, s, r) => {
      const b = hex(color);
      for (let x = 0; x < s; x += 16) {
        g.fillStyle = rgb(b, 0.85 + r() * 0.3); g.fillRect(x, 0, 16, s);
        g.strokeStyle = rgb(b, 0.7); for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + 2 + r() * 12, 0); g.bezierCurveTo(x + r() * 16, s * 0.3, x + r() * 16, s * 0.6, x + 2 + r() * 12, s); g.stroke(); }
        g.fillStyle = 'rgba(20,12,8,.6)'; g.fillRect(x, 0, 1, s);
      }
      grain(g, s, r, 0.08);
    });
  },
  azulejos(color = '#d8d6d0') {
    return canvasTex('azulejos' + color, 128, (g, s, r) => {
      const b = hex(color); g.fillStyle = '#9a9690'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 32) for (let x = 0; x < s; x += 32) { g.fillStyle = rgb(b, 0.95 + r() * 0.08); g.fillRect(x + 1, y + 1, 30, 30); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 3, y + 3, 10, 2); }
      grime(g, s, r); grain(g, s, r, 0.04);
    });
  },
  chapa(color = '#6a6e72') {
    return canvasTex('chapa' + color, 128, (g, s, r) => {
      const b = hex(color);
      for (let y = 0; y < s; y += 8) { g.fillStyle = rgb(b, 1.15); g.fillRect(0, y, s, 3); g.fillStyle = rgb(b, 0.8); g.fillRect(0, y + 3, s, 3); g.fillStyle = rgb(b, 0.6); g.fillRect(0, y + 6, s, 2); }
      blotches(g, s, r, [90, 60, 40], 10, 4, 0.2);   // óxido
      grime(g, s, r); grain(g, s, r, 0.08);
    });
  },
  papel(color = '#6a5844') {
    return canvasTex('papel' + color, 128, (g, s, r) => {
      const b = hex(color); g.fillStyle = rgb(b); g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 16) { g.fillStyle = rgb(b, 0.88); g.fillRect(x, 0, 6, s); }
      for (let y = 8; y < s; y += 32) for (let x = 8; x < s; x += 32) { g.fillStyle = rgb(b, 1.25); g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); g.beginPath(); g.arc(x + 16, y + 16, 3, 0, 7); g.fill(); }
      blotches(g, s, r, b, 30, 14, 0.25); grime(g, s, r); grain(g, s, r, 0.06);
    });
  },
};

// Material con textura repetida según el tamaño real (rx, ry metros por repetición).
export function texMat(tex, rx = 1, ry = 1, extra = {}) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0, ...extra });
}
