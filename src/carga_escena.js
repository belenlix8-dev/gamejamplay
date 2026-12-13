// Pantalla de carga: las manos van haciendo el repulgue de una empanada mientras se cargan los modelos.
// Reusa la escena del minijuego (empanada, pliegues y manos de repulgue3d.js): cada décimo de la carga es un pliegue.
// Rama prueba-carga-repulgue: se prende con CARGA_ESCENA en juego.js.
// Rama prueba-repulgue-manos: las dos manos trabajan juntas sobre el borde (como el video de referencia) y al terminar
// levantan la empanada y la dejan en la asadera de la derecha, con "¡Listo!".
import * as THREE from 'three';
import { createRenderer } from './ps1.js';
import { ps1Material } from './ps1.js';
import { cargarGuante, guanteListo, manoLobo } from './guante_lobo.js';
import { cargarEmpanada, empanadaLista, crearEmpanadaTripo } from './empanada_tripo.js';
import { crearEscenaRepulgue, ponerManos, armarPliegues, ponerPliegues, animarPliegues, animarManos } from './repulgue3d.js';

const N = 10;
// Rama prueba-carga-guante: las manos son el guante de lobo del disfraz (guante_lobo.js). Con false vuelven las manos de antes.
export const GUANTE_LOBO = true;
// cambia las dos manos por guantes, en el mismo lugar y con el mismo gesto
export function ponerGuantes(E) {
  E.manos = E.manos.map((m, i) => {
    const n = manoLobo(i === 0 ? -1 : 1);
    n.position.copy(m.position); n.rotation.copy(m.rotation);
    n.userData.gesto = m.userData.gesto; n.userData.hacia = m.userData.hacia;
    E.scene.remove(m); E.scene.add(n); return n;
  });
  E.conGuantes = true;
  if (E.vertical) { acortarMangas(E); return; }   // con la empanada de Belén parada, la pose la arma poseVertical
  // la empanada se da vuelta (espejada en z, es simétrica): el borde curvo queda del lado de la cámara y se ve cada pliegue
  E.espejo = true; E.emp.scale.z = -Math.abs(E.emp.scale.z);
  // los guantes entran más de frente (desde la cámara), más bajos y un poco abiertos: el pliegue queda a la vista entre los dos índices
  Object.assign(E.pinza, { ex: 0.2, ez: 0.95, alto: 0.05, sep: 0.034 });
}
// Rama prueba-carga-guante: la empanada es la de Belén (Tripo, empanada_tripo.js), en primer plano, y el repulgue es la barra:
// arranca lisa y cada pliegue se dobla cuando las manos lo pellizcan. Con false vuelve la empanada hecha en código.
export const EMPANADA_TRIPO = true;
export function ponerEmpanadaTripo(E) {
  const T = crearEmpanadaTripo({ escala: 0.35 });
  E.emp.children.forEach((o) => { if (o.isMesh && !o.material.transparent) o.visible = false; });   // la masa y los pliegues de código no se ven
  E.emp.add(T.grupo); E.tripo = T;
  // parada y de frente: nada de espejar, y las manos van al borde de arriba con su propia pose
  E.vertical = true; E.espejo = false; E.emp.scale.z = Math.abs(E.emp.scale.z);
  E.poseBorde = poseVertical; E.pinza.sep = 0.032;
  if (E.conGuantes) acortarMangas(E);
  // en la asadera, la misma empanada terminada
  E.asadera.children.filter((o) => o.isGroup).forEach((o) => E.asadera.remove(o));
  const lista = T.terminada(); T.poner(10, 10); lista.children[0].geometry.copy(T.grupo.children[0].geometry); T.poner(0, 10);
  lista.position.set(0, 0.012, -0.03); lista.scale.setScalar(0.92); E.asadera.add(lista);
}

