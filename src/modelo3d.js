// Personajes hechos con IA de imagen→3D (Hunyuan3D), reducidos y pintados.
// Les armamos un esqueleto automático (cadera, columna, pecho, cuello, cabeza, brazos y piernas)
// para que respiren, miren, hablen y caminen.
import { cargaIni, cargaFin } from './carga.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ps1Material } from './ps1.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const loader = new GLTFLoader();
const cache = new Map();   // cada .glb se carga y se prepara una sola vez

function loadGLB(url) {
  if (cache.has(url)) return cache.get(url);
  cargaIni();
  const p = new Promise((resolve) => {
    const done = (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const geos = [];
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        if (!g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 3).fill(0.7); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
        geos.push(g.index ? g.toNonIndexed() : g);
      });
      let geo = geos.length > 1 ? mergeGeometries(geos) : geos[0];
      geo = toCreasedNormals(geo, Math.PI / 3);   // superficies suaves, sin caras planas marcadas
      if (geo.attributes.color.itemSize === 4) {   // dejamos el color en RGB
        const c4 = geo.attributes.color, c3 = new Float32Array(c4.count * 3);
        for (let i = 0; i < c4.count; i++) { c3[i * 3] = c4.getX(i); c3[i * 3 + 1] = c4.getY(i); c3[i * 3 + 2] = c4.getZ(i); }
        geo.setAttribute('color', new THREE.BufferAttribute(c3, 3));
      }
      geo.computeBoundingBox();
      resolve(geo);
    };
    if (url.endsWith('.js')) {
      import(url).then(({ default: b64 }) => {
        const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        loader.parse(bin.buffer, '', done);
      });
    } else loader.load(url, done);
  }).finally(cargaFin);
  cache.set(url, p);
  return p;
}

// ---------- esqueleto automático ----------
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'legR', 'shinR'];

