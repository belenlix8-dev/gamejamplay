// Mesada de trabajo como el boceto de Belén (rama prueba-mesada-boceto). La cámara de la vista mesadaV no se toca:
// se acomodan las cosas en el encuadre que ya existe. Con la cámara mirando hacia +z, la izquierda de la pantalla es +x.
//   izquierda: los 4 bowls hondos de piedra gris (2 atrás, 2 adelante) con el relleno en cubitos
//   abajo a la izquierda: la pila de tapas (las mismas tapas, color masa y con el canto más oscuro)
//   centro: la tabla clara de una pieza con harina, donde se arma (misma posición, así el soltar funciona igual)
//   arriba a la derecha: una bandeja de metal vacía y gastada (decorado, no se toca)
//   a la derecha: una placa oscura con las empanadas ya armadas; muestra las que de verdad hay en la bandeja (0 a 5)
// No cambia cantidades, controles ni mecánicas: los bowls y la pila conservan su userData y sus cajas de toque.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ps1Material } from './ps1.js';

const M = (o) => ps1Material(o);
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function texDatos(w, h, f) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y, w, h), i = (y * w + x) * 4; for (let k = 0; k < 4; k++) d[i + k] = Math.max(0, Math.min(255, Math.round(c[k] ?? 255))); }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
// los colores del relleno (los mismos que usa la heladera)
const RELL = { carne: ['#7a2216', '#b23e26'], jyq: ['#d49484', '#e6c264'], cebolla: ['#e6dcc4', '#c4b692'], verdura: ['#386a20', '#6c9c38'] };

// mancha oscura blanda para apoyar cada cosa en la mesa (sombra horneada, sin luces nuevas)
let texSombra = null;
function sombra(w, d, fuerza = 0.7) {
  texSombra ??= texDatos(16, 16, (x, y) => { const dx = (x + 0.5) / 8 - 1, dy = (y + 0.5) / 8 - 1, r = Math.hypot(dx, dy); return [0, 0, 0, 255 * Math.max(0, 1 - r) ** 1.3]; });
  const m = new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: fuerza, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });   // sin esto titila contra la mesa
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.y = 0.002; p.renderOrder = 1; return p;
}
// harina: puntitos y manchones claros con transparencia
function harina(w, d, semilla, fuerza = 0.85) {
  const t = texDatos(32, 32, (x, y) => { const dx = (x + 0.5) / 16 - 1, dy = (y + 0.5) / 16 - 1, r = Math.hypot(dx * (1 + hash(semilla) * 0.4), dy);
    const n = hash(x * 17 + y * 31 + semilla * 7), n2 = hash(Math.floor(x / 3) * 11 + Math.floor(y / 3) * 23 + semilla);
    const a = Math.max(0, 1 - r) * (0.35 + n2 * 0.65) * (n > 0.35 ? 1 : 0.4);
    return [232, 224, 204, 255 * Math.min(1, a * 1.3)]; });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: fuerza, color: '#b8ad98', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.rotation.z = hash(semilla) * 6; p.position.y = 0.003; p.renderOrder = 2; return p;
}

