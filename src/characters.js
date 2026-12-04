// Personajes low-poly armados con cajas y conos (estilo PS1).
// Cada personaje devuelve { group, parts, update(t) } para poder animarlo.
import * as THREE from 'three';
import { ps1Material } from './ps1.js';
import * as T from './textures.js';

const m = (map) => ps1Material({ map });

// Caja con un material, o con 6 materiales en este orden: derecha, izquierda, arriba, abajo, frente, atrás.
function box(w, h, d, mats, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  mesh.position.set(x, y, z);
  return mesh;
}

// Cara de una caja: todas iguales menos el frente (y opcionalmente la espalda).
function faced(side, front, back = side) {
  return [side, side, side, side, front, back];
}

// Grupo con el punto de giro arriba (para brazos y piernas que se balancean).
function limb(mesh, pivotY) {
  const g = new THREE.Group();
  g.position.y = pivotY;
  mesh.position.y -= pivotY;
  g.add(mesh);
  return g;
}

// ===================== PROTAGONISTA: humano disfrazado de lobo =====================
export function buildLobo() {
  const furTex = T.fur('#7d828c', '#646873', '#959aa3', 3);
  const fur = m(furTex);
  const furLight = m(T.fur('#b9bcc2', '#a3a6ad', '#cfd1d5', 4));
  const furDark = m(T.fur('#55585f', '#45474d', '#66696f', 5));
  const skin = m(T.solid('#d9a982')); // piel humana: manos y cuello que asoman (PISTAS)

  const group = new THREE.Group();

  // Piernas
  const legL = limb(box(0.34, 0.8, 0.36, fur, -0.22, 0.4, 0), 0.8);
  const legR = limb(box(0.34, 0.8, 0.36, fur, 0.22, 0.4, 0), 0.8);
  legL.add(box(0.38, 0.14, 0.48, furDark, -0.22, -0.73, 0.06));
  legR.add(box(0.38, 0.14, 0.48, furDark, 0.22, -0.73, 0.06));
  group.add(legL, legR);

  // Torso: pecho con parche al frente, cierre en la espalda
  const torso = box(0.95, 0.95, 0.6, faced(fur, m(T.wolfChest()), m(T.wolfBack())), 0, 1.27, 0);
  group.add(torso);

  // Cuello humano que asoma entre la cabeza y el disfraz (PISTA)
  group.add(box(0.36, 0.12, 0.34, skin, 0, 1.8, 0));

  // Brazos con MANOS HUMANAS (al disfraz le faltan los guantes)
  const armL = limb(box(0.26, 0.78, 0.3, fur, -0.62, 1.32, 0), 1.7);
  const armR = limb(box(0.26, 0.78, 0.3, fur, 0.62, 1.32, 0), 1.7);
  armL.add(box(0.2, 0.2, 0.22, skin, -0.62, -0.68, 0));
  armR.add(box(0.2, 0.2, 0.22, skin, 0.62, -0.68, 0));
  group.add(armL, armR);

  // Cabeza (máscara de lobo)
  const head = new THREE.Group();
  head.position.y = 2.2;
  head.add(box(0.78, 0.66, 0.7, faced(fur, m(T.wolfMaskFace())), 0, 0, 0));
  head.add(box(0.38, 0.28, 0.36, faced(furLight, m(T.wolfSnoutFront())), 0, -0.16, 0.5));
  const earGeo = new THREE.ConeGeometry(0.15, 0.34, 4);
  const earL = new THREE.Mesh(earGeo, fur); earL.position.set(-0.24, 0.45, 0); earL.rotation.y = Math.PI / 4;
  const earR = new THREE.Mesh(earGeo, fur); earR.position.set(0.24, 0.45, 0); earR.rotation.y = Math.PI / 4;
  head.add(earL, earR);
  group.add(head);

  // Cola de peluche
  const tail = new THREE.Group();
  tail.position.set(0, 0.95, -0.3);
  const tailMesh = box(0.2, 0.2, 0.6, furLight, 0, -0.15, -0.28);
  tailMesh.rotation.x = 0.6;
  tail.add(tailMesh);
  group.add(tail);

  return {
    group,
    update(t) {
      // respiración y un poquito de nervios
      torso.scale.y = 1 + Math.sin(t * 2) * 0.015;
      head.rotation.z = Math.sin(t * 1.3) * 0.05;
      head.rotation.y = Math.sin(t * 0.7) * 0.15;
      armL.rotation.x = Math.sin(t * 2) * 0.05;
      armR.rotation.x = -Math.sin(t * 2) * 0.05;
      tail.rotation.y = Math.sin(t * 3) * 0.25;
    },
  };
}