function rigGeometry(geo, opt) {
  if (geo.userData.rig && geo.userData.rigKey === JSON.stringify(opt)) return geo.userData.rig;
  const pos = geo.attributes.position, bb = geo.boundingBox;
  const H = bb.max.y - bb.min.y, y0 = bb.min.y;
  const Y = (t) => y0 + t * H;
  // centro (profundidad) del cuerpo a cada altura
  const zAt = (t) => { let s = 0, n = 0; for (let i = 0; i < pos.count; i += 3) { const y = (pos.getY(i) - y0) / H; if (Math.abs(y - t) < 0.03 && Math.abs(pos.getX(i)) < 0.08 * H) { s += pos.getZ(i); n++; } } return n ? s / n : 0; };
  const { armU = 0.19, shoulderT = 0.66, elbowT = 0.5, hipT = 0.46, kneeT = 0.25, neckT = 0.69, headT = 0.73, skirt = false } = opt;
  const P = {
    hips: [0, Y(hipT + 0.02), zAt(hipT)], spine: [0, Y(0.55), zAt(0.55)], chest: [0, Y(0.62), zAt(0.62)],
    neck: [0, Y(neckT), zAt(neckT)], head: [0, Y(headT), zAt(headT)],
    armL: [armU * 0.85 * H, Y(shoulderT), zAt(shoulderT)], foreL: [armU * 1.05 * H, Y(elbowT), zAt(elbowT)],
    armR: [-armU * 0.85 * H, Y(shoulderT), zAt(shoulderT)], foreR: [-armU * 1.05 * H, Y(elbowT), zAt(elbowT)],
    legL: [0.065 * H, Y(hipT), zAt(hipT)], shinL: [0.07 * H, Y(kneeT), zAt(kneeT) + 0.01 * H],
    legR: [-0.065 * H, Y(hipT), zAt(hipT)], shinR: [-0.07 * H, Y(kneeT), zAt(kneeT) + 0.01 * H],
  };
  const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', armR: 'chest', foreR: 'armR', legL: 'hips', shinL: 'legL', legR: 'hips', shinR: 'legR' };
  const idx = Object.fromEntries(JOINTS.map((j, i) => [j, i]));
  const si = new Uint16Array(pos.count * 4), sw = new Float32Array(pos.count * 4);
  const set = (v, a, b, wb) => { si[v * 4] = idx[a]; si[v * 4 + 1] = idx[b]; sw[v * 4] = 1 - wb; sw[v * 4 + 1] = wb; };
  const b = 0.03; // ancho de la mezcla en las articulaciones
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v), t = (pos.getY(v) - y0) / H, u = Math.abs(x) / H, side = x >= 0 ? 'L' : 'R';
    if (t > 0.3 && t < shoulderT + 0.03 && u >= armU) {
      // brazo: hombro → antebrazo
      const wFore = 1 - smooth(elbowT - b, elbowT + b, t);
      if (wFore > 0.5) set(v, 'arm' + side, 'fore' + side, wFore);
      else set(v, 'chest', 'arm' + side, Math.max(smooth(armU - 0.01, armU + 0.03, u), 1 - smooth(shoulderT - 0.04, shoulderT + 0.03, t)) * (1 - wFore) + wFore);
    } else if (t < hipT) {
      if (skirt && t > 0.1) { set(v, 'hips', 'leg' + side, 1 - smooth(0.06, 0.14, t)); continue; }
      // pierna: cadera → rodilla
      const wShin = 1 - smooth(kneeT - b, kneeT + b, t);
      const wLeg = 1 - smooth(hipT - 0.06, hipT, t);
      if (wShin > 0.01) set(v, 'leg' + side, 'shin' + side, wShin);
      else set(v, 'hips', 'leg' + side, wLeg);
    } else if (t >= neckT - 0.02) {
      set(v, 'neck', 'head', smooth(neckT, headT, t));
    } else if (t >= 0.58) {
      set(v, 'chest', 'neck', smooth(neckT - 0.04, neckT, t));
    } else {
      set(v, 'hips', 'spine', smooth(hipT + 0.02, 0.56, t));
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.userData.rig = { P, PARENT, H, y0 };
  geo.userData.rigKey = JSON.stringify(opt);
  return geo.userData.rig;
}

function makeSkeleton(rig) {
  const bones = {};
  for (const j of JOINTS) { bones[j] = new THREE.Bone(); bones[j].name = j; }
  for (const j of JOINTS) {
    const p = rig.P[j], par = rig.PARENT[j];
    if (par) { const q = rig.P[par]; bones[j].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); bones[par].add(bones[j]); }
    else bones[j].position.set(...p);
  }
  return { bones, skeleton: new THREE.Skeleton(JOINTS.map((j) => bones[j])) };
}
// posición de un punto del modelo relativa a un hueso (en reposo)
function relTo(rig, joint, x, y, z) { const p = rig.P[joint]; return [x - p[0], y - p[1], z - p[2]]; }

