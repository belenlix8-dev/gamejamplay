// "Muñeco" low-poly reutilizable: cada personaje es una ficha (spec) con colores y partes.
// Formas facetadas (cilindros de 6-8 lados) + texturas pixeladas = look PS1.
import * as THREE from 'three';
import { ps1Material } from './ps1.js';
import { makeTexture, rng } from './textures.js';

// ---------- texturas ----------

// Ruido de tela o pelaje: color base con pixeles un poco más claros y más oscuros.
function noise({ rect, px }, w, h, base, dark, light, seed, amount = 0.22) {
  const r = rng(seed);
  rect(0, 0, w, h, base);
  for (let i = 0; i < w * h * amount; i++) {
    px(Math.floor(r() * w), Math.floor(r() * h), r() < 0.55 ? dark : light);
  }
}

// Aclara u oscurece un color hex.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function cloth(color, seed, extra, w = 32, h = 32) {
  return makeTexture(w, h, (d) => {
    noise(d, w, h, color, shade(color, -0.18), shade(color, 0.1), seed);
    if (extra) extra(d, w, h);
  });
}

const mat = (tex) => ps1Material({ map: tex });

// Cara (frente de la cabeza), 24x24.
function faceTexture(f, seed) {
  return makeTexture(24, 24, (d) => {
    const { rect, px } = d;
    noise(d, 24, 24, f.fur, shade(f.fur, -0.15), shade(f.fur, 0.1), seed, 0.18);
    if (f.mask) rect(3, 9, 18, 6, f.mask); // máscara clara (lobo) o antifaz
    if (f.cheeks) { rect(1, 14, 6, 6, f.cheeks); rect(17, 14, 6, 6, f.cheeks); rect(5, 15, 14, 9, f.cheeks); }
    if (f.blaze) rect(10, 0, 4, 24, f.blaze); // franja blanca (perro)
    const ey = f.eyeY ?? 10;
    const eye = (x) => {
      switch (f.eyes) {
        case 'human': // ojos humanos detrás de la máscara (PISTA)
          rect(x - 1, ey - 1, 5, 4, '#141010');
          rect(x, ey, 3, 2, '#efe8dc'); px(x + 1, ey, '#5a3a22'); px(x + 1, ey + 1, '#3a2414');
          break;
        case 'cute':
          rect(x, ey - 1, 3, 4, '#1a1210'); px(x, ey - 1, '#ffffff'); px(x + 1, ey, '#ffffff');
          px(x - 1, ey - 1, '#1a1210'); px(x - 1, ey - 2, '#1a1210'); // pestañas
          break;
        case 'sly': // medio cerrados, con pestañas
          rect(x - 1, ey, 4, 1, '#1a1210'); rect(x, ey + 1, 3, 2, '#3a2418'); px(x + 1, ey + 1, '#e8d8c0');
          px(x - 2, ey - 1, '#1a1210');
          break;
        case 'sleepy':
          rect(x, ey + 1, 3, 1, '#1a1210'); rect(x, ey + 2, 3, 1, '#4a3020');
          break;
        case 'stern':
          rect(x - 1, ey - 2, 5, 1, shade(f.fur, -0.45)); // ceño
          rect(x, ey, 3, 2, '#1a1210'); px(x + 1, ey, '#d8c8b0');
          break;
        default:
          rect(x, ey, 3, 2, '#1a1210');
      }
    };
    eye(5); eye(16);
    if (f.brows) { rect(4, ey - 3, 5, 1, f.brows); rect(15, ey - 3, 5, 1, f.brows); }
    if (f.blush) { px(3, ey + 4, f.blush); px(20, ey + 4, f.blush); }
    if (f.noseOnFace) { rect(10, 17, 4, 2, '#1a1210'); rect(9, 21, 6, 1, '#3a2420'); }
  });
}

// Frente del hocico: nariz y boca.
function snoutTexture(color, { nose = '#1a1210', mouth = '#3a2420', fangs = false, smile = false } = {}) {
  return makeTexture(8, 8, ({ rect, px }) => {
    rect(0, 0, 8, 8, color);
    rect(2, 1, 4, 2, nose);
    if (smile) { px(1, 5, mouth); px(2, 6, mouth); rect(3, 6, 2, 1, mouth); px(5, 6, mouth); px(6, 5, mouth); }
    else rect(2, 6, 4, 1, mouth);
    if (fangs) { px(2, 5, '#efe8dc'); px(5, 5, '#efe8dc'); }
  });
}