// la escena y la cámara: la empanada abajo al centro, y arriba queda lugar para el cartel
export function crearCarga(texturas = {}) {
  const E = crearEscenaRepulgue(texturas);
  ponerManos(E); armarPliegues(E, N);
  const M = (o) => ps1Material(o);
  // a la derecha, la asadera con dos empanadas ya repulgadas (copias de la nuestra, terminada)
  ponerPliegues(E, N);
  const asadera = new THREE.Group(); asadera.position.set(0.66, 0, -0.1); E.scene.add(asadera);
  const lata = M({ color: '#3e3a36' }), lataOsc = M({ color: '#25221f' });
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.46), lataOsc); fondo.position.y = 0.006; asadera.add(fondo);
  [[0, -0.23, 0.5, 0.012], [0, 0.23, 0.5, 0.012], [-0.25, 0, 0.012, 0.46], [0.25, 0, 0.012, 0.46]].forEach(([x, z, w, d]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), lata); b.position.set(x, 0.015, z); asadera.add(b);
  });
  for (const x of [0]) { const c = E.emp.clone(true); c.position.set(x, 0.012, -0.03); c.scale.setScalar(0.92); asadera.add(c); }
  ponerPliegues(E, 0);
  // a la izquierda, el bol del relleno; atrás a la derecha, la pila de tapas
  const bol = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0], [0.09, 0.005], [0.13, 0.05], [0.14, 0.09], [0.13, 0.092]].map(([x, y]) => new THREE.Vector2(x, y)), 8), M({ color: '#5a4a3c' }));
  bol.position.set(-0.62, 0, -0.22); E.scene.add(bol);
  const relleno = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.01, 8), M({ color: '#4a2618' })); relleno.position.set(-0.62, 0.08, -0.22); E.scene.add(relleno);
  const tapa = M({ color: '#d9bf8f' }), tapaBorde = M({ color: '#c4a675' });
  for (let k = 0; k < 4; k++) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.008, 9), k % 2 ? tapaBorde : tapa);
    d.position.set(0.32 + (k % 2) * 0.004, TABLA_Y_CARGA + 0.004 + k * 0.008, -0.27); E.scene.add(d);
  }
  E.asadera = asadera;
  E.pinza = { u: 0, w: 1, abre: 0, alza: 0, suelta: 0 };
  E.hechos = 0; E.prog = 0; E.fin = -1; E.mira = 0; E.repP = 0;
  return E;
}
const TABLA_Y_CARGA = 0.06;
export function encuadrarCarga(E, aspect) {
  const base = 44, ref = 16 / 9;
  E.camera.fov = aspect < ref ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref / aspect)) : base;
  E.camera.aspect = aspect;
  if (E.vertical) { E.camera.position.set(E.mira || 0, 0.52, 0.5); E.camera.lookAt(E.mira || 0, 0.17, 0.0); }   // la empanada parada en primer plano, de frente
  else if (E.conGuantes) { E.camera.position.set(E.mira || 0, 0.86, 0.62); E.camera.lookAt(E.mira || 0, 0.02, -0.1); }   // más lejos: la empanada más chica y las manos enteras
  else { E.camera.position.set(E.mira || 0, 0.8, 0.46); E.camera.lookAt(E.mira || 0, 0.02, -0.3); }
  E.camera.updateProjectionMatrix();
}
// un paso: el progreso mostrado alcanza al real de a poco, y cada pliegue nuevo lo aprieta la mano de su lado
const suave = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function pasoCarga(E, objetivo, t, dt) {
  E.prog += (objetivo - E.prog) * Math.min(1, dt * 3);
  if (objetivo >= 1 && 1 - E.prog < 0.02) E.prog = 1;
  const n = Math.min(N, Math.floor(E.prog * N + 1e-6));
  if (!E.conGuantes) while (E.hechos < n) {
    const p = E.pliegues[E.hechos++]; p.userData.hecho = true; p.userData.t = 0;
    E.manos.forEach((m) => { m.userData.gesto = 1; m.userData.hacia.set(0, 0, 0); });   // las dos aprietan juntas
  }
  const P = E.pinza;
  if (E.conGuantes && E.fin < 0) repulgar(E, n, dt);
  else if (E.fin < 0) {
    // las manos van recorriendo el borde, siempre sobre el pliegue que se está haciendo
    const destino = Math.min(N - 1, E.hechos === 0 ? 0 : E.hechos - 1 + Math.min(1, (E.prog * N - E.hechos + 1)) * 0.35);
    P.u += (destino - P.u) * Math.min(1, dt * 5);
    if (n >= N && E.pliegues[N - 1].userData.t >= 1) E.fin = 0;
  } else {
    // terminada: la agarran de las puntas, la levantan, la llevan a la asadera y se van
    E.fin += dt;
    const f = E.fin;
    P.u += (4.5 - P.u) * Math.min(1, dt * 6);
    P.abre = suave(f / 0.35);
    const lev = suave((f - 0.3) / 0.35), lleva = suave((f - 0.6) / 0.7), baja = suave((f - 1.25) / 0.3);
    E.emp.position.set(0.66 * lleva, TABLA_Y_CARGA + 0.09 * lev * (1 - baja) - (TABLA_Y_CARGA - 0.012) * baja, 0.02 + 0.08 * lleva);
    E.emp.scale.setScalar(1 - 0.08 * baja); if (E.espejo) E.emp.scale.z *= -1;
    P.suelta = suave((f - 1.6) / 0.45);
    E.mira = 0.34 * suave((f - 0.55) / 0.9);
  }
  if (E.tripo) {   // cuánto repulgue tiene la empanada de Belén: los hechos más el que se está doblando
    const p = E.fin >= 0 ? N : E.conGuantes ? E.repP : E.pliegues.reduce((a, q) => a + (q.userData.hecho ? q.userData.t : 0), 0);
    if (p !== E.ultP) { E.tripo.poner(p, N); E.ultP = p; }
  }
  animarPliegues(E, dt);
  animarManos(E, t, dt);
  if (E.conGuantes) posarGuantes(E);
  // y los dedos no quedan quietos: se acomodan apenas, cada uno a su ritmo
  const vaiven = E.conGuantes ? 0.3 : 1;   // con el repulgue de verdad, los dedos casi no se mueven solos
  E.manos.forEach((m, i) => m.userData.dedos.forEach((d, k) => {
    d.base.rotation.x += Math.sin(t * 2.3 + k * 0.9 + i * 1.7) * 0.06 * vaiven;
    d.art.rotation.x += Math.sin(t * 2.3 + k * 0.9 + i * 1.7 + 0.6) * 0.05 * vaiven;
  }));
  E.manos.forEach((m) => m.userData.piel?.());   // el guante deforma su piel con los huesos ya puestos
  return n;
}
// ---------- el repulgue de verdad (con los guantes), como en el video de referencia ----------
// Cada pliegue es un ciclo: las manos llegan al lugar, el índice y el pulgar pellizcan un poquito del borde,
// lo doblan hacia arriba y por encima, lo aprietan contra la masa y sueltan para ir al siguiente.
// El pliegue se dobla en el momento del pellizco, no aparece solo. Si la carga va adelantada, el ritmo se apura.
const CICLO = 0.85;   // segundos por pliegue, el ritmo del video
const rampa = (a, b, f) => suave((f - a) / (b - a));
const lomo = (a, b, f) => Math.sin(Math.PI * Math.max(0, Math.min(1, (f - a) / (b - a))));
function plegar(p, f) {   // f: 0 todavía liso, 1 doblado y apretado
  const u = p.userData;
  const crece = rampa(0, 0.25, f), dobla = rampa(0.25, 0.75, f), aplasta = 1 - 0.3 * lomo(0.72, 0.98, f);
  const s = Math.max(0.001, crece);
  p.scale.set(s * u.largo, s * aplasta, s);
  p.rotation.x = u.base.x - (1 - dobla) * 1.35;          // primero parado (pellizcado), después volcado sobre la panza
  p.rotation.z = u.base.z * (0.2 + 0.8 * dobla);          // y girado hacia su lado: el zigzag
  p.rotation.y = u.base.y;
}
function repulgar(E, n, dt) {
  const P = E.pinza, C = E.ciclo || (E.ciclo = { k: 0, f: 0, activo: false, desde: 0 });
  if (!C.activo && C.k < n) { C.activo = true; C.f = 0; C.desde = P.u; }
  let pinza = 0.15, aprieta = 0, alza = 0.02, gira = 0, f = 0;
  if (C.activo) {
    const debe = n - C.k;
    C.f += dt / CICLO * (1 + 0.45 * Math.max(0, debe - 1));
    f = Math.min(1, C.f);
    P.u = C.desde + (C.k - C.desde) * rampa(0, 0.2, f);             // van al lugar del pliegue
    alza = 0.024 * (1 - rampa(0.05, 0.25, f)) + 0.012 * lomo(0.3, 0.6, f) - 0.012 * lomo(0.62, 0.92, f) + 0.02 * rampa(0.9, 1, f);
    pinza = 0.15 + 0.85 * rampa(0.18, 0.32, f) * (1 - rampa(0.86, 0.98, f));   // pellizcan
    gira = lomo(0.3, 0.8, f);                                         // la muñeca vuelca el pliegue
    aprieta = lomo(0.62, 0.95, f);                                    // y lo aprietan
    plegar(E.pliegues[C.k], (f - 0.22) / 0.7);
    E.repP = C.k + Math.max(0, Math.min(1, (f - 0.22) / 0.7));
    if (f >= 1) {
      const p = E.pliegues[C.k], u = p.userData;
      u.hecho = true; u.t = 1; p.rotation.copy(u.base); p.scale.set(u.largo, 1, 1);
      C.k++; E.hechos = C.k; C.activo = false; E.repP = C.k;
      if (C.k >= N) E.fin = 0;
    }
  }
  E.gestoGuante = { pinza, aprieta, alza, gira };
}
function posarGuantes(E) {
  const G = E.fin >= 0 ? { pinza: 0.1, aprieta: 0, alza: 0, gira: 0 } : (E.gestoGuante || { pinza: 0.15, aprieta: 0, alza: 0.02, gira: 0 });
  E.manos.forEach((m, i) => {
    const ld = i === 0 ? -1 : 1, fuerza = i === 1 ? 1 : 0.6;   // la derecha hace el pliegue; la izquierda sostiene el borde
    m.position.y += G.alza * fuerza;
    m.rotation.z += ld * 0.45 * G.gira * fuerza;
    m.rotation.x -= 0.12 * G.aprieta * fuerza;
    m.userData.pose?.(G.pinza * fuerza + 0.1 * (1 - fuerza), G.aprieta * fuerza);
  });
}
// con la cámara tan cerca, las mangas del disfraz tapan la empanada: se ven solo los guantes (que ya traen su puño de pelo)
function acortarMangas(E) {
  E.manos.forEach((m) => m.traverse((o) => { if (o.isMesh && o.geometry.type === 'CylinderGeometry') o.visible = false; }));
}
// Las manos sobre el repulgue de arriba de la empanada parada: llegan desde adelante y desde afuera del borde,
// la punta de los dedos sobre el lomo, una a cada lado del pliegue. Con abre = 1 la agarran de las dos puntas.
const LLEGA = 0.072, AJUSTE = new THREE.Vector3(0, 0.01, -0.052);
function poseVertical(E, u, i, abre) {
  const N = E.pliegues.length || 10, ld = i === 0 ? -1 : 1, o = E.emp.position, T = E.tripo;
  const uu = i === 0 ? Math.min(u, N / 2 + 0.6) : Math.max(u, N / 2 - 1.6);
  const ut = uu + ((i === 0 ? -0.9 : N - 0.1) - uu) * abre;
  const t = Math.PI - ((Math.max(-0.9, Math.min(N - 0.1, ut)) + 0.5) / N) * Math.PI;
  const q = T.borde(t).add(T.tangente(t).multiplyScalar(ld * (E.pinza.sep ?? 0.032))), n = T.normal(t);
  const d = new THREE.Vector3(-ld * 0.6 - n.x * 0.35, -0.1 - n.y * 0.12, -0.6).normalize();   // desde las esquinas de adelante   // hacia dónde apuntan los dedos
  const p = q.clone().addScaledVector(d, -LLEGA).add(o).add(AJUSTE);   // con los dedos doblados la punta queda más adelante: se corrige
  return { x: p.x, y: p.y, z: p.z, ry: Math.atan2(-d.x, -d.z), rx: Math.asin(d.y), rz: (t - Math.PI / 2) * 0.8 };
}
export const FIN_CARGA = 2.3;   // segundos de la última escena (levantar y dejar en la asadera)

