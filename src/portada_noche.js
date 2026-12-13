// Pantalla "NOCHE 1": la cocina del local de noche, de fondo, con el título encima.
// Todo con geometría simple y texturas chicas, a 240 px de alto como el resto del juego.
// Rama prueba-portada-noche1: se prende con PORTADA_NOCHE en intro.html.
import * as THREE from 'three';
import { ps1Material } from './ps1.js';

const M = (o) => ps1Material(o);
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function texDatos(w, h, f, rx = 1, ry = 1) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x, y, w, h).map((v) => Math.max(0, Math.min(255, Math.round(v)))), (y * w + x) * 4);
  const t = new THREE.DataTexture(d, w, h); t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true;
  return t;
}
// acepta una URL (data:) o una textura ya hecha
function texDe(src, rx, ry) {
  if (!src) return null;
  const t = src.isTexture ? src.clone() : new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true;
  return t;
}
const caja = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

export function crearPortada({ madera = null, azulejos = null } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050406');
  scene.fog = new THREE.Fog('#070508', 3.2, 7.5);
  const camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 20);
  camera.position.set(0, 1.3, 1.6); camera.lookAt(0, 1.32, -3);

  // luz: casi todo a oscuras, la lámpara del centro y el horno encendido a la derecha
  scene.add(new THREE.HemisphereLight('#3a4258', '#0b0806', 0.55));   // el azul de la noche que entra por la ventana
  const lampara = new THREE.PointLight('#ffc27a', 5.5, 5.5, 1.7); lampara.position.set(0, 2.38, -1.7); scene.add(lampara);
  const fuego = new THREE.PointLight('#ff7a2a', 3.2, 3.4, 1.8); fuego.position.set(2.15, 0.95, -1.95); scene.add(fuego);
  const luna = new THREE.PointLight('#6f86b8', 1.1, 3.2, 2); luna.position.set(-2.6, 1.7, -2.1); scene.add(luna);

  // piso de baldosas en damero, gastado
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), M({
    map: texDatos(32, 32, (x, y) => {
      const c = ((x >> 3) + (y >> 3)) % 2 ? [74, 58, 44] : [28, 22, 18], r = hash(x * 31 + y * 7) * 14 - 7;
      return [c[0] + r, c[1] + r, c[2] + r, 255];
    }, 9, 8),
  }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0, -1.5); scene.add(piso);

  // pared del fondo: azulejos abajo, revoque oscuro arriba; paredes laterales y techo con vigas
  const revoque = M({ color: '#3d3128', map: texDatos(16, 16, (x, y) => { const r = 90 + hash(x + y * 17) * 30; return [r, r * 0.86, r * 0.72, 255]; }, 6, 3) });
  const azul = M({ color: '#a8926e', map: texDe(azulejos, 6, 1.6) });
  scene.add(caja(9, 1.3, 0.05, azul, 0, 0.65, -3.5));
  scene.add(caja(9, 2.4, 0.05, revoque, 0, 2.5, -3.52));
  scene.add(caja(9, 0.06, 0.08, M({ color: '#2a1d14', map: texDe(madera, 6, 0.2) }), 0, 1.32, -3.46));   // guarda de madera
  for (const lado of [-1, 1]) {
    const pl = caja(0.05, 3.7, 6, revoque, 3.4 * lado, 1.85, -1); scene.add(pl);
    const pa = caja(0.04, 1.3, 6, azul, 3.37 * lado, 0.65, -1); scene.add(pa);
  }
  const madOsc = M({ color: '#2c1f16', map: texDe(madera, 2, 0.3) });
  scene.add(caja(9, 0.08, 6, M({ color: '#1a120d' }), 0, 3.6, -1));
  for (const z of [-3.1, -1.9, -0.7]) scene.add(caja(8, 0.16, 0.2, madOsc, 0, 3.45, z));
  for (const x of [-2.5, 2.5]) scene.add(caja(0.18, 3.5, 0.18, madOsc, x, 1.75, -3.35));   // pilares

  // ventana a la izquierda: noche azul, con marco de madera
  const vent = new THREE.Group(); vent.position.set(-2.55, 1.75, -3.44); scene.add(vent);
  vent.add(new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.85), new THREE.MeshBasicMaterial({
    map: texDatos(32, 16, (x, y, w, h) => {
      const k = y / h, r = hash(x * 13 + y * 29) > 0.985 ? 60 : 0;
      return [14 + k * 16 + r, 20 + k * 22 + r, 40 + k * 34 + r, 255];
    }),
  })));
  const marco = M({ color: '#3a281c', map: texDe(madera, 1, 0.2) });
  vent.add(caja(1.18, 0.08, 0.08, marco, 0, 0.46, 0.02), caja(1.18, 0.08, 0.08, marco, 0, -0.46, 0.02),
           caja(0.08, 1, 0.08, marco, -0.56, 0, 0.02), caja(0.08, 1, 0.08, marco, 0.56, 0, 0.02),
           caja(0.04, 0.85, 0.05, marco, 0, 0, 0.03), caja(1.05, 0.04, 0.05, marco, 0, 0, 0.03));

  // mesada a la izquierda con platos apilados
  const mesada = M({ color: '#4a3424', map: texDe(madera, 2, 0.6) });
  scene.add(caja(1.6, 0.08, 0.8, mesada, -2.45, 0.92, -2.55));
  scene.add(caja(1.5, 0.86, 0.7, M({ color: '#2e2016', map: texDe(madera, 2, 1) }), -2.45, 0.45, -2.58));
  const loza = M({ color: '#9c9484' });
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.035, 10), loza); p.position.set(-2.1, 0.98 + i * 0.04, -2.5); scene.add(p); }
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.035, 10), loza); p.position.set(-2.7, 0.98 + i * 0.04, -2.6); scene.add(p); }
  scene.add(caja(1.4, 0.05, 0.3, mesada, -2.45, 2.55, -3.3));   // estante con frascos
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 7), M({ color: ['#6a5a3a', '#4a3a2a', '#7a6a4a', '#5a4630'][i] })); f.position.set(-3 + i * 0.32, 2.68, -3.3); scene.add(f); }

  // horno de barro a la derecha, con la boca encendida
  const horno = new THREE.Group(); horno.position.set(2.2, 0, -2.6); scene.add(horno);
  const ladrillo = M({ color: '#5a4436', map: texDatos(16, 16, (x, y) => {
    const fila = y >> 2, junta = (y & 3) === 0 || ((x + (fila % 2) * 4) & 7) === 0;
    const r = hash(x * 7 + y * 13) * 20; return junta ? [60, 52, 46, 255] : [150 + r, 110 + r, 86 + r, 255];
  }, 3, 2) });
  horno.add(caja(1.5, 0.9, 1.2, ladrillo, 0, 0.45, 0));
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: '#5a4032' }));
  cupula.scale.set(1, 0.75, 0.85); cupula.position.y = 0.9; horno.add(cupula);
  horno.add(caja(1.56, 0.1, 1.26, M({ color: '#3a2c24' }), 0, 0.92, 0));
  const boca = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.3), new THREE.MeshBasicMaterial({
    map: texDatos(16, 8, (x, y, w, h) => { const k = 1 - y / (h - 1), r = hash(x * 5 + y * 11) * 40; return [Math.min(255, 120 + k * 110 + r * 0.5), Math.min(255, 40 + k * 90 + r * 0.5), 14 + k * 20, 255]; }),
  }));
  boca.position.set(-0.02, 0.5, 0.61); horno.add(boca);
  horno.add(caja(0.74, 0.05, 0.06, M({ color: '#2a201a' }), -0.02, 0.68, 0.62), caja(0.74, 0.05, 0.06, M({ color: '#2a201a' }), -0.02, 0.33, 0.62));
  for (const y of [0.62, 0.42]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 6), M({ color: '#2a201a' })); p.rotation.x = Math.PI / 2; p.position.set(0.55, y, 0.62); horno.add(p); }
  // caño de la chimenea
  horno.add(caja(0.16, 1.7, 0.16, M({ color: '#2b2522' }), 0.35, 2.35, -0.3));

  // lámpara colgante en el centro, arriba del título
  const lamp = new THREE.Group(); lamp.position.set(0, 2.55, -1.7); scene.add(lamp);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), M({ color: '#141010' })); cable.position.y = 0.55; lamp.add(cable);
  const pantalla = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.24, 10, 1, true), M({ color: '#3a3430', side: THREE.DoubleSide }));
  pantalla.position.y = -0.04; lamp.add(pantalla);
  const foco = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffd9a0' })); foco.position.y = -0.14; lamp.add(foco);
  // halo de la lámpara: un disco suave que suma luz
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texDatos(32, 32, (x, y, w, h) => { const d = Math.hypot(x - w / 2 + 0.5, y - h / 2 + 0.5) / (w / 2); const a = Math.max(0, 1 - d) ** 3; return [255, 180, 110, Math.round(a * 80)]; }),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.set(1.5, 1.5, 1); halo.position.set(0, 2.38, -1.68); scene.add(halo);

  return { scene, camera, lampara, fuego, boca, halo };
}

