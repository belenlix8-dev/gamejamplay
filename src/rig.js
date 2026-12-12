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

// Cara: textura de 32x32 que se proyecta desde el frente sobre la cabeza facetada.
// Los bordes (x = 0-2 y 29-31) quedan de pelaje liso: de ahí sacan color los costados y la nuca.
function faceTexture(f, seed) {
  const N = 32;
  return makeTexture(N, N, (d) => {
    const { rect, px } = d;
    noise(d, N, N, f.fur, shade(f.fur, -0.15), shade(f.fur, 0.1), seed, 0.18);
    const ey = f.eyeY ?? 13;
    if (f.blaze) rect(13, 0, 6, N, f.blaze);                          // franja blanca (perro)
    if (f.mask) rect(5, ey - 2, 22, 7, f.mask);                       // zona clara de los ojos (lobo)
    if (f.cheeks) { rect(4, ey + 5, 24, 10, f.cheeks); rect(8, ey + 3, 16, 4, f.cheeks); } // cachetes claros
    const dark = '#1a1210';
    const eye = (x, side) => {
      switch (f.eyes) {
        case 'human': // ojos humanos detrás de la máscara (PISTA)
          rect(x - 1, ey - 1, 7, 5, '#141010');
          rect(x, ey, 5, 3, '#efe8dc'); rect(x + 2, ey, 2, 3, '#6a4428'); px(x + 2, ey + 1, '#2a1810');
          break;
        case 'cute': // grandes, brillantes, con pestañas
          rect(x, ey - 1, 4, 5, '#2a1a14'); rect(x + 1, ey, 2, 3, '#120c0a');
          px(x + 1, ey - 1, '#ffffff'); px(x + 2, ey, '#ffffff');
          rect(x - 1, ey - 2, 6, 1, dark); px(side < 0 ? x - 2 : x + 5, ey - 3, dark);
          break;
        case 'sly': // párpado a media altura
          rect(x - 1, ey, 6, 1, dark); rect(x, ey + 1, 4, 2, '#4a2e1c'); px(x + 2, ey + 1, '#120c0a');
          px(side < 0 ? x - 2 : x + 5, ey - 1, dark);
          break;
        case 'sleepy':
          rect(x, ey + 1, 4, 1, dark); rect(x, ey + 2, 4, 1, '#3a2418'); px(x + 2, ey + 2, '#120c0a');
          break;
        case 'stern':
          rect(x - 1, ey - 2, 6, 1, shade(f.fur, -0.5));
          px(side < 0 ? x + 4 : x - 1, ey - 3, shade(f.fur, -0.5));         // ceño fruncido
          rect(x, ey, 4, 3, '#e8dcc8'); rect(x + 1, ey, 2, 3, '#2a1a12');
          break;
        default:
          rect(x, ey, 3, 3, dark);
      }
    };
    eye(8, -1); eye(20, 1);
    if (f.brows) { rect(7, ey - 4, 6, 1, f.brows); rect(19, ey - 4, 6, 1, f.brows); }
    if (f.blush) { rect(5, ey + 5, 2, 1, f.blush); rect(25, ey + 5, 2, 1, f.blush); }
    if (f.mouth) rect(13, 27, 6, 1, f.mouth);
  });
}

// ---------- geometría ----------

// Cilindro facetado. thetaStart = PI deja el centro de la textura (u = 0.5) mirando al frente.
function taper(rTop, rBot, h, seg = 6) {
  return new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, false, Math.PI);
}

// Cabeza facetada: una esfera de pocos lados, estirada y un poco aplanada adelante.
// Tiene dos grupos de caras: el frente lleva la textura de la cara (proyectada de frente)
// y la nuca lleva el pelaje liso. Así los ojos no aparecen atrás.
function headGeometry(w, h, d, { topNarrow = 0, jaw = 0 } = {}) {
  const src = new THREE.SphereGeometry(0.5, 8, 6).toNonIndexed();
  const p = src.attributes.position, q = src.attributes.uv;
  const front = { pos: [], uv: [] }, back = { pos: [], uv: [] };
  for (let t = 0; t < p.count; t += 3) {
    const verts = [];
    let cz = 0;
    for (let k = 0; k < 3; k++) {
      let x = p.getX(t + k), y = p.getY(t + k), z = p.getZ(t + k);
      const ty = y + 0.5;                                // 0 abajo, 1 arriba
      x *= 1 - topNarrow * ty + jaw * (1 - ty) * 0.5;    // más angosta arriba / cachetes anchos abajo
      if (z > 0) z *= 0.8;                               // cara un poco plana
      verts.push([x * w, y * h, z * d, q.getX(t + k), q.getY(t + k)]);
      cz += z;
    }
    const target = cz / 3 > -0.04 ? front : back;
    verts.forEach(([x, y, z, u, v]) => {
      target.pos.push(x, y, z);
      if (target === front) target.uv.push(Math.min(0.97, Math.max(0.03, x / w + 0.5)), y / h + 0.5);
      else target.uv.push(u, v);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...front.pos, ...back.pos], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...front.uv, ...back.uv], 2));
  g.addGroup(0, front.pos.length / 3, 0);
  g.addGroup(front.pos.length / 3, back.pos.length / 3, 1);
  g.computeVertexNormals();
  return g;
}

