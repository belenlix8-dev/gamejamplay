// Minijuego del repulgue en 3D (rama prueba-repulgue-3d): la empanada apoyada en la tabla enharinada,
// las manos del protagonista sosteniendo las puntas y un pliegue nuevo por cada pasada del dedo en zigzag.
// Misma mecánica que el recuadro de antes: cruzar el borde de adentro hacia afuera (o al revés) en cada tramo de la curva.
import * as THREE from 'three';
import { ps1Material, createRenderer } from './ps1.js';

const M = (o) => ps1Material(o);
const R = 0.34;            // radio de la empanada (hasta el borde de afuera)
const RB = R * 0.84;       // donde termina la panza y empieza el borde chato
const RR = (R + RB) / 2;   // mitad del borde: ahí van los pliegues y ahí se cruza con el dedo
const TABLA_Y = 0.06;      // arriba de la tabla
const EMP_Z = 0.16;        // el lado recto de la empanada (mira a la cámara)

// ---------- piezas ----------
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

// media luna con panza: grilla polar (ángulo × radio); el lado recto queda pegado a la tabla, como cerrado
function geoEmpanada() {
  const NA = 36, NP = 9, pos = [], col = [], idx = [];
  const base = new THREE.Color('#ead4a2');
  const h = (p, a) => { const s = p * Math.sin(a); const f = Math.min(1, s / 0.07); return 0.11 * Math.pow(Math.max(0, 1 - (p / RB) ** 2), 0.55) * f * f * (3 - 2 * f); };
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI;
    for (let j = 0; j <= NP; j++) {
      const p = (j / NP) * RB;
      pos.push(Math.cos(a) * p, 0.012 + h(p, a), -Math.sin(a) * p);
      const k = 0.92 + hash(i * 31 + j) * 0.1 + (j > NP - 2 ? -0.06 : 0);
      col.push(base.r * k, base.g * k, base.b * k);
    }
  }
  const W = NP + 1;
  for (let i = 0; i < NA; i++) for (let j = 0; j < NP; j++) {
    const a = i * W + j, b = a + W;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // borde chato (de RB a R), un poco más oscuro
  const o = pos.length / 3, borde = new THREE.Color('#dcc18c');
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI;
    for (const p of [RB, R]) { pos.push(Math.cos(a) * p, 0.012, -Math.sin(a) * p); const k = 0.95 + hash(i * 7 + p) * 0.08; col.push(borde.r * k, borde.g * k, borde.b * k); }
  }
  for (let i = 0; i < NA; i++) { const a = o + i * 2, b = a + 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  // canto del borde (para que tenga espesor visto de costado)
  const c0 = pos.length / 3, canto = new THREE.Color('#c4a474');
  for (let i = 0; i <= NA; i++) { const a = (i / NA) * Math.PI; for (const y of [0.012, 0]) { pos.push(Math.cos(a) * R, y, -Math.sin(a) * R); col.push(canto.r, canto.g, canto.b); } }
  for (let i = 0; i < NA; i++) { const a = c0 + i * 2, b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// un pliegue del repulgue: un rombo de masa doblado, acostado sobre el borde
const geoPliegue = (() => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.062, 0.048, 0.05); return g; })();

// mano low-poly (piel humana del protagonista: lo que delata al disfraz) con la manga
export function mano(lado) {
  const g = new THREE.Group(), piel = M({ color: '#c98a5e' }), pielO = M({ color: '#a86c46' }), manga = M({ color: '#4c4644' });
  const antebrazo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.42, 6), manga);
  antebrazo.rotation.x = Math.PI / 2; antebrazo.position.set(0, 0.02, 0.27); g.add(antebrazo);
  const muneca = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.08, 6), piel);
  muneca.rotation.x = Math.PI / 2; muneca.position.set(0, 0.02, 0.07); g.add(muneca);
  const palma = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.034, 0.1), piel); palma.position.set(0, 0.02, -0.02); g.add(palma);
  const dedos = [];
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Group(); d.position.set(-0.036 + i * 0.024, 0.018, -0.07); g.add(d);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.07 - Math.abs(i - 1.5) * 0.008), i % 2 ? piel : pielO);
    f.position.z = -0.032; d.add(f); d.rotation.x = 0.55; dedos.push(d);
  }
  const pulgar = new THREE.Group(); pulgar.position.set(0.055 * lado, 0.006, -0.01); g.add(pulgar);
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.06), piel); t.position.z = -0.028; pulgar.add(t);
  pulgar.rotation.set(0.25, 0.7 * lado, 0);
  g.userData = { dedos, pulgar };
  return g;
}

