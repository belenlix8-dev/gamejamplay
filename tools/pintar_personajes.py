"""Reduce los .glb de Hunyuan3D a ~3200 caras y los pinta por zonas (colores planos por cara, estilo PS1).
Uso: python3 tools/pintar_personajes.py entrada.glb salida.glb oso|zorro|cuervo|perro
Imprime la posición de los ojos para ponerla en characters.js."""
import sys, json, numpy as np, trimesh, fast_simplification as fs

def hx(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)

def cargar(path, caras=3200):
    sc = trimesh.load(path)
    g = list(sc.geometry.values()) if hasattr(sc, 'geometry') else [sc]
    m = trimesh.util.concatenate(g) if len(g) > 1 else g[0]
    v, f = fs.simplify(m.vertices.astype(np.float32), m.faces, target_reduction=1 - caras / len(m.faces))
    v = v.astype(float)
    v[:, 0] -= (v[:, 0].min() + v[:, 0].max()) / 2      # centrar en X
    return trimesh.Trimesh(v, f, process=True)

# ---- reglas de color por personaje: reciben t (altura 0-1), u (lado), zr (frente), nz (normal frontal) ----
def oso(t, u, zr, nz, H):
    FUR, FURL, APRON, SHIRT, PANTS, SHOE, NOSE = map(hx, ['#7a4e32', '#b58a62', '#7a2e2e', '#cdbf9f', '#4a4036', '#2e2420', '#241612'])
    col = np.tile(FUR, (len(t), 1))
    col[(t < 0.34)] = PANTS
    col[(t < 0.07)] = SHOE
    body = (t >= 0.3) & (t < 0.69)
    col[body & (u < 0.22)] = SHIRT
    col[body & (u >= 0.2) & (t > 0.5)] = SHIRT                       # mangas
    col[body & (u >= 0.2) & (t <= 0.5)] = FUR                        # antebrazos y manos
    col[(t >= 0.26) & (t < 0.66) & (u < 0.17) & (nz > 0.25)] = APRON  # delantal
    col[(t >= 0.7) & (zr > 0.3 * H * 0 + 0.30 - 0.0)] = FUR
    snout = (t > 0.72) & (t < 0.87) & (zr > 0.31)
    col[snout] = FURL
    col[(t > 0.74) & (t < 0.84) & (zr > 0.325) & (u < 0.03)] = NOSE
    return col

def zorro(t, u, zr, nz, H):
    FUR, MUZ, CARD, SHIRT, TIE, PANTS, SHOE, EAR = map(hx, ['#b0602e', '#ead2b4', '#5c6a3a', '#e4d8c4', '#5a3428', '#5c3c2c', '#3a2622', '#3a2418'])
    col = np.tile(FUR, (len(t), 1))
    col[t < 0.34] = PANTS
    col[t < 0.08] = SHOE
    body = (t >= 0.34) & (t < 0.69)
    col[body & (t > 0.45) | (body & (u < 0.2))] = CARD
    col[body & (u >= 0.2) & (t <= 0.45)] = FUR                       # manos
    col[body & (t > 0.55) & (u < 0.05) & (nz > 0.25)] = SHIRT        # camisa en V
    col[body & (t > 0.42) & (u < 0.028) & (nz > 0.25)] = TIE
    head = t >= 0.7
    col[head & (t < 0.86) & (zr > 0.24)] = MUZ
    col[head & (t < 0.8) & (u > 0.04) & (nz > 0.1)] = MUZ
    col[head & (t > 0.9) & (u > 0.03)] = EAR
    return col

def cuervo(t, u, zr, nz, H):
    FEA, COAT, LEG, SHOE, BEAK, GOLD = map(hx, ['#2a2630', '#3e2e3a', '#241f2a', '#16131a', '#b89448', '#c8a050'])
    col = np.tile(FEA, (len(t), 1))
    col[t < 0.34] = COAT
    col[(t < 0.2) & (u < 0.12)] = LEG
    col[t < 0.07] = SHOE
    body = (t >= 0.3) & (t < 0.69)
    col[body & (u < 0.22)] = COAT
    col[body & (u >= 0.19) & (t > 0.47)] = COAT
    col[body & (u >= 0.19) & (t <= 0.47)] = FEA
    col[(t >= 0.62) & (t < 0.69) & (u < 0.09) & (nz > 0.2)] = GOLD   # cadena
    col[(t >= 0.7) & (t < 0.9) & (zr > 0.335)] = BEAK                # pico
    col[(t >= 0.7) & (t < 0.9) & (zr > 0.335) & (t < 0.775)] = hx('#9a7a38')
    return col

