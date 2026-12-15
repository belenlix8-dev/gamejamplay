// Estilo PS1: render en baja resolución, texturas sin suavizar y vértices que "tiemblan".
import * as THREE from 'three';

// Resolución interna del render (después se agranda en pantalla con píxeles visibles).
export const RES_W = 320;
export const RES_H = 240;

// Cuánto se "redondean" los vértices en pantalla. Más bajo = más tembleque PS1.
// Estilo nuevo: tembleque casi imperceptible (más "real sin ser real").
const SNAP = new THREE.Vector2(640, 360);

// Material del juego: luz suave (sin caras planas marcadas) + un poquito de tembleque retro.
export function ps1Material(opts = {}) {
  const { flatShading = false, ...rest } = opts;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, flatShading, ...rest });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnap = { value: SNAP };
    shader.vertexShader = 'uniform vec2 uSnap;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 snapped = gl_Position;
      snapped.xyz /= snapped.w;
      snapped.xy = floor(snapped.xy * uSnap) / uSnap;
      snapped.xyz *= snapped.w;
      gl_Position = snapped;`
    );
  };
  return mat;
}

// Renderer en baja resolución que se estira al tamaño del contenedor.
export function createRenderer(container) {
  let cont = container;   // rama prueba-junta-arreglos: se puede cambiar (si el contenedor se rehace, el tamaño se mide en el nuevo)
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.imageRendering = 'pixelated';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  function resize() {
    const rect = cont.getBoundingClientRect();
    const aspect = rect.width / Math.max(rect.height, 1);
    // Mantenemos la altura interna fija y ajustamos el ancho al formato de la pantalla.
    const h = RES_H;
    const w = Math.round(h * aspect);
    renderer.setSize(w, h, false);
    return aspect;
  }
  return { renderer, resize, setContainer(c) { cont = c; } };
}
