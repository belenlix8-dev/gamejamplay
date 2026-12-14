// Fichas de los personajes. Cada uno usa el muñeco de rig.js con sus colores y partes.
// Las referencias (frente/perfil/espalda) son las imágenes de Belen; acá se copian formas y paleta.
import * as THREE from 'three';
import { buildModel, buildRigged } from './modelo3d.js';

import { buildCharacter, box, mesh } from './rig.js';

// rama prueba-oso-esqueleto: Sergio usa el .glb con esqueleto y animación de reposo (false = el oso Pomelo anterior, con esqueleto automático)
export const OSO_RIG = true;

// ---------- dibujitos de ropa (texturas que envuelven el torso: x = 16 es el frente) ----------
const collar = (c) => (d) => { d.rect(12, 0, 3, 3, c); d.rect(17, 0, 3, 3, c); };
const buttons = (c, x = 16) => (d) => { for (let y = 6; y < 28; y += 6) d.px(x, y, c); };
const belt = (c, buckle) => (d, w, h) => { d.rect(0, h - 4, w, 3, c); if (buckle) d.rect(15, h - 4, 3, 3, buckle); };
const all = (...fns) => (d, w, h) => fns.forEach((f) => f(d, w, h));

export const CHARACTERS = [
  {
    id: 'lobo',
    titulo: 'Protagonista',
    nombre: 'Nombre a definir',
    especie: 'Humano disfrazado de lobo',
    descripcion: 'Busca a su esposa trabajando de noche en la casa de empanadas. Camisa arremangada y delantal de laburo. Lo delatan las manos y el cuello humanos, los ojos detrás de la máscara y el cierre en la espalda.',
    spec: {
      fur: '#6e6a70', furLight: '#a8a0a0',
      face: { mask: '#9c9496', eyes: 'human', brows: '#3a3438' },
      snout: { color: '#8e8688', len: 0.36, w: 0.27, h: 0.22, tip: 0.5, nose: '#3a2e30' },
      headShape: { topNarrow: 0.18, jaw: 0.1 },
      cheekTufts: '#8e8688',
      ears: 'pointy', earH: 0.4, earInner: '#8e8688',
      // camisa de trabajo con mangas arremangadas (la referencia gris de Belen)
      top: {
        color: '#b4aa98',
        draw: all(
          collar('#d0c8b4'),
          (d) => { for (let y = 3; y < 28; y += 6) d.px(16, y, '#8a8070'); },     // botones
          (d, w, h) => { for (let y = 0; y < h; y++) { d.px(0, y, y % 2 ? '#d0d0d0' : '#8a8a8a'); d.px(w - 1, y, y % 2 ? '#8a8a8a' : '#d0d0d0'); } }, // cierre en la espalda
        ),
        sleeveDraw: (d, w, h) => d.rect(0, 9, w, 2, '#8a8070'),
      },
      sleeves: 'short',
      apron: { color: '#8a7a5a', long: true, pocket: true },
      hands: '#c98a5e', handType: 'human', neck: '#c98a5e', neckLen: 0.22, forearm: '#6e6a70', legW: 1.3,   // manos y cuello humanos: delatan al disfraz
      legs: '#4e4a58', shoes: '#3a363e',
      chest: 0.34, waist: 0.3,
      tail: 'bushy', tailColor: '#6e6a70', tailTip: '#a8a0a0',
      extras(group, parts, M) {
        // botas grandes tipo patas y botamangas arremangadas
        parts.legs.forEach((l, i) => {
                    l.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 8), M.color('#5c5868', 63 + i), 0, -0.7, 0));
        });
        // puños de las mangas arremangadas
        parts.arms.forEach((a, i) => a.add(mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 6), M.color('#c8bea8', 65 + i), 0, -0.3, 0)));
        // lazo del delantal en la espalda
        group.add(box(0.26, 0.05, 0.03, M.color('#8a7a5a', 67), 0, 1.2, -0.27));
        group.add(box(0.07, 0.3, 0.03, M.color('#8a7a5a', 68), 0, 1.04, -0.28));
      },
    },
  },
  {
    id: 'cierva',
    titulo: 'La esposa',
    nombre: 'Nombre a definir',
    especie: 'Cierva',
    descripcion: 'Tierna, de ojos grandes y orejas enormes. Desapareció en el barrio. ¿Sabe lo que es en realidad su marido?',
    spec: {
      fur: '#8c5a3c', furLight: '#d8b48e',
      face: { eyes: 'cute', cheeks: '#d8b48e', blush: '#c98478', eyeY: 9 },
      snout: { color: '#d8b48e', len: 0.3, w: 0.2, h: 0.17, tip: 0.6, nose: '#2a1a14', mouth: '#8a4a40' },
      headShape: { topNarrow: 0.12 },
      ears: 'big', earInner: '#d6a4a0',
      headW: 0.5, headH: 0.56, headD: 0.5,
      top: { color: '#d6c2a2', draw: all(collar('#ece0c8'), buttons('#a89070')), sleeveDraw: null },
      sleeves: 'short',
      skirt: { color: '#8e5458', len: 0.78, bottom: 0.5, draw: (d, w, h) => { for (let x = 2; x < w; x += 4) d.rect(x, 2, 1, h - 2, '#7a4448'); } },
      hands: '#8c5a3c', legs: '#8c5a3c', shoes: '#4a2a24',
      chest: 0.3, waist: 0.24,
      tail: 'stub', tailColor: '#d8b48e',
    },
  },
  {
    id: 'sergio',
    titulo: 'Sergio',
    nombre: 'Sergio',
    especie: 'Oso · dueño del local',
    descripcion: 'Dueño de la casa de empanadas. Despistado y buena onda: no sabe nada, y por eso te puede delatar sin querer.',
    spec: {
      fur: '#6e4630', furLight: '#c8a482',
      face: { eyes: 'sleepy', brows: '#3a2418' },
      snout: { color: '#c8a482', len: 0.22, w: 0.32, h: 0.26, tip: 0.8 },
      headShape: { jaw: 0.25 },
      ears: 'round',
      headW: 0.72, headH: 0.64, headD: 0.6,
      top: { color: '#cbb596', draw: collar('#e2d2b8') },
      sleeves: 'short',
      apron: { color: '#7a2e2c', long: true, pocket: true, stains: true },
      hands: '#6e4630', legs: '#3e3232', shoes: '#4a3022',
      chest: 0.44, waist: 0.42, belly: true,
      tail: 'stub',
    },
  },
  {
    id: 'benitez',
    titulo: 'Comisario Benítez',
    nombre: 'Benítez',
    especie: 'Perro · Patrulla Anti-Humanos',
    descripcion: 'Te huele, te hace preguntas trampa y te pide ver las manos. En secreto odia su trabajo.',
    spec: {
      fur: '#94603a', furLight: '#e2d6c8',
      face: { eyes: 'stern', blaze: '#e2d6c8', cheeks: '#e2d6c8' },
      snout: { color: '#e2d6c8', len: 0.34, w: 0.28, h: 0.24, tip: 0.7 },
      ears: 'floppy', earColor: '#8a5530',
      top: {
        color: '#3e4458',
        draw: all(
          buttons('#2a2e3c'),
          (d) => { d.rect(18, 6, 3, 3, '#d0a040'); d.rect(11, 8, 4, 3, '#343a4c'); d.rect(18, 10, 4, 3, '#343a4c'); }, // placa y bolsillos
          belt('#2e2420', '#d0a040'),
        ),
      },
      hands: '#ddd2c4', legs: '#3e4458', shoes: '#3a2a22',
      tail: 'short', tailColor: '#94603a', tailTip: '#e2d6c8',
      extras(group, { head }, M) {
        // gorra de policía
        const cap = M.color('#2e3344', 31);
        const top = mesh(new THREE.CylinderGeometry(0.37, 0.3, 0.14, 8), cap, 0, 0.3, -0.02);
        head.add(top);
        head.add(box(0.46, 0.04, 0.16, M.color('#1e2230', 32), 0, 0.23, 0.26)); // visera
        head.add(box(0.08, 0.08, 0.02, M.color('#d0a040', 33), 0, 0.31, 0.29)); // escudo
        // linterna en el cinturón
        group.add(box(0.07, 0.18, 0.07, M.color('#3a3434', 34), 0.36, 0.96, 0.12));
      },
    },
  },
  {
    id: 'zahir',
    titulo: 'Zahir',
    nombre: 'Zahir',
    especie: 'Cuervo · mercado negro',
    descripcion: 'Consigue comida "alternativa" para tu hambre. Sabe lo que sos desde la primera noche y te cobra en favores.',
    spec: {
      fur: '#3c3236', furLight: '#56484a',
      face: { eyes: 'stern', brows: '#1a1214' },
      snout: { type: 'beak', color: '#857672', len: 0.5, w: 0.11 },
      headShape: { topNarrow: 0.1 },
      ears: 'tuft',
      top: {
        color: '#5c4638',
        draw: all(
          (d) => { d.rect(12, 0, 9, 30, '#241c1e'); },                                  // camisa oscura (saco abierto)
          (d) => { for (let x = 12; x < 21; x++) d.px(x, 6 + Math.round(Math.sin((x - 12) / 2.8) * 2), '#c8a050'); }, // cadena
          (d) => { d.rect(15, 11, 3, 4, '#c8a050'); },                                  // dije
          belt('#2a2020', '#c8a050'),
        ),
      },
      skirt: { color: '#5c4638', len: 0.86, bottom: 0.44, draw: (d) => { d.rect(14, 0, 4, 16, '#2a2224'); d.px(6, 5, '#c8a050'); d.px(25, 8, '#c8a050'); } },
      hands: '#2a2224', legs: '#2a2224', shoes: '#3a2a22',
      chest: 0.36, waist: 0.32,
      extras(group, parts, M) {
        // cuello alto del saco
        group.add(mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.2, 8, 1, true), M.color('#3e2e26', 35), 0, 1.74, -0.02));
        // anillos dorados
        parts.arms.forEach((a) => a.add(box(0.13, 0.03, 0.14, M.color('#c8a050', 36), 0, -0.74, 0)));
      },
    },
  },
  {
    id: 'erica',
    titulo: 'Erica',
    nombre: 'Erica',
    especie: 'Gata · chismosa del barrio',
    descripcion: 'Sabe la vida de todos. Si juntás sus chismes, te llevan a tu esposa… pero le cuenta todo a la Patrulla.',
    spec: {
      fur: '#857a7e', furLight: '#c4b8b6',
      face: { eyes: 'sly', blush: '#b88480', cheeks: '#b4a8a8' },
      snout: { color: '#c4b8b6', len: 0.1, w: 0.2, h: 0.14, tip: 0.7, nose: '#5a3a3a' },
      headShape: { jaw: 0.35, topNarrow: 0.12 },
      cheekTufts: '#857a7e',
      ears: 'pointy', earH: 0.28, earInner: '#d6a4a4',
      top: { color: '#94504e', draw: all(collar('#ece0c8'), buttons('#5a2e2c')) },
      skirt: {
        color: '#d4bea0', len: 0.72, bottom: 0.46,
        draw: (d, w, h) => { for (let i = 0; i < 14; i++) { const x = (i * 7) % w, y = (i * 5) % h; d.px(x, y, '#a85a58'); d.px(x + 1, y, '#a85a58'); d.px(x, y + 1, '#6a7a4a'); } },
      },
      hands: '#857a7e', legs: '#857a7e', shoes: '#5a2a26',
      chest: 0.3, waist: 0.25,
      tail: 'thin', tailColor: '#6e6468',
      extras(group, { head }, M) {
        // bigotes
        const wh = M.color('#e8e0d8', 37);
        [-1, 1].forEach((s) => [0, 1].forEach((i) => {
          const b = box(0.3, 0.012, 0.012, wh, s * 0.3, -0.1 - i * 0.05, 0.27);
          b.rotation.z = s * (0.1 - i * 0.18);
          head.add(b);
        }));
      },
    },
  },
  {
    id: 'ernesto',
    titulo: 'Ernesto',
    nombre: 'Ernesto',
    especie: 'Zorro · vio algo',
    descripcion: 'Vecino astuto que trabaja de noche. Vio algo la noche en que desapareció tu esposa, pero a su libreta le falta una página.',
    spec: {
      fur: '#b0602e', furLight: '#ead2b4',
      face: { eyes: 'sly', cheeks: '#ead2b4' },
      snout: { color: '#ead2b4', len: 0.42, w: 0.2, h: 0.17, tip: 0.45 },
      headShape: { jaw: 0.3, topNarrow: 0.15 },
      cheekTufts: '#ead2b4',
      ears: 'pointy', earH: 0.36, earInner: '#ead2b4',
      top: {
        color: '#5e6a3c',
        draw: all(
          (d) => { for (let y = 0; y < 14; y++) d.rect(16 - Math.floor(y / 3), y, 1 + Math.floor(y / 3) * 2, 1, '#e4d8c4'); }, // escote en V con camisa
          (d) => d.rect(16, 2, 1, 12, '#5a3428'),                                    // corbata
          (d) => { d.rect(20, 10, 4, 4, '#4e5a30'); d.px(21, 9, '#e8e0d0'); d.px(22, 9, '#c84a3a'); }, // bolsillo con libreta
          buttons('#3a3020', 16),
        ),
      },
      hands: '#b0602e', legs: '#5c3c2c', shoes: '#3a2622',
      tail: 'bushy', tailColor: '#b0602e', tailTip: '#ead2b4',
    },
  },
].map((c, i) => ({ ...c, build: () => buildCharacter(c.spec, i * 10 + 1) }));

