// Minijuego del repulgue en 3D (rama prueba-repulgue-3d-v2): la empanada doblada sobre la tabla enharinada,
// las dos manos sosteniendo las puntas y un pliegue de masa con volumen por cada pasada del dedo en zigzag.
// Rama prueba-repulgue-manos: con cada pliegue las dos manos van juntas al borde y lo pellizcan, como en el video de referencia.
// Misma mecánica que el recuadro de antes: cruzar el borde curvo (de adentro hacia afuera o al revés) en cada tramo.
import * as THREE from 'three';
import { ps1Material, createRenderer } from './ps1.js';

const M = (o) => ps1Material(o);
// la empanada: media elipse (lado recto = el doblez, mirando a la cámara; lado curvo = la unión, hacia atrás)
const A = 0.2;             // medio ancho (punta a punta = 0.4)
const B = 0.155;           // del doblez al borde curvo
const H = 0.088;           // alto de la panza
const ALA = 0.022;         // espesor del borde pegado (dos capas de masa apretadas)
const S_PL = 0.93;         // por dónde pasa el repulgue y la línea que hay que cruzar con el dedo (radio normalizado)
const TABLA_Y = 0.06;      // arriba de la tabla
const EMP_Z = 0.02;        // dónde está el doblez de la empanada en la tabla
// Rama prueba-repulgue-lobo: la empanada de tamaño real (unos 15 cm de punta a punta, al lado de manos de 18 cm).
// La geometría sigue en las medidas de antes y el grupo se achica; ESC_EMP = 1 vuelve a la empanada grande.
export const ESC_EMP = 0.37;

// ---------- utilidades ----------
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function geo(pos, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// texturas chicas hechas con datos (andan igual en el navegador y en las pruebas sin navegador)
function texDatos(w, h, f) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x, y, w, h), (y * w + x) * 4);
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
function texDe(src, rx, ry) {
  if (!src) return null;
  let t;
  if (src.isTexture) t = src.clone();
  else { t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; }
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true;
  return t;
}
// mancha oscura y suave para las sombras de apoyo (empanada y manos)
const texSombra = () => texDatos(32, 32, (x, y, w, h) => { const d = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / h - 0.5) * 2; return [10, 6, 3, Math.round(255 * 0.62 * (1 - smooth(0.2, 1, d)))]; });

