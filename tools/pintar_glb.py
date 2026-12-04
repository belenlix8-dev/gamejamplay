import trimesh, numpy as np, fast_simplification as fs, sys
src, out = sys.argv[1], sys.argv[2]
m = trimesh.load(src, force='mesh')
v, f = fs.simplify(m.vertices.astype(np.float32), m.faces, target_reduction=0.9925)
mesh = trimesh.Trimesh(v, f, process=True)
print('caras', len(mesh.faces))
c = mesh.triangles_center
x, y, z = c[:,0], c[:,1], c[:,2]
ax = np.abs(x)
def hx(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)], float)
FUR, FURL, CREAM, PINK, SHOE, NOSE, INNER, BELT = map(hx, ['#8a5a3b','#c79a72','#e6d6b8','#a8696f','#5a2f24','#2a1a14','#d9a3a0','#7a4048'])
col = np.tile(FUR, (len(c),1))
skirt = (y > -0.67) & (y < 0.0) & ~((ax >= 0.25) & (y > -0.3))
col[skirt] = PINK
col[(y >= 0.0) & (y < 0.05) & (ax < 0.22)] = BELT
torso = (y >= 0.05) & (y < 0.44) & (ax < 0.2)
col[torso] = CREAM
# brazos: mangas abullonadas arriba, antebrazo con pelo, manos claras
arm = (y > -0.3) & (y < 0.4) & (ax >= np.where(y < 0.05, 0.25, 0.2))
col[arm & (y > 0.08)] = CREAM
col[arm & (y <= 0.08)] = FUR
col[arm & (y < -0.1)] = FURL
col[(y < -0.88)] = SHOE
# cabeza: hocico claro, nariz oscura, oreja interior rosada
col[(y > 0.5) & (y < 0.66) & (z > 0.13)] = FURL
col[(y > 0.5) & (y < 0.66) & (z > 0.24)] = NOSE
col[(y > 0.74) & (ax > 0.16) & (z > 0.0)] = INNER
col[(y > 0.47) & (y < 0.53) & (z > 0.05)] = FURL   # cuello/pechera
# ruido de textura tipo pixel
rng = np.random.default_rng(3)
col *= (0.9 + 0.2*rng.random((len(c),1)))
col = np.clip(col,0,255).astype(np.uint8)
# sin compartir vértices: un color plano por cara
tris = mesh.triangles.reshape(-1,3).astype(np.float32)
faces = np.arange(len(tris)).reshape(-1,3)
vc = np.repeat(np.hstack([col, np.full((len(col),1),255,np.uint8)]), 3, axis=0)
out_m = trimesh.Trimesh(tris, faces, vertex_colors=vc, process=False)
out_m.export(out)