// Versión de prueba hecha con IA imagen→3D a partir de la ficha de Belén, pintada a mano por código.
CHARACTERS.splice(2, 0, {
  id: 'cierva-ia',
  titulo: 'Esposa (modelo IA)',
  nombre: 'Nombre a definir',
  especie: 'Cierva — prueba con Hunyuan3D',
  descripcion: 'Misma cierva, pero la forma salió de su ficha con IA imagen→3D. La reduje a ~3.000 caras y la pinté estilo PS1.',
  build: () => buildModel({
    url: '../models/cierva.glb.js',
    rig: { skirt: true },
    height: 2.3,
    eyes: [-1, 1].map((sx) => ({ x: sx * 0.075, y: 0.665, z: 0.14, r: 0.022 })),
  }),
});

CHARACTERS.push({
  id: 'oso-ia',
  titulo: 'Sergio (modelo IA)',
  nombre: 'Sergio',
  especie: 'Oso — prueba con Hunyuan3D',
  descripcion: 'Dueño de la casa de empanadas. Forma generada con IA a partir de tu ficha, reducida y pintada por zonas.',
  build: () => buildModel({
    url: '../models/oso.glb.js',
    rig: { armU: 0.2 },
    height: 2.3,
    eyes: [-1, 1].map((sx) => ({ x: sx * 0.056, y: 0.401, z: 0.183, r: 0.019 })),
  }),
});