function texDesdeURL(url, rx, ry) {
  const t = new THREE.TextureLoader().load(url);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  return t;
}
function texCanvas(w, h, dibujar) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); dibujar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- la escena (se arma una sola vez) ----------
export function crearEscenaRepulgue({ madera = null, azulejos = null } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120c08');
  scene.fog = new THREE.Fog('#120c08', 2.2, 4.2);
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 10);
  camera.position.set(0, 0.8, 0.92); camera.lookAt(0, 0.08, -0.14);
  scene.add(new THREE.HemisphereLight('#ffe2b0', '#2a1a10', 1.1));
  const luz = new THREE.PointLight('#ffc888', 5.5, 6, 2); luz.position.set(0.15, 1.25, 0.35); scene.add(luz);
  const luzFondo = new THREE.PointLight('#ff9a50', 1.6, 4, 2); luzFondo.position.set(-0.9, 0.9, -1.1); scene.add(luzFondo);

  // mesada y tabla enharinada
  const mesada = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 1.7), M({ color: '#3a281c', map: madera ? texDesdeURL(madera, 4, 2) : null }));
  mesada.position.set(0, -0.05, -0.1); scene.add(mesada);
  const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.05), M({ color: '#8a6440', map: madera ? texDesdeURL(madera, 1.5, 1) : null }));
  tabla.position.set(0, 0.03, 0.08); scene.add(tabla);
  const harinaTex = texCanvas(96, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = (i) => hash(i + 5);
    for (let i = 0; i < 260; i++) { const x = r(i) * w, y = r(i + 999) * h, cx = w / 2, cy = h / 2; const d = Math.hypot((x - cx) / w, (y - cy) / h); if (d < 0.18) continue; g.fillStyle = `rgba(240,232,216,${0.15 + r(i + 77) * 0.35})`; g.fillRect(x | 0, y | 0, 1 + (r(i + 3) * 3 | 0), 1 + (r(i + 4) * 2 | 0)); }
  });
  if (harinaTex) {
    const harina = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.95), new THREE.MeshBasicMaterial({ map: harinaTex, transparent: true, depthWrite: false }));
    harina.rotation.x = -Math.PI / 2; harina.position.set(0, TABLA_Y + 0.001, 0.08); scene.add(harina);
  }

  // bowl de harina (izquierda, atrás) y la pared de azulejos con cucharones y espátula colgados
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.16, 8, 1, true), M({ color: '#4a4846', side: THREE.DoubleSide }));
  bowl.position.set(-1.0, 0.08, -0.3); scene.add(bowl);
  const harinaBowl = new THREE.Mesh(new THREE.CircleGeometry(0.24, 8), M({ color: '#e8e0d0' }));
  harinaBowl.rotation.x = -Math.PI / 2; harinaBowl.position.set(-1.0, 0.13, -0.3); scene.add(harinaBowl);
  const pared = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.6), M({ color: '#c8b48c', map: azulejos ? texDesdeURL(azulejos, 6, 2.4) : null }));
  pared.position.set(0, 0.8, -0.95); scene.add(pared);
  const hierro = M({ color: '#2a2420' });
  [[-0.35, 'cucharon'], [0.05, 'cucharon'], [0.42, 'espatula']].forEach(([x, tipo]) => {
    const mango = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.36, 0.02), hierro); mango.position.set(x, 0.66, -0.91); scene.add(mango);
    if (tipo === 'cucharon') { const c = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), hierro); c.scale.z = 0.4; c.position.set(x, 0.4, -0.9); scene.add(c); }
    else { const e = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.17, 0.015), hierro); e.position.set(x, 0.39, -0.91); scene.add(e); }
  });
  const estante = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.3), M({ color: '#3a2618' })); estante.position.set(1.15, 0.3, -0.8); scene.add(estante);
  const frasco = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.26, 8), M({ color: '#7a4a2a' })); frasco.position.set(1.1, 0.45, -0.8); scene.add(frasco);

  // la empanada
  const emp = new THREE.Group(); emp.position.set(0, TABLA_Y, EMP_Z); scene.add(emp);
  emp.add(new THREE.Mesh(geoEmpanada(), M({ vertexColors: true })));
  const matPliegue = M({ color: '#e2c896' });
  const pliegues = [];
  return { scene, camera, emp, matPliegue, pliegues, manos: null, brillo: null };
}

