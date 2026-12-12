// Objetos 3D de packs gratis (autos de GGBotNet, calle de Kkryy, casa de LowPolyAssets).
// prop(nombre, opciones) pone el objeto en la escena con el tamaño pedido, apoyado en el piso.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cargaIni, cargaFin } from './carga.js';

const loader = new GLTFLoader();
const cache = new Map();

function load(name) {
  if (cache.has(name)) return cache.get(name);
  cargaIni();
  const p = import(`../models/props/${name}.glb.js`).then(({ default: b64 }) => new Promise((res) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    loader.parse(bin.buffer, '', (g) => {
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        const mats = [].concat(o.material);
        mats.forEach((m) => { m.metalness = Math.min(m.metalness ?? 0, 0.2); m.roughness = Math.max(m.roughness ?? 1, 0.6); if (m.map) m.map.anisotropy = 4; });
      });
      res(g.scene);
    }, () => res(new THREE.Group()));
  })).finally(cargaFin);
  cache.set(name, p);
  return p;
}

// opciones: x, y, z, ry (giro), y el tamaño: h (alto), l (largo mayor) o s (escala directa)
export function prop(scene, name, { x = 0, y = 0, z = 0, ry = 0, rx = 0, h, l, s, tint, onload } = {}) {
  const holder = new THREE.Group();
  holder.position.set(x, y, z); holder.rotation.set(rx, ry, 0);
  scene.add(holder);
  load(name).then((src) => {
    const m = src.clone(true);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = s ?? (h ? h / size.y : l ? l / Math.max(size.x, size.z) : 1);
    m.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    m.scale.setScalar(k);
    if (tint) m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
    holder.add(m);
    onload?.(m, holder);
  });
  return holder;
}
