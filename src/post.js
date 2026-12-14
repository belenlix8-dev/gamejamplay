// Render del juego: resolución media (640x360), luz con "tone mapping" tipo cine,
// grano suave, viñeta leve y fundido a negro. Estilo: retro pero más lindo y menos pixelado.
import * as THREE from 'three';
export const W = 640, H = 360;
export function createPixelRenderer(stage, { escala = 1 } = {}) {   // escala < 1 → más pixelado
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  const RW = Math.round(W * escala), RH = Math.round(H * escala);
  renderer.setSize(RW, RH, false);
  renderer.domElement.style.imageRendering = 'pixelated';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);
  const target = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: escala < 1 ? 0 : 2 });
  const post = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: target.texture }, uFade: { value: 0 }, uTime: { value: 0 }, uExposure: { value: 1.6 }, uSepia: { value: 0 }, uVig: { value: 0.55 }, uNiveles: { value: 0 }, uRes: { value: new THREE.Vector2(RW, RH) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tScene; uniform float uFade, uTime, uExposure, uSepia, uNiveles, uVig; uniform vec2 uRes; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb * uExposure;
        c = aces(c);
        c = pow(c, vec3(1. / 2.2));
        c = mix(c, c * vec3(1.03, 1.0, .97), .5);           // un toque cálido
        float l = dot(c, vec3(.3, .59, .11));
        c = mix(c, vec3(l) * vec3(1.08, .96, .78) + c * .12, uSepia);   // gradación sepia, apagada
        if (uNiveles > 0.) {                                    // pocos colores con tramado, como la PS1
          float b = fract(sin(dot(floor(vUv * uRes), vec2(12.9898, 78.233))) * 43758.5453) - .5;
          c = floor(c * uNiveles + .5 + b * .6) / uNiveles;
        }
        c += (hash(vUv * 640.) - .5) * .035;                   // grano de película
        vec2 d = vUv - .5; c *= clamp(1. - dot(d, d) * uVig, 0., 1.);   // viñeta (más fuerte en la mesada)
        c *= 1. - uFade;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const postScene = new THREE.Scene();
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    renderer,
    setFade(v) { post.uniforms.uFade.value = v; },
    setExposure(v) { post.uniforms.uExposure.value = v; },
    setVignette(v) { post.uniforms.uVig.value = v; },
    setGrade({ sepia = 0, niveles = 0 } = {}) { post.uniforms.uSepia.value = sepia; post.uniforms.uNiveles.value = niveles; },
    render(scene, cam) {
      post.uniforms.uTime.value = performance.now() * 0.001 % 100;
      renderer.setRenderTarget(target); renderer.render(scene, cam);
      renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    },
  };
}
// Texto nítido en carteles: se dibuja 4 veces más grande y se suaviza.
export function textTexture(w, h, draw) {
  const k = 4, c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
  const g = c.getContext('2d'); g.scale(k, k); g.imageSmoothingEnabled = false; draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
