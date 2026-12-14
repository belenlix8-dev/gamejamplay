// Interior de la heladera como la referencia de Belén (rama prueba-heladera-vieja): una heladera vieja y gastada de cocina de pueblo.
// Paredes crema envejecido con sombras horneadas en las esquinas y abajo de los estantes, estantes gruesos, una lamparita chica arriba,
// bowls oscuros con relleno en montañita irregular, pilas de tapas finas con borde y tápers con tapa del color del sabor.
// Mismos objetos, cantidades y lugares que antes: cada cosa que se toca lleva el mismo userData (tipo, sabor) y está donde estaba.
import * as THREE from 'three';
import { ps1Material } from './ps1.js';

const M = (o) => ps1Material(o);
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function texDatos(w, h, f) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y, w, h), i = (y * w + x) * 4; for (let k = 0; k < 4; k++) d[i + k] = Math.max(0, Math.min(255, Math.round(c[k] ?? 255))); }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
const sat = (x) => Math.max(0, Math.min(1, x));

// medidas del hueco (las mismas que dibujaba la versión anterior)
const Z0 = 5.17, Z1 = 5.86, X0 = -0.52, X1 = 0.52, Y0 = 0.42, Y1 = 1.96, ESTANTES = [0.95, 1.45];

// crema envejecido: ruido suave, manchitas y vetas verticales; oscuro (sombra horneada) en esquinas y abajo de los estantes.
// u, v van de 0 a 1 sobre la pared; sombra(u, v) devuelve cuánto oscurecer (0 nada, 1 negro)
function pared(w, h, semilla, base, sombra) {
  return texDatos(w, h, (x, y) => {
    const u = (x + 0.5) / w, v = 1 - (y + 0.5) / h;   // v = 0 abajo
    const r = hash(x * 13 + y * 71 + semilla), r2 = hash(Math.floor(x / 3) * 5 + Math.floor(y / 4) * 17 + semilla);
    let l = 0.92 + (r - 0.5) * 0.07 + (r2 - 0.5) * 0.07 + (hash(x * 3 + semilla) - 0.5) * 0.04;   // grano, manchones y vetas
    if (hash(x * 31 + y * 7 + semilla * 3) > 0.985) l -= 0.12;                                        // puntitos de suciedad
    l *= 1 - 0.78 * sat(sombra(u, v));
    return [base[0] * l, base[1] * l, base[2] * l, 255];
  });
}
// sombra abajo de cada estante: banda que se apaga hacia abajo
const bajoEstantes = (yv) => Math.max(...ESTANTES.map((ye) => { const d = ye - 0.03 - yv; return d >= 0 && d < 0.16 ? (1 - d / 0.16) ** 1.6 * 0.55 : 0; }));