// ---------- la empanada ----------
// grilla u × v: u va de punta a punta (-1 a 1), v del doblez (0) al borde curvo (1). Con v < 0 la masa da la vuelta
// por el doblez y baja redondeada hasta la tabla. Filas paralelas: la panza queda pareja, sin costuras en estrella.
const V0 = -0.4;
function alto(s, prof, i) {   // s: radio normalizado (1 = borde curvo); prof: distancia al doblez (0 a 1)
  const panza = H * Math.sqrt(Math.max(0, 1 - (s / 0.9) ** 2)) * (0.55 + 0.45 * smooth(0, 0.4, prof));   // más alta en el medio que en el doblez
  const ala = ALA * (1 - smooth(0.985, 1, s) * 0.35);
  return Math.max(panza, ala) * (1 + (hash(i + 77) - 0.5) * 0.06);
}
function puntoMasa(u, v, i) {
  const w = Math.sqrt(Math.max(0, 1 - u * u)), ruido = 1 + (hash(i) - 0.5) * 0.04;
  if (v >= 0) { const s = Math.hypot(u, v * w); return [A * u, alto(s, v * w, i), -B * v * w * ruido]; }
  const f = v / V0, y0 = alto(Math.abs(u), 0, i) - ALA * smooth(0.6, 1, Math.abs(u)) * 0;
  return [A * u, y0 * Math.cos((f * Math.PI) / 2) ** 0.8, y0 * 0.85 * Math.sin((f * Math.PI) / 2)];   // el doblez: un cuarto de vuelta
}
function geoEmpanada() {
  const NU = 26, NV = 12, pos = [], col = [], idx = [];
  const masa = new THREE.Color('#e6cf9c'), tostada = new THREE.Color('#cfae76');
  const vs = []; for (let j = 0; j <= NV; j++) { const q = j / NV; vs.push(q < 0.25 ? V0 * (1 - q / 0.25) : (q - 0.25) / 0.75); }
  for (let k = 0; k <= NU; k++) {
    const u = -1 + (2 * k) / NU;
    vs.forEach((v, j) => {
      const p = puntoMasa(u, v, k * 31 + j); pos.push(...p);
      const s = Math.hypot(u, Math.max(0, v) * Math.sqrt(1 - u * u));
      const c = masa.clone().lerp(tostada, smooth(0.8, 1, s) * 0.5 + (1 - Math.min(1, (p[1] / H) * 1.4)) * 0.25);
      const n = 0.94 + hash(k * 13 + j * 7) * 0.08; col.push(c.r * n, c.g * n, c.b * n);
    });
  }
  const W = NV + 1;
  for (let k = 0; k < NU; k++) for (let j = 0; j < NV; j++) { const a = k * W + j, b = a + W; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // canto del borde curvo (el espesor de la masa vista de costado)
  const o = pos.length / 3, canto = new THREE.Color('#bf9c66');
  for (let k = 0; k <= NU; k++) {
    const u = -1 + (2 * k) / NU, p = puntoMasa(u, 1, k * 31 + NV);
    pos.push(...p, p[0] * 1.01, 0, p[2] * 1.01);
    col.push(canto.r, canto.g, canto.b, canto.r * 0.7, canto.g * 0.7, canto.b * 0.7);
  }
  for (let k = 0; k < NU; k++) { const a = o + k * 2, b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return geo(pos, col, idx);
}

// un pliegue del repulgue: una lengüeta de masa doblada, más gorda en el lomo y con su sombra por debajo.
// Todos los pliegues comparten esta malla y un material.
function geoPliegue() {
  const pos = [], col = [], idx = [];
  const NU = 6, NV = 5, luz = new THREE.Color('#f0dcae'), osc = new THREE.Color('#8a6438');
  for (let u = 0; u <= NU; u++) for (let v = 0; v <= NV; v++) {
    const a = (u / NU) * Math.PI * 2, b = (v / NV) * Math.PI - Math.PI / 2;
    // largo (x) a lo largo del borde, alto (y), grueso (z) hacia afuera
    const cx = Math.cos(b) * Math.cos(a), cy = Math.sin(b), cz = Math.cos(b) * Math.sin(a);
    pos.push(cx * 0.034 * (1 - 0.25 * Math.max(0, cy)), (cy * 0.5 + 0.5) * 0.04, cz * 0.015 * (cy > 0 ? 1 : 0.8) + (cy > 0 ? 0.003 : 0));
    const c = osc.clone().lerp(luz, 0.25 + 0.75 * (cy * 0.5 + 0.5) * (0.75 + 0.25 * Math.cos(a))); col.push(c.r, c.g, c.b);   // un costado en sombra: se nota cada doblez
  }
  const W = NV + 1;
  for (let u = 0; u < NU; u++) for (let v = 0; v < NV; v++) { const a = u * W + v, b = a + W; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return geo(pos, col, idx);
}

// ---------- las manos ----------
// low-poly pero con forma: antebrazo que se afina en la muñeca, dorso abombado, cuatro dedos de dos falanges y el pulgar.
const falange = (r, l) => { const g = new THREE.CapsuleGeometry(r, l, 2, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, -l / 2); return g; };
export function mano(lado) {   // lado: -1 izquierda, 1 derecha; los dedos apuntan a -z y el antebrazo va hacia +z
  const g = new THREE.Group();
  const piel = M({ color: '#a87c60' }), pielSombra = M({ color: '#946a50' }), manga = M({ color: '#3b3533' }), puno = M({ color: '#2a2524' });
  const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.031, 0.12, 7), piel);
  brazo.rotation.x = Math.PI / 2; brazo.scale.set(1.25, 1, 0.8); brazo.position.set(0, 0, 0.1); g.add(brazo);
  const mang = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.36, 7), manga);
  mang.rotation.x = Math.PI / 2; mang.position.set(0, 0, 0.34); g.add(mang);
  const borde = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.025, 7), puno);
  borde.rotation.x = Math.PI / 2; borde.position.set(0, 0, 0.165); g.add(borde);
  // dorso: un óvalo chato, más ancho en los nudillos que en la muñeca
  const dorso = new THREE.SphereGeometry(1, 8, 5), dp = dorso.attributes.position;
  for (let i = 0; i < dp.count; i++) { const z = dp.getZ(i); dp.setX(i, dp.getX(i) * (1 - 0.18 * z)); if (dp.getY(i) < 0) dp.setY(i, dp.getY(i) * 0.5); }
  dorso.scale(0.037, 0.017, 0.046); dorso.computeVertexNormals();
  const palma = new THREE.Mesh(dorso, piel); palma.position.set(0, 0.004, 0.012); g.add(palma);
  const dedos = [], largos = [0.03, 0.034, 0.032, 0.025];   // índice, mayor, anular, meñique
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group(); base.position.set((0.024 - i * 0.016) * -lado, 0.004, -0.028 + Math.abs(i - 1.2) * 0.004); g.add(base);
    base.add(new THREE.Mesh(falange(0.0085 - i * 0.0004, largos[i]), piel));
    const art = new THREE.Group(); art.position.z = -largos[i]; base.add(art);
    art.add(new THREE.Mesh(falange(0.0075 - i * 0.0004, largos[i] * 0.75), i === 1 ? pielSombra : piel));
    base.rotation.set(-0.4, (i - 1.3) * 0.09 * lado, 0); art.rotation.x = -0.6;
    dedos.push({ base, art, b0: -0.4, a0: -0.6 });
  }
  // pulgar: nace del costado de la palma y se apoya junto al índice, pellizcando la punta
  const pulgar = new THREE.Group(); pulgar.position.set(-0.031 * lado, 0.001, 0.012); g.add(pulgar);
  pulgar.add(new THREE.Mesh(falange(0.0098, 0.022), piel));
  const pArt = new THREE.Group(); pArt.position.z = -0.022; pulgar.add(pArt);
  pArt.add(new THREE.Mesh(falange(0.0088, 0.016), pielSombra));
  pulgar.rotation.set(-0.12, 0.38 * lado, 0.6 * lado); pArt.rotation.set(-0.2, 0.25 * lado, 0);
  g.userData = { dedos, pulgar, pArt, lado };
  g.rotation.order = 'YXZ'; g.scale.setScalar(1.45);
  return g;
}