// ---------- animaciones por código ----------
// estado: 'idle' (respira y mira), 'talk' (cabeza que acompaña el habla), 'walk' (camina), 'none'
function animate(B, t, st, ph) {
  const br = Math.sin(t * 1.7 + ph);
  for (const k in B) B[k].rotation.set(0, 0, 0);
  // respirar: el pecho sube y baja, los hombros acompañan
  B.spine.rotation.x = -0.015 * br;
  B.chest.rotation.x = -0.025 * br;
  B.chest.scale.setScalar(1 + 0.012 * br);
  B.armL.rotation.z = 0.05 + 0.02 * br; B.armR.rotation.z = -0.05 - 0.02 * br;
  B.foreL.rotation.x = -0.12; B.foreR.rotation.x = -0.12;
  // mirar alrededor despacio y cambiar el peso de pierna
  B.head.rotation.y = 0.18 * Math.sin(t * 0.37 + ph) * Math.sin(t * 0.23 + ph * 2);
  B.head.rotation.x = 0.04 * Math.sin(t * 0.8 + ph);
  B.hips.rotation.z = 0.02 * Math.sin(t * 0.45 + ph);
  if (st.mode === 'still') { B.head.rotation.set(0, 0, 0); B.hips.rotation.z = 0; }
  if (st.mode === 'talk') {
    B.head.rotation.x += 0.07 * Math.abs(Math.sin(t * 8.5)) - 0.03;
    B.head.rotation.z = 0.05 * Math.sin(t * 2.3);
    B.neck.rotation.x = 0.03 * Math.sin(t * 4.1);
    B.armR.rotation.x = -0.25 - 0.12 * Math.sin(t * 2.6);      // gesticula con una mano
    B.foreR.rotation.x = -0.7 - 0.2 * Math.sin(t * 3.1);
  }
  if (st.mode === 'imp1') {   // impaciente: mira para los costados, golpetea el piso con el pie y se cruza de brazos
    B.head.rotation.y = 0.5 * Math.sin(t * 1.6); B.head.rotation.x = 0.05;
    B.legR.rotation.x = 0.28 * Math.max(0, Math.sin(t * 7)); B.shinR.rotation.x = 0.2 * Math.max(0, Math.sin(t * 7));
    B.armL.rotation.x = -0.55; B.armR.rotation.x = -0.55; B.foreL.rotation.x = -1.35; B.foreR.rotation.x = -1.35; B.armL.rotation.z = 0.3; B.armR.rotation.z = -0.3;
    B.hips.rotation.z = 0.03 * Math.sin(t * 3.5);
  }
  if (st.mode === 'imp2') {   // enojado: se inclina para adelante, sacude la cabeza y golpea la ventanilla con la mano
    B.spine.rotation.x = 0.16; B.head.rotation.x = 0.12; B.head.rotation.y = 0.3 * Math.sin(t * 9);
    B.armR.rotation.x = -0.95 - 0.35 * Math.max(0, Math.sin(t * 6)); B.foreR.rotation.x = -0.5;
    B.armL.rotation.x = -0.35; B.foreL.rotation.x = -0.9;
    B.hips.rotation.z = 0.05 * Math.sin(t * 5);
  }
  if (st.mode === 'walk') {
    const w = Math.sin(t * 6.5), w2 = Math.sin(t * 13);
    B.legL.rotation.x = -0.55 * w; B.legR.rotation.x = 0.55 * w;
    B.shinL.rotation.x = Math.max(0, w) * 0.9; B.shinR.rotation.x = Math.max(0, -w) * 0.9;
    B.armL.rotation.x = 0.6 * w; B.armR.rotation.x = -0.6 * w;          // brazo contrario a la pierna
    B.armL.rotation.z = 0.12; B.armR.rotation.z = -0.12;
    B.foreL.rotation.x = -0.35 - 0.3 * Math.max(0, -w); B.foreR.rotation.x = -0.35 - 0.3 * Math.max(0, w);
    B.spine.rotation.y = 0.1 * w; B.chest.rotation.y = -0.08 * w;
    B.hips.rotation.z = 0.05 * w; B.spine.rotation.x = 0.05;
    B.head.rotation.y *= 0.3; B.head.rotation.x = 0.03 * w2;
  }
  if (st.custom) st.custom(B, t);   // poses especiales (por ejemplo, sacarse la máscara)
}