def perro(t, u, zr, nz, H):
    FUR, FURL, UNI, UNID, CAP, EAR, SHOE, BADGE, BELT = map(hx, ['#b07a4a', '#e0c8a0', '#44587a', '#2e3a52', '#2e3344', '#6a4430', '#1c1c20', '#d0a040', '#1a1a1e'])
    col = np.tile(FUR, (len(t), 1))
    col[t < 0.34] = UNID
    col[t < 0.08] = SHOE
    body = (t >= 0.34) & (t < 0.69)
    col[body & (u < 0.2)] = UNI
    col[body & (u >= 0.18) & (t > 0.46)] = UNI
    col[body & (u >= 0.18) & (t <= 0.46)] = FUR                      # manos
    col[(t >= 0.44) & (t < 0.48) & (u < 0.2)] = BELT
    col[(t >= 0.58) & (t < 0.62) & (u > 0.05) & (u < 0.09) & (nz > 0.25)] = BADGE
    head = t >= 0.7
    col[head & (t < 0.86) & (zr > 0.3)] = FURL
    col[head & (u > 0.13) & (t < 0.93)] = EAR                        # orejas caídas
    col[t >= 0.9] = CAP
    col[(t >= 0.86) & (t < 0.93) & (zr > 0.3)] = CAP                 # visera
    return col

def lobo(t, u, zr, nz, H):
    # humano disfrazado: pelaje gris de disfraz, pero cuello y manos de piel humana
    FUR, FURL, SKIN, SHIRT, APRON, PANTS, BOOT, NOSE = map(hx, ['#6e6a70', '#a8a0a0', '#c98a5e', '#c8bca4', '#6a6440', '#3e3c4a', '#3a2c24', '#1e1a1c'])
    col = np.tile(FUR, (len(t), 1))
    col[t < 0.34] = PANTS
    col[t < 0.08] = BOOT
    body = (t >= 0.34) & (t < 0.69)
    col[body & (u < 0.21)] = SHIRT
    col[body & (u >= 0.18) & (t > 0.47)] = SHIRT                     # mangas arremangadas
    col[body & (u >= 0.18) & (t <= 0.47) & (t > 0.41)] = FUR         # antebrazo del disfraz
    col[body & (u >= 0.18) & (t <= 0.41)] = SKIN                     # manos humanas
    col[(t >= 0.2) & (t < 0.6) & (u < 0.15) & (nz > 0.3)] = APRON    # delantal
    col[(t >= 0.66) & (t < 0.715) & (u < 0.06)] = SKIN               # cuello humano
    head = t >= 0.715
    col[head & (t < 0.84) & (zr > 0.25)] = FURL                      # hocico
    col[head & (t < 0.82) & (t > 0.79) & (zr > 0.295)] = NOSE
    return col

REGLAS = dict(lobo=lobo, oso=oso, zorro=zorro, cuervo=cuervo, perro=perro)

def main(src, dst, quien):
    m = cargar(src)
    v = m.vertices
    ymin, ymax = v[:, 1].min(), v[:, 1].max(); H = ymax - ymin
    c = m.triangles_center
    t = (c[:, 1] - ymin) / H
    u = np.abs(c[:, 0]) / H
    zr = (c[:, 2] - v[:, 2].min()) / H
    nz = m.face_normals[:, 2]
    col = REGLAS[quien](t, u, zr, nz, H)
    col = col * (0.9 + 0.2 * np.random.default_rng(5).random((len(c), 1)))
    col = np.clip(col, 0, 255).astype(np.uint8)
    tris = m.triangles.reshape(-1, 3).astype(np.float32)
    vc = np.repeat(np.hstack([col, np.full((len(col), 1), 255, np.uint8)]), 3, axis=0)
    trimesh.Trimesh(tris, np.arange(len(tris)).reshape(-1, 3), vertex_colors=vc, process=False).export(dst)
    # posición de los ojos: sobre la superficie de la cara a ~82% de la altura
    ojos = []
    for sx in (-1, 1):
        ex, ey = sx * 0.045 * H, ymin + 0.83 * H
        cerca = v[(np.abs(v[:, 0] - ex) < 0.03 * H) & (np.abs(v[:, 1] - ey) < 0.03 * H) & (v[:, 2] > v[:, 2].min() + 0.2 * H)]
        z = cerca[:, 2].max() if len(cerca) else 0.2 * H
        ojos.append(dict(x=round(ex, 3), y=round(ey, 3), z=round(float(z) - 0.004, 3), r=round(0.022 * H, 3)))
    print(json.dumps(dict(caras=len(m.faces), alto=round(H, 3), ojos=ojos)))

if __name__ == '__main__':
    main(*sys.argv[1:4])