// pliegues: uno por tramo de la curva, de izquierda a derecha
export function armarPliegues(E, N) {
  for (const p of E.pliegues) E.emp.remove(p);
  E.pliegues.length = 0;
  for (let i = 0; i < N; i++) {
    const a = Math.PI - ((i + 0.5) / N) * Math.PI;
    const p = new THREE.Mesh(geoPliegue, E.matPliegue);
    p.position.set(Math.cos(a) * RR, 0.03, -Math.sin(a) * RR);
    p.rotation.set(0, a + Math.PI / 2, 0); p.rotateX(0.55);   // a lo largo del borde, inclinado como un doblez
    p.scale.setScalar(0.001); p.userData = { a, hecho: false, t: 0 };
    E.emp.add(p); E.pliegues.push(p);
  }
}

// ---------- el minijuego ----------
let E = null, R3 = null, gen = 0, estilo = false;
const CSS = `
  #rep2.r3d { left: 0; right: 0; top: 0; bottom: 0; border: 0; padding: 0; }
  #rep2.r3d .lienzo { position: absolute; inset: 0; touch-action: none; }
  #rep2.r3d .lienzo canvas { touch-action: none; }
  #rep2.r3d .vin { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(0,0,0,.55)); }
  #rep2.r3d .panel { position: absolute; left: 50%; bottom: 10%; transform: translateX(-50%); padding: .2em .9em .3em; background: #d8c8a2; color: #2a1c12;
    border: 2px solid #6a5236; border-radius: 4px; box-shadow: 0 0 0 2px #2a1c12, 0 .3em 1em rgba(0,0,0,.5); font-size: clamp(13px, 3.4vmin, 26px); letter-spacing: .08em; pointer-events: none; white-space: nowrap; }
  #rep2.r3d .iconos { display: flex; gap: .18em; justify-content: center; margin-top: .1em; }
  #rep2.r3d .iconos svg { width: 1.15em; height: .75em; }
  body:has(#rep2.r3d[style*="block"]) #hud { z-index: 5; }
  #rep2.r3d .atras { position: absolute; left: 1.5%; bottom: 3.5%; font: inherit; font-size: clamp(14px, 3.6vmin, 28px); color: #e8dcc4; background: rgba(14,10,10,.8); border: 1px solid rgba(205,185,138,.6); border-radius: 4px; padding: .05em .6em; cursor: pointer; }
  #rep2.r3d .ayuda { position: absolute; left: 0; right: 0; bottom: 3.5%; text-align: center; font-size: clamp(12px, 3vmin, 22px); color: #e8dcc4; text-shadow: 0 1px 0 #000, 0 0 6px #000; pointer-events: none; }`;
const icono = (lleno) => `<svg viewBox="0 0 24 14"><path d="M2 12 A10 10 0 0 1 22 12 Z" fill="${lleno ? '#e0a83a' : 'none'}" stroke="${lleno ? '#7a4a14' : '#6a5236'}" stroke-width="1.6"/>${[5, 9, 13, 17].map((x) => `<path d="M${x} ${lleno ? 4.5 : 6} l1.5 2" stroke="${lleno ? '#7a4a14' : '#6a5236'}" stroke-width="1"/>`).join('')}</svg>`;

