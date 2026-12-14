// Guante de lobo (el disfraz) para las manos de la pantalla de carga.
// La malla viene de models/props/guante_lobo.glb.js: Belén la hizo con Hyper3D Rodin a partir de una imagen de ChatGPT,
// y acá se le achicó la textura (128 px, pocos colores) y se le pusieron los huesos en código:
// muñeca + 3 huesos por dedo (16 en total), con pesos calculados por cercanía a cada dedo.
// La piel se deforma en el procesador (son 950 vértices): anda igual en cualquier celular, sin depender del WebGL.
// manoLobo(lado) devuelve lo mismo que mano(lado) de repulgue3d.js (userData.dedos, pulgar, pArt, lado),
// así animarManos y la carga la mueven igual. lado: -1 izquierda (espejada), 1 derecha.
import * as THREE from 'three';
import { cargaIni, cargaFin } from './carga.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ps1Material } from './ps1.js';

// Coordenadas del guante tal como viene: los dedos hacia +y, la muñeca en y = 0, la palma mirando a -z,
// el pulgar del lado -x. Cada dedo: raíz y punta; las articulaciones van al 45% y al 75% del largo.
const DEDOS = [
  { raiz: [-0.15, 1.13], punta: [-0.25, 1.64] },   // índice
  { raiz: [0.12, 1.18], punta: [0.06, 1.74] },     // mayor
  { raiz: [0.43, 1.1], punta: [0.385, 1.62] },     // anular
  { raiz: [0.6, 0.98], punta: [0.59, 1.4] },       // meñique
];
const PULGAR = { raiz: [-0.3, 0.6], punta: [-0.66, 1.02] };
const MUNECA = [0.08, 0.42];
const CORTES = [0, 0.45, 0.75, 1];
const ESCALA = 0.13;              // de unidades del guante a la escena del repulgue
const CENTRO = [0.1, 1.05];       // el centro de la palma queda en el origen de la mano