// 14/12: luz como la referencia (false = como estaba). Los números se pueden probar con globalThis.LUZREP = 'hemi,foco,fondo'.
const LUZ_REF = (() => { const [hemi, foco, fondo, suave] = String(globalThis.LUZREP || '0.18,16,0.6,3').split(',').map(Number); return { hemi, foco, fondo, suave }; })();
// sombras de verdad: todo lo que no es un plano pintado (harina, sombras horneadas) proyecta y recibe; se llama antes de cada cuadro
export function sombrasRepulgue(E, renderer) {
  if (!LUZ_REF) return;
  if (!renderer.shadowMap.enabled) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  E.scene.traverse((o) => {
    if (!o.isMesh || o.userData.sombraLista) return;
    o.userData.sombraLista = true;
    const plano = o.material && (o.material.isMeshBasicMaterial || o.material.transparent);
    o.castShadow = !plano; o.receiveShadow = !plano;
  });
}
// ---------- la escena (se arma una sola vez) ----------
export function crearEscenaRepulgue({ madera = null, azulejos = null } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0f0a07');
  scene.fog = new THREE.Fog('#0f0a07', 1.6, 3.4);
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 10);
  if (LUZ_REF) {   // 14/12: como su referencia: penumbra cálida, un foco que cae sobre la tabla y sombras de verdad bajo manos y empanada
    scene.add(new THREE.HemisphereLight('#f0c890', '#140c07', LUZ_REF.hemi));
    const foco = new THREE.SpotLight('#ffb874', LUZ_REF.foco, 3.5, 0.55, 1, 1.3);
    foco.position.set(0.04, 1.6, 0.14); foco.target.position.set(0, 0, 0.02);   // casi encima de la tabla: las sombras caen derecho abajo
    foco.castShadow = true; foco.shadow.mapSize.set(512, 512); foco.shadow.bias = -0.0006; foco.shadow.normalBias = 0.006; foco.shadow.radius = 5;
    foco.shadow.camera.near = 0.6; foco.shadow.camera.far = 2.4;
    scene.add(foco, foco.target);
    const suave = new THREE.PointLight('#ffc888', LUZ_REF.suave, 3, 1.3); suave.position.set(0.04, 1.3, 0.5); scene.add(suave);   // sin sombra: aclara lo que tapan los brazos
    const luzFondo = new THREE.PointLight('#ff9a50', LUZ_REF.fondo, 3, 2); luzFondo.position.set(-0.8, 0.8, -0.9); scene.add(luzFondo);
  } else {
    scene.add(new THREE.HemisphereLight('#f6dcae', '#1c120b', 0.9));
    const luz = new THREE.PointLight('#ffcf94', 3.2, 5, 1.6); luz.position.set(0.25, 1.15, 0.45); scene.add(luz);
    const luzFondo = new THREE.PointLight('#ff9a50', 1.1, 3, 2); luzFondo.position.set(-0.8, 0.8, -0.9); scene.add(luzFondo);
  }

  // mesada de madera oscura y la tabla gastada, con harina espolvoreada
  const mesada = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.8), M({ color: LUZ_REF ? (globalThis.CMESA || '#7a5638') : '#3a281c', map: texDe(madera, 3, 1.7) })   /* 14/12 b: madera más cálida, como la referencia */);
  mesada.position.set(0, -0.05, 0); scene.add(mesada);
  // la tabla, chica como una tabla de cocina, bien en el medio
  const tw = ESC_EMP < 1 ? 0.42 : 0.96, td = ESC_EMP < 1 ? 0.3 : 0.66;
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.05, td), M({ color: LUZ_REF ? (globalThis.CTABLA || '#b08a60') : '#8a6848', map: texDe(madera, tw * 1.45, td * 1.5) }));
  tabla.position.set(0, 0.035, 0.0); scene.add(tabla);
  const harina = new THREE.Mesh(new THREE.PlaneGeometry(tw * 0.94, td * 0.92), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: texDatos(144, 96, (x, y, w, h) => {
      const r = hash(x * 57 + y * 131), d = Math.hypot((x - w / 2) / w, (y - h * 0.55) / h);
      const a = d > 0.22 && d < 0.48 && r > 0.94 ? 50 + hash(x + y * 9) * 70 : r > 0.993 ? 50 : 0;
      return [236, 226, 206, Math.round(a)];
    }),
  }));
  harina.rotation.x = -Math.PI / 2; harina.position.set(0, TABLA_Y + 0.001, 0); scene.add(harina);

  // atrás, la pared de azulejos con dos cucharones y la espumadera colgados (como en la cocina)
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), M({ color: LUZ_REF ? '#8a7658' : '#bfa984', map: texDe(azulejos, 5, 2.2) }));
  pared.position.set(0, 0.7, -0.52); scene.add(pared);
  const zocalo = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.04), M({ color: '#2e2018' })); zocalo.position.set(0, 0.03, -0.5); scene.add(zocalo);
  const hierro = M({ color: '#2b2522' });
  [[-0.3, 'cucharon'], [0, 'cucharon'], [0.3, 'espumadera']].forEach(([x, tipo]) => {
    const mango = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.016), hierro); mango.position.set(x, 0.36, -0.49); scene.add(mango);
    const c = new THREE.Mesh(tipo === 'cucharon' ? new THREE.SphereGeometry(0.065, 6, 4) : new THREE.CylinderGeometry(0.06, 0.06, 0.012, 7), hierro);
    if (tipo === 'cucharon') c.scale.z = 0.45; else c.rotation.x = Math.PI / 2;
    c.position.set(x, 0.19, -0.48); scene.add(c);
  });

  // la empanada y su sombra
  const emp = new THREE.Group(); emp.position.set(0, TABLA_Y, ESC_EMP < 1 ? B * ESC_EMP * 0.5 : EMP_Z); emp.scale.setScalar(ESC_EMP); scene.add(emp);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(A * 2.5, B * 1.9), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.set(0, 0.002, -B * 0.42); emp.add(sombra);
  emp.add(new THREE.Mesh(geoEmpanada(), M({ vertexColors: true })));
  return { scene, camera, emp, escBase: ESC_EMP, geoP: geoPliegue(), matPliegue: M({ vertexColors: true }), pliegues: [], manos: null, brillo: null };
}
// a la derecha de la tabla, una sola asadera; a la izquierda, el bol del relleno y la pila de tapas (la carga y el minijuego)
export function ponerMesa(E) {
  const chica = ESC_EMP < 1, k = chica ? 0.5 : 1;
  const lata = M({ color: '#3e3a36' }), lataOsc = M({ color: '#25221f' });
  const asadera = new THREE.Group(); asadera.position.set(chica ? 0.42 : 0.66, 0, chica ? -0.3 : -0.1); E.scene.add(asadera);
  const aw = 0.5 * k, ad = 0.46 * k;
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.012, ad), lataOsc); fondo.position.y = 0.006; asadera.add(fondo);
  [[0, -ad / 2, aw, 0.012], [0, ad / 2, aw, 0.012], [-aw / 2, 0, 0.012, ad], [aw / 2, 0, 0.012, ad]].forEach(([x, z, w, d]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03 * (chica ? 0.7 : 1), d), lata); b.position.set(x, 0.015 * (chica ? 0.7 : 1), z); asadera.add(b);
  });
  const bx = chica ? -0.3 : -0.62, bz = chica ? -0.2 : -0.22;
  const bol = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.09, 0.005], [0.13, 0.05], [0.14, 0.09], [0.13, 0.092]].map(([x, y]) => new THREE.Vector2(x * k * 1.1, y * k * 1.1)), 8), M({ color: '#5a4a3c' }));
  bol.position.set(bx, 0, bz); bol.scale.y = 1.7; E.scene.add(bol);   // 14/12: bol hondo, como la referencia
  const relleno = new THREE.Mesh(new THREE.SphereGeometry(0.13 * k * 1.1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#5a2c1a' }));
  relleno.scale.y = 0.35; relleno.position.set(bx, 0.135 * k * 1.1, bz); E.scene.add(relleno);   // un montoncito de relleno, no un disco
  const cuchara = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.26 * k, 5), M({ color: '#4a3020' }));
  cuchara.position.set(bx + 0.04 * k, 0.2 * k, bz - 0.02); cuchara.rotation.z = -0.5; E.scene.add(cuchara);
  const tapa = M({ color: '#d9bf8f' }), tapaBorde = M({ color: '#c4a675' }), tx = chica ? 0.36 : 0.32, tz = chica ? -0.08 : -0.27, ty = chica ? 0 : TABLA_Y;
  for (let j = 0; j < 4; j++) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.085 * (chica ? 0.75 : 1), 0.085 * (chica ? 0.75 : 1), 0.008, 9), j % 2 ? tapaBorde : tapa);
    d.position.set(tx + (j % 2) * 0.004, ty + 0.004 + j * 0.008, tz); E.scene.add(d);
  }
  E.asadera = asadera;
  return asadera;
}

