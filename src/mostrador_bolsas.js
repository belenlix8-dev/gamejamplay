// Mostrador con bolsas (prueba, bandera BOLSAS_MOSTRADOR en juego.js).
// Todo hecho en código, sin modelos nuevos ni IA:
//  - cartelitos de cartón viejo parados arriba de la vitrina, uno por sabor (letras de píxel 3×5); ahí no tapan ninguna empanada
//  - estante abajo del mostrador, a la izquierda: 4 bolsas de papel madera con el logo de la casa y una pila de cajas
//  - zona de entrega en el centro del mostrador: vacía; solo se marca mientras la bolsa tiene algo
// y el control para elegir una empanada y meterla en una bolsa (tocando o arrastrando) y llevar la bolsa al centro.
// La bolsa no es un inventario nuevo: muestra lo que ya hay en S.bandeja.
import * as THREE from 'three';

// ---------- letras de píxel 3×5 ----------
const GLIFOS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  J: '001001001101010', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', U: '101101101101111',
  V: '101101101101010', Y: '101101010010010', '.': '000000000000010', ' ': '000000000000000',
};
const anchoTexto = (s) => s.length * 4 - 1;
// dibuja en una textura de w×h (coordenadas de arriba hacia abajo, como una imagen)
function lienzo(w, h) {
  const d = new Uint8Array(w * h * 4);
  const pon = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = ((h - 1 - y) * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  const texto = (s, x0, y0, c) => { let x = x0; for (const ch of s) { const base = ch === 'Ó' ? 'O' : ch, g = GLIFOS[base] || GLIFOS[' '];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r * 3 + k] === '1') pon(x + k, y0 + r, c);
    if (ch === 'Ó') pon(x + 2, y0 - 1, c); x += 4; } };
  const textura = () => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  return { pon, texto, textura };
}
// ruido fijo (siempre igual, para que no cambie entre partidas)
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
const rgb = (hex) => { const c = new THREE.Color(hex); return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)]; };
const mezclar = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v + k))));

const TEXTOS = { carne: ['CARNE'], jyq: ['JAMÓN', 'Y QUESO'], cebolla: ['CEBOLLA', 'Y QUESO'], verdura: ['VERDURA'] };

function texEtiqueta(lineas) {
  const w = 32, h = 14, L = lienzo(w, h), papel = rgb('#d8c49a'), borde = rgb('#7a5636'), tinta = rgb('#3a2214');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const filo = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    let c = filo ? borde : mezclar(papel, (azar() - 0.5) * 18 - (x > w - 6 && y > h - 5 ? 22 : 0));   // cartón con grano y una esquina sucia
    L.pon(x, y, c);
  }
  if (lineas.length === 1) L.texto(lineas[0], Math.floor((w - anchoTexto(lineas[0])) / 2), 5, tinta);
  else lineas.forEach((s, i) => L.texto(s, Math.floor((w - anchoTexto(s)) / 2), 2 + i * 6, tinta));
  return L.textura();
}

function texBolsa() {   // frente de la bolsa: papel madera, pliegues a los costados y el logo de la casa impreso en tinta marrón
  const w = 40, h = 40, L = lienzo(w, h), kraft = rgb('#b48c5c'), tinta = rgb('#3e2414');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (azar() - 0.5) * 14 + (y > h - 4 ? -24 : 0) + (x < 2 || x > w - 3 ? -18 : 0) + (x === 4 || x === w - 5 ? -12 : 0) + (y < 3 ? -10 : 0);
    L.pon(x, y, mezclar(kraft, k));
  }
  for (let x = 4; x < w - 4; x++) { L.pon(x, 7, tinta); L.pon(x, 29, tinta); }                 // dos filetes, como un sello
  L.texto('CASA DE', Math.floor((w - anchoTexto('CASA DE')) / 2), 10, tinta);
  L.texto('EMPANADAS', Math.floor((w - anchoTexto('EMPANADAS')) / 2), 17, tinta);
  for (let y = 0; y < 5; y++) for (let x = -7; x <= 7; x++) if (x * x / 49 + (y - 4.5) * (y - 4.5) / 20 <= 1) L.pon(20 + x, 23 + y, tinta);   // empanada en media luna
  for (let x = -6; x <= 6; x += 2) L.pon(20 + x, 22 + Math.max(0, Math.round(4 - 4.5 * Math.sqrt(Math.max(0, 1 - x * x / 49)))), mezclar(kraft, 20));   // repulgue
  return L.textura();
}

