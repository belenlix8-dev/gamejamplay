// Empanada de Tripo → versión PS1 para el juego (rama prueba-empanada-3d).
// 1) python3 corregir_color.py original.glb color.jpg   (saca las manchas grises de la textura)
// 2) node convertir_empanada.mjs original.glb salida.glb 0.01 0.05 color.jpg
//    El color corregido pasa a los vértices, la malla se simplifica (~3.000 triángulos) y se le copian
//    las normales suaves del modelo original. Necesita: npm i @gltf-transform/core @gltf-transform/functions meshoptimizer sharp
import { NodeIO } from '@gltf-transform/core';
import { weld, simplify, dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
const [src, out, ratio, err, colorJpg] = process.argv.slice(2);
const io = new NodeIO(); const doc = await io.read(src);
const { data, info } = await sharp(colorJpg).raw().toBuffer({ resolveWithObject: true });
const mat = doc.getRoot().listMaterials()[0];
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const P0 = prim.getAttribute('POSITION'), N0 = prim.getAttribute('NORMAL'), mapaN = new Map(), pp = [0, 0, 0], nn = [0, 0, 0];
const clave = (p) => p.map((v) => Math.round(v * 2000)).join(',');
for (let i = 0; i < P0.getCount(); i++) { P0.getElement(i, pp); N0.getElement(i, nn); const k = clave(pp), a = mapaN.get(k) || [0, 0, 0]; mapaN.set(k, [a[0] + nn[0], a[1] + nn[1], a[2] + nn[2]]); }   // normal suave del modelo original en cada posición
const uv = prim.getAttribute('TEXCOORD_0'), n = uv.getCount(), col = new Float32Array(n * 4), t = [0, 0];
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };   // glTF guarda los colores de vértice en lineal
for (let i = 0; i < n; i++) {
  uv.getElement(i, t); const x = Math.min(info.width - 1, Math.max(0, Math.round(t[0] * (info.width - 1)))), y = Math.min(info.height - 1, Math.max(0, Math.round(t[1] * (info.height - 1))));
  const k = (y * info.width + x) * info.channels; col.set([lin(data[k]), lin(data[k + 1]), lin(data[k + 2]), 1], i * 4);
}
prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(col).setBuffer(uv.getBuffer()));
prim.setAttribute('TEXCOORD_0', null); prim.setAttribute('NORMAL', null);   // se recalculan abajo, desde el original
mat.setBaseColorTexture(null); mat.setNormalTexture(null); mat.setMetallicRoughnessTexture(null); mat.setMetallicFactor(0); mat.setRoughnessFactor(1); mat.setBaseColorFactor([1, 0.93, 0.82, 1]);   // un poco menos naranja: masa horneada
await MeshoptSimplifier.ready;
await doc.transform(weld({ tolerance: 0.001 }), simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +err }), dedup(), prune());
{ const P = prim.getAttribute('POSITION'), m = P.getCount(), arr = new Float32Array(m * 3); let faltan = 0;
  for (let i = 0; i < m; i++) { P.getElement(i, pp); const a = mapaN.get(clave(pp)); if (!a) { faltan++; arr.set([0, 1, 0], i * 3); continue; } const l = Math.hypot(...a) || 1; arr.set([a[0] / l, a[1] / l, a[2] / l], i * 3); }
  prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(arr).setBuffer(P.getBuffer())); console.log('normales sin original:', faltan); }
await io.write(out, doc);
console.log('vértices', prim.getAttribute('POSITION').getCount(), 'triángulos', prim.getIndices().getCount() / 3, 'bytes', fs.statSync(out).size);
