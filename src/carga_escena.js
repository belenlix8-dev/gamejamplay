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
import { crearEscenaRepulgue, ponerMesa, ponerManos, armarPliegues, ponerPliegues, animarPliegues, animarManos, sombrasRepulgue } from './repulgue3d.js';

const N = 10;
// Rama prueba-repulgue-acostada: la empanada acostada sobre la tabla (el lado recto hacia vos, el borde curvo del otro lado),
// un guante en cada punta. Cada guante repulguea su mitad, desde su punta hacia el medio, y el que no trabaja sostiene.
// En el minijuego se repulguea el tramo que cruzás con el dedo; en la carga van de a uno, una punta y la otra.
// Con false vuelve la empanada como estaba.
export const ACOSTADA = true;
const ORDEN = Array.from({ length: N }, (_, k) => (k % 2 === 0 ? k / 2 : N - 1 - (k - 1) / 2));   // 0, 9, 1, 8, 2, 7…
const MANO_DE = (j) => (j < N / 2 ? 0 : 1);
const ESC_GUANTE = Number(globalThis.ESCG || 1.1);   // 14/12: guantes más grandes y brazos que entran desde abajo, como su referencia
const ESC_ACOST = Number(globalThis.ESCA || 1.8);
const MOV = Number(globalThis.MOVM ?? 0.5);   // 14/12 (comentario de Belen): las manos se mueven menos, y la cámara va más baja para que casi no se vean los brazos
const MANGA = (globalThis.MANGA || '0.4,1.0,0').split(',').map(Number);   // grosor, largo, corrimiento
const R_BORDE = Number(globalThis.RBORDE || 0.8);   // el repulgue de tu malla está a 0.74–0.86 del radio de la elipse
const [ALTO_ACOST, PROF_EMP] = (globalThis.FORMA || '0.6,0.95').split(',').map(Number);   // grosor y fondo de la empanada acostada   // los guantes un poco más chicos, para que la empanada se vea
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
  if (ACOSTADA) E.manos.forEach((m) => m.scale.multiplyScalar(ESC_GUANTE));
  if (E.vertical) { acortarMangas(E); return; }   // con la empanada de Belén parada, la pose la arma poseVertical
  // la empanada se da vuelta (espejada en z, es simétrica): el borde curvo queda del lado de la cámara y se ve cada pliegue
  E.espejo = true; E.emp.scale.z = -Math.abs(E.emp.scale.z);
  // los guantes entran más de frente (desde la cámara), más bajos y un poco abiertos: el pliegue queda a la vista entre los dos índices
  Object.assign(E.pinza, { ex: 0.2, ez: 0.95, alto: 0.05, sep: 0.034 });
}
// Rama prueba-carga-guante: la empanada es la de Belén (Tripo, empanada_tripo.js), en primer plano, y el repulgue es la barra:
// arranca lisa y cada pliegue se dobla cuando las manos lo pellizcan. Con false vuelve la empanada hecha en código.
export const EMPANADA_TRIPO = true;
// Rama prueba-repulgue-lobo: cada tramo del borde pasa de liso a repulgado de golpe, en el pellizco.
// Con true, la empanada queda lisa toda la carga y se repulguea entera al final.
export const REPULGUE_AL_FINAL = false;
const ALTO_EMP = 0.12;
const ENDEREZA = Number(globalThis.ENDEREZA ?? 0.32), ALZA_EMP = Number(globalThis.ALZA ?? 0.25);   // tamaño de la empanada de Belén: unos 15 cm de punta a punta
// el guante y la empanada se piden apenas carga el juego, así ya están cuando aparece la pantalla de carga
if (GUANTE_LOBO) cargarGuante().catch(() => {});
if (EMPANADA_TRIPO) cargarEmpanada().catch(() => {});
export function ponerEmpanadaTripo(E) {
  const T = crearEmpanadaTripo({ escala: ALTO_EMP / E.escBase });
  E.emp.children.forEach((o) => { if (o.isMesh && !o.material.transparent) o.visible = false; });   // la masa y los pliegues de código no se ven
  // acostada sobre la tabla, como se repulguea de verdad: el borde curvo (el repulgue) mira a la cámara
  T.grupo.rotation.x = ACOSTADA ? -Math.PI / 2 + ALZA_EMP : Math.PI / 2;   // 14/12: un poco levantada del lado del repulgue, así se ve la media luna de frente   // acostada: el repulgue del lado de atrás, la panza arriba
  // tu malla de Tripo es una empanada muy gorda (casi tan alta como larga): acostada se aplana, como una de verdad
  if (ACOSTADA) T.grupo.scale.set(1, PROF_EMP, ALTO_ACOST);
  // 14/12: la malla venía girada unos 18° y la empanada se veía de costado: se endereza para que el lado recto quede paralelo a la cámara
  if (ACOSTADA) { T.grupo.rotation.order = 'YXZ'; T.grupo.rotation.y = ENDEREZA; }
  T.grupo.updateMatrix();
  const caja = new THREE.Box3().setFromObject(T.grupo);
  T.grupo.position.set(-(caja.min.x + caja.max.x) / 2, -caja.min.y, -(caja.min.z + caja.max.z) / 2); T.grupo.updateMatrix();
  E.emp.add(T.grupo); E.tripo = T;
  // nada de espejar, y las manos van al borde con su propia pose
  E.vertical = true; E.espejo = false; E.emp.scale.z = Math.abs(E.emp.scale.z);
  E.escTabla = E.escBase * (ACOSTADA ? ESC_ACOST : 1); E.emp.scale.setScalar(E.escTabla);   // acostada se ve desde arriba: más grande, protagonista
  E.poseBorde = ACOSTADA ? poseAcostada : poseVertical; E.juntas = true; E.acostada = ACOSTADA;
  if (ACOSTADA) reiniciarAcostada(E);
  if (E.conGuantes) acortarMangas(E);
  // en la asadera, la misma empanada terminada
  E.asadera.children.filter((o) => o.isGroup).forEach((o) => E.asadera.remove(o));
  const lista = T.terminada(); T.poner(10, 10); lista.children[0].geometry.copy(T.grupo.children[0].geometry); T.poner(0, 10);
  lista.position.set(0, 0.012, -0.05); lista.scale.setScalar(0.92 * E.escBase);   // 14/12: no se pone; la bandeja arranca vacía
}