let recursos = null;
// rama prueba-heladera-ref2: rellenos apagados como la referencia nueva (rojo, crema, amarillo, verde); sólo en la heladera
const RELL_HEL = { carne: ['#8a3224', '#a84a30'], jyq: ['#d6bd6c', '#e8d690'], cebolla: ['#d8c8a8', '#c4b08a'], verdura: ['#4a6a2c', '#6c8c3c'] };
function armarRecursos(rellenoC) {
  rellenoC = Object.fromEntries(Object.keys(rellenoC).map((k) => [k, RELL_HEL[k] || rellenoC[k]]));
  const H = Y1 - Y0;
  const crema = [204, 186, 146];
  const texFondo = pared(32, 48, 3, crema, (u, v) => { const yv = Y0 + v * H;
    return 0.42 * (1 - sat(Math.min(u, 1 - u) / 0.16)) + 0.35 * (1 - sat(v / 0.12)) + 0.3 * (1 - sat((1 - v) / 0.1)) + bajoEstantes(yv) + 0.12; });
  // costados: más oscuros hacia el fondo y abajo; u = 0 en la puerta, 1 en el fondo
  const sombraCostado = (u, v) => { const yv = Y0 + v * H; return 0.25 + 0.35 * u + 0.3 * (1 - sat(v / 0.12)) + 0.25 * (1 - sat((1 - v) / 0.08)) + bajoEstantes(yv) * 0.9; };
  const texCostado = pared(24, 48, 9, [184, 165, 128], sombraCostado), texCostadoI = pared(24, 48, 9, [184, 165, 128], (u, v) => sombraCostado(1 - u, v));
  const texTecho = pared(24, 16, 21, [170, 152, 118], (u, v) => 0.2 + 0.4 * (1 - v) + 0.3 * (1 - sat(Math.min(u, 1 - u) / 0.2)));
  const texPiso = pared(24, 16, 27, [150, 132, 100], (u, v) => 0.35 + 0.35 * v);
  // estante grueso: madera pintada gastada, el canto un poco más oscuro
  const texEstante = texDatos(32, 8, (x, y) => { const r = hash(x * 7 + y * 29); const l = 0.85 + (r - 0.5) * 0.12 - (y === 0 || y === 7 ? 0.12 : 0); return [176 * l, 160 * l, 126 * l, 255]; });
  // bowl de loza oscura: afuera marrón grisáceo, el borde más claro, adentro en sombra
  const perfil = [[0.0, 0.0], [0.07, 0.0], [0.115, 0.035], [0.14, 0.075], [0.143, 0.082], [0.135, 0.084], [0.108, 0.05], [0.0, 0.044]];
  const geoBowl = new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 12);
  { const n = geoBowl.attributes.position.count, cols = new Float32Array(n * 3), filas = perfil.length;
    const tono = [[0.16, 0.13, 0.11], [0.2, 0.17, 0.14], [0.25, 0.21, 0.17], [0.3, 0.25, 0.2], [0.52, 0.45, 0.36], [0.44, 0.38, 0.3], [0.12, 0.1, 0.08], [0.1, 0.08, 0.07]];
    for (let i = 0; i < n; i++) { const t = tono[i % filas], k = (0.9 + hash(i) * 0.2) * (i % filas === 4 ? 0.8 : 0.62); cols.set([t[0] * k, t[1] * k, t[2] * k], i * 3); }
    geoBowl.setAttribute('color', new THREE.BufferAttribute(cols, 3)); }
  // montañita de relleno: media esfera con bultos (no una bola lisa)
  const geoRell = new THREE.SphereGeometry(0.112, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  { const p = geoRell.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + (hash(Math.round(x * 400) * 7 + Math.round(z * 400) * 13) - 0.5) * 0.28 * (y > 0.01 ? 1 : 0.3); p.setXYZ(i, x * k, y * (0.9 + (k - 1) * 1.6), z * k); }
    geoRell.computeVertexNormals(); }
  const matRell = {}, matPedazo = {};
  for (const [k, [a, b]] of Object.entries(rellenoC)) {
    const ca = new THREE.Color(a), cb = new THREE.Color(b);
    matRell[k] = M({ map: texDatos(16, 16, (x, y) => { const r = hash(x * 17 + y * 5 + k.length * 99); const c = r > 0.62 ? cb : ca, l = r < 0.12 ? 0.6 : 0.95 + r * 0.1; return [c.r * 255 * l, c.g * 255 * l, c.b * 255 * l, 255]; }) });
    matPedazo[k] = M({ color: cb });
  }
  matRell.jyq2 = M({ color: '#ecd890' });   // el queso, aparte del jamón
  const geoPedazo = new THREE.IcosahedronGeometry(0.022, 0);
  // tapa de empanada fina: el canto más oscuro que la cara, con un granito de harina
  const geoTapa = new THREE.CylinderGeometry(0.13, 0.13, 0.012, 14);
  const matTapaCara = M({ map: texDatos(16, 16, (x, y) => { const r = hash(x * 11 + y * 23); const l = r > 0.9 ? 1.06 : r < 0.08 ? 0.9 : 1; return [222 * l, 196 * l, 150 * l, 255]; }) });
  const matTapaCanto = M({ color: '#b39668' });
  // tápers: plástico viejo opaco a medias y la tapa con reborde
  const matTaper = new THREE.MeshLambertMaterial({ color: '#d6cfbe', transparent: true, opacity: 0.45, depthWrite: false });
  return { texFondo, texCostado, texTecho, texPiso, texEstante, geoBowl, geoRell, matRell, matPedazo, geoPedazo, geoTapa, matTapaCara, matTapaCanto, matTaper,
    matFondo: M({ map: texFondo }), matCostado: M({ map: texCostado }), matCostadoI: M({ map: texCostadoI }), matTecho: M({ map: texTecho }), matPiso: M({ map: texPiso }),
    matEstante: M({ map: texEstante, emissive: '#3a3024', emissiveIntensity: 0.35 }), matCanto: M({ color: '#b4a07c', emissive: '#3a3024', emissiveIntensity: 0.3 }), matUnion: M({ color: '#6e5c44' }), matMarco: M({ color: '#5a4a38' }),
    matBowl: M({ vertexColors: true, side: THREE.DoubleSide }), matLampara: new THREE.MeshBasicMaterial({ color: '#ffe8b8' }),
    matHalo: new THREE.MeshBasicMaterial({ map: texDatos(16, 16, (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5) / 8; return [255, 214, 150, 150 * sat(1 - d) ** 2]; }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) };
}