// dónde va el pliegue i (de la punta izquierda a la derecha) y hacia dónde mira
function lugarPliegue(i, N) {
  const t = Math.PI - ((i + 0.5) / N) * Math.PI;
  const x = A * S_PL * Math.cos(t), z = -B * S_PL * Math.sin(t);
  const tx = -A * Math.sin(t), tz = -B * Math.cos(t);     // tangente del borde
  const nx = B * Math.cos(t), nz = -A * Math.sin(t), ln = Math.hypot(nx, nz);   // normal hacia afuera
  return { t, x, z, rotY: Math.atan2(-tz, tx), nx: nx / ln, nz: nz / ln };
}
export function armarPliegues(E, N) {
  for (const p of E.pliegues) E.emp.remove(p);
  E.pliegues.length = 0;
  for (let i = 0; i < N; i++) {
    const L = lugarPliegue(i, N);
    const p = new THREE.Mesh(E.geoP, E.matPliegue);
    p.rotation.order = 'YXZ';
    p.position.set(L.x, ALA * 0.55, L.z);
    // a lo largo del borde, un poco volcado hacia la panza y girado para un lado o el otro: el zigzag del repulgue
    p.rotation.set(-0.15, L.rotY, (i % 2 ? 1 : -1) * 0.55);
    p.userData = { ...L, largo: 1.05, hecho: false, t: 0, base: p.rotation.clone() };
    p.scale.setScalar(0.001);
    E.emp.add(p); E.pliegues.push(p);
  }
}
// pone el repulgue en n pliegues al instante (para las pruebas)
export function ponerPliegues(E, n) {
  E.pliegues.forEach((p, i) => { const u = p.userData; u.hecho = i < n; u.t = i < n ? 1 : 0; p.rotation.copy(u.base); if (i < n) p.scale.set(u.largo, 1, 1); else p.scale.setScalar(0.001); });
}
// cada pliegue nuevo aparece doblándose: crece con un saltito y se acuesta en su lugar
export function animarPliegues(E, dt) {
  for (const p of E.pliegues) {
    const u = p.userData; if (!u.hecho || u.t >= 1) continue;
    u.t = Math.min(1, u.t + dt * 4.5);
    const x = u.t - 1, s = Math.max(0.001, 1 + 2.7 * x * x * x + 1.7 * x * x);
    p.scale.set(s * u.largo, s, s);
    p.rotation.x = u.base.x - (1 - u.t) * 0.9;
  }
}