function texCaja() {   // tapa de la caja de cartón con un sello chico
  const w = 32, h = 16, L = lienzo(w, h), carton = rgb('#c9ad7e'), sello = rgb('#6a3a1e');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) L.pon(x, y, mezclar(carton, (azar() - 0.5) * 14 + (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? -30 : 0)));
  for (let y = 4; y < 12; y++) for (let x = 9; x < 23; x++) if (((x - 16) ** 2) / 49 + ((y - 8) ** 2) / 16 <= 1 && ((x - 16) ** 2) / 36 + ((y - 8) ** 2) / 9 >= 1) L.pon(x, y, sello);
  return L.textura();
}

/**
 * Arma lo nuevo del mostrador.
 * ctx: { scene, M, psx, PSX, Y_TAPA, VIT, SAB_X, centro (Vector3 de la zona de entrega) }
 */
export function armarMostrador({ scene, M, psx, PSX, Y_TAPA, VIT, SAB_X, centro }) {
  semilla = 7;
  const grupo = new THREE.Group(); grupo.name = 'mostradorBolsas'; scene.add(grupo);
  const caja = (w, h, d, mat, x, y, z, padre = grupo) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); padre.add(m); return m; };

  // --- cartelitos por sabor, parados sobre el travesaño de adelante de la vitrina (más abajo taparían las empanadas de arriba) ---
  const etiquetas = [];
  const pie = M({ color: '#3a2416' });
  Object.entries(SAB_X).forEach(([k, x], i) => {
    const t = texEtiqueta(TEXTOS[k]);
    const g = new THREE.Group();
    const cart = new THREE.Mesh(new THREE.PlaneGeometry(0.336, 0.147), M({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 }));
    cart.position.y = 0.0735 + 0.012; g.add(cart);
    caja(0.2, 0.016, 0.03, pie, 0, 0.008, -0.012, g);   // taquito de madera que lo sostiene
    g.position.set(x, Y_TAPA + 0.6, VIT.z + 0.25); g.rotation.set(-0.14, 0, [0.02, -0.025, 0.015, -0.02][i]);
    g.userData.sabor = k; grupo.add(g); etiquetas.push(g);
  });

  // --- estante abajo del mostrador (lado de adentro, a la izquierda) ---
  const ZF = 1.475, X0 = -0.92, X1 = 0.52, YB = 0.83, YT = 1.052, P = 0.14, ZE = ZF + P / 2;
  const madera = psx(PSX.madera_oscura, 2, 1, '#6a4428'), maderaOsc = psx(PSX.madera_oscura, 1, 2, '#4a2c1a');
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, YT - YB), M({ color: '#1e140e' })); fondo.position.set((X0 + X1) / 2, (YB + YT) / 2, ZF + 0.003); grupo.add(fondo);
  caja(X1 - X0 + 0.04, 0.035, P, madera, (X0 + X1) / 2, YB - 0.0175, ZE);                       // tabla del estante
  caja(X1 - X0 + 0.04, 0.03, P, maderaOsc, (X0 + X1) / 2, YT + 0.015, ZE);                       // tabla de arriba
  [X0 - 0.0, X1 + 0.0].forEach((x) => caja(0.035, YT - YB + 0.065, P, maderaOsc, x, (YB + YT) / 2, ZE));   // costados
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, 0.05), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.set((X0 + X1) / 2, YB + 0.002, ZF + 0.03); grupo.add(sombra);   // sombra de contacto al fondo del estante

  // bolsas
  const tb = texBolsa(), kraftLado = M({ color: '#94703f' }), kraftTop = M({ color: '#a07a48' });
  const BW = 0.16, BH = 0.17, BD = 0.09, BX = [-0.80, -0.60, -0.40, -0.20], BZ = ZF + 0.06;
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const domoGeo = new THREE.SphereGeometry(0.035, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  function hacerBolsa() {
    const g = new THREE.Group();
    const frente = M({ map: tb, color: '#ffffff' });
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BD), [kraftLado, kraftLado, kraftTop, kraftLado, frente, kraftLado]);
    cuerpo.position.y = BH / 2; g.add(cuerpo);
    const doblez = caja(BW + 0.006, 0.03, BD * 0.55, kraftTop, 0, BH + 0.01, 0, g);              // boca doblada (cerrada)
    const boca = caja(BW - 0.01, 0.004, BD - 0.01, M({ color: '#2a1a10' }), 0, BH + 0.001, 0, g); boca.visible = false;   // boca abierta, se ve adentro
    const domos = [0, 1, 2].map((j) => { const d = new THREE.Mesh(domoGeo, M({ color: '#c88a3e' })); d.scale.set(1.2, 1.1, 0.9); d.position.set(-0.04 + j * 0.04, BH - 0.01, (j % 2 ? 0.012 : -0.012)); d.visible = false; g.add(d); return d; });
    const hit = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.04, BH + 0.08, BD + 0.06), hitMat); hit.position.y = BH / 2 + 0.02; g.add(hit);
    g.userData = { cuerpo, doblez, boca, domos, hit, frente };
    return g;
  }
  const bolsas = BX.map((x, i) => { const g = hacerBolsa(); g.position.set(x, YB, BZ); g.rotation.y = [0.05, -0.04, 0.03, -0.06][i]; g.userData.i = i; g.userData.casa = g.position.clone(); g.userData.hit.userData.bolsa = i; grupo.add(g); return g; });

  // pila de cajas para empanadas, a la derecha de las bolsas
  const tc = texCaja(), cartonLado = M({ color: '#b2956a' }), cartonTapa = M({ map: tc, color: '#ffffff' });
  [0, 1, 2].forEach((j) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.045, 0.14), [cartonLado, cartonLado, cartonTapa, cartonLado, cartonLado, cartonLado]);
    m.position.set(0.24 + [0, 0.012, -0.008][j], YB + 0.0225 + j * 0.047, BZ - 0.005); m.rotation.y = [0.02, -0.04, 0.05][j]; grupo.add(m); });

  // --- zona de entrega en el centro: vacía; marco tenue solo mientras la bolsa tiene algo ---
  const zona = new THREE.Group(), zw = 0.62, zd = 0.40, lin = new THREE.MeshBasicMaterial({ color: '#b8925a' });
  [[zw, 0.012, 0, -zd / 2], [zw, 0.012, 0, zd / 2], [0.012, zd, -zw / 2, 0], [0.012, zd, zw / 2, 0]].forEach(([w, d, x, z]) => caja(w, 0.002, d, lin, x, 0, z, zona));
  zona.position.set(centro.x, Y_TAPA + 0.006, centro.z); zona.visible = false; grupo.add(zona);

  // --- estado de las bolsas ---
  let activa = 0, items = 0, entregada = null, arrastre = null;
  const vuelve = [];   // bolsas que vuelven a su lugar
  function pintarActiva() {
    bolsas.forEach((b, i) => { const on = i === activa; b.userData.frente.emissive.set(on ? '#3a2410' : '#000000'); b.userData.frente.emissiveIntensity = on ? 0.6 : 0; });
    bolsas.forEach((b, i) => { const lleno = i === activa && items > 0; b.userData.doblez.visible = !lleno; b.userData.boca.visible = lleno;
      b.userData.domos.forEach((d, j) => (d.visible = lleno && j < items)); });
  }
  pintarActiva();
  const hitBolsas = bolsas.map((b) => b.userData.hit);
  const planoMesa = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_TAPA), tmp = new THREE.Vector3();

  return {
    etiquetas, bolsas, zona,
    get activa() { return activa; },
    activar(i) { if (i === activa) return; activa = i; pintarActiva(); },
    hitBolsa(ray) { const h = ray.intersectObjects(hitBolsas, false)[0]; return h ? h.object.userData.bolsa : -1; },
    enZona(ray) { if (!ray.ray.intersectPlane(planoMesa, tmp)) return false; return Math.abs(tmp.x - centro.x) < zw / 2 + 0.12 && Math.abs(tmp.z - centro.z) < zd / 2 + 0.12; },
    destino() { const b = bolsas[activa]; return b.position.clone().add(new THREE.Vector3(0, BH + 0.03, 0)); },
    llenar(bandeja) {   // la bolsa muestra lo que hay en S.bandeja (no guarda nada propio)
      items = Object.values(bandeja).reduce((a, n) => a + n, 0); zona.visible = items > 0 && !entregada; pintarActiva();
    },
    arrastrar(ray) {   // la bolsa activa sigue al dedo sobre la mesa
      if (!arrastre) arrastre = bolsas[activa];
      if (ray.ray.intersectPlane(planoMesa, tmp)) arrastre.position.set(Math.max(-1.0, Math.min(0.2, tmp.x)), Y_TAPA, Math.max(0.5, Math.min(1.35, tmp.z)));
      else arrastre.position.copy(arrastre.userData.casa);
      zona.visible = true;
    },
    soltar() { if (arrastre) { vuelve.push({ b: arrastre, t: 0, a: arrastre.position.clone() }); arrastre = null; } zona.visible = items > 0 && !entregada; },
    aCentro() {   // pedido entregado: una bolsa cerrada queda en el centro hasta cobrar; en el estante aparece otra vacía
      if (entregada) grupo.remove(entregada);
      const b = bolsas[activa]; entregada = hacerBolsa(); entregada.position.copy(arrastre ? arrastre.position : b.position); entregada.userData.desde = entregada.position.clone(); entregada.userData.t = 0;
      entregada.userData.hit.userData.bolsa = -1; grupo.add(entregada);
      if (arrastre) { arrastre.position.copy(arrastre.userData.casa); arrastre = null; }
      zona.visible = false; items = 0; pintarActiva();
    },
    reponer() { if (entregada) { grupo.remove(entregada); entregada = null; } },
    hayEntregada: () => !!entregada,
    update(dt) {
      for (let i = vuelve.length - 1; i >= 0; i--) { const v = vuelve[i]; v.t = Math.min(1, v.t + dt * 4); v.b.position.lerpVectors(v.a, v.b.userData.casa, v.t); if (v.t >= 1) vuelve.splice(i, 1); }
      if (entregada && entregada.userData.t < 1) { const u = (entregada.userData.t = Math.min(1, entregada.userData.t + dt * 2.5));
        const fin = new THREE.Vector3(centro.x, Y_TAPA, centro.z); entregada.position.lerpVectors(entregada.userData.desde, fin, u); entregada.position.y += Math.sin(u * Math.PI) * 0.25; }
      if (zona.visible) lin.color.setHSL(0.09, 0.4, 0.45 + 0.12 * Math.sin(performance.now() / 260));
    },
  };
}

