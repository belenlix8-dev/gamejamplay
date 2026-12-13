// Mesada de trabajo como el boceto de Belén (rama prueba-mesada-boceto). La cámara de la vista mesadaV no se toca:
// se acomodan las cosas en el encuadre que ya existe. Con la cámara mirando hacia +z, la izquierda de la pantalla es +x.
//   izquierda: los 4 bowls de relleno juntos (2 atrás, 2 adelante), de loza oscura y con el relleno en montañita
//   abajo a la izquierda: la pila de tapas (las mismas tapas, color masa y con el canto más oscuro)
//   centro: la tabla de madera gastada con harina, donde se arma (misma posición, así el soltar funciona igual)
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
const RELL = { carne: ['#6a2a1a', '#9a4828'], jyq: ['#c88a7c', '#e0be66'], cebolla: ['#d8c890', '#b89a5c'], verdura: ['#34601e', '#6a9436'] };

// mancha oscura blanda para apoyar cada cosa en la mesa (sombra horneada, sin luces nuevas)
let texSombra = null;
function sombra(w, d, fuerza = 0.7) {
  texSombra ??= texDatos(16, 16, (x, y) => { const dx = (x + 0.5) / 8 - 1, dy = (y + 0.5) / 8 - 1, r = Math.hypot(dx, dy); return [0, 0, 0, 255 * Math.max(0, 1 - r) ** 1.3]; });
  const m = new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, opacity: fuerza });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.y = 0.002; p.renderOrder = 1; return p;
}
// harina: puntitos y manchones claros con transparencia
function harina(w, d, semilla, fuerza = 0.85) {
  const t = texDatos(32, 32, (x, y) => { const dx = (x + 0.5) / 16 - 1, dy = (y + 0.5) / 16 - 1, r = Math.hypot(dx * (1 + hash(semilla) * 0.4), dy);
    const n = hash(x * 17 + y * 31 + semilla * 7), n2 = hash(Math.floor(x / 3) * 11 + Math.floor(y / 3) * 23 + semilla);
    const a = Math.max(0, 1 - r) * (0.35 + n2 * 0.65) * (n > 0.35 ? 1 : 0.4);
    return [232, 224, 204, 255 * Math.min(1, a * 1.3)]; });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: fuerza, color: '#b8ad98' });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.rotation.z = hash(semilla) * 6; p.position.y = 0.003; p.renderOrder = 2; return p;
}