// las manos sostienen las puntas desde afuera; los antebrazos entran desde las esquinas de abajo
const REPOSO = [
  { x: -A - 0.049, y: 0.078, z: 0.047, ry: -0.8, rx: -0.16, rz: 0.12 },
  { x: A + 0.049, y: 0.078, z: 0.047, ry: 0.8, rx: -0.16, rz: -0.12 },
];
export function ponerManos(E) {
  E.manos = [mano(-1), mano(1)];
  E.manos.forEach((m, i) => {
    const r = REPOSO[i]; m.position.set(r.x, TABLA_Y + r.y, EMP_Z + r.z); m.rotation.set(r.rx, r.ry, r.rz);
    m.userData.gesto = 0; m.userData.hacia = new THREE.Vector3();
    const sb = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.12), new THREE.MeshBasicMaterial({ map: texSombra(), transparent: true, depthWrite: false, opacity: 0.8 }));
    sb.rotation.x = -Math.PI / 2; sb.position.set(r.x * 1.05, TABLA_Y + 0.003, EMP_Z + 0.03); E.scene.add(sb);
    E.scene.add(m);
  });
}
// Las manos como en el video de referencia: las dos juntas sobre el borde, una a cada lado del pliegue,
// el pulgar arriba y los dedos por encima del borde, apretando. E.pinza la maneja:
//   { u: dónde están sobre el borde (en pliegues, puede ser fraccionario), w: 0 = en reposo en las puntas, 1 = pellizcando,
//     abre: cuánto se separan del pliegue (0 = juntas, 1 = agarrando las dos puntas) }
function poseBorde(E, u, i, abre) {
  if (E.poseBorde) return E.poseBorde(E, u, i, abre);   // la carga con la empanada parada trae su propia pose (carga_escena.js)
  const N = E.pliegues.length || 10, r = REPOSO[i], ld = i === 0 ? -1 : 1, o = E.emp.position, es = Math.abs(E.emp.scale.x);
  // la mano del otro lado no cruza más allá del medio: sostiene el borde cerca del centro (con E.juntas van las dos al mismo pliegue)
  const uu = E.juntas ? u : i === 0 ? Math.min(u, N / 2 + 0.6) : Math.max(u, N / 2 - 1.6);
  const L = { ...lugarPliegue(Math.max(0, Math.min(N - 1, uu)), N) };
  if (E.espejo) L.z = -L.z;   // la carga con guantes da vuelta la empanada: el borde curvo mira a la cámara
  let tx = A * Math.sin(L.t), tz = (E.espejo ? -1 : 1) * B * Math.cos(L.t); const lt = Math.hypot(tx, tz); tx /= lt; tz /= lt;   // a lo largo del borde
  // entran desde las esquinas de abajo (como en reposo) y llegan con la punta de los dedos al pliegue, una de cada lado
  // cada mano viene de su esquina (abajo a su lado): los dedos apuntan de la esquina al pliegue
  const sep = (i === 0 ? E.pinza?.sepI : E.pinza?.sepD) ?? E.pinza?.sep ?? 0.016;   // cuánto se separa cada mano del pliegue, a lo largo del borde
  const qx = L.x * es + tx * ld * sep, qz = L.z * es + tz * ld * sep;
  const ex = E.pinza?.ex ?? 0.42, ez = E.pinza?.ez ?? 0.5;   // la carga las trae de abajo; el minijuego, más de los costados
  let dx = qx - ld * ex, dz = qz - ez; const ln = Math.hypot(dx, dz); dx /= ln; dz /= ln;
  const ry = Math.atan2(-dx, -dz), llega = 0.072;
  const px = o.x + qx - dx * llega, pz = o.z + qz - dz * llega;
  // abre = 1: agarran las dos puntas, como en reposo pero siguiendo a la empanada (para levantarla)
  return { x: mezcla(px, o.x + r.x * es, abre), y: o.y + mezcla(E.pinza?.alto ?? 0.088, r.y, abre), z: mezcla(pz, o.z + r.z * es, abre),
    ry: mezcla(ry, r.ry, abre), rx: mezcla(0.06, r.rx, abre), rz: r.rz };
}
const mezcla = (a, b, w) => a + (b - a) * w;
// un paso de animación de las manos: respiran apenas y aprietan el último pliegue (gesto va de 1 a 0)
export function animarManos(E, t, dt) {
  const P = E.pinza;
  E.manos.forEach((m, i) => {
    const u = m.userData, r = REPOSO[i];
    u.gesto = Math.max(0, u.gesto - dt * 3.2);
    const g = Math.sin(Math.min(1, u.gesto) * Math.PI);
    const resp = Math.sin(t * 1.4 + i * 2) * 0.0025;
    if (P && P.w > 0.001) {
      const q = poseBorde(E, P.u, i, P.abre || 0), w = P.w, ld = i === 0 ? -1 : 1;
      const rest = { x: r.x + u.hacia.x * g * 0.03, y: TABLA_Y + r.y, z: EMP_Z + r.z + u.hacia.z * g * 0.03 };
      // al apretar: bajan un poco y se juntan hacia el pliegue
      m.position.set(mezcla(rest.x, q.x - ld * g * 0.008, w), mezcla(rest.y, q.y - g * 0.007, w) + resp + (P.alza || 0), mezcla(rest.z, q.z, w));
      m.rotation.set(mezcla(r.rx, q.rx, w) - g * 0.1, mezcla(r.ry, q.ry, w), mezcla(r.rz, q.rz, w));
      if (P.suelta) { m.position.y -= P.suelta * 0.12; m.position.z += P.suelta * 0.3; }
    } else {
      m.position.set(r.x + u.hacia.x * g * 0.03, TABLA_Y + r.y + resp - g * 0.008, EMP_Z + r.z + u.hacia.z * g * 0.03);
      m.rotation.set(r.rx - g * 0.08, r.ry - u.lado * g * 0.12, r.rz);
    }
    if (u.animar) { u.animar(g); return; }   // el guante de lobo (guante_lobo.js) mueve sus propios huesos
    u.dedos.forEach((d, k) => { d.base.rotation.x = d.b0 - g * (0.35 + k * 0.05); d.art.rotation.x = d.a0 - g * 0.45; });
    u.pArt.rotation.y = (-0.35 - g * 0.5) * u.lado;
    u.pulgar.rotation.z = (0.6 - g * 0.3) * u.lado;
  });
}
// primera persona, un poco desde arriba: la empanada entera en el centro, las dos manos, la tabla y algo de la cocina.
// En pantallas más angostas que 16:9 se abre el ángulo para que entre lo mismo de costado.
export function encuadrar(E, aspect) {
  const base = 46, ref = 16 / 9;
  E.camera.fov = aspect < ref ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref / aspect)) : base;
  E.camera.aspect = aspect;
  E.camera.position.set(0, 0.5, 0.38); E.camera.lookAt(0, 0.05, -0.13);
  E.camera.updateProjectionMatrix();
}
// la cuenta del dedo, igual que antes pero sobre la media elipse: radio normalizado contra la línea del repulgue
export function tramoDelDedo(x, z, N) {
  const u = x / A, v = -z / B;
  if (v < -0.15) return null;                      // del lado del doblez no cuenta
  const s = Math.hypot(u, v);
  if (s < 0.45 || s > 1.75) return null;           // muy lejos del borde
  const t = Math.atan2(Math.max(0, v), u);
  return { lado: s > S_PL ? 1 : -1, tramo: Math.min(N - 1, Math.max(0, Math.floor(((Math.PI - t) / Math.PI) * N))) };
}
export const PLANO_DEDO = TABLA_Y + ALA;