// --- bowl de loza oscura (mismo perfil que la heladera) y montañita de relleno con dos tonos ---
// bowl hondo de piedra gris, como los del boceto: paredes rectas y altas, borde grueso, adentro más oscuro
function geoBowl() {
  const perfil = [[0.0, 0.0], [0.085, 0.0], [0.13, 0.03], [0.155, 0.08], [0.165, 0.118], [0.168, 0.126], [0.152, 0.127], [0.14, 0.09], [0.115, 0.045], [0.0, 0.032]];
  const g = new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const n = g.attributes.position.count, cols = new Float32Array(n * 3), filas = perfil.length;
  const tono = [[0.12, 0.115, 0.11], [0.14, 0.135, 0.125], [0.17, 0.165, 0.15], [0.2, 0.195, 0.18], [0.23, 0.225, 0.21], [0.3, 0.29, 0.27], [0.24, 0.23, 0.215], [0.1, 0.095, 0.09], [0.08, 0.075, 0.07], [0.07, 0.065, 0.06]];
  for (let i = 0; i < n; i++) { const t = tono[i % filas], k = 0.86 + hash(i) * 0.26; cols.set([t[0] * k, t[1] * k, t[2] * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}
// relleno en cubitos sobre una base, como en el boceto (carne picada roja, cebolla blanca, verdura en arvejitas)
function geoRelleno(sabor) {
  const [c0, c1] = (RELL[sabor] || ['#8a6a4a', '#a8885a']).map((c) => new THREE.Color(c)), piezas = [];
  const pintar = (g0, c) => { const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, cols = new Float32Array(n * 3); for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g; };
  const base = new THREE.CylinderGeometry(0.135, 0.135, 0.02, 12); base.translate(0, 0.01, 0); piezas.push(pintar(base, c0.clone().multiplyScalar(0.7)));
  for (let i = 0; i < 90; i++) {   // 14/12: cubitos más chicos y más, como el boceto
    const a = hash(i * 3 + 1) * Math.PI * 2, r = Math.sqrt(hash(i * 5 + 2)) * 0.125, s = 0.014 + hash(i * 7 + sabor.length) * 0.01;
    const b = sabor === 'verdura' && i % 3 ? new THREE.IcosahedronGeometry(s * 0.6, 0) : new THREE.BoxGeometry(s, s * 0.8, s);
    b.rotateY(hash(i * 11) * 3); b.rotateX(hash(i * 13) * 0.8);
    b.translate(Math.cos(a) * r, 0.022 + (0.12 - r) * 0.18 + hash(i * 17) * 0.01, Math.sin(a) * r);
    piezas.push(pintar(b, c0.clone().lerp(c1, hash(i * 19 + 3) > 0.5 ? 1 : 0.2).multiplyScalar(0.85 + hash(i * 23) * 0.3)));
  }
  return mergeGeometries(piezas);
}

// --- empanada cruda armada: media luna con volumen y el repulgue en pliegues que sobresalen ---
let empRec = null;
function recursosEmpanada() {
  if (empRec) return empRec;
  // cuerpo: media luna inflada. Planta en semicírculo (lado recto = el doblez, atrás) y panza alta que baja hacia el borde curvo
  const cuerpo = new THREE.SphereGeometry(1, 16, 7, 0, Math.PI, 0, Math.PI / 2);
  { const p = cuerpo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash(Math.round(x * 50) * 3 + Math.round(z * 50) * 7) - 0.5) * 0.06;
    p.setXYZ(i, x * 0.104 * k, y * 0.052 * (0.6 + 0.4 * (1 - z)) * k, z * 0.07 * k); } cuerpo.computeVertexNormals(); }
  // repulgue: un cordón trenzado de 13 nudos sobre el borde curvo, cada uno un óvalo inclinado
  const piezas = [];
  for (let i = 0; i < 13; i++) {
    const a = 0.08 + (i + 0.5) / 13 * (Math.PI - 0.16), b = new THREE.SphereGeometry(1, 6, 4);
    b.scale(0.019, 0.013, 0.011); b.rotateZ(0.5); b.rotateY(-a + Math.PI / 2);
    b.translate(-Math.cos(a) * 0.106, 0.006, Math.sin(a) * 0.072); piezas.push(b);
  }
  const repulgue = mergeGeometries(piezas);
  empRec = { cuerpo, repulgue, masa: M({ color: '#d6b47c' }), borde: M({ color: '#b48a52' }) };
  return empRec;
}
function empanadaArmada(semilla) {
  const r = recursosEmpanada(), g = new THREE.Group();
  g.add(new THREE.Mesh(r.cuerpo, r.masa), new THREE.Mesh(r.repulgue, r.borde));
  g.scale.set(1 + (hash(semilla) - 0.5) * 0.12, 1 + (hash(semilla + 3) - 0.5) * 0.2, 1 + (hash(semilla + 5) - 0.5) * 0.1);
  return g;
}

// metal gastado: gris parduzco con rayones y manchas; opcionalmente ennegrecido (placa de horno)
function texMetal(base, semilla) {
  return texDatos(32, 16, (x, y) => {
    let l = 0.9 + (hash(x * 13 + y * 7 + semilla) - 0.5) * 0.12;
    if (hash(Math.floor(x / 4) * 9 + Math.floor(y / 3) * 5 + semilla) > 0.82) l -= 0.18;           // manchas
    if ((x + y * 3 + semilla) % 11 === 0 && hash(x + semilla) > 0.5) l += 0.12;                         // rayones
    if (x === 0 || y === 0 || x === 31 || y === 15) l -= 0.25;                                            // borde gastado
    return [base[0] * l, base[1] * l, base[2] * l, 255];
  });
}
function bandeja(w, d, mat, alto = 0.022) {
  const g = new THREE.Group(); const fondo = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, d), mat); fondo.position.y = 0.004; g.add(fondo);
  [[0, d / 2, w, 0.012], [0, -d / 2, w, 0.012], [w / 2, 0, 0.012, d], [-w / 2, 0, 0.012, d]].forEach(([x, z, ww, dd]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(ww, alto, dd), mat); r.position.set(x, alto / 2, z); g.add(r); });
  return g;
}