// --- bowl de loza oscura (mismo perfil que la heladera) y montañita de relleno con dos tonos ---
function geoBowl() {
  const perfil = [[0.0, 0.0], [0.07, 0.0], [0.115, 0.035], [0.14, 0.075], [0.143, 0.082], [0.135, 0.084], [0.108, 0.05], [0.0, 0.044]];
  const g = new THREE.LatheGeometry(perfil.map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const n = g.attributes.position.count, cols = new Float32Array(n * 3), filas = perfil.length;
  const tono = [[0.06, 0.05, 0.04], [0.08, 0.065, 0.05], [0.1, 0.08, 0.065], [0.13, 0.105, 0.08], [0.34, 0.28, 0.21], [0.26, 0.21, 0.16], [0.05, 0.04, 0.035], [0.04, 0.035, 0.03]];
  for (let i = 0; i < n; i++) { const t = tono[i % filas], k = 0.88 + hash(i) * 0.24; cols.set([t[0] * k, t[1] * k, t[2] * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return g;
}
function geoRelleno(sabor) {
  const g = new THREE.SphereGeometry(0.108, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position, cols = new Float32Array(p.count * 3), [c0, c1] = (RELL[sabor] || ['#8a6a4a', '#a8885a']).map((c) => new THREE.Color(c));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = hash(Math.round(x * 400) * 7 + Math.round(z * 400) * 13);
    const k = 1 + (r - 0.5) * 0.3 * (y > 0.01 ? 1 : 0.3); p.setXYZ(i, x * k, y * (0.55 + (k - 1) * 1.8), z * k);
    const c = c0.clone().lerp(c1, hash(Math.round(x * 300) * 5 + Math.round(y * 300) * 3 + Math.round(z * 300)) > 0.5 ? 1 : 0.15).multiplyScalar(0.85 + r * 0.25); cols.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.computeVertexNormals(); return g;
}

// --- empanada cruda armada: media luna con volumen y el repulgue en pliegues que sobresalen ---
let empRec = null;
function recursosEmpanada() {
  if (empRec) return empRec;
  // cuerpo: media cúpula con base en D (lado recto = el doblez, atrás)
  const cuerpo = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI, 0, Math.PI / 2);
  { const p = cuerpo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + (hash(Math.round(x * 50) * 3 + Math.round(z * 50) * 7) - 0.5) * 0.08; p.setXYZ(i, x * 0.1 * k, y * 0.046 * (1 + (k - 1) * 3), z * 0.066 * k); } cuerpo.computeVertexNormals(); }
  // repulgue: 11 pliegues inclinados de a uno para cada lado, sobre el borde curvo
  const piezas = [];
  for (let i = 0; i < 11; i++) {
    const a = 0.1 + (i + 0.5) / 11 * (Math.PI - 0.2), b = new THREE.BoxGeometry(0.034, 0.024, 0.018);
    b.rotateZ(0.55 * (i % 2 ? 1 : -1)); b.rotateX(-0.35); b.rotateY(-a + Math.PI / 2);
    b.translate(-Math.cos(a) * 0.1, 0.01, Math.sin(a) * 0.066); piezas.push(b);
  }
  const repulgue = mergeGeometries(piezas);
  empRec = { cuerpo, repulgue, masa: M({ color: '#c8ab7c' }), borde: M({ color: '#9c7c4e' }) };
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
    const a = gasto > 0.6 ? 0 : gasto > 0.48 ? 0.45 : 0.9;
    return [92 * l, 64 * l, 42 * l, 255 * a];
  });
  const matTapa = M({ map: texTapa, color: '#c8b8a4', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const tapaMesa = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.78), matTapa);
  tapaMesa.rotation.x = -Math.PI / 2; tapaMesa.position.set(0.05, MY + 0.0015, ZK + 0.04); tapaMesa.renderOrder = -1; mesa3d.add(tapaMesa);
  const canto = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.035), matTapa); canto.rotation.y = Math.PI; canto.position.set(0.05, MY - 0.017, ZK - 0.3515); canto.renderOrder = -1; mesa3d.add(canto);

  // --- tabla de madera gastada con harina, en el mismo lugar (el soltar se mide contra su posición) ---
  const texTabla = texDatos(32, 32, (x, y) => {
    const veta = Math.sin(y * 0.9 + Math.sin(x * 0.21) * 1.6) * 0.05, r = hash(x * 5 + y * 41);
    let l = 0.86 + veta + (r - 0.5) * 0.08; if (y % 8 === 0) l -= 0.16;                                  // tablas
    if (hash(x * 3 + y * 97) > 0.97) l -= 0.15;                                                           // marcas de cuchillo
    if (x === 0 || x === 31 || y === 0 || y === 31) l -= 0.22;
    return [138 * l, 104 * l, 70 * l, 255];
  });
  tabla.geometry.dispose(); tabla.geometry = new THREE.BoxGeometry(0.5, 0.025, 0.38);
  tabla.material = M({ map: texTabla, color: '#d8c8b0' });
  const somTabla = sombra(0.62, 0.5, 0.75); somTabla.position.set(tabla.position.x, MY + 0.002, tabla.position.z + 0.02); mesa3d.add(somTabla);
  const harTabla = harina(0.3, 0.24, 4, 0.7); harTabla.position.set(-0.08, 0.0135, 0.05); tabla.add(harTabla);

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
  pila.position.set(0.7, MY, ZK - 0.2);
  const somPila = sombra(0.32, 0.3, 0.8); somPila.position.set(pila.position.x, MY + 0.002, pila.position.z + 0.01); mesa3d.add(somPila);

  // --- bowls a la izquierda, juntos: 2 atrás y 2 adelante ---
  const gB = geoBowl(), mB = M({ vertexColors: true, color: '#ffffff' }), mR = M({ vertexColors: true, color: '#ffffff' });
  const lugares = [[0.58, ZK + 0.3], [0.82, ZK + 0.33], [0.6, ZK + 0.06], [0.84, ZK + 0.08]];
  Object.entries(bowls).forEach(([k, b], i) => {
    const g = b.g, [x, z] = lugares[i % lugares.length];
    g.position.set(x, MY, z); g.visible = true;
    const hit = g.children.find((o) => o.material && o.material.visible === false);
    g.children.slice().forEach((o) => { if (o !== hit) g.remove(o); });
    if (hit) { hit.scale.set(1.4, 1, 1.4); }
    const bowl = new THREE.Mesh(gB, mB); bowl.scale.set(0.8, 1.05, 0.8); bowl.rotation.y = i * 1.3;
    const rl = new THREE.Mesh(geoRelleno(k), mR); rl.position.y = 0.036; rl.scale.setScalar(0.8);
    [bowl, rl].forEach((o) => { o.userData.tipo = 'bowl'; o.userData.sabor = k; g.add(o); });
    const s = sombra(0.3, 0.28, 0.75); s.position.set(0.01, 0, 0.015); g.add(s);
    b.rl = rl;   // drawBowls sigue mostrando u ocultando el relleno y su altura según lo que queda
  });
  const harBowls = harina(0.34, 0.28, 9, 0.55); harBowls.position.set(0.5, MY, ZK - 0.05); mesa3d.add(harBowls);

  // --- bandeja de metal vacía arriba a la derecha (no se toca) ---
  const vacia = bandeja(0.42, 0.28, M({ map: texMetal([128, 122, 112], 7), color: '#c8c0b4', metalness: 0.15, roughness: 0.8 }));
  vacia.position.set(-0.5, MY, ZK + 0.3); vacia.rotation.y = 0.06; mesa3d.add(vacia);
  const sV = sombra(0.52, 0.38, 0.7); sV.position.set(-0.5, MY, ZK + 0.31); mesa3d.add(sV);

  // --- placa oscura con las empanadas armadas, a la derecha; muestra las que hay en la bandeja ---
  const placa = bandeja(0.4, 0.4, M({ map: texMetal([70, 62, 54], 13), color: '#bcb2a6', roughness: 0.85 }), 0.02);
  placa.position.set(-0.56, MY, ZK - 0.08); placa.rotation.y = -0.08; mesa3d.add(placa);
  const sP = sombra(0.5, 0.5, 0.75); sP.position.set(-0.56, MY, ZK - 0.07); mesa3d.add(sP);
  const harPlaca = harina(0.26, 0.2, 21, 0.5); harPlaca.position.set(-0.3, MY, ZK - 0.25); mesa3d.add(harPlaca);
  const items = new THREE.Group(); items.position.y = 0.009; placa.add(items);
  const lugaresE = [[-0.095, 0.12], [0.095, 0.12], [-0.095, -0.005], [0.095, -0.005], [-0.095, -0.13], [0.095, -0.13]];
  function terminadas(sabor, n) {
    items.clear(); if (!sabor) return;
    for (let i = 0; i < Math.min(n, lugaresE.length); i++) {
      const e = empanadaArmada(i * 7 + 1); const [x, z] = lugaresE[i];
      e.position.set(x, 0, z); e.rotation.y = Math.PI + (hash(i * 3) - 0.5) * 0.35; items.add(e);
    }
  }
  return { terminadas };
}