// ---------- el minijuego ----------
let E = null, R3 = null, gen = 0, estilo = false;
const CSS = `
  #rep2.r3d { left: 0; right: 0; top: 0; bottom: 0; border: 0; padding: 0; }
  #rep2.r3d .lienzo { position: absolute; inset: 0; touch-action: none; }
  #rep2.r3d .lienzo canvas { touch-action: none; }
  #rep2.r3d .vin { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 50%, transparent 58%, rgba(0,0,0,.5)); }
  #rep2.r3d .prog { position: absolute; left: 50%; top: 3%; transform: translateX(-50%); display: flex; align-items: center; gap: .45em; padding: .08em .55em .12em;
    color: #2b1a10; background: linear-gradient(180deg, #e4d5b0, #cdb98c); border: 2px solid #6a4a2c; border-radius: 4px 3px 5px 3px;
    box-shadow: 0 0 0 2px #120a06, inset 0 0 0 1px #f3e8cc; font-size: .8em; letter-spacing: .1em; pointer-events: none; white-space: nowrap; }
  #rep2.r3d .prog .marcas { display: flex; gap: .12em; }
  #rep2.r3d .prog .marcas i { display: block; width: .42em; height: .62em; background: #b9a47a; border: 1px solid #6a4a2c; border-radius: 50% 50% 2px 2px; transform: rotate(-14deg); }
  #rep2.r3d .prog .marcas i:nth-child(even) { transform: rotate(14deg); }
  #rep2.r3d .prog .marcas i.si { background: #d9a53a; border-color: #5a3410; }
  #rep2.r3d .ayuda { position: absolute; left: 0; right: 0; bottom: 4%; text-align: center; font-size: .78em; color: #efe4cc; letter-spacing: .05em;
    text-shadow: 0 1px 0 #000, 0 0 .4em #000; pointer-events: none; }
  body:has(#rep2.r3d[style*="block"]) #hud { z-index: 5; }
  #rep2.r3d .atras { position: absolute; left: 1.5%; bottom: 3%; font-size: 1em; padding: .02em .5em; }`;