const LUZ_MESA = Number(globalThis.LUZMESA ?? 9);   // fuerza del foco sobre la mesada (0 = sin foco)
const PLACA_GIRO = 0;   // 14/12: la bandeja va derecha y horizontal, arriba de todo
export function armarMesadaBoceto({ mesa3d, tabla, pila, bowls, MY, ZK, tapaGeo, tapaMat }) {
  // --- de cerca la tapa de la mesada se ve medio de madera: tablas oscuras gastadas, con el gris asomando donde está más usada.
  //     Va en mesa3d, que solo se ve en la vista de trabajo, así el modelo de la mesada sigue gris en el resto de la cocina.
  const texTapa = texDatos(64, 32, (x, y) => {
    const tabla = Math.floor(y / 6), veta = Math.sin(x * 0.35 + tabla * 2.1 + Math.sin(y * 1.3) * 0.8) * 0.06;
    let l = 0.8 + veta + (hash(x * 7 + y * 53) - 0.5) * 0.1 + (hash(tabla * 17) - 0.5) * 0.14;
    if (y % 6 === 0) l -= 0.3;                                                                             // juntas entre tablas
    if (hash(Math.floor(x / 9) * 31 + tabla * 7) > 0.8 && x % 9 === 0) l -= 0.22;                          // cortes de tabla
    // desgaste: más gastada adelante (y alto = adelante) y en manchones; ahí deja ver el gris de abajo
    const u = (x + 0.5) / 64, v = (y + 0.5) / 32, manchon = hash(Math.floor(x / 5) * 13 + Math.floor(y / 4) * 29);
    const gasto = 0.25 * v + 0.35 * manchon + 0.25 * (1 - Math.min(1, Math.min(u, 1 - u) / 0.08)) + (hash(x * 3 + y * 11) - 0.5) * 0.2;
    const a = gasto > 1.02 ? 0.75 : 0.98;   // 14/12 b: toda de madera, como el boceto (sin agujeros grises)   // 14/12: menos puntitos grises, como el boceto                                                 // casi todo madera, el gris asoma poco
    return [80 * l, 55 * l, 36 * l, 255 * a];
  });
  const matTapa = M({ map: texTapa, color: '#c8b8a4', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const tapaMesa = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.78), matTapa);
  tapaMesa.rotation.x = -Math.PI / 2; tapaMesa.position.set(0.05, MY + 0.0015, ZK + 0.04); tapaMesa.renderOrder = -1; tapaMesa.receiveShadow = true; mesa3d.add(tapaMesa);
  const canto = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.035), matTapa); canto.rotation.y = Math.PI; canto.position.set(0.05, MY - 0.017, ZK - 0.3515); canto.renderOrder = -1; mesa3d.add(canto);

  // harina suelta por toda la mesada: puntitos finos en nubes, como en el boceto
  const texHarina = texDatos(128, 64, (x, y) => {
    const nube = hash(Math.floor(x / 14) * 37 + Math.floor(y / 10) * 61), pt = hash(x * 13 + y * 71), pt2 = hash(x * 29 + y * 7 + 5);
    // 14/12 b: nubes suaves de harina (como el boceto), con algún puntito más marcado adentro
    const ruido = (sx, sy, k) => { const fx = x / sx, fy = y / sy, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sm = (t) => t * t * (3 - 2 * t);
      const h = (i, j) => hash(i * 37 + j * 61 + k); return (h(ix, iy) * (1 - sm(tx)) + h(ix + 1, iy) * sm(tx)) * (1 - sm(ty)) + (h(ix, iy + 1) * (1 - sm(tx)) + h(ix + 1, iy + 1) * sm(tx)) * sm(ty); };
    const n = ruido(16, 11, 3) * 0.65 + ruido(6, 5, 9) * 0.35, cuanto = Math.max(0, (n - 0.55) / 0.3);
    const a = Math.min(1, cuanto) * 0.7 * (0.75 + pt2 * 0.25) + (cuanto > 0.4 && pt > 0.94 ? 0.3 : 0);
    return [226, 218, 200, 255 * a];
  });
  const harSuelta = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.72), new THREE.MeshBasicMaterial({ map: texHarina, transparent: true, depthWrite: false, opacity: 0.75, color: '#f2eadb', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  harSuelta.rotation.x = -Math.PI / 2; harSuelta.position.set(0.05, MY + 0.0025, ZK + 0.04); harSuelta.renderOrder = 0; mesa3d.add(harSuelta);

  // --- tabla clara de una sola pieza, en el mismo lugar (el soltar se mide contra su posición) ---
  const texTabla = texDatos(32, 32, (x, y) => {
    const veta = Math.sin(y * 0.7 + Math.sin(x * 0.18) * 1.4) * 0.035, r = hash(x * 5 + y * 41);
    let l = 0.95 + veta + (r - 0.5) * 0.05;
    if (hash(x * 3 + y * 97) > 0.975) l -= 0.08;                                                          // marcas de cuchillo
    if (x === 0 || x === 31 || y === 0 || y === 31) l -= 0.12;
    return [216 * l, 186 * l, 138 * l, 255];
  });
  tabla.geometry.dispose(); tabla.geometry = new THREE.BoxGeometry(0.4, 0.036, 0.36);   // 14/12 b: más cuadrada y gruesa, como el boceto
  tabla.position.z = ZK + 0.05;   // 14/12: la tabla baja un poco para dejar lugar a la bandeja horizontal arriba de todo
  tabla.material = M({ map: texTabla, color: '#ece0cc' }); tabla.receiveShadow = true; tabla.castShadow = true;
  const somTabla = sombra(0.6, 0.52, 0.8); somTabla.position.set(tabla.position.x, MY + 0.002, tabla.position.z + 0.02); mesa3d.add(somTabla);
  const harTabla = harina(0.3, 0.24, 4, 0.45); harTabla.position.set(-0.06, 0.0185, 0.04); tabla.add(harTabla);

  // --- tapas: color masa, canto más oscuro, bordes un poco irregulares ---
  if (tapaGeo && tapaMat) {
    const p = tapaGeo.attributes.position, nr = tapaGeo.attributes.normal, cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z);
      if (rr > 0.05) { const k = 1 + Math.sin(a * 3 + 1) * 0.025 + Math.sin(a * 7) * 0.015; p.setX(i, x * k); p.setZ(i, z * k); }
      const lado = Math.abs(nr.getY(i)) < 0.5, l = lado ? 0.74 : 0.95 + hash(i) * 0.08; cols.set([l, l * 0.98, l * 0.94], i * 3); }
    tapaGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); p.needsUpdate = true;
    tapaMat.color.set('#d4bc8e'); tapaMat.vertexColors = true; tapaMat.needsUpdate = true;
  }
  // --- pila de tapas abajo a la izquierda ---
  pila.position.set(0.7, MY, ZK + 0.04);   // 14/12: las tapas quedan solas a la izquierda
  const somPila = sombra(0.32, 0.3, 0.8); somPila.position.set(pila.position.x, MY + 0.002, pila.position.z + 0.01); mesa3d.add(somPila);

  // --- bowls a la izquierda, juntos: 2 atrás y 2 adelante ---
  const gB = geoBowl(), mB = M({ vertexColors: true, color: '#c4bcb2' })   /* 14/12: piedra gris, no loza blanca */, mR = M({ vertexColors: true, color: '#ffffff' });
  const lugares = [[0.42, ZK - 0.2], [0.18, ZK - 0.21], [-0.06, ZK - 0.21], [-0.3, ZK - 0.2]];   // 14/12 b: más chicos y un poco más adentro de la mesa   // 14/12: en fila abajo de todo
  Object.entries(bowls).forEach(([k, b], i) => {
    const g = b.g, [x, z] = lugares[i % lugares.length];
    g.position.set(x, MY, z); g.visible = true;
    const hit = g.children.find((o) => o.material && o.material.visible === false);
    g.children.slice().forEach((o) => { if (o !== hit) g.remove(o); });
    if (hit) { hit.scale.set(1.75, 1.1, 1.75); }
    const bowl = new THREE.Mesh(gB, mB); bowl.scale.set(0.6, 0.72, 0.6); bowl.rotation.y = i * 1.3;
    const rl = new THREE.Mesh(geoRelleno(k), mR); rl.position.y = 0.05; rl.scale.set(0.6, 0.8, 0.6);
    [bowl, rl].forEach((o) => { o.userData.tipo = 'bowl'; o.userData.sabor = k; o.castShadow = true; o.receiveShadow = true; g.add(o); });
    const s = sombra(0.3, 0.28, 0.8); s.position.set(0.01, 0.003, 0.015); g.add(s);
    b.rl = rl;   // drawBowls sigue mostrando u ocultando el relleno y su altura según lo que queda
  });
  // 14/12: esta harina estaba a la misma altura que la mesa y titilaba como una neblina gris a la izquierda; ahora va apenas arriba y más suave
  const harBowls = harina(0.34, 0.28, 9, 0.3); harBowls.position.set(-0.45, MY + 0.004, ZK - 0.1); mesa3d.add(harBowls);

  // 14/12: sacamos la bandeja vacía de atrás; queda una sola bandeja, a la derecha

  // 14/12 (luz como el boceto): un cono de luz cálida sobre la tabla, con sombras de verdad; el resto de la mesada queda en penumbra.
  //   Va dentro de mesa3d, así sólo se prende en la vista de trabajo.
  if (LUZ_MESA) {
    const foco = new THREE.SpotLight('#ffc98c', LUZ_MESA, 3, 0.8, 1, 1.4);
    foco.position.set(0.16, MY + 1.15, ZK - 0.05); foco.target.position.set(0.1, MY, ZK + 0.14);
    foco.castShadow = true; foco.shadow.mapSize.set(512, 512); foco.shadow.bias = -0.0008; foco.shadow.normalBias = 0.01; foco.shadow.radius = 3;
    foco.shadow.camera.near = 0.3; foco.shadow.camera.far = 2.4;
    mesa3d.add(foco, foco.target);
  }

  // --- placa oscura con las empanadas armadas, a la derecha; muestra las que hay en la bandeja ---
  const placa = bandeja(1.0, 0.2, M({ map: texMetal([46, 43, 40], 13), color: '#a89e92', roughness: 0.7, metalness: 0.15 }), 0.02);   // 14/12 b: chapa oscura y honda, como el boceto
  placa.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); placa.position.set(-0.02, MY, ZK + 0.37); placa.rotation.y = PLACA_GIRO; mesa3d.add(placa);
  const sP = sombra(1.14, 0.3, 0.8); sP.position.set(-0.02, MY + 0.002, ZK + 0.365); sP.rotation.z = PLACA_GIRO; mesa3d.add(sP);
  const harPlaca = harina(0.26, 0.2, 21, 0.35); harPlaca.position.set(-0.5, MY + 0.004, ZK + 0.17); mesa3d.add(harPlaca);
  const items = new THREE.Group(); items.position.y = 0.009; placa.add(items);
  const lugaresE = [0.36, 0.18, 0, -0.18, -0.36, 0.27, -0.27].map((x) => [x, 0.01]);   // una fila a lo largo de la bandeja de atrás   // 14/12 b: dos filas, como el boceto   // 14/12: una fila a lo largo de la bandeja
  function terminadas(sabor, n) {
    items.clear(); if (!sabor) return;
    for (let i = 0; i < Math.min(n, lugaresE.length); i++) {
      const e = empanadaArmada(i * 7 + 1); const [x, z] = lugaresE[i];
      e.position.set(x, 0, z); e.rotation.y = Math.PI + 0.25 + (hash(i * 3) - 0.5) * 0.2; e.traverse((o) => { if (o.isMesh) o.castShadow = true; }); items.add(e);
    }
  }
  return { terminadas };
}