// la cámara mira el centro; en pantallas más angostas abre el ángulo para que entren el horno y la ventana
export function encuadrarPortada(P, aspect) {
  const ref = 16 / 9, base = 52;
  P.camera.fov = aspect < ref ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref / aspect)) : base;
  P.camera.aspect = aspect; P.camera.updateProjectionMatrix();
}

// parpadeo leve: la lámpara respira, el fuego titila
export function animarPortada(P, t) {
  const tit = Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1) * 0.3 + Math.sin(t * 2.1) * 0.2;
  P.fuego.intensity = 3.2 + tit * 0.6;
  P.boca.material.color.setScalar(0.92 + tit * 0.08);
  const corte = (t % 9) > 8.6 && (t % 9) < 8.7 ? 0.55 : 1;   // de vez en cuando la lámpara titubea
  P.lampara.intensity = (5.5 + Math.sin(t * 1.3) * 0.2) * corte;
  P.halo.material.opacity = corte;
}

// monta el fondo en el contenedor y lo anima mientras se vea
export function mostrarPortada(el, { createRenderer, texturas = {} }) {
  const P = crearPortada(texturas);
  const { renderer, resize } = createRenderer(el);
  let vivo = true;
  const paso = (ms) => {
    if (!vivo) return;
    if (!el.isConnected || getComputedStyle(el.parentElement).display === 'none') { requestAnimationFrame(paso); return; }
    encuadrarPortada(P, resize());
    animarPortada(P, ms / 1000);
    renderer.render(P.scene, P.camera);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return { parar() { vivo = false; renderer.dispose(); } };
}
