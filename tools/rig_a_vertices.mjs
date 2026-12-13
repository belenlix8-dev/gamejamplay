// Reduce un .glb con esqueleto (oso de Tripo riggeado con Marrow) a pocas caras, conservando
// el esqueleto, los pesos de cada vértice y las animaciones, y pasa el color de la textura a color de vértice
// (el mismo estilo que los otros personajes). Uso:
//   node rig_a_vertices.mjs entrada.glb salida.glb [caras=12000]
// Necesita los paquetes de npm meshoptimizer y jpeg-js.
import fs from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import jpeg from 'jpeg-js';

const [src, out, carasArg] = process.argv.slice(2);
const CARAS = Number(carasArg || 12000);

// ---------- leer el .glb ----------
const bin0 = fs.readFileSync(src);
const jsonLen = bin0.readUInt32LE(12);
const J = JSON.parse(bin0.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const BIN = bin0.subarray(binStart, binStart + bin0.readUInt32LE(20 + jsonLen));
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPED = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
function leer(i) {
  const a = J.accessors[i], bv = J.bufferViews[a.bufferView], T = TYPED[a.componentType], n = NCOMP[a.type];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * T.BYTES_PER_ELEMENT;
  const outA = new T(a.count * n);
  const dv = new DataView(BIN.buffer, BIN.byteOffset);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) outA[k * n + c] = dv[get](off + k * stride + c * T.BYTES_PER_ELEMENT, true);
  return outA;
}
const prim = J.meshes[0].primitives[0];
const P = leer(prim.attributes.POSITION), UV = leer(prim.attributes.TEXCOORD_0);
const JO = leer(prim.attributes.JOINTS_0), WE = leer(prim.attributes.WEIGHTS_0);
const IDX = leer(prim.indices);
const nV = P.length / 3;
console.log('original', IDX.length / 3, 'caras,', nV, 'vértices');

// ---------- textura de color ----------
const texIdx = J.materials[prim.material].pbrMetallicRoughness.baseColorTexture.index;
const img = J.images[J.textures[texIdx].source];
const ibv = J.bufferViews[img.bufferView];
const tex = jpeg.decode(BIN.subarray(ibv.byteOffset || 0, (ibv.byteOffset || 0) + ibv.byteLength), { useTArray: true, maxMemoryUsageInMB: 2048 });
const TW = tex.width, TH = tex.height, TD = tex.data;
console.log('textura', TW, 'x', TH);
// color de un punto UV: promedio de un cuadradito (el detalle fino se pierde igual al reducir),
// salteando los píxeles negros vacíos entre las islas del atlas (evita manchas oscuras en las costuras)
const R = Math.max(1, Math.round(TW / 512));
function colorUV(u, v) {
  const cx = Math.round(Math.min(Math.max(u, 0), 1) * (TW - 1)), cy = Math.round(Math.min(Math.max(v, 0), 1) * (TH - 1));
  let r = 0, g = 0, b = 0, n = 0;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = Math.min(TW - 1, Math.max(0, cx + dx)), y = Math.min(TH - 1, Math.max(0, cy + dy)), o = (y * TW + x) * 4;
    if (Math.max(TD[o], TD[o + 1], TD[o + 2]) < 12) continue;
    r += TD[o]; g += TD[o + 1]; b += TD[o + 2]; n++;
  }
  return n ? [r / n / 255, g / n / 255, b / n / 255] : [TD[(cy * TW + cx) * 4] / 255, TD[(cy * TW + cx) * 4 + 1] / 255, TD[(cy * TW + cx) * 4 + 2] / 255];
}