export function mostrarRepulgue3D(el, { N = 10, texturas = {}, onFin }) {
  if (!estilo) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); estilo = true; }
  if (!E) {
    E = crearEscenaRepulgue(texturas);
    E.manos = [mano(-1), mano(1)];
    // izquierda: sostiene la punta izquierda; derecha: la punta derecha (ninguna tapa la curva donde va el dedo)
    E.manos[0].position.set(-R - 0.02, TABLA_Y + 0.01, EMP_Z + 0.06); E.manos[0].rotation.y = -0.85;
    E.manos[1].position.set(R + 0.02, TABLA_Y + 0.01, EMP_Z + 0.06); E.manos[1].rotation.y = 0.85;
    E.manos.forEach((m) => E.scene.add(m));
    const bt = texCanvas(16, 16, (g) => { g.strokeStyle = '#ffc84a'; g.lineWidth = 2; [[8, 2, 8, 6], [2, 6, 5, 8], [14, 6, 11, 8]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }); g.fillStyle = '#ffe08a'; g.fillRect(7, 11, 3, 3); });
    E.brillo = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, transparent: true, blending: THREE.AdditiveBlending, depthTest: false }));
    E.brillo.scale.setScalar(0.075); E.emp.add(E.brillo);
  }
  armarPliegues(E, N);
  el.className = 'r3d';
  el.innerHTML = `<div class="lienzo"></div><div class="vin"></div><div class="panel">REPULGUE <span class="n">0</span>/${N}<div class="iconos"></div></div><div class="ayuda">Marcá el borde en zigzag</div><button class="atras" aria-label="Volver">←</button>`;
  el.querySelector('.atras').onclick = () => document.getElementById('volverEst')?.click();   // el mismo ← de la mesada
  el.style.display = 'block';
  const lienzo = el.querySelector('.lienzo');
  if (!R3) R3 = createRenderer(lienzo); else lienzo.appendChild(R3.renderer.domElement);
  const cv = R3.renderer.domElement;
  const iconos = el.querySelector('.iconos'), nTxt = el.querySelector('.n');
  const done = new Set();
  const pintarPanel = () => { nTxt.textContent = done.size; iconos.innerHTML = [...Array(N)].map((_, i) => icono(i < done.size)).join(''); };
  pintarPanel();

  let terminado = false;
  const marca = (i) => {
    if (terminado || done.has(i)) return;
    done.add(i); E.pliegues[i].userData.hecho = true; E.pliegues[i].userData.t = 0;
    E.manos[1].userData.pellizco = 1;   // la mano derecha acompaña cada pliegue con un pellizco
    navigator.vibrate?.(8);
    pintarPanel();
    if (done.size >= N - 1) {   // como antes: con todos menos uno alcanza; el último se cierra solo
      terminado = true;
      for (let k = 0; k < N; k++) if (!done.has(k)) { done.add(k); E.pliegues[k].userData.hecho = true; }
      pintarPanel();
      setTimeout(() => onFin?.(), 350);
    }
  };

  // dedo → punto de la tabla → en qué tramo del borde y de qué lado (adentro o afuera)
  const ray = new THREE.Raycaster(), plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TABLA_Y + 0.015)), v2 = new THREE.Vector2(), p3 = new THREE.Vector3();
  let lado = null, down = false;
  const mover = (e) => {
    const r = cv.getBoundingClientRect();
    v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, E.camera); if (!ray.ray.intersectPlane(plano, p3)) return;
    const x = p3.x - E.emp.position.x, z = -(p3.z - E.emp.position.z);
    if (z < -0.04) { lado = null; return; }
    const d = Math.hypot(x, z), s2 = d > RR ? 1 : -1;
    if (d > R + 0.16 || d < RB - 0.14) { lado = null; return; }   // muy lejos del borde: no cuenta
    if (lado !== null && s2 !== lado) { const a = Math.atan2(Math.max(0, z), x); marca(Math.min(N - 1, Math.max(0, Math.floor(((Math.PI - a) / Math.PI) * N)))); }
    lado = s2;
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
    for (const p of E.pliegues) {
      const u = p.userData; if (!u.hecho) continue;
      u.t = Math.min(1, u.t + dt * 5);
      const x = u.t - 1; p.scale.setScalar(Math.max(0.001, 1 + 2.7 * x * x * x + 1.7 * x * x));   // aparece con un saltito
    }
    const sig = E.pliegues.find((p) => !p.userData.hecho);
    E.brillo.visible = !!sig;
    if (sig) { const a = sig.userData.a; E.brillo.position.set(Math.cos(a) * (R + 0.035), 0.06, -Math.sin(a) * (R + 0.035)); E.brillo.material.opacity = 0.55 + 0.45 * Math.sin(t * 6); }
    const m = E.manos[1].userData; m.pellizco = Math.max(0, (m.pellizco || 0) - dt * 4);
    E.manos.forEach((mn, i) => {
      const resp = Math.sin(t * 1.6 + i) * 0.004, pz = i === 1 ? m.pellizco : 0;
      mn.position.y = TABLA_Y + 0.01 + resp;
      mn.userData.dedos.forEach((d) => (d.rotation.x = 0.55 + pz * 0.5));
      mn.userData.pulgar.rotation.y = (i ? 1 : -1) * (0.7 - pz * 0.4);
    });
    const aspect = R3.resize(); E.camera.aspect = aspect; E.camera.updateProjectionMatrix();
    R3.renderer.render(E.scene, E.camera);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