/**
 * Control de toque y arrastre (lo llama juego.js desde sus pointerdown/move/up).
 * ctx: { mostrador, rayDe(e), agregar(obj, sabor), redibujar(), entregar(), hayItems(), toast(msg), nombre(sabor), camera, canvas }
 */
export function crearControl({ mostrador, rayDe, agregar, redibujar, entregar, hayItems, toast, nombre, camera, canvas }) {
  let pend = null, sel = null;
  const PLANO_ARRASTRE = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.25), p = new THREE.Vector3();
  let chip = null;
  if (typeof document !== 'undefined') {
    chip = document.createElement('div');
    chip.style.cssText = 'position:fixed;pointer-events:none;display:none;transform:translate(-50%,-100%);font:bold 11px monospace;letter-spacing:1px;background:#1a1210;color:#e8b04a;border:1px solid #8a6a3a;padding:2px 6px;z-index:30;white-space:nowrap';
    document.body.appendChild(chip);
  }
  function marcar(obj, on) {
    obj.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) { o.material.emissive.set(on ? '#6a3a12' : '#000000'); o.material.emissiveIntensity = on ? 0.8 : 1; } });
    if (on) { obj.userData.y0 = obj.position.y; obj.position.y += 0.035; obj.scale.multiplyScalar(1.15); }
    else if (obj.userData.y0 != null) { obj.position.y = obj.userData.y0; obj.scale.multiplyScalar(1 / 1.15); obj.userData.y0 = null; }
  }
  function elegir(obj, sabor) { soltarSel(); sel = { obj, sabor }; marcar(obj, true); if (chip) { chip.textContent = nombre(sabor).toUpperCase() + ' → bolsa'; chip.style.display = 'block'; } }
  function soltarSel() { if (sel && sel.obj.parent) marcar(sel.obj, false); sel = null; if (chip) chip.style.display = 'none'; }
  function meter(obj, sabor, i) { mostrador.activar(i); soltarSel(); agregar(obj, sabor); }

  return {
    get seleccion() { return sel; },
    // pick = { obj, sabor } si el dedo tocó una empanada de la vitrina
    down(e, pick) {
      const ray = rayDe(e), b = mostrador.hitBolsa(ray);
      if (pick) { pend = { tipo: 'emp', ...pick, x0: e.clientX, y0: e.clientY, drag: false }; return true; }
      if (b >= 0) { pend = { tipo: 'bolsa', i: b, x0: e.clientX, y0: e.clientY, drag: false }; return true; }
      if (hayItems() && mostrador.enZona(ray)) { soltarSel(); entregar(); return true; }
      if (sel) soltarSel();
      return false;
    },
    move(e) {
      if (!pend) return false;
      if (!pend.drag && Math.hypot(e.clientX - pend.x0, e.clientY - pend.y0) > 10) {
        pend.drag = true;
        if (pend.tipo === 'emp') { if (sel?.obj !== pend.obj) elegir(pend.obj, pend.sabor); }
        else if (pend.i !== mostrador.activa || !hayItems()) pend.drag = false;   // solo se arrastra la bolsa que tiene el pedido
      }
      if (!pend.drag) return true;
      const ray = rayDe(e);
      if (pend.tipo === 'emp') { if (ray.ray.intersectPlane(PLANO_ARRASTRE, p)) pend.obj.position.copy(p); const hb = mostrador.hitBolsa(ray); if (hb >= 0) mostrador.activar(hb); }
      else mostrador.arrastrar(ray);
      return true;
    },
    up(e) {
      if (!pend) return false;
      const q = pend; pend = null; const ray = rayDe(e);
      if (q.tipo === 'emp') {
        if (q.drag) {
          const b = mostrador.hitBolsa(ray);
          if (b >= 0) meter(q.obj, q.sabor, b);
          else { soltarSel(); redibujar(); toast('Soltala sobre una bolsa de abajo'); }
        } else if (sel && sel.obj === q.obj) soltarSel();
        else elegir(q.obj, q.sabor);
        return true;
      }
      // bolsa
      if (q.drag) {
        if (mostrador.enZona(ray)) { entregar(); if (!mostrador.hayEntregada()) mostrador.soltar(); }
        else { mostrador.soltar(); toast('Llevala al centro del mostrador para entregar'); }
        return true;
      }
      if (sel) { meter(sel.obj, sel.sabor, q.i); return true; }
      if (q.i !== mostrador.activa && hayItems()) { mostrador.activar(q.i); toast('El pedido pasó a esta bolsa'); return true; }
      mostrador.activar(q.i);
      toast(hayItems() ? 'Arrastrá la bolsa al centro del mostrador para entregar' : 'Tocá una empanada de la vitrina y después la bolsa');
      return true;
    },
    update() {
      if (sel && !sel.obj.parent) soltarSel();
      if (!chip || !sel || !canvas) return;
      const r = canvas.getBoundingClientRect(), v = sel.obj.getWorldPosition(new THREE.Vector3()); v.y += 0.09; v.project(camera);
      chip.style.left = (r.left + (v.x + 1) / 2 * r.width) + 'px'; chip.style.top = (r.top + (1 - v.y) / 2 * r.height) + 'px';
    },
  };
}
