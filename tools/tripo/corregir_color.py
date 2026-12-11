# Saca las manchas grises/azuladas de la textura de color de un modelo de Tripo (rama prueba-empanada-3d).
# Uso: python3 corregir_color.py modelo_tripo.glb basecolor_corregida.jpg
# Busca los píxeles donde el rojo casi no supera al azul (en la masa dorada el rojo siempre gana por mucho)
# y los rellena con el color de alrededor (inpaint). La geometría no se toca.
import sys, json, struct, cv2, numpy as np
src, out = sys.argv[1:3]
b = open(src, 'rb').read(); cl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + cl]); off = 20 + cl + 8
im_i = j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']; bv = j['bufferViews'][j['images'][j['textures'][im_i]['source']]['bufferView']]
im = cv2.imdecode(np.frombuffer(b[off + bv.get('byteOffset', 0): off + bv.get('byteOffset', 0) + bv['byteLength']], np.uint8), cv2.IMREAD_COLOR)
bb, gg, rr = [c.astype(int) for c in cv2.split(im)]
mask = cv2.dilate(((rr - bb) < 120).astype(np.uint8) * 255, np.ones((3, 3), np.uint8), iterations=3)
print('píxeles corregidos: %.2f%%' % (100 * (mask > 0).mean()))
cv2.imwrite(out, cv2.inpaint(im, mask, 12, cv2.INPAINT_TELEA), [cv2.IMWRITE_JPEG_QUALITY, 90])