// la escena y la cámara: la empanada abajo al centro, y arriba queda lugar para el cartel
export function crearCarga(texturas = {}) {
  const E = crearEscenaRepulgue(texturas);
  ponerManos(E); armarPliegues(E, N);
  // la mesa de siempre: tabla en el medio, una asadera a la derecha y el relleno a la izquierda; en la asadera, una empanada ya repulgada
  ponerPliegues(E, N);
  const asadera = ponerMesa(E);
  // 14/12: la bandeja arranca vacía; la empanada terminada la llevan ahí al final
  ponerPliegues(E, 0);
  E.pinza = { u: 0, w: 1, abre: 0, alza: 0, suelta: 0 };
  E.hechos = 0; E.prog = 0; E.fin = -1; E.mira = 0; E.repP = 0;
  return E;
}
const TABLA_Y_CARGA = 0.06;
const CAM = [0.36, 0.34, 0.03, -0.04];
const CAMA = (globalThis.CAMA || '0.34,0.56,0.0,-0.12').split(',').map(Number);   // altura, distancia, a dónde mira (y, z)
export function encuadrarCarga(E, aspect) {
  const base = 44, ref = 16 / 9;
  E.camera.fov = aspect < ref ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref / aspect)) : base;
  E.camera.aspect = aspect;
  if (E.acostada) { E.camera.position.set(E.mira || 0, CAMA[0], CAMA[1]); E.camera.lookAt(E.mira || 0, CAMA[2], CAMA[3]); }   // desde arriba, como tu referencia
  else if (E.vertical) { E.camera.position.set(E.mira || 0, CAM[0], CAM[1]); E.camera.lookAt(E.mira || 0, CAM[2], CAM[3]); }   // la empanada parada en primer plano, de frente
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
  } else terminar(E, dt);
  return moverTodo(E, n, t, dt);
}
// terminada: la agarran, la levantan, la llevan a la asadera y se van
function terminar(E, dt) {
  const P = E.pinza;
  E.fin += dt;
  const f = E.fin;
  if (!E.vertical) P.u += (4.5 - P.u) * Math.min(1, dt * 6);
  P.abre = suave(f / 0.35);
  const lev = suave((f - 0.3) / 0.35), lleva = suave((f - 0.6) / 0.7), baja = suave((f - 1.25) / 0.3);
  const de = E.empDesde || (E.empDesde = E.emp.position.clone()), a = E.asadera.position;
  E.emp.position.set(de.x + (a.x - de.x) * lleva, TABLA_Y_CARGA + 0.035 * lev * (1 - baja) - (TABLA_Y_CARGA - 0.012) * baja, de.z + (a.z + 0.05 - de.z) * lleva);   // al lado de la que ya estaba
  E.emp.scale.setScalar(((E.escTabla || E.escBase) + (E.escBase - (E.escTabla || E.escBase)) * lleva) * (1 - 0.08 * baja)); if (E.espejo) E.emp.scale.z *= -1;
  P.suelta = suave((f - 1.6) / 0.45);
  E.mira = E.asadera.position.x * 0.55 * suave((f - 0.55) / 0.9);
}
// lo que se mueve en cada cuadro, en la carga y en el minijuego
function moverTodo(E, n, t, dt) {
  if (E.tripo && E.acostada) {   // qué tramos ya están repulgados (en cualquier orden)
    if (E.fin >= 0) E.marcas.fill(1);
    const firma = E.marcas.join('');
    if (firma !== E.ultP) { E.tripo.poner(0, N, E.marcas); E.ultP = firma; }
  } else if (E.tripo) {   // cuánto repulgue tiene la empanada de Belén: los hechos más el que se está doblando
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
  if (E.acostada) return repulgarAcostada(E, n, dt);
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
    E.repP = REPULGUE_AL_FINAL ? 0 : C.k + (f >= 0.42 ? 1 : 0);   // el tramo se repulguea de golpe, cuando lo pellizcan
    if (f >= 1) {
      const p = E.pliegues[C.k], u = p.userData;
      u.hecho = true; u.t = 1; p.rotation.copy(u.base); p.scale.set(u.largo, 1, 1);
      C.k++; E.hechos = C.k; C.activo = false; E.repP = REPULGUE_AL_FINAL ? 0 : C.k;
      if (C.k >= N) E.fin = 0;
    }
  }
  E.gestoGuante = { pinza, aprieta, alza, gira };
}
function posarGuantes(E) {
  if (E.acostada) return posarAcostada(E);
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
  if (!MANGAS_FUERA) return;
  if (ACOSTADA) {   // acostada: la manga oscura del disfraz sigue hacia la esquina de abajo, más finita (como en tu referencia)
    E.manos.forEach((m) => m.traverse((o) => {
      if (!o.isMesh || o.geometry.type !== 'CylinderGeometry' || o.userData.corta) return;
      o.userData.corta = true; o.scale.set(MANGA[0], MANGA[1], MANGA[0]); o.position.z += (MANGA[1] - 1) * 0.2 + MANGA[2];
    }));
    return;
  }
  // la manga entera llegaba hasta la cámara y tapaba media pantalla: queda sólo un puño corto que tapa la boca del guante
  E.manos.forEach((m) => m.traverse((o) => {
    if (!o.isMesh || o.geometry.type !== 'CylinderGeometry' || o.userData.corta) return;
    o.userData.corta = true; o.scale.y = 0.08; o.position.z -= 0.2 * 0.92;
  }));
}
// Las manos sobre el repulgue de arriba de la empanada parada: llegan desde adelante y desde afuera del borde,
// la punta de los dedos sobre el lomo, una a cada lado del pliegue. Con abre = 1 la agarran de las dos puntas.
const LLEGA = 0.072, AJUSTE = [0, 0.009, -0.046];   // medido: lo que le falta a la punta del índice para llegar al borde (x espejado por mano)
// las dos manos juntas en el mismo pliegue: la izquierda sostiene lo ya repulgado, apenas atrás; la derecha pellizca el tramo nuevo.
// Entran desde abajo de la pantalla (los brazos vienen de la cámara, como en primera persona) y apenas desde los costados.
const SEP = { i: -0.014, d: 0.008 };
const BAJA = -0.3;
const MANGAS_FUERA = true;   // las mangas largas tapaban media pantalla: se acortan a un puño
const _q = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3();
function poseVertical(E, u, i, abre) {
  const N = E.pliegues.length || 10, o = E.emp.position, T = E.tripo, es = Math.abs(E.emp.scale.x), G = T.grupo.matrix;
  const ut = u;   // juntas siempre en el mismo pliegue; abre sólo las aleja un poco
  const t = Math.PI - ((Math.max(-0.9, Math.min(N - 0.1, ut)) + 0.5) / N) * Math.PI;
  _t.copy(T.tangente(t)).transformDirection(G); _n.copy(T.normal(t)).transformDirection(G);
  _q.copy(T.borde(t)).applyMatrix4(G).multiplyScalar(es).addScaledVector(_t, (i === 0 ? SEP.i : SEP.d) + (i === 0 ? -0.025 : 0.025) * abre);
  const lat = i === 0 ? 0.9 : -0.9;   // la izquierda llega desde la izquierda y la derecha desde la derecha
  const d = new THREE.Vector3(lat, BAJA, -0.35).normalize();   // desde los costados, como en tu video: así no se ve la boca del guante
  const ld = i === 0 ? -1 : 1;
  const p = _q.clone().addScaledVector(d, -LLEGA - 0.03 * abre).add(o).add(_t.set(ld * AJUSTE[0], AJUSTE[1], AJUSTE[2]));   // con los dedos doblados la punta queda corrida: se corrige
  (E.blanco || (E.blanco = []))[i] = _q.clone().add(o);
  return { x: p.x, y: p.y, z: p.z, ry: Math.atan2(-d.x, -d.z), rx: Math.asin(d.y), rz: 0 };
}
export const FIN_CARGA = 2.3;   // segundos de la última escena (levantar y dejar en la asadera)