// motor: en la rama prueba-repulgue-lobo, juego.js pasa el de carga_escena.js (guantes de lobo, tu empanada, la misma mesa que la carga)
export function mostrarRepulgue3D(el, { N = 10, texturas = {}, onFin, motor = null }) {
  if (!estilo) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); estilo = true; }
  if (!E) {
    E = crearEscenaRepulgue(texturas);
    ponerManos(E);
    // el pliegue que sigue: una chispita ámbar chica, pixelada
    const bt = texDatos(8, 8, (x, y) => { const c = x === 3 || x === 4, f = y === 3 || y === 4; return (c && y > 0 && y < 7) || (f && x > 0 && x < 7) ? [242, 197, 106, c && f ? 255 : 170] : [0, 0, 0, 0]; });
    E.brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, transparent: true, depthTest: false }));
    E.brillo.scale.setScalar(0.03); E.emp.add(E.brillo);
    if (motor) { E.brillo.scale.setScalar(0.012); E.scene.add(E.brillo); }
  }
  armarPliegues(E, N);
  if (motor) motor.preparar(E);
  else E.pinza = { u: 0, w: 0, f: 1, abre: 0, ex: 0.6, ez: 0.32 };
  let ganados = 0, hechos = 0;   // con el motor: pliegues que ganó el dedo y los que ya hicieron las manos
  el.className = 'r3d';
  el.innerHTML = `<div class="lienzo"></div><div class="vin"></div><div class="prog">REPULGUE <span class="n">0/${N}</span><span class="marcas">${'<i></i>'.repeat(N)}</span></div>`
    + `<div class="ayuda">Pasá el dedo en zigzag por el borde</div><button class="atras" aria-label="Volver">←</button>`;
  el.querySelector('.atras').onclick = () => document.getElementById('volverEst')?.click();   // el mismo ← de la mesada
  el.style.display = 'block';
  const lienzo = el.querySelector('.lienzo');
  if (!R3) R3 = createRenderer(lienzo); else { R3.setContainer?.(lienzo); lienzo.appendChild(R3.renderer.domElement); }
  const cv = R3.renderer.domElement;
  const marcas = [...el.querySelectorAll('.prog .marcas i')], nTxt = el.querySelector('.prog .n');
  const done = new Set();
  const cuenta = () => (motor ? hechos : done.size);
  const pintar = () => { nTxt.textContent = `${cuenta()}/${N}`; marcas.forEach((m, i) => m.classList.toggle('si', i < cuenta())); };
  pintar();

  let terminado = false;
  const marca = (i) => {
    if (motor) {   // cada cruce del borde es un pliegue más; el dedo puede ir apenas adelantado a las manos
      if (terminado || ganados >= hechos + 2) return;
      if (motor.marcar && !motor.marcar(E, i)) return;   // rama prueba-repulgue-acostada: se repulguea el tramo que cruzaste
      ganados++; navigator.vibrate?.(8);
      if (ganados >= N - 1) { ganados = N; terminado = true; }   // como antes: el último se cierra solo
      return;
    }
    if (terminado || done.has(i)) return;
    done.add(i); const p = E.pliegues[i]; p.userData.hecho = true; p.userData.t = 0;
    // las dos manos van juntas al pliegue, lo pellizcan y vuelven a las puntas (para no quedarse tapando el borde)
    E.pinza.u = i; E.pinza.f = E.pinza.f > 0.2 && E.pinza.f < 0.75 ? 0.29 : 0;
    E.manos.forEach((m) => { m.userData.gesto = 0; m.userData.hacia.set(0, 0, 0); });
    navigator.vibrate?.(8);
    pintar();
    if (done.size >= N - 1) {   // como antes: con todos menos uno alcanza; el último se cierra solo
      terminado = true;
      for (let k = 0; k < N; k++) if (!done.has(k)) { done.add(k); E.pliegues[k].userData.hecho = true; }
      pintar();
      setTimeout(() => onFin?.(), 450);
    }
  };

  // dedo → punto a la altura del borde → en qué tramo del borde curvo y de qué lado de la línea del repulgue
  const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLANO_DEDO), v2 = new THREE.Vector2(), p3 = new THREE.Vector3();
  let lado = null, down = false;
  const mover = (e) => {
    const r = cv.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    if (motor && !motor.listo(E)) return;
    if (motor) plano.constant = -motor.pliegue(E, 0).c.y;
    ray.setFromCamera(v2, E.camera); if (!ray.ray.intersectPlane(plano, p3)) return;
    const q = motor ? motor.tramo(E, p3) : tramoDelDedo(p3.x - E.emp.position.x, p3.z - E.emp.position.z, N);
    if (!q) { lado = null; return; }
    if (lado !== null && q.lado !== lado) marca(q.tramo);
    lado = q.lado;
  };
  cv.onpointerdown = (e) => { down = true; cv.setPointerCapture?.(e.pointerId); lado = null; mover(e); };
  cv.onpointermove = (e) => { if (down) mover(e); };
  cv.onpointerup = cv.onpointercancel = () => { down = false; lado = null; };

  // bucle propio mientras el minijuego está a la vista
  const t0 = performance.now(), mio = ++gen; let ultimo = t0;
  const paso = (ahora) => {
    if (mio !== gen) return;   // ya arrancó otro repulgue
    if (el.style.display === 'none') { el.classList.remove('r3d'); cv.onpointerdown = cv.onpointermove = cv.onpointerup = null; return; }
    const dt = Math.min(0.05, (ahora - ultimo) / 1000), t = (ahora - t0) / 1000; ultimo = ahora;
    if (motor) {
      const h = motor.paso(E, ganados, t, dt);
      if (h !== hechos) { hechos = h; pintar(); }
      const k = Math.min(N - 1, Math.max(hechos, ganados));
      E.brillo.visible = motor.listo(E) && ganados < N && E.fin < 0;
      if (E.brillo.visible) { const { c, n } = motor.pliegue(E, k); E.brillo.position.copy(c).addScaledVector(n, 0.016); E.brillo.position.y += 0.012; E.brillo.material.opacity = Math.sin(t * 5) > 0 ? 0.9 : 0.45; }
      if (E.fin >= motor.FIN && !E.avisado) { E.avisado = true; onFin?.(); }
      motor.encuadrar(E, R3.resize());
      sombrasRepulgue(E, R3.renderer); R3.renderer.render(E.scene, E.camera);
      requestAnimationFrame(paso);
      return;
    }
    animarPliegues(E, dt);
    const sig = E.pliegues.find((p) => !p.userData.hecho);
    E.brillo.visible = !!sig;
    if (sig) { const u = sig.userData; E.brillo.position.set(u.x + u.nx * 0.045, 0.05, u.z + u.nz * 0.045); E.brillo.material.opacity = Math.sin(t * 5) > 0 ? 0.9 : 0.45; }
    // el pellizco dura poco más de medio segundo: van (0 a 0.25), aprietan, vuelven (0.7 a 1)
    const P = E.pinza; if (P.f < 1) {
      const f0 = P.f; P.f = Math.min(1, P.f + dt / 0.6);
      P.w = P.f < 0.25 ? P.f / 0.25 : P.f > 0.7 ? 1 - (P.f - 0.7) / 0.3 : 1; P.w = P.w * P.w * (3 - 2 * P.w);
      if (f0 < 0.3 && P.f >= 0.3) E.manos.forEach((m) => { m.userData.gesto = 1; });
    } else P.w = 0;
    animarManos(E, t, dt);
    encuadrar(E, R3.resize());
    sombrasRepulgue(E, R3.renderer); R3.renderer.render(E.scene, E.camera);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