// Hocico: tronco de pirámide facetado que apunta hacia adelante, más fino en la punta.
function snoutGeometry(w, h, len, tip = 0.6, sides = 6) {
  const g = new THREE.CylinderGeometry(0.5 * tip, 0.5, len, sides, 1);
  g.rotateX(Math.PI / 2);   // la punta mira al frente (+z)
  g.scale(w, h, 1);
  return g;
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
    const lw = s.legW || 1;
    hip.add(mesh(taper(0.12 * lw, 0.1 * lw, 0.82, 8), legMat, 0, -0.41, 0));
    const knee = mesh(new THREE.SphereGeometry(0.1 * lw, 6, 4), legMat, 0, -0.42, 0.01);
    hip.add(knee);
    const shoe = mesh(new THREE.SphereGeometry(0.5, 7, 5), shoeMat, 0, -0.85, 0.07);
    shoe.scale.set(0.24 * lw, 0.15, 0.42); // bota redondeada en vez de caja
    hip.add(shoe);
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
  const torso = mesh(taper(s.chest, s.waist, 0.78, 10), mat(topTex), 0, 1.3, 0);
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
  const nl = s.neckLen || 0.16;
  group.add(mesh(taper(0.075 + (s.neck ? 0 : 0.015), 0.1, nl, 8), s.neck ? M.color(s.neck, seed + 8) : furMat, 0, 1.68 + nl / 2, 0));
  if (s.neck) { // nuez de Adán: detalle humano
    group.add(mesh(new THREE.SphereGeometry(0.03, 4, 3), M.color(shade(s.neck, -0.12), seed + 21), 0, 1.74, 0.075));
  }

  // Brazos
  const sleeveMat = mat(cloth(s.top.color, seed + 9, s.top.sleeveDraw, 8, 16));
  const handMat = M.color(s.hands || s.fur, seed + 10);
  const arms = [-1, 1].map((side) => {
    const sh = pivot(side * (s.chest + 0.08), 1.64, 0);
    sh.rotation.z = side * 0.12;
    sh.add(mesh(new THREE.SphereGeometry(0.12, 6, 4), sleeveMat, 0, -0.02, 0)); // hombro redondeado
    if (s.sleeves === 'short') {
      sh.add(mesh(taper(0.11, 0.1, 0.3, 8), sleeveMat, 0, -0.14, 0));
      sh.add(mesh(taper(0.078, 0.065, 0.48, 8), s.forearm ? M.color(s.forearm, seed + 22) : furMat, 0, -0.5, 0));
      sh.add(mesh(new THREE.SphereGeometry(0.075, 6, 4), s.forearm ? M.color(s.forearm, seed + 22) : furMat, 0, -0.3, 0));
    } else {
      sh.add(mesh(taper(0.1, 0.085, 0.72, 8), sleeveMat, 0, -0.36, 0));
    }
    if (s.handType === 'human') {
      // mano humana: palma, cuatro dedos un poco curvados y pulgar
      const hand = new THREE.Group();
      const palm = mesh(new THREE.SphereGeometry(0.5, 6, 4), handMat, 0, -0.04, 0);
      palm.scale.set(0.13, 0.15, 0.07);
      hand.add(palm);
      for (let f = 0; f < 4; f++) {
        const len = [0.1, 0.12, 0.115, 0.09][f];
        const fin = mesh(taper(0.017, 0.014, len, 5), handMat, (f - 1.5) * 0.034, -0.15 - len / 2 + 0.03, 0.01);
        fin.rotation.x = 0.25;
        hand.add(fin);
      }
      const th = mesh(taper(0.02, 0.016, 0.1, 5), handMat, -side * 0.075, -0.07, 0.03);
      th.rotation.z = side * 0.7; th.rotation.x = 0.3;
      hand.add(th);
      hand.position.y = -0.76;
      sh.add(hand);
    } else {
      const hnd = mesh(new THREE.SphereGeometry(0.5, 6, 4), handMat, 0, -0.82, 0);
      hnd.scale.set(0.14, 0.2, 0.15);
      sh.add(hnd);
    }
    group.add(sh);
    return sh;
  });

  // Cabeza
  const hw = s.headW || 0.6, hh = s.headH || 0.56, hd = s.headD || 0.54;
  const head = pivot(0, 1.82 + hh * 0.45, 0);
  const faceMat = mat(faceTexture({ fur: s.fur, ...s.face }, seed + 11));
  head.add(mesh(headGeometry(hw, hh, hd, s.headShape), [faceMat, furMat], 0, 0, 0));
  const sn = s.snout || {};
  const front = hd * 0.4;
  if (sn.type === 'beak') {
    const len = sn.len || 0.45;
    const beak = mesh(new THREE.ConeGeometry(sn.w || 0.1, len, 4), M.color(sn.color, seed + 12), 0, sn.y ?? -0.04, front + len / 2 - 0.04);
    beak.rotation.x = Math.PI / 2; beak.rotation.y = Math.PI / 4;
    beak.scale.set(1, 1, 0.8);
    head.add(beak);
  } else if (sn.type === 'bill') {
    head.add(box(sn.w || 0.3, 0.1, sn.len || 0.3, M.color(sn.color, seed + 12), 0, -0.1, front + (sn.len || 0.3) / 2));
  } else if (sn.type !== 'none') {
    const len = sn.len || 0.24, w = sn.w || 0.26, h = sn.h || 0.2, tip = sn.tip ?? 0.6;
    const y = sn.y ?? -hh * 0.18;
    const z = front + len / 2 - 0.06;
    head.add(mesh(snoutGeometry(w, h, len, tip), M.color(sn.color || s.furLight || s.fur, seed + 13), 0, y, z));
    // nariz en la punta
    const nw = sn.noseW || w * tip * 0.75;
    const nose = mesh(new THREE.SphereGeometry(0.5, 5, 3), M.color(sn.nose || '#1a1210', seed + 18), 0, y + h * tip * 0.28, z + len / 2);
    nose.scale.set(nw, nw * 0.6, nw * 0.6);
    head.add(nose);
    // boca: una rayita oscura debajo del hocico
    if (sn.mouth !== false) head.add(box(w * 0.5, 0.015, 0.02, M.color(sn.mouth || '#2a1a16', seed + 19), 0, y - h * 0.42, z + len * 0.25));
  }
  // mechones de los cachetes (gato, zorro)
  if (s.cheekTufts) {
    const tuftMat = M.color(s.cheekTufts, seed + 20);
    [-1, 1].forEach((side) => {
      const t = mesh(new THREE.ConeGeometry(0.08, 0.2, 3), tuftMat, side * hw * 0.5, -hh * 0.18, 0.02);
      t.rotation.z = side * -1.8;
      head.add(t);
    });
  }

  // Orejas
  const earMat = furMat;
  const innerMat = M.color(s.earInner || shade(s.fur, 0.3), seed + 14);
  const ears = [];
  [-1, 1].forEach((side) => {
    const e = pivot(side * hw * 0.3, hh * 0.38, 0);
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
        e.position.set(side * hw * 0.36, hh * 0.38, 0);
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

  const state = { mode: 'idle' };
  return {
    group, parts, state,
    setMode(m) { state.mode = m; },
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
      if (state.mode === 'talk') { head.rotation.x = 0.05 * Math.abs(Math.sin(t * 8.5)); arms[1].rotation.x = -0.25 - 0.12 * Math.sin(t * 2.6); }
      if (state.mode === 'imp1') {   // impaciente: mira para los costados, golpetea el piso con el pie y se cruza de brazos
        head.rotation.y = 0.5 * Math.sin(t * 1.6); legs[1].rotation.x = 0.28 * Math.max(0, Math.sin(t * 7));
        arms[0].rotation.x = -0.55; arms[1].rotation.x = -0.55; arms[0].rotation.z = 0.3; arms[1].rotation.z = -0.3;
      }
      if (state.mode === 'imp2') {   // enojado: se inclina para adelante, sacude la cabeza y golpea con la mano
        torso.rotation.x = 0.14; head.rotation.x = 0.1; head.rotation.y = 0.3 * Math.sin(t * 9);
        arms[0].rotation.x = -0.95 - 0.35 * Math.max(0, Math.sin(t * 6)); arms[1].rotation.x = -0.35;
      }
    },
  };
}

export { shade, cloth, mat, box, mesh, taper };
