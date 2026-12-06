// Personajes hechos con IA de imagen→3D (Hunyuan3D / TRELLIS), reducidos y pintados estilo PS1.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { ps1Material } from './ps1.js';

const loader = new GLTFLoader();

// Carga un .glb y lo devuelve listo para el visor: escala, apoyado en el piso y con ojos.
export function buildModel({ url, height = 2.3, eyes = [], eyeStyle = 'cute', extras = null }) {
  const group = new THREE.Group();
  const holder = new THREE.Group();
  group.add(holder);
  const onLoad = (gltf) => {
    const mat = ps1Material({ vertexColors: true });
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry = toCreasedNormals(o.geometry, Math.PI / 3);   // superficies suaves, sin caras planas marcadas
      o.material = mat; o.castShadow = true; o.receiveShadow = true;
    });
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const s = height / (box.max.y - box.min.y);
    holder.scale.setScalar(s);
    holder.position.y = -box.min.y * s;
    holder.add(gltf.scene);
    // Ojos grandes y tiernos (la IA los deja sin color)
    const black = ps1Material({ color: '#140c0a' });
    const white = ps1Material({ color: '#ffffff', emissive: '#ffffff' });
    if (extras) extras(holder, THREE, ps1Material);
    for (const e of eyes) {
      if (eyeStyle === 'human') { // ojo humano: blanco, iris marrón y párpado caído (detrás de la máscara)
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(e.r, 6, 4), ps1Material({ color: '#e8e0d0' }));
        sclera.position.set(e.x, e.y, e.z); sclera.scale.set(1.3, 0.8, 0.5); holder.add(sclera);
        const iris = new THREE.Mesh(new THREE.SphereGeometry(e.r * 0.55, 6, 4), ps1Material({ color: '#5a3418' }));
        iris.position.set(e.x, e.y - e.r * 0.1, e.z + e.r * 0.3); iris.scale.z = 0.5; holder.add(iris);
        const lid = new THREE.Mesh(new THREE.BoxGeometry(e.r * 2.8, e.r * 0.5, e.r), ps1Material({ color: '#3a3438' }));
        lid.position.set(e.x, e.y + e.r * 0.7, e.z + e.r * 0.1); holder.add(lid);
        continue;
      }
      const eye = new THREE.Mesh(new THREE.SphereGeometry(e.r, 6, 4), black);
      eye.position.set(e.x, e.y, e.z);
      eye.scale.z = 0.5;
      holder.add(eye);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(e.r * 0.35, 4, 3), white);
      shine.position.set(e.x + e.r * 0.3 * Math.sign(e.x), e.y + e.r * 0.35, e.z + e.r * 0.45);
      holder.add(shine);
    }
  };
  // Acepta un .glb o un módulo .js que exporta el .glb en base64
  if (url.endsWith('.js')) {
    import(url).then(({ default: b64 }) => {
      const bin = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      loader.parse(bin.buffer, '', onLoad);
    });
  } else loader.load(url, onLoad);
  let base = 0;
  return {
    group,
    update(t) { holder.rotation.z = Math.sin(t * 1.6) * 0.015; holder.position.x = 0; base = t; },
  };
}