let geoBase = null, texBase = null, cargando = null;
// carga la malla una sola vez (es chica: ~58 KB con la textura)
export function cargarGuante() {
  if (!cargando) {
    cargaIni();   // rama prueba-carga-rapida: cuenta en la barra, así la carga no termina antes de que llegue
    cargando = import('../models/props/guante_lobo.glb.js').then(({ default: b64 }) => new Promise((ok, no) => {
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
export const guanteListo = () => !!geoBase;
// para las pruebas fuera del navegador (sin cargador de imágenes): se le pasa la malla y la textura ya armadas
export function usarGuante(geo, tex) { geoBase = geo; texBase = tex; cargando = Promise.resolve(); }

// la cadena de un dedo: tres huesos, el primero apuntado hacia la punta (orden ZYX: primero se apunta, después se dobla en x)
function cadena(d) {
  const [x0, y0] = d.raiz, [x1, y1] = d.punta, L = Math.hypot(x1 - x0, y1 - y0);
  const b1 = new THREE.Object3D(), b2 = new THREE.Object3D(), b3 = new THREE.Object3D();
  b1.rotation.order = 'ZYX'; b1.rotation.z = Math.atan2(-(x1 - x0), y1 - y0);
  b2.position.y = L * CORTES[1]; b3.position.y = L * (CORTES[2] - CORTES[1]);
  b1.add(b2); b2.add(b3);
  return { huesos: [b1, b2, b3], x0, y0, ux: (x1 - x0) / L, uy: (y1 - y0) / L, L };
}
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// pesos: cada vértice va con el dedo más cercano si está más allá de su raíz; si no, con la muñeca
function pesos(geo, cadenas) {
  const pos = geo.attributes.position, n = pos.count;
  const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    let mejor = -1, dMin = Infinity, lMejor = 0;
    cadenas.forEach((c, k) => {
      const l = (x - c.x0) * c.ux + (y - c.y0) * c.uy;
      if (l < -0.08) return;
      const lc = Math.max(0, Math.min(c.L, l)), d = Math.hypot(x - (c.x0 + c.ux * lc), y - (c.y0 + c.uy * lc));
      if (d < dMin) { dMin = d; mejor = k; lMejor = l; }
    });
    const o = i * 4;
    if (mejor < 0 || dMin > 0.2) { idx[o] = 0; w[o] = 1; continue; }
    const c = cadenas[mejor], f = lMejor / c.L;
    const enDedo = suave(-0.4, 0.15, f);                   // la raíz se funde con la palma
    let seg = f < CORTES[1] ? 0 : f < CORTES[2] ? 1 : 2;
    const corte = CORTES[seg + 1], prev = CORTES[seg];
    // cerca de una articulación reparte entre los dos huesos
    let wSig = seg < 2 ? suave(corte - 0.06, corte + 0.06, f) : 0, wAnt = seg > 0 ? 1 - suave(prev - 0.06, prev + 0.06, f) : 0;
    const base = 1 + mejor * 3;
    const a = [[0, 1 - enDedo]];
    const r = enDedo;
    a.push([base + seg, r * (1 - wSig - wAnt * 0.5)]);
    if (wSig > 0) a.push([base + seg + 1, r * wSig]);
    if (wAnt > 0) a.push([base + seg - 1, r * wAnt * 0.5]);
    const tot = a.reduce((s, [, v]) => s + Math.max(0, v), 0) || 1;
    a.slice(0, 4).forEach(([b, v], k) => { idx[o + k] = b; w[o + k] = Math.max(0, v) / tot; });
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
}

let geoPesada = null, cadenasRef = null;
function geometriaConPesos() {
  if (!geoPesada) {
    geoPesada = geoBase.clone();
    cadenasRef = [...DEDOS, PULGAR].map(cadena);
    pesos(geoPesada, cadenasRef);
  }
  return geoPesada;
}

let matGuante = null, matManga = null;
export function manoLobo(lado) {
  const geo = geometriaConPesos();
  if (!matGuante) {
    matGuante = ps1Material({ map: texBase, color: '#ffffff', side: THREE.DoubleSide });
    matManga = ps1Material({ color: '#3a2a1f' });
  }
  const g = new THREE.Group();
  // el guante parado (dedos +y) se acuesta: los dedos hacia -z y la palma hacia abajo, como mano()
  const acostado = new THREE.Group(); acostado.rotation.x = -Math.PI / 2;
  acostado.scale.set(ESCALA * (lado < 0 ? -1 : 1), ESCALA, ESCALA); g.add(acostado);
  const piv = new THREE.Group(); piv.position.set(-CENTRO[0], -CENTRO[1], 0); acostado.add(piv);
  const raiz = new THREE.Object3D(); raiz.position.set(MUNECA[0], MUNECA[1], 0);
  const cadenas = [...DEDOS, PULGAR].map(cadena), huesos = [raiz], padres = [-1];
  cadenas.forEach((c) => {
    c.huesos[0].position.set(c.x0 - MUNECA[0], c.y0 - MUNECA[1], 0); raiz.add(c.huesos[0]);
    const k = huesos.length; huesos.push(...c.huesos); padres.push(0, k, k + 1);
  });
  // la malla propia de esta mano (la base queda quieta) y la pose de origen de cada hueso
  const malla = new THREE.Mesh(geo.clone(), matGuante);
  malla.frustumCulled = false; piv.add(malla);
  const rel = huesos.map(() => new THREE.Matrix4()), inv = huesos.map(() => new THREE.Matrix4()), skin = huesos.map(() => new THREE.Matrix4());
  const calcular = () => huesos.forEach((h, k) => { h.updateMatrix(); if (padres[k] < 0) rel[k].copy(h.matrix); else rel[k].multiplyMatrices(rel[padres[k]], h.matrix); });
  calcular(); rel.forEach((m, k) => inv[k].copy(m).invert());
  const P0 = geo.attributes.position.array, N0 = geo.attributes.normal?.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  const pos = malla.geometry.attributes.position, nor = malla.geometry.attributes.normal;
  // deforma la piel según cómo están los huesos ahora
  const piel = () => {
    calcular(); huesos.forEach((h, k) => skin[k].multiplyMatrices(rel[k], inv[k]));
    const P = pos.array, Nn = nor?.array;
    for (let i = 0, o = 0; i < pos.count; i++, o += 3) {
      const x = P0[o], y = P0[o + 1], z = P0[o + 2];
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let j = 0; j < 4; j++) {
        const w = SW[i * 4 + j]; if (w <= 0) continue;
        const e = skin[SI[i * 4 + j]].elements;
        px += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); py += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); pz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
        if (N0) { const a = N0[o], b = N0[o + 1], c = N0[o + 2]; nx += w * (e[0] * a + e[4] * b + e[8] * c); ny += w * (e[1] * a + e[5] * b + e[9] * c); nz += w * (e[2] * a + e[6] * b + e[10] * c); }
      }
      P[o] = px; P[o + 1] = py; P[o + 2] = pz;
      if (Nn) { const l = Math.hypot(nx, ny, nz) || 1; Nn[o] = nx / l; Nn[o + 1] = ny / l; Nn[o + 2] = nz / l; }
    }
    pos.needsUpdate = true; if (nor) nor.needsUpdate = true;
  };
  // rama prueba-repulgue-acostada: dónde queda la pinza (entre la punta del índice y la del pulgar), en el mundo
  const cerca = ([px, py]) => { let b = 0, bd = Infinity; for (let i = 0; i < P0.length / 3; i++) { const d = Math.hypot(P0[i * 3] - px, P0[i * 3 + 1] - py); if (d < bd) { bd = d; b = i; } } return b; };
  const vInd = cerca(DEDOS[0].punta), vPul = cerca(PULGAR.punta), _a = new THREE.Vector3(), _b = new THREE.Vector3();
  const pinzaMundo = (v) => {
    g.updateWorldMatrix(true, true);
    _a.fromArray(pos.array, vInd * 3).applyMatrix4(malla.matrixWorld); _b.fromArray(pos.array, vPul * 3).applyMatrix4(malla.matrixWorld);
    return v.copy(_a).lerp(_b, 0.4);   // más cerca del índice, que es el que dobla
  };
  // la manga del disfraz sigue desde el puño hacia el codo
  const manga = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.05, 0.4, 7), matManga);
  manga.rotation.x = Math.PI / 2; manga.position.set(0, 0.002, (CENTRO[1] - 0.25) * ESCALA + 0.2); g.add(manga);

  // dedos: un poco cerrados en reposo, como sosteniendo el borde
  const dedos = cadenas.slice(0, 4).map((c, i) => ({ base: c.huesos[0], art: c.huesos[1], punta: c.huesos[2], b0: -0.35 - i * 0.04, a0: -0.45 }));
  const pul = cadenas[4];
  const pulgar = new THREE.Object3D(), pArt = new THREE.Object3D();   // mano() los usa; acá se mueve el pulgar de verdad en animar
  g.userData = {
    dedos, pulgar, pArt, lado, guante: true, piel, pinzaMundo,
    // g va de 0 (suelta) a 1 (apretando el pliegue)
    animar(gesto) {
      dedos.forEach((d, k) => {
        d.base.rotation.x = d.b0 - gesto * (0.3 + k * 0.05);
        d.art.rotation.x = d.a0 - gesto * 0.4;
        d.punta.rotation.x = -0.25 - gesto * 0.3;
      });
      pul.huesos[0].rotation.x = -0.3 - gesto * 0.35;
      pul.huesos[1].rotation.x = -0.25 - gesto * 0.35;
      pul.huesos[2].rotation.x = -0.15 - gesto * 0.2;
    },
    // el repulgue: pinza (0 abierta, 1 índice y pulgar cerrados sobre el borde) y aprieta (0 a 1, dedos que empujan hacia abajo)
    pose(pinza, aprieta) {
      const [ind, may, anu, men] = dedos;
      ind.base.rotation.x = -0.2 - pinza * 0.6 + aprieta * 0.25; ind.art.rotation.x = -0.3 - pinza * 0.7 + aprieta * 0.3; ind.punta.rotation.x = -0.2 - pinza * 0.45;
      may.base.rotation.x = -0.3 - pinza * 0.35 + aprieta * 0.15; may.art.rotation.x = -0.45 - pinza * 0.35; may.punta.rotation.x = -0.3;
      [anu, men].forEach((d, k) => { d.base.rotation.x = -0.55 - k * 0.08; d.art.rotation.x = -0.6; d.punta.rotation.x = -0.35; });
      pul.huesos[0].rotation.x = -0.2 - pinza * 0.55; pul.huesos[1].rotation.x = -0.2 - pinza * 0.6 + aprieta * 0.2; pul.huesos[2].rotation.x = -0.1 - pinza * 0.35;
    },
  };
  g.userData.animar(0); piel();
  g.rotation.order = 'YXZ';
  return g;
}