// Carga un .glb y lo devuelve listo: escala, apoyado en el piso, con esqueleto, ojos y extras.
export function buildModel({ url, height = 2.3, eyes = [], eyeStyle = 'cute', extras = null, rig: rigOpt = {} }) {
  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  const state = { mode: 'idle', reach: 0, blink: 0 };
  const ph = 3.7;   // misma fase para todos los muñecos del mismo modelo (así la máscara y el cuerpo coinciden)
  let B = null; const lids = [];
  loadGLB(url).then((geo) => {
    const rig = rigGeometry(geo, rigOpt);
    const mat = ps1Material({ vertexColors: true });
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    const sk = makeSkeleton(rig);
    mesh.add(sk.bones.hips);
    mesh.bind(sk.skeleton);
    B = sk.bones;
    const s = height / rig.H;
    holder.scale.setScalar(s);
    holder.position.y = -rig.y0 * s;
    holder.add(mesh);
    if (extras) extras(holder, THREE, ps1Material, B, (j, x, y, z) => relTo(rig, j, x, y, z));
    // ojos pegados a la cabeza (se mueven con ella) y párpados para parpadear
    const black = ps1Material({ color: '#140c0a' });
    const white = ps1Material({ color: '#ffffff', emissive: '#ffffff' });
    for (const e of eyes) {
      const eyeG = new THREE.Group(); eyeG.position.set(...relTo(rig, 'head', e.x, e.y, e.z)); B.head.add(eyeG);
      if (eyeStyle === 'human') {
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(e.r, 8, 6), ps1Material({ color: '#e8e0d0' }));
        sclera.scale.set(1.3, 0.8, 0.5); eyeG.add(sclera);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(e.r * 0.55, 8, 6), ps1Material({ color: '#5a3418' }));
        iris.position.set(0, -e.r * 0.1, e.r * 0.3); iris.scale.z = 0.5; eyeG.add(iris);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(e.r * 2.8, e.r * 0.5, e.r), ps1Material({ color: '#3a3438' }));
        lid.position.set(0, e.r * 0.7, e.r * 0.1); eyeG.add(lid);
      } else {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(e.r, 8, 6), black); eye.scale.z = 0.5; eyeG.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(e.r * 0.35, 6, 4), white);
        shine.position.set(e.r * 0.3 * Math.sign(e.x), e.r * 0.35, e.r * 0.45); eyeG.add(shine);
      }
      lids.push(eyeG);
    }
  });
  let nextBlink = 2 + Math.random() * 3;
  const tmp = new THREE.Vector3();
  return {
    group,
    state,
    // posición de la mano en el mundo (L = izquierda del personaje, R = derecha)
    hand(side, out = new THREE.Vector3()) {
      if (!B) return null;
      const rig = B.hips.parent.geometry.userData.rig;
      return B['fore' + side].localToWorld(out.set(0, -0.13 * rig.H, 0.02 * rig.H));
    },
    setMode(m) { state.mode = m; },
    update(t) {
      if (!B) return;
      animate(B, t, state, ph);
      // parpadeo
      if (t > nextBlink) { state.blink = 0.15; nextBlink = t + 2.5 + Math.random() * 4; }
      const closing = state.blink > 0; if (closing) state.blink -= 1 / 60;
      for (const l of lids) l.scale.y = closing ? 0.1 : 1;
    },
  };
}

