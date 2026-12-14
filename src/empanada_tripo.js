// La empanada de Belén para la pantalla de carga (rama prueba-carga-guante).
// La malla viene de models/props/empanada_repulgue.glb.js: Belén la hizo con Tripo (empanada con el repulgue entero);
// acá se achicó a 1000 triángulos y la textura a 128 px con 24 colores.
// Viene parada (el repulgue arriba, como una salteña) y así queda, de frente a la cámara: es como se ve en la imagen de las etapas.
// El borde sin repulgue sale de la misma malla: el repulgue se vuelve un cordón liso (sin los bultos de cada pliegue)
// y cada tramo pasa de liso a repulgado de golpe, cuando las manos lo pellizcan. Así la empanada es una sola y no cambia de forma.
import * as THREE from 'three';
import { cargaIni, cargaFin } from './carga.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ps1Material } from './ps1.js';

// cómo viene la malla: la girada que la pone de frente y la elipse por donde pasa el repulgue (vista de frente)
const GIRO = -0.637, CY = 0.02, EA = 0.616, EB = 0.722, ZC = -0.002;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let cargando = null, geoBase = null, texBase = null;
export function cargarEmpanada() {
  if (!cargando) {
    cargaIni();   // rama prueba-carga-rapida: cuenta en la barra, así la carga no termina antes de que llegue
    cargando = import('../models/props/empanada_repulgue.glb.js').then(({ default: b64 }) => new Promise((ok, no) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      new GLTFLoader().parse(bin.buffer, '', (gltf) => {
        gltf.scene.traverse((o) => { if (o.isMesh && !geoBase) { geoBase = o.geometry; texBase = o.material.map; } });
        if (texBase) { texBase.magFilter = texBase.minFilter = THREE.NearestFilter; texBase.generateMipmaps = false; }
        ok();
      }, no);
    }));
    cargando.then(cargaFin, cargaFin);
  }
  return cargando;
}
export const empanadaLista = () => !!geoBase;
export function usarEmpanada(geo, tex) { geoBase = geo; texBase = tex; }   // para las pruebas fuera del navegador

