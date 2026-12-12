# Reduce un .glb de Tripo (con textura) a pocas caras y pasa el color de la textura a color de vértice
# (el mismo formato que usan los otros personajes). Uso: texturas_a_vertices.py entrada.glb salida.glb [caras]
import trimesh, numpy as np, fast_simplification as fs, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; caras = int(sys.argv[3]) if len(sys.argv) > 3 else 6000
m = trimesh.load(src, force='mesh')
img = m.visual.material.baseColorTexture.convert('RGB'); img = img.resize((1024, 1024), Image.LANCZOS)   # versión chica = promedia el detalle fino
arr = np.asarray(img)
import cv2
vacio = (arr.max(axis=2) < 12).astype(np.uint8) * 255   # píxeles negros sin pintar entre las islas del atlas: se rellenan con el color de al lado (evita las manchas oscuras)
vacio = cv2.dilate(vacio, np.ones((3, 3), np.uint8))
arr = cv2.inpaint(arr, vacio, 6, cv2.INPAINT_TELEA)
tex = arr.astype(np.float32) / 255.0
print('original', len(m.faces), 'caras · textura', img.size)
v, f = fs.simplify(m.vertices.astype(np.float32), m.faces, target_reduction=1 - caras / len(m.faces))
new = trimesh.Trimesh(v, f, process=True)
print('reducido', len(new.faces), 'caras', len(new.vertices), 'vértices')
# para cada vértice nuevo: punto más cercano de la malla original → UV → color
pts, dist, tri = trimesh.proximity.closest_point(m, new.vertices)
bary = trimesh.triangles.points_to_barycentric(m.triangles[tri], pts)
bary = np.nan_to_num(bary, nan=1/3)
uv = (m.visual.uv[m.faces[tri]] * bary[:, :, None]).sum(1)
u = np.clip(uv[:, 0], 0, 1) * (tex.shape[1] - 1); w = np.clip(1 - uv[:, 1], 0, 1) * (tex.shape[0] - 1)
x0, y0 = np.floor(u).astype(int), np.floor(w).astype(int); x1, y1 = np.minimum(x0 + 1, tex.shape[1] - 1), np.minimum(y0 + 1, tex.shape[0] - 1)
fx, fy = (u - x0)[:, None], (w - y0)[:, None]
col = tex[y0, x0] * (1 - fx) * (1 - fy) + tex[y0, x1] * fx * (1 - fy) + tex[y1, x0] * (1 - fx) * fy + tex[y1, x1] * fx * fy
# manchas oscuras de las costuras del atlas: un vértice mucho más oscuro que el promedio de sus vecinos se reemplaza por ese promedio
import scipy.sparse as sp
E_ = new.edges_unique; n_ = len(new.vertices)
A = sp.coo_matrix((np.ones(len(E_) * 2), (np.r_[E_[:, 0], E_[:, 1]], np.r_[E_[:, 1], E_[:, 0]])), shape=(n_, n_)).tocsr()
deg = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
for _ in range(2):
    prom = A @ col / deg
    lum = col.mean(1); lump = prom.mean(1)
    malo = lum < lump * 0.8
    col = np.where(malo[:, None], prom, col)
new.visual = trimesh.visual.ColorVisuals(new, vertex_colors=(np.clip(col, 0, 1) * 255).astype(np.uint8))
new.export(out)
print('guardado', out, 'bbox', np.round(new.bounds, 3).tolist())
