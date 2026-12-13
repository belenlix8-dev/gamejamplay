// Pantalla de carga: las manos van haciendo el repulgue de una empanada mientras se cargan los modelos.
// Reusa la escena del minijuego (empanada, pliegues y manos de repulgue3d.js): cada décimo de la carga es un pliegue.
// Rama prueba-carga-repulgue: se prende con CARGA_ESCENA en juego.js.
import * as THREE from 'three';
import { createRenderer } from './ps1.js';
import { crearEscenaRepulgue, ponerManos, armarPliegues, animarPliegues, animarManos } from './repulgue3d.js';

const N = 10;

// la escena y la cámara: la empanada abajo al centro, y arriba queda lugar para el cartel
export function crearCarga(texturas = {}) {
  const E = crearEscenaRepulgue(texturas);
  ponerManos(E); armarPliegues(E, N);
  E.hechos = 0; E.prog = 0;
  return E;
}
export function encuadrarCarga(E, aspect) {
  const base = 44, ref = 16 / 9;
  E.camera.fov = aspect < ref ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(base / 2)) * ref / aspect)) : base;
  E.camera.aspect = aspect;
  E.camera.position.set(0, 0.8, 0.46); E.camera.lookAt(0, 0.02, -0.3);
  E.camera.updateProjectionMatrix();
}
// un paso: el progreso mostrado alcanza al real de a poco, y cada pliegue nuevo lo aprieta la mano de su lado
export function pasoCarga(E, objetivo, t, dt) {
  E.prog += (objetivo - E.prog) * Math.min(1, dt * 3);
  if (objetivo >= 1 && 1 - E.prog < 0.02) E.prog = 1;
  const n = Math.min(N, Math.floor(E.prog * N + 1e-6));
  while (E.hechos < n) {
    const p = E.pliegues[E.hechos++]; p.userData.hecho = true; p.userData.t = 0;
    const m = E.manos[p.userData.x < 0 ? 0 : 1];
    m.userData.gesto = 1; m.userData.hacia.set(p.userData.x - m.position.x, 0, p.userData.z - (m.position.z - E.emp.position.z)).normalize();
  }
  animarPliegues(E, dt);
  animarManos(E, t, dt);
  // y los dedos no quedan quietos: se acomodan apenas, cada uno a su ritmo
  E.manos.forEach((m, i) => m.userData.dedos.forEach((d, k) => {
    d.base.rotation.x += Math.sin(t * 2.3 + k * 0.9 + i * 1.7) * 0.06;
    d.art.rotation.x += Math.sin(t * 2.3 + k * 0.9 + i * 1.7 + 0.6) * 0.05;
  }));
  return n;
}

// la arma en el contenedor; progreso(hechos, total) la mueve, terminar() completa los pliegues que falten
export function mostrarCarga(el, { texturas = {}, barra = null } = {}) {
  const E = crearCarga(texturas);
  const R = createRenderer(el);
  let objetivo = 0, vivo = true, ultimo = performance.now(), avisar = null;
  const paso = (ahora) => {
    if (!vivo) return;
    const dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
    encuadrarCarga(E, R.resize());
    const n = pasoCarga(E, objetivo, ahora / 1000, dt);
    if (barra) barra.style.width = Math.max(3, Math.round(E.prog * 100)) + '%';
    R.renderer.render(E.scene, E.camera);
    if (avisar && n >= N && E.pliegues[N - 1].userData.t >= 1) { const a = avisar; avisar = null; setTimeout(a, 250); }
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
  return {
    progreso(h, t) { if (t) objetivo = Math.max(objetivo, Math.min(0.95, h / t)); },   // el último pliegue queda para cuando termina de verdad
    terminar() { objetivo = 1; return new Promise((res) => { avisar = res; setTimeout(() => { if (avisar) { avisar = null; res(); } }, 1800); }); },
    parar() { vivo = false; R.renderer.dispose(); R.renderer.forceContextLoss?.(); },
  };
}
