"""Plantillas para pintar (frente y espalda) a partir de un .glb reducido.
Uso: python3 tools/plantilla_glb.py models/lobo.glb salida_prefijo
Guarda <prefijo>_frente.png, <prefijo>_espalda.png y <prefijo>_marco.json (para después proyectar la pintura)."""
import sys, json, numpy as np, trimesh
from PIL import Image, ImageDraw
src, pre = sys.argv[1], sys.argv[2]
m = trimesh.load(src, force='mesh'); v = m.vertices
pad = 0.04
X0, X1 = v[:, 0].min() - pad, v[:, 0].max() + pad
Y0, Y1 = v[:, 1].min() - pad, v[:, 1].max() + pad
S = int(1400 / (Y1 - Y0))
W, H = int((X1 - X0) * S), int((Y1 - Y0) * S)
for back in (False, True):
    img = Image.new('RGB', (W, H), 'white'); d = ImageDraw.Draw(img)
    sgn = -1 if back else 1
    tri = m.triangles; n = m.face_normals
    for i in np.argsort(tri[:, :, 2].mean(1) * sgn):
        if n[i, 2] * sgn <= 0: continue
        t = tri[i]
        pts = [(((x * sgn) - (X0 if not back else -X1)) * S, H - (y - Y0) * S) for x, y in zip(t[:, 0], t[:, 1])]
        l = int(222 + 28 * np.clip(n[i] @ np.array([0.3 * sgn, 0.5, 0.8 * sgn]), 0, 1))
        d.polygon(pts, fill=(l, l, l), outline=(212, 212, 212))
    a = np.array(img); msk = a.min(2) < 250
    e = (msk ^ np.roll(msk, 1, 0)) | (msk ^ np.roll(msk, 1, 1)) | (msk ^ np.roll(msk, -1, 0)) | (msk ^ np.roll(msk, -1, 1))
    a[e] = (40, 40, 40)
    Image.fromarray(a).save(f"{pre}_{'espalda' if back else 'frente'}.png")
json.dump(dict(S=S, X0=X0, X1=X1, Y0=Y0, Y1=Y1, W=W, H=H), open(f'{pre}_marco.json', 'w'))
print(W, H)