// ---------- soldar vértices repetidos (costuras de UV) por posición ----------
const mapa = new Map(), remap = new Uint32Array(nV);
const pos = [], col = [], cnt = [], jo = [], we = [];
for (let i = 0; i < nV; i++) {
  const key = `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
  const c = colorUV(UV[i * 2], UV[i * 2 + 1]);
  let k = mapa.get(key);
  if (k === undefined) {
    k = pos.length / 3; mapa.set(key, k);
    pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); col.push(...c); cnt.push(1);
    for (let q = 0; q < 4; q++) { jo.push(JO[i * 4 + q]); we.push(WE[i * 4 + q]); }
  } else { col[k * 3] += c[0]; col[k * 3 + 1] += c[1]; col[k * 3 + 2] += c[2]; cnt[k]++; }
  remap[i] = k;
}
const nW = pos.length / 3;
for (let k = 0; k < nW; k++) for (let c = 0; c < 3; c++) col[k * 3 + c] /= cnt[k];
const idxW = new Uint32Array(IDX.length); for (let i = 0; i < IDX.length; i++) idxW[i] = remap[IDX[i]];
console.log('soldado', nW, 'vértices');

// ---------- reducir (meshoptimizer), cuidando también los cambios de color (ojos, hocico) ----------
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true;
const posF = new Float32Array(pos), colF = new Float32Array(col);
const [idxS, err] = MeshoptSimplifier.simplifyWithAttributes(idxW, posF, 3, colF, 3, [0.6, 0.6, 0.6], null, CARAS * 3, 0.08, []);
console.log('reducido', idxS.length / 3, 'caras, error', err.toFixed(4));

// ---------- compactar ----------
const usado = new Int32Array(nW).fill(-1); let nN = 0;
for (const i of idxS) if (usado[i] < 0) usado[i] = nN++;
const oP = new Float32Array(nN * 3), oC = new Float32Array(nN * 3), oJ = new Uint8Array(nN * 4), oW = new Float32Array(nN * 4);
for (let i = 0; i < nW; i++) { const n = usado[i]; if (n < 0) continue;
  for (let c = 0; c < 3; c++) { oP[n * 3 + c] = posF[i * 3 + c]; oC[n * 3 + c] = colF[i * 3 + c]; }
  let s = 0; for (let q = 0; q < 4; q++) s += we[i * 4 + q];
  for (let q = 0; q < 4; q++) { oJ[n * 4 + q] = jo[i * 4 + q]; oW[n * 4 + q] = s > 0 ? we[i * 4 + q] / s : (q === 0 ? 1 : 0); }
}
const oI = new Uint16Array(idxS.length); for (let i = 0; i < idxS.length; i++) oI[i] = usado[idxS[i]];
if (nN > 65535) throw new Error('demasiados vértices para índices de 16 bits');

// manchas oscuras: un vértice mucho más oscuro que el promedio de sus vecinos toma ese promedio
const vec = Array.from({ length: nN }, () => new Set());
for (let t = 0; t < oI.length; t += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (a !== b) vec[oI[t + a]].add(oI[t + b]);
for (let pasada = 0; pasada < 2; pasada++) {
  const prom = new Float32Array(nN * 3);
  for (let i = 0; i < nN; i++) { let n = 0; for (const j of vec[i]) { for (let c = 0; c < 3; c++) prom[i * 3 + c] += oC[j * 3 + c]; n++; } if (n) for (let c = 0; c < 3; c++) prom[i * 3 + c] /= n; }
  for (let i = 0; i < nN; i++) {
    const l = oC[i * 3] + oC[i * 3 + 1] + oC[i * 3 + 2], lp = prom[i * 3] + prom[i * 3 + 1] + prom[i * 3 + 2];
    if (l < lp * 0.8 && vec[i].size) for (let c = 0; c < 3; c++) oC[i * 3 + c] = prom[i * 3 + c];
  }
}

// normales suaves (promedio por área)
const oN = new Float32Array(nN * 3);
for (let t = 0; t < oI.length; t += 3) {
  const [a, b, c] = [oI[t], oI[t + 1], oI[t + 2]];
  const ux = oP[b * 3] - oP[a * 3], uy = oP[b * 3 + 1] - oP[a * 3 + 1], uz = oP[b * 3 + 2] - oP[a * 3 + 2];
  const vx = oP[c * 3] - oP[a * 3], vy = oP[c * 3 + 1] - oP[a * 3 + 1], vz = oP[c * 3 + 2] - oP[a * 3 + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  for (const v of [a, b, c]) { oN[v * 3] += nx; oN[v * 3 + 1] += ny; oN[v * 3 + 2] += nz; }
}
for (let i = 0; i < nN; i++) { const l = Math.hypot(oN[i * 3], oN[i * 3 + 1], oN[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) oN[i * 3 + c] /= l; }

// ---------- escribir el .glb nuevo: misma jerarquía, esqueleto y animaciones ----------
const partes = []; let largo = 0;
const vistas = [], accs = [];
function agregar(arr, tipo, compType, { target, minmax, normalized } = {}) {
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const pad = (4 - (largo % 4)) % 4; if (pad) { partes.push(Buffer.alloc(pad)); largo += pad; }
  vistas.push({ buffer: 0, byteOffset: largo, byteLength: buf.length, ...(target ? { target } : {}) });
  partes.push(buf); largo += buf.length;
  const n = NCOMP[tipo], a = { bufferView: vistas.length - 1, componentType: compType, count: arr.length / n, type: tipo };
  if (normalized) a.normalized = true;
  if (minmax) { a.min = Array(n).fill(Infinity); a.max = Array(n).fill(-Infinity); for (let k = 0; k < arr.length; k++) { const c = k % n; a.min[c] = Math.min(a.min[c], arr[k]); a.max[c] = Math.max(a.max[c], arr[k]); } }
  accs.push(a); return accs.length - 1;
}
const prim2 = {
  attributes: {
    POSITION: agregar(oP, 'VEC3', 5126, { target: 34962, minmax: true }),
    NORMAL: agregar(oN, 'VEC3', 5126, { target: 34962 }),
    COLOR_0: agregar(oC, 'VEC3', 5126, { target: 34962 }),
    JOINTS_0: agregar(oJ, 'VEC4', 5121, { target: 34962 }),
    WEIGHTS_0: agregar(oW, 'VEC4', 5126, { target: 34962 }),
  },
  indices: agregar(oI, 'SCALAR', 5123, { target: 34963 }),
  mode: 4, material: 0,
};
const copiar = (i) => { const a = J.accessors[i]; const arr = leer(i); const nuevo = agregar(arr, a.type, a.componentType, { minmax: !!a.min }); return nuevo; };
const skins = J.skins.map((s) => ({ ...s, inverseBindMatrices: copiar(s.inverseBindMatrices) }));
const anims = (J.animations || []).map((an) => ({ name: an.name, channels: an.channels, samplers: an.samplers.map((sm) => ({ input: copiar(sm.input), output: copiar(sm.output), interpolation: sm.interpolation })) }));
const J2 = {
  asset: { version: '2.0', generator: 'rig_a_vertices.mjs (Repulgue)', copyright: J.asset.copyright },
  scene: 0, scenes: [{ nodes: J.scenes[J.scene || 0].nodes }], nodes: J.nodes,
  meshes: [{ name: 'sergio', primitives: [prim2] }],
  materials: [{ name: 'color_de_vertice', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.9 } }],
  skins, animations: anims, accessors: accs, bufferViews: vistas, buffers: [{ byteLength: largo }],
};
const binOut = Buffer.concat([...partes, Buffer.alloc((4 - (largo % 4)) % 4)]);
let js = Buffer.from(JSON.stringify(J2)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + binOut.length, 8);
const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length, 0); c1.write('JSON', 4);
const c2 = Buffer.alloc(8); c2.writeUInt32LE(binOut.length, 0); c2.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(out, Buffer.concat([head, c1, js, c2, binOut]));
console.log('guardado', out, nN, 'vértices', oI.length / 3, 'caras', (fs.statSync(out).size / 1024).toFixed(0), 'KB');