// la arma en el contenedor; progreso(hechos, total) la mueve, terminar() completa los pliegues que falten
export function mostrarCarga(el, { texturas = {}, barra = null } = {}) {
  const E = crearCarga(texturas);
  const R = createRenderer(el);
  if (GUANTE_LOBO) {
    // mientras llega el guante (es chico, tarda un instante) no se ven las manos de piel; si falla, quedan esas
    E.manos.forEach((m) => { m.visible = false; });
    cargarGuante().then(() => { if (guanteListo()) ponerGuantes(E); }).catch(() => {}).finally(() => E.manos.forEach((m) => { m.visible = true; }));
  }
  if (EMPANADA_TRIPO) cargarEmpanada().then(() => { if (empanadaLista()) ponerEmpanadaTripo(E); }).catch(() => {});   // si falla, queda la de código
  const aviso = el.parentElement?.querySelector('.t3');
  let objetivo = 0, vivo = true, ultimo = performance.now(), avisar = null;
  const paso = (ahora) => {
    if (!vivo) return;
    const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
    encuadrarCarga(E, R.resize());
    const n = pasoCarga(E, objetivo, ahora / 1000, dt);
    if (barra) barra.style.width = Math.max(3, Math.round(E.prog * 100)) + '%';
    R.renderer.render(E.scene, E.camera);
    if (E.fin >= 0 && aviso && !aviso.dataset.listo) { aviso.dataset.listo = 1; aviso.textContent = '¡Listo!'; }
    if (avisar && E.fin >= FIN_CARGA) { const a = avisar; avisar = null; a(); }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return {
    progreso(h, t) { if (t) objetivo = Math.max(objetivo, Math.min(0.95, h / t)); },   // el último pliegue queda para cuando termina de verdad
    terminar() { objetivo = 1; return new Promise((res) => { avisar = res; setTimeout(() => { if (avisar) { avisar = null; res(); } }, E.conGuantes ? 8000 : 4500); }); },
    parar() { vivo = false; R.renderer.dispose(); R.renderer.forceContextLoss?.(); },
  };
}
