# Toma el .glb con esqueleto de Tripo (con textura y animación Idle) y lo deja liviano para el juego:
# reduce la malla, pasa a cada vértice nuevo los pesos de hueso y el color de la textura, y conserva esqueleto + animación.
# Uso: oso_rig.py entrada.glb salida.glb [caras]
import json, struct, sys, io, numpy as np, trimesh, fast_simplification as fs, cv2
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; caras = int(sys.argv[3]) if len(sys.argv) > 3 else 12000
raw = open(src, 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + jl]); off = 20 + jl + 8; BIN = raw[off:]
def acc(i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']]
    s = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(BIN, dtype=dt, count=a['count'] * n, offset=s).reshape(a['count'], n)
p = J['meshes'][0]['primitives'][0]['attributes']
P, UV, JT, W = acc(p['POSITION']).astype(np.float64), acc(p['TEXCOORD_0']), acc(p['JOINTS_0']).astype(int), acc(p['WEIGHTS_0']).astype(np.float64)
F = acc(J['meshes'][0]['primitives'][0]['indices']).reshape(-1, 3).astype(np.int64)
mat = J['materials'][J['meshes'][0]['primitives'][0]['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
im = J['images'][J['textures'][mat]['source']]; bv = J['bufferViews'][im['bufferView']]
img = Image.open(io.BytesIO(BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB').resize((1024, 1024), Image.LANCZOS)
arr = np.asarray(img); vac = cv2.dilate((arr.max(axis=2) < 12).astype(np.uint8) * 255, np.ones((3, 3), np.uint8)); arr = cv2.inpaint(arr, vac, 6, cv2.INPAINT_TELEA); tex = arr.astype(np.float32) / 255
print('original', len(F), 'caras')
orig = trimesh.Trimesh(P, F, process=False)
v, f = fs.simplify(P.astype(np.float32), F, target_reduction=1 - caras / len(F))
new = trimesh.Trimesh(v, f, process=True); print('reducido', len(new.faces), 'caras', len(new.vertices), 'vértices')
pts, _, tri = trimesh.proximity.closest_point(orig, new.vertices)
bary = np.nan_to_num(trimesh.triangles.points_to_barycentric(orig.triangles[tri], pts), nan=1 / 3)
vi = F[tri]                                           # 3 vértices originales por vértice nuevo
# color
uv = (UV[vi] * bary[:, :, None]).sum(1); u = np.clip(uv[:, 0], 0, 1) * 1023; w = np.clip(1 - uv[:, 1], 0, 1) * 1023
x0, y0 = np.floor(u).astype(int), np.floor(w).astype(int); x1, y1 = np.minimum(x0 + 1, 1023), np.minimum(y0 + 1, 1023); fx, fy = (u - x0)[:, None], (w - y0)[:, None]
col = tex[y0, x0] * (1 - fx) * (1 - fy) + tex[y0, x1] * fx * (1 - fy) + tex[y1, x0] * (1 - fx) * fy + tex[y1, x1] * fx * fy
import scipy.sparse as sp
E_ = new.edges_unique; n_ = len(new.vertices)
A = sp.coo_matrix((np.ones(len(E_) * 2), (np.r_[E_[:, 0], E_[:, 1]], np.r_[E_[:, 1], E_[:, 0]])), shape=(n_, n_)).tocsr(); deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
for _ in range(5):   # manchas oscuras de las costuras del atlas: un vértice más oscuro que sus vecinos toma el promedio de ellos
    prom = A @ col / deg; col = np.where((col.mean(1) < prom.mean(1) * 0.93)[:, None], prom, col)
# pesos: se suman los de los 3 vértices originales (por su peso baricéntrico) y se quedan los 4 huesos más fuertes
nj = len(J['skins'][0]['joints']); WJ = np.zeros((n_, nj))
for k in range(3):
    for c in range(4): np.add.at(WJ, (np.arange(n_), JT[vi[:, k], c]), bary[:, k] * W[vi[:, k], c])
top = np.argsort(-WJ, axis=1)[:, :4]; tw = np.take_along_axis(WJ, top, 1); tw = tw / np.maximum(tw.sum(1, keepdims=True), 1e-9)
# armado del glb de salida
bufs = []; views = []; accs = []
def add(data, typ, ct, target=None, minmax=False):
    b = np.ascontiguousarray(data).tobytes(); pad = (-len(b)) % 4; start = sum(len(x) for x in bufs); bufs.append(b + b'\0' * pad)
    views.append({'buffer': 0, 'byteOffset': start, 'byteLength': len(b), **({'target': target} if target else {})})
    a = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(data), 'type': typ}
    if minmax: a['min'] = np.min(data, 0).tolist(); a['max'] = np.max(data, 0).tolist()
    accs.append(a); return len(accs) - 1
iP = add(new.vertices.astype('<f4'), 'VEC3', 5126, 34962, True); iC = add(col.astype('<f4'), 'VEC3', 5126, 34962)
iJ = add(top.astype('<u2'), 'VEC4', 5123, 34962); iW = add(tw.astype('<f4'), 'VEC4', 5126, 34962); iI = add(new.faces.astype('<u4').reshape(-1), 'SCALAR', 5125, 34963)
sk = J['skins'][0]; iB = add(acc(sk['inverseBindMatrices']).astype('<f4'), 'MAT4', 5126)
anims = []
for an in J.get('animations', []):
    samp = []
    for s in an['samplers']:
        a_in, a_out = s['input'], s['output']
        ni = add(acc(a_in).astype('<f4').reshape(-1), 'SCALAR', 5126, minmax=False); accs[ni]['min'] = [float(acc(a_in).min())]; accs[ni]['max'] = [float(acc(a_in).max())]
        o = acc(a_out); typ = J['accessors'][a_out]['type']; no = add(o.astype('<f4'), typ, 5126); samp.append({'input': ni, 'output': no, 'interpolation': s.get('interpolation', 'LINEAR')})
    anims.append({'name': an.get('name', 'Idle'), 'samplers': samp, 'channels': an['channels']})
nodes = [dict(n) for n in J['nodes']]
for n in nodes: n.pop('extras', None)
G = {'asset': {'version': '2.0', 'generator': 'tools/oso_rig.py'}, 'scene': 0, 'scenes': J['scenes'], 'nodes': nodes,
     'meshes': [{'primitives': [{'attributes': {'POSITION': iP, 'COLOR_0': iC, 'JOINTS_0': iJ, 'WEIGHTS_0': iW}, 'indices': iI, 'mode': 4}]}],
     'skins': [{'joints': sk['joints'], 'inverseBindMatrices': iB, **({'skeleton': sk['skeleton']} if 'skeleton' in sk else {})}], 'animations': anims,
     'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': sum(len(x) for x in bufs)}]}
js = json.dumps(G).encode(); js += b' ' * ((-len(js)) % 4); binb = b''.join(bufs)
open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(binb), 0x004E4942) + binb)
print('guardado', out, len(binb) // 1024, 'KB')