// ===================== LA ESPOSA: cierva =====================
export function buildCierva() {
  const fur = m(T.spottedFur('#b7834f', '#a07144', '#f1e3c6', 9));
  const plain = m(T.fur('#b7834f', '#a07144', '#c49564', 10));
  const cream = m(T.solid('#e8d3b2'));
  const hoof = m(T.solid('#3a2a22'));
  const pink = m(T.solid('#e7a9a0'));
  const scarfMat = m(T.scarf());

  const group = new THREE.Group();

  // Patitas finas con pezuñas
  const legL = limb(box(0.18, 0.85, 0.2, plain, -0.16, 0.43, 0), 0.85);
  const legR = limb(box(0.18, 0.85, 0.2, plain, 0.16, 0.43, 0), 0.85);
  legL.add(box(0.2, 0.12, 0.24, hoof, -0.16, -0.8, 0.02));
  legR.add(box(0.2, 0.12, 0.24, hoof, 0.16, -0.8, 0.02));
  group.add(legL, legR);

  // Torso más chico, panza clara
  const torso = box(0.62, 0.8, 0.44, faced(fur, m(T.makeTexture(16, 16, ({ rect }) => {
    rect(0, 0, 16, 16, '#b7834f');
    rect(4, 2, 8, 14, '#e8d3b2');
  }))), 0, 1.25, 0);
  group.add(torso);

  // Pañuelo al cuello
  group.add(box(0.5, 0.14, 0.42, scarfMat, 0, 1.68, 0));
  const knot = box(0.16, 0.16, 0.08, scarfMat, 0.1, 1.6, 0.24);
  knot.rotation.z = 0.5;
  group.add(knot);

  // Bracitos
  const armL = limb(box(0.16, 0.62, 0.18, plain, -0.4, 1.28, 0), 1.6);
  const armR = limb(box(0.16, 0.62, 0.18, plain, 0.4, 1.28, 0), 1.6);
  armL.add(box(0.17, 0.1, 0.19, hoof, -0.4, -0.65, 0));
  armR.add(box(0.17, 0.1, 0.19, hoof, 0.4, -0.65, 0));
  group.add(armL, armR);

  // Cabeza con ojos grandes y orejas enormes
  const head = new THREE.Group();
  head.position.y = 2.05;
  head.add(box(0.58, 0.56, 0.5, faced(plain, m(T.doeFace())), 0, 0, 0));
  head.add(box(0.3, 0.24, 0.26, faced(cream, m(T.doeSnoutFront())), 0, -0.16, 0.36));
  const earL = new THREE.Group(); earL.position.set(-0.34, 0.18, 0);
  const earR = new THREE.Group(); earR.position.set(0.34, 0.18, 0);
  earL.add(box(0.36, 0.18, 0.05, faced(plain, pink), -0.14, 0, 0));
  earR.add(box(0.36, 0.18, 0.05, faced(plain, pink), 0.14, 0, 0));
  earL.rotation.z = 0.35; earR.rotation.z = -0.35;
  head.add(earL, earR);
  group.add(head);

  // Colita blanca
  group.add(box(0.14, 0.18, 0.1, cream, 0, 1.0, -0.26));

  return {
    group,
    update(t) {
      torso.scale.y = 1 + Math.sin(t * 2.4) * 0.015;
      head.rotation.z = Math.sin(t * 1.1) * 0.08;
      // las orejas se mueven de a ratos, como un animalito atento
      const twitch = Math.max(0, Math.sin(t * 1.7)) ** 8;
      earL.rotation.z = 0.35 + twitch * 0.4;
      earR.rotation.z = -0.35 - Math.max(0, Math.sin(t * 1.7 + 1.5)) ** 8 * 0.4;
    },
  };
}

export const CHARACTERS = [
  {
    id: 'lobo',
    build: buildLobo,
    titulo: 'Protagonista',
    nombre: 'Nombre a definir',
    especie: 'Humano disfrazado de lobo',
    descripcion: 'Trabaja de noche en la casa de empanadas buscando a su esposa. Pistas que lo pueden delatar: manos humanas, cuello sin pelo, ojos humanos detrás de la máscara y el cierre en la espalda.',
  },
  {
    id: 'cierva',
    build: buildCierva,
    titulo: 'La esposa',
    nombre: 'Nombre a definir',
    especie: 'Cierva',
    descripcion: 'Tierna, de ojos grandes y orejas que se mueven solas. Desapareció en este barrio. ¿Sabe lo que es en realidad su marido?',
  },
];