CHARACTERS.splice(1, 0, {
  id: 'lobo-ia',
  titulo: 'Protagonista (modelo IA)',
  nombre: 'Nombre a definir',
  especie: 'Humano disfrazado de lobo — Hunyuan3D',
  descripcion: 'Hecho con tu ficha gris. Delantal, camisa arremangada, y lo que lo delata: cuello y manos humanos, ojos de persona detrás de la máscara.',
  build: () => buildModel({
    url: '../models/lobo.glb.js',
    height: 2.3,
    eyeStyle: 'human',
    eyes: [-1, 1].map((sx) => ({ x: sx * 0.062, y: 0.451, z: 0.208, r: 0.02 })),
    extras(holder, THREE, mat) {
      // cola del disfraz (la IA no la ve de frente) con cierre gris
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 5), mat({ color: '#6e6a70' }));
      tail.position.set(0, -0.2, -0.27); tail.rotation.x = -2.3; holder.add(tail);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 5), mat({ color: '#a8a0a0' }));
      tip.position.set(0, -0.33, -0.43); tip.rotation.x = -2.3; holder.add(tip);
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.55, 0.01), mat({ color: '#b8b8b8' }));
      zip.position.set(0, 0.2, -0.165); holder.add(zip);
    },
  }),
});

CHARACTERS.push({
  id: 'cuervo-ia',
  titulo: 'Zahir (modelo IA)',
  nombre: 'Zahir',
  especie: 'Cuervo — prueba con Hunyuan3D',
  descripcion: 'Cadena dorada y abrigo oscuro. Forma generada con IA, reducida y pintada por zonas.',
  build: () => buildModel({
    url: '../models/cuervo.glb.js',
    height: 2.3,
    eyes: [-1, 1].map((sx) => ({ x: sx * 0.062, y: 0.451, z: 0.195, r: 0.017 })),
  }),
});

