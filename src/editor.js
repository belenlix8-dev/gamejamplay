// ================== MODO EDITOR (para ajustar desde el celular) ==================
// Cada toma de cámara guarda su propia configuración: cámara, luces, ambiente y objetos.
// Lo que se cambia en una toma no toca las demás. Se puede deshacer, guardar, restaurar
// los valores originales y copiar los valores para pasárselos a Claude.
//
// Uso: crearEditor({ THREE, scene, camera, stage, shots, getShot, resetAmbiente, hemi, amb, clave })
//  - shots: objeto { nombre: { pos, look, dr?, dl? } } (Vector3) — se edita en el lugar y se restaura al salir
//  - getShot(): nombre de la toma actual
//  - resetAmbiente(): vuelve a poner niebla y luz ambiente de la escena (lo llama al cambiar de toma)
//  - devuelve { tick() } — llamarlo cada cuadro, justo antes de dibujar

export function crearEditor({ THREE, scene, camera, stage, shots, getShot, resetAmbiente, hemi, amb, clave = 'repulgue_editor_v1', preset = null }) {
  const $ = (s, el = document) => el.querySelector(s);
  const V = (a) => new THREE.Vector3().fromArray(a), A = (v) => v.toArray().map((n) => +n.toFixed(3));
  let datos = {}; try { datos = JSON.parse(localStorage.getItem(clave)) || {}; } catch (e) {}
  let sinGuardar = false, abierto = false, tab = 'cam', selLuz = null, selObj = null, modo = 'luz', ultima = null;
  const pila = [];                                         // deshacer: fotos de la toma antes de cada cambio
  const origCam = {}, origLuz = new Map(), origObj = new Map();

  // ---------- identificación estable de luces y objetos (orden de creación) ----------
  const luces = []; scene.traverse((o) => { if (o.isLight && !o.isAmbientLight && !o.isHemisphereLight) luces.push(o); });
  const idLuz = (l) => 'L' + luces.indexOf(l);
  const luzDe = (id) => luces[+id.slice(1)];
  if (preset) { const pr = preset(idLuz); for (const [n, d] of Object.entries(pr)) if (!datos[n]) datos[n] = d; }   // propuesta inicial (lo guardado manda)
  const idObj = (o) => 'O' + scene.children.indexOf(o);
  const objDe = (id) => scene.children[+id.slice(1)];
  const nombreLuz = (l) => { const t = l.isSpotLight ? 'Foco' : l.isPointLight ? 'Luz' : l.isDirectionalLight ? 'Luna/sol' : 'Luz'; return `${t} ${idLuz(l).slice(1)} · #${l.color.getHexString()}`; };
  const wp = new THREE.Vector3();
  const lucesDeLaToma = () => luces.filter((l) => l.visible && l.parent && (l.getWorldPosition(wp), wp.distanceTo(camera.position) < 60));

  // ---------- aplicar / restaurar ----------
  const toma = () => (datos[getShot()] ||= {});
  function guardarOrigLuz(l) { if (!origLuz.has(l)) origLuz.set(l, { i: l.intensity, c: l.color.getHex(), d: l.distance, p: l.position.clone(), a: l.angle, pen: l.penumbra, t: l.target ? l.target.position.clone() : null }); }
  function guardarOrigObj(o) { if (!origObj.has(o)) origObj.set(o, { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() }); }
  function restaurarTodo() {
    for (const [l, o] of origLuz) { l.intensity = o.i; l.color.setHex(o.c); l.distance = o.d; l.position.copy(o.p); if (l.isSpotLight) { l.angle = o.a; l.penumbra = o.pen; if (o.t) l.target.position.copy(o.t); } }
    for (const [ob, o] of origObj) { ob.position.copy(o.p); ob.rotation.copy(o.r); ob.scale.copy(o.s); }
    for (const [n, o] of Object.entries(origCam)) { const s = shots[n]; s.pos.copy(o.pos); s.look.copy(o.look); s.dr = o.dr && o.dr.clone(); s.dl = o.dl && o.dl.clone(); }
    resetAmbiente();
  }
  function aplicar(nombre) {
    const d = datos[nombre]; if (!d) return;
    const s = shots[nombre];
    if (d.cam && s) {
      if (!origCam[nombre]) origCam[nombre] = { pos: s.pos.clone(), look: s.look.clone(), dr: s.dr && s.dr.clone(), dl: s.dl && s.dl.clone() };
      const o = origCam[nombre];
      if (d.cam.pos) s.pos.copy(V(d.cam.pos)); if (d.cam.look) s.look.copy(V(d.cam.look));
      if (d.cam.mov !== undefined) { s.dr = o.dr && o.dr.clone().multiplyScalar(d.cam.mov); s.dl = o.dl && o.dl.clone().multiplyScalar(d.cam.mov); }
    }
  }
  function aplicarCadaCuadro(nombre) {               // luces, ambiente y objetos: se imponen en cada cuadro (el juego no los pisa)
    const d = datos[nombre]; if (!d) return;
    for (const [id, v] of Object.entries(d.luces || {})) {
      const l = luzDe(id); if (!l) continue; guardarOrigLuz(l);
      if (v.i !== undefined) l.intensity = v.i; if (v.c) l.color.set(v.c); if (v.d !== undefined) l.distance = v.d;
      if (v.p) l.position.fromArray(v.p); if (l.isSpotLight) { if (v.a !== undefined) l.angle = v.a; if (v.pen !== undefined) l.penumbra = v.pen; if (v.t) l.target.position.fromArray(v.t); }
    }
    for (const [id, v] of Object.entries(d.obj || {})) {
      const o = objDe(id); if (!o) continue; guardarOrigObj(o);
      if (v.p) o.position.fromArray(v.p); if (v.ry !== undefined) o.rotation.y = v.ry; if (v.s !== undefined) o.scale.setScalar(v.s);
    }
    const a = d.amb; if (a && scene.fog) {
      if (a.near !== undefined) scene.fog.near = a.near; if (a.far !== undefined) scene.fog.far = a.far; if (a.fc) scene.fog.color.set(a.fc);
      if (a.hi !== undefined) hemi.intensity = a.hi; if (a.hc) hemi.color.set(a.hc); if (a.ai !== undefined && amb) amb.intensity = a.ai;
    }
  }
  function reaplicar() { restaurarTodo(); const n = getShot(); if (n) { aplicar(n); aplicarCadaCuadro(n); } }

  // ---------- deshacer ----------
  const foto = () => JSON.stringify(datos[getShot()] || {});
  function antesDeCambiar() { const f = foto(); if (pila[pila.length - 1] !== f) pila.push(f); if (pila.length > 60) pila.shift(); }
  function deshacer() { if (!pila.length) return aviso('No hay nada para deshacer'); const n = getShot(); const f = JSON.parse(pila.pop()); if (Object.keys(f).length) datos[n] = f; else delete datos[n]; sucio(); reaplicar(); pintar(); }
  function sucio() { sinGuardar = true; $('#ed-guardar', panel).textContent = 'Guardar •'; }

  // ---------- interfaz ----------
  const css = document.createElement('style');
  css.textContent = `
  #ed-btn { position: absolute; left: 2%; top: 17%; z-index: 40; font: inherit; font-size: .9em; color: #2a1a10; background: #d8a838; border: 2px solid #7a5a1a; border-radius: 4px; padding: .15em .5em; }
  #ed-panel { position: absolute; left: 1.5%; top: 3%; bottom: 3%; width: 38%; z-index: 41; display: none; flex-direction: column; font: inherit; font-size: .72em; color: #efe4cc;
    background: rgba(22,16,14,.9); border: 2px solid #cdb98a; border-radius: 4px; box-shadow: inset 0 0 0 2px #1a1210; padding: .4em .5em; gap: .3em; }
  #ed-panel .tabs, #ed-panel .pie { display: flex; gap: .25em; flex-wrap: wrap; }
  #ed-panel button { font: inherit; color: #efe4cc; background: rgba(40,28,24,.9); border: 1px solid #cdb98a; border-radius: 3px; padding: .1em .4em; }
  #ed-panel button.on { background: #d8a838; color: #2a1a10; }
  #ed-panel .cuerpo { flex: 1; overflow-y: auto; padding-right: .2em; }
  #ed-panel .fila { display: grid; grid-template-columns: 5.2em 1fr 3.4em; align-items: center; gap: .3em; margin: .18em 0; }
  #ed-panel input[type=range] { width: 100%; accent-color: #d8a838; }
  #ed-panel input[type=color] { width: 100%; height: 1.4em; border: 1px solid #cdb98a; background: none; padding: 0; }
  #ed-panel select { font: inherit; width: 100%; background: #2a1e1a; color: #efe4cc; border: 1px solid #cdb98a; }
  #ed-panel .t { color: #e0b040; letter-spacing: .05em; }
  #ed-panel .tip { color: #b8a888; font-size: .9em; }
  #ed-aviso { position: absolute; left: 50%; top: 8%; transform: translateX(-50%); z-index: 42; background: rgba(0,0,0,.8); color: #efe4cc; padding: .2em .7em; border-radius: 4px; display: none; font-size: .8em; }
  #ed-copia { width: 100%; height: 7em; font: inherit; font-size: .8em; background: #140e0c; color: #e8dcc0; border: 1px solid #cdb98a; }`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'ed-btn'; btn.textContent = '✎ Editor'; stage.appendChild(btn);
  const panel = document.createElement('div'); panel.id = 'ed-panel'; stage.appendChild(panel);
  const av = document.createElement('div'); av.id = 'ed-aviso'; stage.appendChild(av);
  let avT; const aviso = (t) => { av.textContent = t; av.style.display = 'block'; clearTimeout(avT); avT = setTimeout(() => (av.style.display = 'none'), 1800); };
  panel.innerHTML = `<div class="t" id="ed-toma"></div>
    <div class="tabs"><button data-t="cam">Cámara</button><button data-t="luz">Luces</button><button data-t="amb">Ambiente</button><button data-t="obj">Objetos</button></div>
    <div class="cuerpo"></div>
    <div class="pie"><button id="ed-undo">↶ Deshacer</button><button id="ed-guardar">Guardar</button><button id="ed-rest">Restaurar toma</button><button id="ed-copiar">Copiar valores</button><button id="ed-cerrar">✕</button></div>`;
  ['pointerdown', 'click', 'touchstart'].forEach((ev) => { panel.addEventListener(ev, (e) => e.stopPropagation()); btn.addEventListener(ev, (e) => e.stopPropagation()); });
  btn.onclick = () => { abierto = !abierto; panel.style.display = abierto ? 'flex' : 'none'; if (abierto) pintar(); marcador.visible = false; };
  $('#ed-cerrar', panel).onclick = () => { abierto = false; panel.style.display = 'none'; marcador.visible = false; };
  panel.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => { tab = b.dataset.t; pintar(); }));
  $('#ed-undo', panel).onclick = deshacer;
  $('#ed-guardar', panel).onclick = () => { try { localStorage.setItem(clave, JSON.stringify(datos)); sinGuardar = false; $('#ed-guardar', panel).textContent = 'Guardar'; aviso('Guardado en este celular'); } catch (e) { aviso('No se pudo guardar'); } };
  $('#ed-rest', panel).onclick = () => { if (!datos[getShot()]) return aviso('Esta toma ya está original'); if (!confirmar()) return; antesDeCambiar(); delete datos[getShot()]; sucio(); reaplicar(); pintar(); aviso('Toma restaurada (podés deshacer)'); };
  let confT = 0; function confirmar() { const now = Date.now(); if (now - confT < 2500) return true; confT = now; aviso('Tocá otra vez para confirmar'); return false; }
  $('#ed-copiar', panel).onclick = () => {
    const txt = JSON.stringify(datos, null, 1);
    tab = 'copia'; pintar();
    const ta = $('#ed-copia', panel); ta.value = txt; ta.select();
    try { navigator.clipboard.writeText(txt).then(() => aviso('Copiado: pegáselo a Claude'), () => aviso('Mantené apretado el texto y copialo')); } catch (e) { aviso('Mantené apretado el texto y copialo'); }
  };

  // marcador de la luz elegida (solo se ve con el editor abierto)
  const marcador = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), new THREE.MeshBasicMaterial({ color: '#ffd040', wireframe: true, depthTest: false, fog: false }));
  marcador.renderOrder = 999; marcador.visible = false; scene.add(marcador);

  // deslizador genérico: (etiqueta, valor, min, max, paso, alCambiar)
  function fila(cuerpo, et, val, min, max, paso, fn) {
    const d = document.createElement('div'); d.className = 'fila';
    d.innerHTML = `<span>${et}</span><input type="range" min="${min}" max="${max}" step="${paso}" value="${val}"><span>${(+val).toFixed(2)}</span>`;
    const r = d.children[1], out = d.children[2];
    r.addEventListener('pointerdown', antesDeCambiar); r.addEventListener('touchstart', antesDeCambiar, { passive: true });
    r.oninput = () => { out.textContent = (+r.value).toFixed(2); fn(+r.value); sucio(); };
    cuerpo.appendChild(d); return r;
  }
  function filaColor(cuerpo, et, hex, fn) {
    const d = document.createElement('div'); d.className = 'fila';
    d.innerHTML = `<span>${et}</span><input type="color" value="${hex}"><span></span>`;
    const c = d.children[1]; c.addEventListener('focus', antesDeCambiar); c.oninput = () => { fn(c.value); sucio(); };
    cuerpo.appendChild(d);
  }
  const nota = (cuerpo, t) => { const p = document.createElement('div'); p.className = 'tip'; p.innerHTML = t; cuerpo.appendChild(p); };

  function pintar() {
    const n = getShot(); $('#ed-toma', panel).textContent = `TOMA: ${n || '—'}${datos[n] ? ' (editada)' : ''}`;
    panel.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const c = $('.cuerpo', panel); c.innerHTML = '';
    if (!n || !shots[n]) return nota(c, 'No hay ninguna toma activa.');
    const s = shots[n];
    if (tab === 'cam') {
      if (!origCam[n]) origCam[n] = { pos: s.pos.clone(), look: s.look.clone(), dr: s.dr && s.dr.clone(), dl: s.dl && s.dl.clone() };
      const o = origCam[n], set = () => { const d = toma(); d.cam = { pos: A(s.pos), look: A(s.look), mov: d.cam?.mov ?? 1 }; };
      nota(c, 'Dónde está la cámara y hacia dónde mira. Los cambios se ven al instante.');
      ['x', 'y', 'z'].forEach((k) => fila(c, 'Cámara ' + k, s.pos[k], o.pos[k] - 8, o.pos[k] + 8, 0.05, (v) => { s.pos[k] = v; set(); }));
      ['x', 'y', 'z'].forEach((k) => fila(c, 'Mira ' + k, s.look[k], o.look[k] - 8, o.look[k] + 8, 0.05, (v) => { s.look[k] = v; set(); }));
      fila(c, 'Movimiento', toma().cam?.mov ?? 1, 0, 2, 0.05, (v) => { set(); toma().cam.mov = v; s.dr = o.dr && o.dr.clone().multiplyScalar(v); s.dl = o.dl && o.dl.clone().multiplyScalar(v); });
      nota(c, 'Movimiento 0 = cámara quieta; 1 = como estaba.');
    }
    if (tab === 'luz') {
      const ls = lucesDeLaToma();
      if (!ls.length) return nota(c, 'No hay luces en esta toma.');
      if (!selLuz || !ls.includes(selLuz)) selLuz = ls[0];
      const sel = document.createElement('select'); ls.forEach((l) => { const op = document.createElement('option'); op.value = idLuz(l); op.textContent = nombreLuz(l); op.selected = l === selLuz; sel.appendChild(op); });
      sel.onchange = () => { selLuz = luzDe(sel.value); pintar(); }; c.appendChild(sel);
      const l = selLuz; guardarOrigLuz(l); const o = origLuz.get(l);
      const set = (k, v) => { const d = toma(); (d.luces ||= {})[idLuz(l)] = { ...(d.luces[idLuz(l)] || {}), [k]: v }; };
      const mover = document.createElement('button'); mover.textContent = modo === 'luz' ? '✋ Moviendo esta luz con el dedo' : '✋ Mover esta luz con el dedo'; mover.className = modo === 'luz' ? 'on' : ''; mover.onclick = () => { modo = 'luz'; pintar(); }; c.appendChild(mover);
      fila(c, 'Intensidad', l.intensity, 0, Math.max(10, o.i * 3), 0.05, (v) => { l.intensity = v; set('i', v); });
      filaColor(c, 'Color', '#' + l.color.getHexString(), (v) => { l.color.set(v); set('c', v); });
      if (l.distance !== undefined && !l.isDirectionalLight) fila(c, 'Alcance', l.distance, 0, Math.max(30, o.d * 3), 0.1, (v) => { l.distance = v; set('d', v); });
      fila(c, 'Altura', l.position.y, o.p.y - 6, o.p.y + 6, 0.05, (v) => { l.position.y = v; set('p', A(l.position)); });
      if (l.isSpotLight) {
        fila(c, 'Apertura', l.angle, 0.05, 1.2, 0.01, (v) => { l.angle = v; set('a', v); });
        fila(c, 'Borde suave', l.penumbra, 0, 1, 0.01, (v) => { l.penumbra = v; set('pen', v); });
        fila(c, 'Apunta x', l.target.position.x, o.t.x - 20, o.t.x + 20, 0.1, (v) => { l.target.position.x = v; set('t', A(l.target.position)); });
        fila(c, 'Apunta y', l.target.position.y, o.t.y - 10, o.t.y + 10, 0.1, (v) => { l.target.position.y = v; set('t', A(l.target.position)); });
        fila(c, 'Apunta z', l.target.position.z, o.t.z - 20, o.t.z + 20, 0.1, (v) => { l.target.position.z = v; set('t', A(l.target.position)); });
      }
      nota(c, 'Arrastrá con el dedo sobre la escena para mover la luz (el rombo amarillo).');
    }
    if (tab === 'amb') {
      const set = (k, v) => { (toma().amb ||= {})[k] = v; };
      if (scene.fog) {
        fila(c, 'Niebla desde', scene.fog.near, 0, 80, 0.5, (v) => { scene.fog.near = v; set('near', v); });
        fila(c, 'Niebla hasta', scene.fog.far, 1, 120, 0.5, (v) => { scene.fog.far = v; set('far', v); });
        filaColor(c, 'Color niebla', '#' + scene.fog.color.getHexString(), (v) => { scene.fog.color.set(v); set('fc', v); });
      }
      fila(c, 'Luz ambiente', hemi.intensity, 0, 4, 0.01, (v) => { hemi.intensity = v; set('hi', v); });
      filaColor(c, 'Color cielo', '#' + hemi.color.getHexString(), (v) => { hemi.color.set(v); set('hc', v); });
      if (amb) fila(c, 'Relleno', amb.intensity, 0, 2, 0.01, (v) => { amb.intensity = v; set('ai', v); });
      nota(c, 'Menos "luz ambiente" = sombras más profundas.');
    }
    if (tab === 'obj') {
      const mover = document.createElement('button'); mover.textContent = '👆 Tocá un objeto en la escena para elegirlo'; mover.className = modo === 'obj' ? 'on' : ''; mover.onclick = () => { modo = 'obj'; pintar(); }; c.appendChild(mover);
      if (!selObj) return nota(c, 'Después arrastralo con el dedo para moverlo sobre el piso.');
      guardarOrigObj(selObj); const o = origObj.get(selObj);
      const set = (k, v) => { const d = toma(); (d.obj ||= {})[idObj(selObj)] = { ...(d.obj[idObj(selObj)] || {}), [k]: v }; };
      nota(c, `Elegido: <b>${selObj.name || selObj.userData.nombre || idObj(selObj)}</b>`);
      fila(c, 'Girar', selObj.rotation.y, o.r.y - Math.PI, o.r.y + Math.PI, 0.01, (v) => { selObj.rotation.y = v; set('ry', v); });
      fila(c, 'Tamaño', selObj.scale.x, 0.2, 3, 0.01, (v) => { selObj.scale.setScalar(v); set('s', v); });
      fila(c, 'Altura', selObj.position.y, o.p.y - 3, o.p.y + 3, 0.01, (v) => { selObj.position.y = v; set('p', A(selObj.position)); });
      nota(c, 'Ojo: los objetos que se mueven solos (los árboles de la ruta) quedan fijos donde los pongas.');
    }
    if (tab === 'copia') {
      nota(c, 'Estos son todos los cambios guardados. Copialos y pegáselos a Claude para que queden en el juego.');
      const ta = document.createElement('textarea'); ta.id = 'ed-copia'; c.appendChild(ta);
    }
  }

  // ---------- arrastrar con el dedo ----------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), piso = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let arrastre = null;
  const aPtr = (e) => { const r = stage.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); };
  const raiz = (o) => { while (o.parent && o.parent !== scene) o = o.parent; return o.parent === scene ? o : null; };
  stage.addEventListener('pointerdown', (e) => {
    if (!abierto || e.target.closest('#ed-panel, #ed-btn')) return;
    e.stopPropagation(); e.preventDefault(); aPtr(e);
    if (tab === 'obj') {
      const hs = ray.intersectObjects(scene.children, true).filter((h) => h.object.visible && h.object !== marcador && !h.object.isSprite);
      const o = hs.length ? raiz(hs[0].object) : null;
      if (o && o.geometry?.type !== 'PlaneGeometry') { selObj = o; antesDeCambiar(); guardarOrigObj(o); piso.constant = -o.position.y; ray.ray.intersectPlane(piso, hit); arrastre = { tipo: 'obj', off: o.position.clone().sub(hit) }; pintar(); }
      return;
    }
    if (tab === 'luz' && selLuz) {
      antesDeCambiar(); guardarOrigLuz(selLuz);
      selLuz.getWorldPosition(wp); piso.constant = -wp.y; ray.ray.intersectPlane(piso, hit);
      arrastre = { tipo: 'luz', off: wp.clone().sub(hit), y: wp.y };
    }
  }, true);
  stage.addEventListener('pointermove', (e) => {
    if (!arrastre) return; e.stopPropagation(); aPtr(e);
    if (!ray.ray.intersectPlane(piso, hit)) return;
    const dest = hit.clone().add(arrastre.off);
    if (arrastre.tipo === 'obj') { selObj.position.x = dest.x; selObj.position.z = dest.z; const d = toma(); (d.obj ||= {})[idObj(selObj)] = { ...(d.obj[idObj(selObj)] || {}), p: A(selObj.position) }; }
    else { dest.y = arrastre.y; selLuz.parent.worldToLocal(dest); selLuz.position.copy(dest); const d = toma(); (d.luces ||= {})[idLuz(selLuz)] = { ...(d.luces[idLuz(selLuz)] || {}), p: A(selLuz.position) }; }
    sucio();
  }, true);
  const soltar = (e) => { if (arrastre) { e.stopPropagation(); arrastre = null; } };
  stage.addEventListener('pointerup', soltar, true); stage.addEventListener('pointercancel', soltar, true);
  stage.addEventListener('click', (e) => { if (abierto && !e.target.closest('#ed-panel, #ed-btn')) e.stopPropagation(); }, true);   // con el editor abierto, tocar la escena no avanza la historia

  // ---------- cada cuadro ----------
  aplicar(getShot());
  return {
    tick() {
      const n = getShot();
      if (n !== ultima) { restaurarTodo(); ultima = n; if (n) aplicar(n); pila.length = 0; if (abierto) pintar(); }
      if (n) aplicarCadaCuadro(n);
      marcador.visible = abierto && tab === 'luz' && !!selLuz;
      if (marcador.visible) selLuz.getWorldPosition(marcador.position);
    },
  };
}
