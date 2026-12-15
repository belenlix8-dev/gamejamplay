// Personaje con esqueleto de verdad (de Tripo): malla reducida con pesos por hueso + animación Idle del archivo.
// Los gestos del juego (hablar, impaciente, enojado) se suman por encima de la animación, moviendo los mismos huesos.
import { cargaIni, cargaFin } from './carga.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { ps1Material } from './ps1.js';

const loader = new GLTFLoader();
const cache = new Map();
function cargar(url) {
  if (cache.has(url)) return cache.get(url);
  cargaIni();
  const p = new Promise((resolve) => {
    import(url).then(({ default: b64 }) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); loader.parse(bin.buffer, '', resolve); });
  }).finally(cargaFin);
  cache.set(url, p); return p;
}

const HUESOS = { hips: 'Hips', spine: 'Spine', chest: 'Chest', neck: 'Neck', head: 'Head', armL: 'LeftUpperArm', foreL: 'LeftLowerArm', armR: 'RightUpperArm', foreR: 'RightLowerArm', legL: 'LeftUpperLeg', shinL: 'LeftLowerLeg', legR: 'RightUpperLeg', shinR: 'RightLowerLeg' };
const ORDEN = Object.keys(HUESOS);

// gestos: rotación (x, y, z) de cada hueso, en los ejes del personaje (x = izquierda, y = arriba, z = adelante). Los mismos valores que el esqueleto automático.
function gesto(modo, t) {
  const D = {}; const s = (k, x = 0, y = 0, z = 0) => { D[k] = [x, y, z]; };
  if (modo === 'talk') { s('head', 0.07 * Math.abs(Math.sin(t * 8.5)) - 0.03, 0, 0.05 * Math.sin(t * 2.3)); s('armR', -0.25 - 0.12 * Math.sin(t * 2.6)); s('foreR', -0.7 - 0.2 * Math.sin(t * 3.1)); }
  if (modo === 'imp1') { /* manos en la cintura */ s('head', 0.05, 0.5 * Math.sin(t * 1.6)); s('legR', 0.28 * Math.max(0, Math.sin(t * 7))); s('shinR', 0.2 * Math.max(0, Math.sin(t * 7))); s('armL', -0.1, 0, 0.45); s('armR', -0.1, 0, -0.45); s('foreL', 1.5, 0, -0.5); s('foreR', 1.5, 0, 0.5); s('hips', 0, 0, 0.03 * Math.sin(t * 3.5)); }
  if (modo === 'imp2') { s('spine', 0.16); s('head', 0.12, 0.3 * Math.sin(t * 9)); s('armR', -0.95 - 0.35 * Math.max(0, Math.sin(t * 6))); s('foreR', -0.5); s('armL', -0.35); s('foreL', -0.9); s('hips', 0, 0, 0.05 * Math.sin(t * 5)); }
  return D;
}

export function buildModelRig({ url, height = 2.3 }) {
  const group = new THREE.Group(), state = { mode: 'idle', blink: 0 };
  let B = null, mixer = null, root = null, last = null; const cur = {}; const qd = new THREE.Quaternion(), qp = new THREE.Quaternion(), e = new THREE.Euler();
  cargar(url).then((gltf) => {
    root = clone(gltf.scene);
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.geometry.computeVertexNormals();
      o.material = ps1Material({ vertexColors: true }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    });
    root.scale.setScalar(height / 1.8); group.add(root);
    B = {}; for (const k of ORDEN) B[k] = root.getObjectByName(HUESOS[k]);
    B.manoL = root.getObjectByName('LeftHand'); B.manoR = root.getObjectByName('RightHand');
    mixer = new THREE.AnimationMixer(root);
    if (gltf.animations[0]) { const a = mixer.clipAction(gltf.animations[0]); a.time = Math.random() * 2.5; a.play(); }
  });
  const rotarMundo = (bone, x, y, z) => {   // gira el hueso con ejes del personaje (no los del hueso), encima de lo que ya tenga la animación
    qp.identity(); for (let p = bone.parent; p && p !== root; p = p.parent) qp.premultiply(p.quaternion);
    qd.setFromEuler(e.set(x, y, z, 'XYZ'));
    bone.quaternion.premultiply(qp.clone().invert().multiply(qd).multiply(qp));   // hueso = P⁻¹ · D · P · hueso
  };
  return {
    group, state,
    hand(side, out = new THREE.Vector3()) { if (!B) return null; return B['mano' + side].getWorldPosition(out); },
    setMode(m) { state.mode = m; },
    update(t) {
      if (!B) return;
      const dt = last === null ? 0 : Math.min(0.1, t - last); last = t; mixer.update(dt);
      const D = gesto(state.mode, t);
      for (const k of ORDEN) {   // de arriba hacia abajo, y suavizado para pasar de un gesto a otro
        const o = D[k] || [0, 0, 0], c = cur[k] || (cur[k] = [0, 0, 0]);
        for (let i = 0; i < 3; i++) c[i] += (o[i] - c[i]) * Math.min(1, dt * 7);
        if (Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2]) > 1e-4) rotarMundo(B[k], c[0], c[1], c[2]);
      }
    },
  };
}