CHARACTERS.push({
  id: 'perro-ia',
  titulo: 'Benítez (modelo IA)',
  nombre: 'Benítez',
  especie: 'Perro — prueba con Hunyuan3D',
  descripcion: 'El policía del barrio. Forma generada con IA, reducida y pintada por zonas.',
  build: () => buildModel({
    url: '../models/perro.glb.js',
    height: 2.3,
    eyes: [-1, 1].map((sx) => ({ x: sx * 0.065, y: 0.471, z: 0.244, r: 0.022 })),
  }),
});

// Modelos de Tripo con textura (los trajo Belen): reducidos a ~12000 caras con el color de la textura pasado a los vértices (tools/texturas_a_vertices.py).
CHARACTERS.push({
  id: 'oso-pomelo',
  titulo: 'Sergio (oso Pomelo)',
  nombre: 'Sergio',
  especie: 'Oso — modelo de Tripo con textura',
  descripcion: 'Dueño de la casa de empanadas. Modelo de Tripo reducido; el color sale de su textura.',
  build: () => OSO_RIG
    ? buildRigged({ url: '../models/oso_pomelo_rig.glb.js', height: 2.3, eyes: [{ x: -0.085, y: 1.61, z: 0.169, r: 0.026 }, { x: 0.093, y: 1.61, z: 0.166, r: 0.026 }] })   // 14/12: le faltaban los ojos; Belen los pidió más abajo y más a la derecha   // con el esqueleto y la animación de reposo que armó Belen (Marrow)
    : buildModel({ url: '../models/oso_pomelo.glb.js', height: 2.3, rig: { armU: 0.2 }, eyes: [] }),
});

CHARACTERS.push({
  id: 'gata-hotel',
  titulo: 'Dueña del hotel (gata)',
  nombre: 'Dueña del hotel',
  especie: 'Gata — modelo de Tripo con textura',
  descripcion: 'Dueña del hotel. Modelo de Tripo reducido; el color sale de su textura.',
  build: () => buildModel({ url: '../models/duena_hotel_gata.glb.js', height: 2.0, eyes: [] }),
});