// escala: tamaño en la escena (la malla mide 1 de punta a punta)
export function crearEmpanadaTripo({ escala = 0.32 } = {}) {
  const src = geoBase.attributes.position, nv = src.count, idx = geoBase.index.array;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('uv', geoBase.attributes.uv.clone());
  geo.setIndex(Array.from(idx));
  // puntos únicos (la textura parte vértices en las costuras; para alisar y para la luz se tratan como uno)
  const clave = new Map(), uno = new Int32Array(nv), P = [];
  const c = Math.cos(GIRO), s = Math.sin(GIRO);
  for (let i = 0; i < nv; i++) {
    const x0 = src.getX(i), y = src.getY(i), z0 = src.getZ(i);
    const k = `${x0.toFixed(5)},${y.toFixed(5)},${z0.toFixed(5)}`;
    if (!clave.has(k)) { clave.set(k, P.length / 3); P.push(x0 * c + z0 * s, y, -x0 * s + z0 * c); }
    uno[i] = clave.get(k);
  }
  const nu = P.length / 3, vec = Array.from({ length: nu }, () => new Set());
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = uno[idx[t + e]], b = uno[idx[t + (e + 1) % 3]]; if (a !== b) { vec[a].add(b); vec[b].add(a); } }
  // qué es repulgue: afuera en la elipse y cerca de la costura
  const mask = new Float32Array(nu), arco = new Float32Array(nu);
  for (let u = 0; u < nu; u++) {
    const x = P[u * 3], y = P[u * 3 + 1], z = P[u * 3 + 2];
    const rho = Math.hypot(x / EA, (y - CY) / EB);
    mask[u] = smooth(0.74, 0.86, rho) * (1 - smooth(0.11, 0.2, Math.abs(z - ZC)));
    arco[u] = (Math.PI - Math.atan2(Math.max(0, y - CY), x)) / Math.PI;   // 0 en la punta izquierda, 1 en la derecha
  }
  // el borde liso: el repulgue se vuelve un cordón parejo (sin los bultos de cada pliegue), en el mismo lugar.
  // Por tramos a lo largo del borde se mide dónde está el cordón y qué tan grueso es; cada punto se corre para que
  // todos los tramos queden como el promedio de sus vecinos. Así el borde ya está ahí, liso, y el repulgue lo dobla.
  const NB = 48, rho = new Float32Array(nu), ang = new Float32Array(nu);
  for (let u = 0; u < nu; u++) { const x = P[u * 3], y = P[u * 3 + 1] - CY; rho[u] = Math.hypot(x / EA, y / EB); ang[u] = Math.atan2(y / EB, x / EA); }
  const bin = (u) => Math.max(0, Math.min(NB - 1, Math.floor(((Math.PI - Math.max(-0.35, Math.min(Math.PI + 0.35, ang[u])) + 0.35) / (Math.PI + 0.7)) * NB)));
  const S = Array.from({ length: NB }, () => ({ w: 0, r: 0, z: 0, rr: 0, zz: 0 }));
  for (let u = 0; u < nu; u++) {
    if (mask[u] < 0.5) continue;
    const b = S[bin(u)], z = P[u * 3 + 2] - ZC; b.w++; b.r += rho[u]; b.z += z; b.rr += rho[u] * rho[u]; b.zz += z * z;
  }
  S.forEach((b) => { if (b.w) { b.r /= b.w; b.z /= b.w; b.sr = Math.sqrt(Math.max(1e-6, b.rr / b.w - b.r * b.r)); b.sz = Math.sqrt(Math.max(1e-6, b.zz / b.w - b.z * b.z)); } });
  const ancho = (k, campo) => { let a = 0, n = 0; for (let j = -6; j <= 6; j++) { const b = S[k + j]; if (b && b.w) { a += b[campo]; n++; } } return n ? a / n : 0; };
  const W = S.map((b, k) => ({ r: ancho(k, 'r'), z: ancho(k, 'z'), sr: ancho(k, 'sr'), sz: ancho(k, 'sz') }));
  const L = Float32Array.from(P);
  for (let u = 0; u < nu; u++) {
    if (mask[u] <= 0) continue;
    const k = bin(u), b = S[k], w = W[k]; if (!b.w) continue;
    const fr = Math.min(1.6, Math.max(0.5, w.sr / b.sr)), fz = Math.min(1.6, Math.max(0.5, w.sz / b.sz));
    const r2 = w.r + (rho[u] - b.r) * fr, z2 = w.z + (P[u * 3 + 2] - ZC - b.z) * fz;
    const m = mask[u];
    L[u * 3] += (EA * r2 * Math.cos(ang[u]) - P[u * 3]) * m;
    L[u * 3 + 1] += (CY + EB * r2 * Math.sin(ang[u]) - P[u * 3 + 1]) * m;
    L[u * 3 + 2] += (ZC + z2 - P[u * 3 + 2]) * m;
  }
  // y unas pasadas suaves para que no queden escalones entre tramos
  for (let it = 0; it < 6; it++) {
    const nx = Float32Array.from(L);
    for (let u = 0; u < nu; u++) {
      if (mask[u] <= 0 || !vec[u].size) continue;
      let ax = 0, ay = 0, az = 0; for (const v of vec[u]) { ax += L[v * 3]; ay += L[v * 3 + 1]; az += L[v * 3 + 2]; }
      const n = vec[u].size, w = 0.5 * mask[u];
      nx[u * 3] += (ax / n - L[u * 3]) * w; nx[u * 3 + 1] += (ay / n - L[u * 3 + 1]) * w; nx[u * 3 + 2] += (az / n - L[u * 3 + 2]) * w;
    }
    L.set(nx);
  }
  // a la escena: parada sobre la tabla, de frente, el repulgue arriba
  const aEsc = (A, i) => [escala * A[i * 3], escala * A[i * 3 + 1], escala * A[i * 3 + 2]];
  const hecha = new Float32Array(nu * 3), lisa = new Float32Array(nu * 3);
  for (let u = 0; u < nu; u++) { hecha.set(aEsc(P, u), u * 3); lisa.set(aEsc(L, u), u * 3); }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), un = new Float32Array(nu * 3), act = new Float32Array(nu * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const mesh = new THREE.Mesh(geo, ps1Material({ map: texBase, color: '#ffffff' }));
  const grupo = new THREE.Group(); grupo.add(mesh);
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  // p: cuántos pliegues van hechos (puede ser fraccionario: el que se está doblando), de n.
  // Rama prueba-repulgue-acostada: o marcas, un valor por tramo (0 liso, 1 repulgado), en cualquier orden
  function poner(p, n, marcas = null) {
    const enTramo = (a) => {   // el valor del tramo, con un pasito suave entre tramos vecinos
      const x = a * n - 0.5, j = Math.floor(x), f = x - j, m = (k) => marcas[Math.max(0, Math.min(n - 1, k))];
      return m(j) + (m(j + 1) - m(j)) * smooth(0.35, 0.65, f);
    };
    for (let u = 0; u < nu; u++) {
      const w = mask[u] * (marcas ? 1 - enTramo(arco[u]) : 1 - smooth(0, 1, (p - arco[u] * n) * 6 + 0.5));   // 1 = todavía liso; cada tramo cambia de golpe
      for (let k = 0; k < 3; k++) act[u * 3 + k] = hecha[u * 3 + k] + (lisa[u * 3 + k] - hecha[u * 3 + k]) * w;
    }
    un.fill(0);
    for (let t = 0; t < idx.length; t += 3) {
      const a = uno[idx[t]], b = uno[idx[t + 1]], d = uno[idx[t + 2]];
      pa.fromArray(act, a * 3); pb.fromArray(act, b * 3); pc.fromArray(act, d * 3);
      pc.sub(pb); pa.sub(pb); pc.cross(pa);   // normal de la cara (con su área)
      for (const q of [a, b, d]) { un[q * 3] += pc.x; un[q * 3 + 1] += pc.y; un[q * 3 + 2] += pc.z; }
    }
    for (let i = 0; i < nv; i++) {
      const u = uno[i]; let x = un[u * 3], y = un[u * 3 + 1], z = un[u * 3 + 2]; const l = Math.hypot(x, y, z) || 1;
      pos[i * 3] = act[u * 3]; pos[i * 3 + 1] = act[u * 3 + 1]; pos[i * 3 + 2] = act[u * 3 + 2];
      nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
    geo.computeBoundingSphere();
  }
  poner(0, 10);
  return {
    grupo, poner,
    // un punto del repulgue (t: π en la punta izquierda, π/2 arriba, 0 en la derecha), su tangente y su normal hacia afuera
    borde(t, r = 0.97) { return new THREE.Vector3(escala * EA * r * Math.cos(t), escala * (CY + EB * r * Math.sin(t)), escala * ZC); },
    tangente(t) { return new THREE.Vector3(EA * Math.sin(t), -EB * Math.cos(t), 0).normalize(); },   // hacia donde avanza el repulgue
    normal(t) { return new THREE.Vector3(EB * Math.cos(t), EA * Math.sin(t), 0).normalize(); },
    alto: escala * EB,
    // una copia ya terminada (para la asadera)
    terminada() { const g = new THREE.Group(), m = new THREE.Mesh(geo.clone(), mesh.material); g.add(m); return g; },
  };
}