// ---------- geometría ----------

// Cilindro facetado. thetaStart = PI deja el centro de la textura (u = 0.5) mirando al frente.
function taper(rTop, rBot, h, seg = 6) {
  return new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false, Math.PI);
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

function box(w, h, d, material, x, y, z) {
  return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

// Grupo con punto de giro (para balancear brazos, cabeza, cola...).
function pivot(x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
}

// ---------- el muñeco ----------
//
// spec = {
//   fur, furLight,                 colores de pelaje
//   face: {...},                   ver faceTexture
//   snout: { color, len, w, h, type: 'box'|'beak'|'bill', ... }
//   ears: 'pointy'|'big'|'round'|'floppy'|'long'|'tuft'
//   top: { color, draw(d,w,h) }    remera, saco, camisa (textura que envuelve el torso)
//   sleeves: 'long'|'short'        largo de mangas
//   hands: color                   manos (pelaje, piel humana, guantes)
//   legs: color, shoes: color
//   skirt: { color, draw }         pollera opcional
//   apron: { color, long }         delantal opcional
//   tail: 'bushy'|'thin'|'stub'|'short'|'none'  y tailTip
//   chest, waist, belly            proporciones del torso
//   extras(group, parts, M)        accesorios propios del personaje
// }
export function buildCharacter(spec, seed = 1) {
  const s = { chest: 0.34, waist: 0.3, sleeves: 'long', tail: 'none', ...spec };
  const group = new THREE.Group();
  const furMat = mat(cloth(s.fur, seed + 1, null, 16, 16));
  const furLightMat = mat(cloth(s.furLight || shade(s.fur, 0.35), seed + 2, null, 16, 16));
  const M = { fur: furMat, furLight: furLightMat, color: (c, sd = seed) => mat(cloth(c, sd, null, 8, 8)) };

  // Piernas
  const legMat = M.color(s.legs || s.fur, seed + 3);
  const shoeMat = M.color(s.shoes || shade(s.fur, -0.3), seed + 4);
  const legs = [-1, 1].map((side) => {
    const hip = pivot(side * 0.16, 0.92, 0);
    hip.add(mesh(taper(0.12, 0.1, 0.82, 6), legMat, 0, -0.41, 0));
    hip.add(box(0.2, 0.12, 0.32, shoeMat, 0, -0.84, 0.05));
    group.add(hip);
    return hip;
  });

  // Pollera
  if (s.skirt) {
    const sk = s.skirt;
    const tex = cloth(sk.color, seed + 5, sk.draw, 32, 16);
    group.add(mesh(taper(s.waist + 0.02, sk.bottom || 0.48, sk.len || 0.72, 8), mat(tex), 0, 0.98 - (sk.len || 0.72) / 2 + 0.12, 0));
  }

  // Torso (con la textura de la ropa envolviéndolo)
  const topTex = cloth(s.top.color, seed + 6, s.top.draw, 32, 32);
  const torso = mesh(taper(s.chest, s.waist, 0.78, 8), mat(topTex), 0, 1.3, 0);
  torso.scale.z = 0.72;
  group.add(torso);
  if (s.belly) { // panza de oso
    const b = mesh(new THREE.SphereGeometry(0.3, 6, 4), mat(topTex), 0, 1.15, 0.08);
    b.scale.set(1.15, 1, 0.85);
    group.add(b);
  }

  // Delantal
  if (s.apron) {
    const a = s.apron;
    const len = a.long ? 1.0 : 0.72;
    const apTex = cloth(a.color, seed + 7, (d, w, h) => {
      if (a.pocket) d.rect(4, 14, 8, 6, shade(a.color, -0.15));
      if (a.stains) { d.px(3, 5, '#e8dcc8'); d.px(9, 20, '#e8dcc8'); d.px(10, 21, '#e8dcc8'); }
    }, 16, 32);
    group.add(box(0.5, len, 0.03, mat(apTex), 0, 1.58 - len / 2, s.chest * 0.72 + 0.03));
  }

  // Cuello
  group.add(mesh(taper(0.09, 0.11, 0.16, 6), s.neck ? M.color(s.neck, seed + 8) : furMat, 0, 1.76, 0));

  // Brazos
  const sleeveMat = mat(cloth(s.top.color, seed + 9, s.top.sleeveDraw, 8, 16));
  const handMat = M.color(s.hands || s.fur, seed + 10);
  const arms = [-1, 1].map((side) => {
    const sh = pivot(side * (s.chest + 0.08), 1.64, 0);
    sh.rotation.z = side * 0.12;
    if (s.sleeves === 'short') {
      sh.add(mesh(taper(0.11, 0.1, 0.3, 6), sleeveMat, 0, -0.14, 0));
      sh.add(mesh(taper(0.075, 0.07, 0.48, 6), furMat, 0, -0.5, 0));
    } else {
      sh.add(mesh(taper(0.1, 0.085, 0.72, 6), sleeveMat, 0, -0.36, 0));
    }
    sh.add(box(0.12, 0.15, 0.13, handMat, 0, -0.8, 0));
    group.add(sh);
    return sh;
  });

  // Cabeza
  const head = pivot(0, 2.08, 0);
  const hw = s.headW || 0.56, hh = s.headH || 0.52, hd = s.headD || 0.5;
  const faceMat = mat(faceTexture({ fur: s.fur, ...s.face }, seed + 11));
  head.add(box(hw, hh, hd, [furMat, furMat, furMat, furMat, faceMat, furMat], 0, 0, 0));
  const sn = s.snout || {};
  if (sn.type === 'beak') {
    const beak = mesh(new THREE.ConeGeometry(sn.w || 0.1, sn.len || 0.45, 4), M.color(sn.color, seed + 12), 0, sn.y ?? -0.06, hd / 2 + (sn.len || 0.45) / 2 - 0.02);
    beak.rotation.x = Math.PI / 2; beak.rotation.y = Math.PI / 4;
    head.add(beak);
  } else if (sn.type === 'bill') {
    head.add(box(sn.w || 0.3, 0.1, sn.len || 0.3, M.color(sn.color, seed + 12), 0, -0.1, hd / 2 + (sn.len || 0.3) / 2));
  } else if (sn.type !== 'none') {
    const len = sn.len || 0.24;
    const sideMat = M.color(sn.color || s.furLight || s.fur, seed + 13);
    const front = mat(snoutTexture(sn.color || s.furLight || s.fur, sn));
    const snoutMesh = box(sn.w || 0.26, sn.h || 0.2, len, [sideMat, sideMat, sideMat, sideMat, front, sideMat], 0, sn.y ?? -0.13, hd / 2 + len / 2 - 0.02);
    head.add(snoutMesh);
  }

  // Orejas
  const earMat = furMat;
  const innerMat = M.color(s.earInner || shade(s.fur, 0.3), seed + 14);
  const ears = [];
  [-1, 1].forEach((side) => {
    const e = pivot(side * hw * 0.32, hh / 2, 0);
    switch (s.ears) {
      case 'pointy': {
        const c = mesh(new THREE.ConeGeometry(0.13, s.earH || 0.32, 4), earMat, 0, (s.earH || 0.32) / 2, 0);
        c.rotation.y = Math.PI / 4; c.scale.z = 0.6;
        e.add(c);
        const inner = mesh(new THREE.ConeGeometry(0.07, (s.earH || 0.32) * 0.7, 3), innerMat, 0, (s.earH || 0.32) * 0.35, 0.03);
        e.add(inner);
        e.rotation.z = -side * 0.12;
        break;
      }
      case 'big': { // cierva: orejas grandes hacia los costados
        e.position.set(side * hw * 0.5, hh * 0.32, 0);
        const c = mesh(new THREE.ConeGeometry(0.15, 0.48, 4), earMat, 0, 0.24, 0);
        c.scale.z = 0.35; c.rotation.y = Math.PI / 4;
        e.add(c);
        const inner = mesh(new THREE.ConeGeometry(0.09, 0.36, 4), innerMat, 0, 0.2, 0.04);
        inner.scale.z = 0.3; inner.rotation.y = Math.PI / 4;
        e.add(inner);
        e.rotation.z = -side * 1.0;
        break;
      }
      case 'round': {
        e.position.set(side * hw * 0.38, hh / 2, 0);
        const c = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 6), earMat, 0, 0.05, 0);
        c.rotation.x = Math.PI / 2;
        e.add(c);
        break;
      }
      case 'floppy': {
        e.position.set(side * (hw / 2 + 0.03), hh * 0.3, 0);
        e.add(box(0.07, 0.42, 0.24, M.color(s.earColor || s.fur, seed + 15), 0, -0.2, 0));
        e.rotation.z = side * 0.15;
        break;
      }
      case 'long': {
        e.add(box(0.11, 0.5, 0.05, earMat, 0, 0.25, 0));
        e.add(box(0.06, 0.4, 0.02, innerMat, 0, 0.24, 0.03));
        break;
      }
      case 'tuft': {
        if (side < 0) {
          const t = mesh(new THREE.ConeGeometry(0.12, 0.26, 4), earMat, 0.15, 0.08, -0.05);
          t.rotation.z = -0.5;
          e.add(t);
        }
        break;
      }
    }
    head.add(e);
    ears.push(e);
  });
  group.add(head);

  // Cola
  let tail = null;
  if (s.tail !== 'none') {
    tail = pivot(0, 0.98, -(s.waist * 0.72));
    const tMat = M.color(s.tailColor || s.fur, seed + 16);
    if (s.tail === 'bushy') {
      // cono grueso en la base que se afina hacia abajo y atrás
      const c = mesh(new THREE.ConeGeometry(0.17, 0.7, 5), tMat, 0, -0.21, -0.28);
      c.rotation.x = -2.21; // la punta apunta abajo y atrás
      tail.add(c);
      if (s.tailTip) {
        const tip = mesh(new THREE.ConeGeometry(0.075, 0.22, 5), M.color(s.tailTip, seed + 17), 0, -0.41, -0.54);
        tip.rotation.x = -2.21;
        tail.add(tip);
      }
    } else if (s.tail === 'thin') {
      const c = mesh(taper(0.045, 0.035, 0.75, 5), tMat, 0, -0.31, -0.19);
      c.rotation.x = -0.54;
      tail.add(c);
    } else if (s.tail === 'short') {
      // colita parada hacia arriba y atrás (perro)
      const c = mesh(new THREE.ConeGeometry(0.08, 0.4, 5), tMat, 0, 0.1, -0.17);
      c.rotation.x = -1.05;
      tail.add(c);
      if (s.tailTip) tail.add(box(0.07, 0.08, 0.07, M.color(s.tailTip, seed + 17), 0, 0.2, -0.35));
    } else if (s.tail === 'stub') {
      tail.add(box(0.12, 0.12, 0.1, tMat, 0, 0, -0.05));
    }
    group.add(tail);
  }

  const parts = { head, torso, arms, legs, ears, tail };
  if (s.extras) s.extras(group, parts, M, shade);

  return {
    group,
    update(t) {
      const ph = seed * 1.7;
      torso.scale.y = 1 + Math.sin(t * 2 + ph) * 0.012;
      head.rotation.y = Math.sin(t * 0.6 + ph) * 0.18;
      head.rotation.z = Math.sin(t * 1.1 + ph) * 0.04;
      arms[0].rotation.x = Math.sin(t * 1.8 + ph) * 0.05;
      arms[1].rotation.x = -Math.sin(t * 1.8 + ph) * 0.05;
      if (tail) tail.rotation.y = Math.sin(t * 2.5 + ph) * 0.3;
      if (s.ears === 'big' || s.ears === 'pointy') {
        const tw = Math.max(0, Math.sin(t * 1.6 + ph)) ** 10;
        ears[0].rotation.x = -tw * 0.4;
      }
      if (s.animate) s.animate(t, parts);
    },
  };
}

export { shade, cloth, mat, box, mesh, taper };
