// Render en baja resolución (384x216) + filtro de paleta con tramado tipo PS1 + fundido a negro.
import * as THREE from 'three';
export const W = 384, H = 216;
export function createPixelRenderer(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  stage.prepend(renderer.domElement);
  const target = new THREE.WebGLRenderTarget(W, H, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
  const post = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: target.texture }, uFade: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform sampler2D tScene; uniform float uFade; varying vec2 vUv;
      float bayer(vec2 p){
        int x = int(mod(p.x, 4.)), y = int(mod(p.y, 4.)); int i = x + y * 4;
        float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
        for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16. - .5;
        return 0.;
      }
      void main(){
        vec3 c = texture2D(tScene, vUv).rgb;
        c = pow(c, vec3(1. / 2.2));
        c = mix(c, c * vec3(1.06, .96, .86), .5);
        float l = dot(c, vec3(.3, .59, .11));
        c = mix(vec3(l), c, .82);
        c *= 1. - uFade;
        float levels = 20.;
        c = floor(c * levels + bayer(gl_FragCoord.xy) + .5) / levels;
        vec2 d = vUv - .5; c *= 1. - dot(d, d) * .9;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const postScene = new THREE.Scene();
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    renderer,
    setFade(v) { post.uniforms.uFade.value = v; },
    render(scene, cam) {
      renderer.setRenderTarget(target); renderer.render(scene, cam);
      renderer.setRenderTarget(null); renderer.render(postScene, postCam);
    },
  };
}