// ---------- personajes que ya vienen con esqueleto y animación (oso de Tripo riggeado con Marrow) ----------
// El .glb trae sus 22 huesos y la animación de reposo ("Idle"). Esa animación corre tal cual; los gestos del juego
// (hablar, impaciencia, caminar y las poses especiales) se suman encima, usando los mismos nombres de huesos que el esqueleto automático.
const rigCache = new Map();
function loadRigged(url) {
  if (rigCache.has(url)) return rigCache.get(url);
  cargaIni();
  const p = new Promise((resolve) => {
    if (url.endsWith('.js')) {
      import(url).then(({ default: b64 }) => {
        const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        loader.parse(bin.buffer, '', resolve);
      });
    } else loader.load(url, resolve);
  }).finally(cargaFin);
  rigCache.set(url, p);
  return p;
}
// hueso del juego → hueso del .glb (f = cuánto del giro se aplica)
const RIG_MAP = {
  hips: ['Hips', 1], spine: ['Spine', 1], chest: ['UpperChest', 1], neck: ['Neck', 1], head: ['Head', 1],
  armL: ['LeftUpperArm', 1], foreL: ['LeftHand', 0.5], armR: ['RightUpperArm', 1], foreR: ['RightHand', 0.5],
  legL: ['LeftUpperLeg', 1], shinL: ['LeftLowerLeg', 1], legR: ['RightUpperLeg', 1], shinR: ['RightLowerLeg', 1],
};
export function buildRigged({ url, height = 2.3, clip = 'Idle', eyes = [] }) {
  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  const state = { mode: 'idle', reach: 0, blink: 0 };
  const ph = 3.7;
  const P = Object.fromEntries(JOINTS.map((j) => [j, new THREE.Object3D()]));   // gestos del juego (se suman a la animación)
  let mixer = null, action = null, bones = null, last = null;
  const q = new THREE.Quaternion();
  loadRigged(url).then((gltf) => {
    const root = SkeletonUtils.clone(gltf.scene);
    const mat = ps1Material({ vertexColors: true });
    bones = {};
    root.traverse((o) => {
      if (o.isSkinnedMesh) { o.material = mat; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      if (o.isBone) bones[o.name] = o;
    });
    // ojos (en las medidas del modelo, de frente): se pegan al hueso de la cabeza, así acompañan la animación
    if (eyes.length && bones.Head) {
      root.updateMatrixWorld(true);
      const black = ps1Material({ color: '#140c0a' }), white = ps1Material({ color: '#ffffff', emissive: '#ffffff' });
      for (const e of eyes) {
        const eyeG = new THREE.Group(); eyeG.position.set(e.x, e.y, e.z); root.add(eyeG); eyeG.updateMatrixWorld(true); bones.Head.attach(eyeG);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(e.r, 8, 6), black); eye.scale.z = 0.55; eyeG.add(eye);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(e.r * 0.33, 6, 4), white);
        shine.position.set(e.r * 0.3 * Math.sign(e.x), e.r * 0.35, e.r * 0.45); eyeG.add(shine);
      }
    }
    const box = new THREE.Box3().setFromObject(root);
    const H = box.max.y - box.min.y || 1.8, s = height / H;
    holder.scale.setScalar(s);
    holder.position.y = -box.min.y * s;
    holder.add(root);
    mixer = new THREE.AnimationMixer(root);
    const c = gltf.animations.find((a) => a.name === clip) || gltf.animations[0];
    if (c) { action = mixer.clipAction(c); action.play(); }
  });
  const eu = new THREE.Euler();
  return {
    group,
    state,
    hand(side, out = new THREE.Vector3()) {
      if (!bones) return null;
      return bones[side === 'L' ? 'LeftHand' : 'RightHand'].localToWorld(out.set(0, -0.06, 0.03));
    },
    setMode(m) { state.mode = m; },
    update(t) {
      if (!mixer) return;
      const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
      if (action) action.setEffectiveWeight(state.mode === 'walk' ? 0.35 : 1);
      mixer.update(dt);
      // en reposo solo corre la animación del .glb; los otros modos suman sus gestos encima
      const gesto = state.mode !== 'idle' || state.custom;
      if (!gesto) return;
      animate(P, t, state, ph);
      if (state.mode === 'imp1' && !state.custom) {   // este esqueleto no tiene codo: en vez de cruzar los brazos, los junta adelante
        P.armL.rotation.set(-0.18, 0, -0.22); P.armR.rotation.set(-0.18, 0, 0.22); P.foreL.rotation.set(0, 0, 0); P.foreR.rotation.set(0, 0, 0);
      }
      for (const j of JOINTS) {
        const [name, f] = RIG_MAP[j], b = bones[name]; if (!b) continue;
        const r = P[j].rotation;
        q.setFromEuler(eu.set(r.x * f, r.y * f, r.z * f));
        b.quaternion.premultiply(q);
      }
    },
  };
}