// la arma en el contenedor; progreso(hechos, total) la mueve, terminar() completa los pliegues que falten
export function mostrarCarga(el, { texturas = {}, barra = null } = {}) {
  const E = crearCarga(texturas);
  const R = createRenderer(el);
  // el guante y la empanada ya vienen pedidos desde que cargó el juego: hasta que estén los dos no se ve ni la empanada ni las manos
  // (así no aparece una empanada y después cambia por otra). Si alguno falla, quedan las manos o la empanada de código.
  E.emp.visible = false; E.manos.forEach((m) => { m.visible = false; });
  // 14/12: mientras tanto se ve la foto de la escena (fondo de .escena), así no arranca con la mesa vacía ni con el texto solo
  R.renderer.domElement.style.opacity = 0;
  // rama prueba-carga-rapida: si en 8 s todavía no llegaron, se muestran las de código (nunca queda la tabla vacía)
  // 14/12: nunca se ven las manos humanas de código. Si a los 8 s el guante no llegó, la empanada se muestra sola
  // y los guantes entran apenas estén (sin manos de reemplazo en el medio).
  const poner = () => {
    if (GUANTE_LOBO && guanteListo() && !E.conGuantes) ponerGuantes(E);
    if (EMPANADA_TRIPO && empanadaLista() && !E.tripo) ponerEmpanadaTripo(E);
    E.emp.visible = true; E.manos.forEach((m) => { m.visible = !!E.conGuantes; });
    R.renderer.domElement.style.opacity = 1;
  };
  Promise.allSettled([GUANTE_LOBO ? cargarGuante() : 0, EMPANADA_TRIPO ? cargarEmpanada() : 0]).then(poner);
  setTimeout(() => { if (!E.emp.visible) poner(); }, 8000);
  const aviso = el.parentElement?.querySelector('.t3');
  let objetivo = 0, vivo = true, ultimo = performance.now(), avisar = null, visibleDesde = 0;
  const paso = (ahora) => {
    if (!vivo) return;
    const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
    encuadrarCarga(E, R.resize());
    // 14/12: apenas se ve la escena las manos ya empiezan (un piso que sube solo); el progreso real lo pasa por arriba
    if (E.emp.visible && !visibleDesde) visibleDesde = ahora;
    const piso = visibleDesde ? Math.min(0.5, (ahora - visibleDesde) / 1000 * 0.15) : 0;
    const n = pasoCarga(E, Math.max(objetivo, piso), ahora / 1000, dt);
    if (barra) barra.style.width = Math.max(3, Math.round(E.prog * 100)) + '%';
    sombrasRepulgue(E, R.renderer); R.renderer.render(E.scene, E.camera);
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

// ---------- el minijuego del repulgue, con lo mismo que la carga ----------
// Rama prueba-repulgue-lobo: la misma mesa (tabla al medio, una asadera a la derecha), los guantes de lobo y tu empanada
// del tamaño de la carga. Cada zigzag del dedo cruzando el borde es un pliegue: las manos lo hacen en orden, de una
// punta a la otra, y el tramo pasa de liso a repulgado en el pellizco. Al terminar la llevan a la asadera.
// juego.js le pasa este motor a mostrarRepulgue3D (así repulgue3d.js no necesita importar este archivo).
export const MINIJUEGO_LOBO = true;
function reiniciar(E) {
  E.pinza = { u: 0, w: 1, abre: 0, alza: 0, suelta: 0 };
  E.hechos = 0; E.fin = -1; E.repP = 0; E.ciclo = null; E.ultP = -1; E.mira = 0; E.gestoGuante = null; E.avisado = false;
  if (E.empDesde) { E.emp.position.copy(E.empDesde); E.emp.scale.setScalar(E.escTabla || E.escBase); E.empDesde = null; }
  if (E.tripo) E.pliegues.forEach((p) => { p.visible = false; });   // los pliegues de código no se ven: el repulgue es el de tu empanada
  if (E.acostada) reiniciarAcostada(E);
}
export const motorLobo = {
  // una sola vez por escena: la mesa, y los guantes y la empanada cuando estén (hasta entonces no se ven)
  preparar(E) {
    if (!E.lobo) {
      ponerMesa(E);
      E.emp.visible = false; E.manos.forEach((m) => { m.visible = false; });
      E.lobo = Promise.allSettled([GUANTE_LOBO ? cargarGuante() : 0, EMPANADA_TRIPO ? cargarEmpanada() : 0]).then(() => {
        if (GUANTE_LOBO && guanteListo()) ponerGuantes(E);
        if (EMPANADA_TRIPO && empanadaLista()) ponerEmpanadaTripo(E);
        reiniciar(E);
        E.emp.visible = true; E.manos.forEach((m) => { m.visible = !!E.conGuantes; });   // nunca manos humanas
      });
    }
    reiniciar(E);
    return E.lobo;
  },
  listo: (E) => !!E.tripo && !!E.conGuantes,
  encuadrar: encuadrarCarga,
  // dónde está el pliegue k del borde, en el mundo, y hacia dónde mira (para el dedo y la chispita).
  // Acostada: la chispita marca el próximo tramo sugerido (una punta y la otra), pero vale cualquier tramo sin hacer.
  pliegue(E, k) {
    if (E.acostada) { const j = siguienteArco(E); return arcoMundo(E, j < 0 ? N - 1 : j); }
    return arcoMundo(E, k);
  },
  // el dedo cruzó el borde en el tramo j: ese tramo es el que repulguean (si ya estaba, no cuenta)
  marcar(E, j) {
    if (!E.acostada) return true;
    if (E.usados[j]) return false;
    E.usados[j] = 1; E.cola.push(j); return true;
  },
  arco(E, k) {
    const T = E.tripo, G = T.grupo.matrix, es = Math.abs(E.emp.scale.x);
    const t = Math.PI - ((k + 0.5) / N) * Math.PI;
    const c = T.borde(t, E.acostada ? R_BORDE : 0.97).applyMatrix4(G).multiplyScalar(es).add(E.emp.position);
    const n = T.normal(t).transformDirection(G);
    return { c, n };
  },
  // el dedo en el plano del borde: cuál pliegue tiene cerca y de qué lado del borde está
  tramo(E, p) {
    let mejor = null, dm = 0.045;
    for (let k = 0; k < N; k++) {
      if (E.acostada && E.usados[k]) continue;   // los tramos ya hechos no cuentan
      const { c, n } = arcoMundo(E, k), dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
      if (d < dm) { dm = d; mejor = { tramo: k, lado: dx * n.x + dz * n.z > 0 ? 1 : -1 }; }
    }
    return mejor;
  },
  // un cuadro: n es cuántos pliegues ganó el dedo; las manos los van haciendo de a uno
  paso(E, n, t, dt) {
    if (E.fin < 0) repulgar(E, Math.min(N, n), dt); else terminar(E, dt);
    moverTodo(E, n, t, dt);
    return E.hechos;
  },
  N,
  FIN: FIN_CARGA,
};

// ---------- rama prueba-repulgue-acostada ----------
const arcoMundo = (E, k) => motorLobo.arco(E, k);
function reiniciarAcostada(E) {
  E.marcas = new Float32Array(N); E.usados = new Uint8Array(N); E.cola = []; E.ultP = null;
  E.pinza.ui = [REPOSO_A[0], REPOSO_A[1]];   // cada guante empieza en su punta
}
function siguienteArco(E) { for (const j of ORDEN) if (!E.usados[j]) return j; return -1; }
// como repulgar(), pero cada pliegue lo hace el guante de su mitad, en el tramo que toca
function repulgarAcostada(E, n, dt) {
  const P = E.pinza, C = E.ciclo || (E.ciclo = { k: 0, f: 0, activo: false, j: 0, mano: 0, desde: 0 });
  // la carga (y el último pliegue, que se cierra solo) pide pliegues sin dedo: van en orden, una punta y la otra
  while (C.k + (C.activo ? 1 : 0) + E.cola.length < n) { const j = siguienteArco(E); if (j < 0) break; E.usados[j] = 1; E.cola.push(j); }
  if (!C.activo && E.cola.length) { C.activo = true; C.f = 0; C.j = E.cola.shift(); C.mano = MANO_DE(C.j); C.desde = P.ui[C.mano]; }
  let pinza = 0.15, aprieta = 0, alza = 0.02, gira = 0;
  if (C.activo) {
    C.f += dt / CICLO * (1 + 0.45 * E.cola.length);
    const f = Math.min(1, C.f);
    P.ui[C.mano] = C.desde + (C.j - C.desde) * rampa(0, 0.2, f);    // va al tramo
    alza = 0.02 * (1 - rampa(0.05, 0.25, f)) + 0.01 * lomo(0.3, 0.6, f) - 0.008 * lomo(0.62, 0.92, f) + 0.018 * rampa(0.9, 1, f);
    pinza = 0.15 + 0.85 * rampa(0.18, 0.32, f) * (1 - rampa(0.86, 0.98, f));   // índice y pulgar agarran un poquito de borde
    gira = lomo(0.3, 0.8, f);                                         // lo doblan
    aprieta = lomo(0.62, 0.95, f);                                    // y lo aprietan contra la masa
    if (f >= 0.42) E.marcas[C.j] = 1;                                 // el tramo queda repulgado en el pellizco
    if (f >= 1) { C.k++; E.hechos = C.k; C.activo = false; if (C.k >= N) E.fin = 0; }
  }
  E.gestoGuante = { pinza, aprieta, alza, gira, mano: C.activo ? C.mano : -1 };
}
// el guante i sobre el borde curvo (detrás), en su tramo: entra desde su esquina de abajo, con los dedos a lo largo
// del borde hacia el medio, y la pinza (índice y pulgar) justo sobre el borde. abre = 1: vuelve a su punta (para levantarla).
const _ta = new THREE.Vector3(), _na = new THREE.Vector3(), _qa = new THREE.Vector3(), _da = new THREE.Vector3();
const REPOSO_A = [0.2, N - 1.2];   // en reposo cada guante sostiene su punta (no más allá: ahí el borde ya es el lado recto)
const DIR = (globalThis.DIRA || '0.25,0.1,3,0.1').split(',').map(Number);   // a lo largo, desde afuera, desde la cámara, hacia abajo
function poseAcostada(E, _u, i, abre) {
  const o = E.emp.position, T = E.tripo, es = Math.abs(E.emp.scale.x), G = T.grupo.matrix;
  const u0 = E.pinza.ui ? E.pinza.ui[i] : (i === 0 ? REPOSO_A[0] : REPOSO_A[1]);
  const u = mezcla(u0, i === 0 ? -0.2 : N - 0.8, abre || 0);
  const t = Math.PI - ((Math.max(-0.45, Math.min(N - 0.55, u)) + 0.5) / N) * Math.PI;
  _ta.copy(T.tangente(t)).transformDirection(G); _na.copy(T.normal(t)).transformDirection(G);
  _qa.copy(T.borde(t, R_BORDE)).applyMatrix4(G).multiplyScalar(es);
  const sentido = i === 0 ? 1 : -1;   // la izquierda avanza hacia la derecha y la derecha hacia la izquierda
  _da.copy(_ta).multiplyScalar(sentido * DIR[0]).addScaledVector(_na, -DIR[1]); _da.z -= DIR[2]; _da.y = 0;
  _da.normalize(); _da.y = -DIR[3]; _da.normalize();
  (E.blanco || (E.blanco = []))[i] = _qa.clone().add(o);
  const p = _qa.clone().addScaledVector(_da, -0.072).add(o);
  return { x: p.x, y: p.y, z: p.z, ry: Math.atan2(-_da.x, -_da.z), rx: Math.asin(_da.y), rz: 0 };
}
const mezcla = (a, b, w) => a + (b - a) * w;
const _pm = new THREE.Vector3();
function posarAcostada(E) {
  const G = E.fin >= 0 ? { pinza: 0.25, aprieta: 0, alza: 0, gira: 0, mano: -1 } : (E.gestoGuante || { pinza: 0.15, aprieta: 0, alza: 0.02, gira: 0, mano: -1 });
  E.manos.forEach((m, i) => {
    const ld = i === 0 ? -1 : 1, trabaja = G.mano === i, fuerza = trabaja ? 1 : 0;
    m.rotation.z += -ld * 0.35 * G.gira * fuerza * MOV;        // la muñeca vuelca el pellizco sobre la masa
    m.rotation.x -= 0.1 * G.aprieta * fuerza * MOV;
    m.userData.pose?.(trabaja ? G.pinza : 0.55, G.aprieta * fuerza);   // la que no trabaja sostiene su punta, apretada
    m.userData.piel?.();
    // la pinza queda sobre el borde (más arriba cuando se levanta para ir al siguiente)
    const b = E.blanco?.[i];
    if (b && m.userData.pinzaMundo && E.fin < 0) {
      m.userData.pinzaMundo(_pm);
      m.position.x += b.x - _pm.x; m.position.z += b.z - _pm.z;
      m.position.y += b.y + 0.006 + G.alza * fuerza * MOV - _pm.y;
    }
  });
}