// arma todo adentro de "grupo" (se vacía antes); X: dónde está la heladera; S: el estado del juego
export function dibujarHeladeraVieja(grupo, { X, S, sabores, rellenoC, empanada }) {
  if (!recursos) recursos = armarRecursos(rellenoC);
  const R = recursos, ZC = (Z0 + Z1) / 2;
  const add2 = (o, x, y, z, d) => { o.position.set(X + x, y, z); Object.assign(o.userData, d); o.traverse((c) => Object.assign(c.userData, d)); grupo.add(o); };
  const plano = (w, h, mat, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(X + x, y, z); m.rotation.set(rx, ry, 0); grupo.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(X + x, y, z); grupo.add(m); return m; };
  // el hueco: fondo, costados (con la textura hacia la puerta), piso y techo
  plano(X1 - X0, Y1 - Y0, R.matFondo, 0, (Y0 + Y1) / 2, Z1, 0, Math.PI);
  plano(Z1 - Z0, Y1 - Y0, R.matCostadoI, X0, (Y0 + Y1) / 2, ZC, 0, Math.PI / 2);
  plano(Z1 - Z0, Y1 - Y0, R.matCostado, X1, (Y0 + Y1) / 2, ZC, 0, -Math.PI / 2);
  plano(X1 - X0, Z1 - Z0, R.matPiso, 0, Y0, ZC, -Math.PI / 2, 0);
  plano(X1 - X0, Z1 - Z0, R.matTecho, 0, Y1, ZC, Math.PI / 2, 0);
  // uniones: listones oscuros en las cuatro esquinas del fondo y el marco de goma del borde
  [X0 + 0.01, X1 - 0.01].forEach((x) => caja(0.02, Y1 - Y0, 0.02, R.matUnion, x, (Y0 + Y1) / 2, Z1 - 0.01));
  caja(X1 - X0, 0.025, 0.03, R.matMarco, 0, Y1 - 0.012, Z0 + 0.015); caja(X1 - X0, 0.03, 0.03, R.matMarco, 0, Y0 + 0.015, Z0 + 0.015);
  [X0 + 0.015, X1 - 0.015].forEach((x) => caja(0.03, Y1 - Y0, 0.03, R.matMarco, x, (Y0 + Y1) / 2, Z0 + 0.015));
  // estantes gruesos con canto
  ESTANTES.forEach((y) => { caja(X1 - X0 - 0.03, 0.04, Z1 - Z0 - 0.05, R.matEstante, 0, y - 0.02, ZC + 0.01); caja(X1 - X0 - 0.03, 0.05, 0.022, R.matCanto, 0, y - 0.025, Z0 + 0.035); });
  // la lamparita del techo y su luz chica, cálida y que no llega lejos (abajo queda en penumbra)
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.022, 10), R.matLampara); lamp.position.set(X, Y1 - 0.012, Z0 + 0.28); grupo.add(lamp);
  const halo = plano(0.5, 0.5, R.matHalo, 0, Y1 - 0.026, Z0 + 0.28, Math.PI / 2, 0); halo.renderOrder = 2;
  const luz = new THREE.PointLight('#ffd49a', 1.7, 1.55, 1.8); luz.position.set(X, Y1 - 0.08, Z0 + 0.3); grupo.add(luz);

  const cols = [0.36, 0.12, -0.12, -0.36];   // mirando la heladera: carne a la izquierda y verdura a la derecha
  // arriba: las congeladas en tápers apilados, juntos al centro del estante como la referencia (dos niveles al empezar la noche),
  // con la tapa de reborde rojizo y una etiquetita del color del sabor adelante. Cada táper sigue siendo un toque de su sabor.
  const conCong = Object.keys(sabores).filter((k) => S.congeladas[k] > 0);
  const tapaR = M({ color: '#7c3a24' }), tapaR2 = M({ color: '#5c2918' }), sombraT = M({ color: '#2a1e14', transparent: true, opacity: 0.45, depthWrite: false });
  conCong.forEach((k, i) => {
    const paso = Math.min(0.3, 0.92 / conCong.length), esc = Math.min(1, paso / 0.29);   // con muchos sabores se achican para entrar
    const x = (i - (conCong.length - 1) / 2) * paso;
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.3), sombraT); sb.rotation.x = -Math.PI / 2; sb.position.set(X + x, ESTANTES[1] + 0.003, Z0 + 0.24); grupo.add(sb);
    for (let j = 0; j < Math.min(3, S.congeladas[k]); j++) {
      const c = new THREE.Group(); c.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.105, 0.24), R.matTaper));
      [-0.062, 0.062].forEach((dx) => { const e = empanada(k); e.scale.setScalar(0.62); e.position.set(dx, -0.036, 0.01); e.rotation.y = Math.PI / 2 + (dx > 0 ? 0.25 : -0.25); c.add(e); });
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.272, 0.018, 0.252), tapaR); tp.position.y = 0.06; c.add(tp);
      const tp2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.01, 0.22), tapaR2); tp2.position.y = 0.073; c.add(tp2);
      const et = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.024, 0.004), M({ color: new THREE.Color(rellenoC[k][0]).multiplyScalar(0.9) })); et.position.set(0.085, 0.025, -0.122); c.add(et);
      c.scale.setScalar(esc); add2(c, x, ESTANTES[1] + 0.06 * esc + j * 0.112 * esc, Z0 + 0.24, { tipo: 'cong', sabor: k });
    }
  });
  // medio: un bowl de loza por sabor; la montañita crece con las bolsitas (cada toque saca una).
  // De izquierda a derecha como la referencia: rojo (carne), crema (cebolla), amarillo (jamón y queso), verde (verdura)
  const colBowl = { carne: 0.36, cebolla: 0.12, jyq: -0.12, verdura: -0.36 };
  Object.keys(sabores).forEach((k, i) => { const n = S.bolsas[k]; if (!n) return;
    const g = new THREE.Group(); g.add(new THREE.Mesh(R.geoBowl, R.matBowl));
    const r = new THREE.Mesh(R.geoRell, R.matRell[k]); r.position.y = 0.045 + Math.min(n, 3) * 0.008; r.scale.y = 0.6 + Math.min(n, 3) * 0.25; r.rotation.y = i; g.add(r);
    // pedacitos arriba para que cada relleno se reconozca por la forma, no solo por el color
    const alto = r.position.y + 0.112 * r.scale.y * 0.75;
    for (let p = 0; p < 5; p++) { const a = p * 1.26 + i, rr = 0.035 + (p % 2) * 0.03;
      const m = new THREE.Mesh(R.geoPedazo, k === 'jyq' && p % 2 ? R.matRell.jyq2 : R.matPedazo[k]);
      m.position.set(Math.cos(a) * rr, alto - rr * 0.6, Math.sin(a) * rr); m.rotation.set(p, a, 0);
      if (k === 'verdura') m.scale.set(1.4, 0.35, 1.1); else if (k === 'cebolla') m.scale.set(1.3, 0.4, 0.6); else if (k === 'jyq') m.scale.set(1, 0.5, 1); g.add(m); }
    const sb = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), sombraT); sb.rotation.x = -Math.PI / 2; sb.position.set(X + colBowl[k], ESTANTES[0] + 0.003, Z0 + 0.3); grupo.add(sb);
    g.scale.set(0.98, 1.12, 0.98); add2(g, colBowl[k], 0.96, Z0 + 0.3, { tipo: 'bolsa', sabor: k }); });
  // abajo: la bandeja de chapa y una pila de tapas por paquete (6 cada uno), finas, con el canto a la vista y un poco desparejas
  for (let j = 0; j < Math.min(4, S.paqTapas); j++) { const g = new THREE.Group();
    for (let d = 0; d < 6; d++) { const t = new THREE.Mesh(R.geoTapa, [R.matTapaCanto, R.matTapaCara, R.matTapaCara]);
      const q = j * 6 + d; t.scale.set(1.32 * (0.97 + hash(q) * 0.06), 1.5, 1.32 * (0.97 + hash(q + 50) * 0.06));
      t.position.set(Math.sin(d * 2.1 + j) * 0.01, 0.01 + d * 0.019, Math.cos(d * 1.7 + j) * 0.01); t.rotation.set((hash(q + 9) - 0.5) * 0.04, d, (hash(q + 19) - 0.5) * 0.04); g.add(t); }
    const px = j % 2 ? -0.2 : 0.2;
    if (j < 2) { const sb = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), sombraT); sb.rotation.x = -Math.PI / 2; sb.position.set(X + px, Y0 + 0.003, Z0 + 0.3); grupo.add(sb); }
    add2(g, px, Y0 + 0.008 + Math.floor(j / 2) * 0.11, Z0 + 0.3, { tipo: 'tapas' }); }
}
export const VISTA_HELADERA_VIEJA = (X, ZK, v3) => ({ pos: v3(X + 0.14, 1.40, ZK - 1.9), look: v3(X + 0.14, 1.20, ZK + 0.1), fov: 52, vel: 3.5 });   // solo esta vista: 6 cm más alta, mira un poco más arriba y abre un poco (48 a 52) para que entren el techo y la lámpara, como la referencia. Antes: y 1.34, mira a 1.12, fov 48
