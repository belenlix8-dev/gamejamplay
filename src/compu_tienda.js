// Compu de los 90 del local: escritorio con íconos y la app "Distribuidora El Repulgue" (catálogo + carrito).
// Rama prueba-compu-tienda. Todo es HTML dentro del #panel del juego, con letra VT323 y dibujitos pixelados hechos por código.
// No inventa nada: los productos, precios y lo que hace cada compra vienen de TIENDA (juego.js),
// y se paga igual que antes: primero con la caja del día y lo que falta con los ahorros. La entrega llega al instante y no se cobra
// (así funcionaba la compu; si algún día hay demora o envío, se agrega en DATOS_ENVIO).

export const DATOS_ENVIO = { costo: 0, demora: 'al instante' };

const CSS = `
#panel.compu90 { inset: 3% 3% 3% 3%; max-height: none; padding: 0; background: #0d0a08; border-color: #8a6e48; }
#panel.compu90 > h3 { display: none; }
#panel.compu90 .close { top: auto; bottom: .05em; right: .3em; z-index: 3; font-size: .85em; }
#panel.compu90 .body { overflow: hidden; display: flex; }
.c90 { position: relative; flex: 1; display: flex; min-height: 0; font-size: 1.1em; color: #e8dcc0;
  background: #1a120c url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'><rect width='8' height='8' fill='%231a120c'/><rect x='0' y='0' width='1' height='1' fill='%23261a10'/><rect x='4' y='4' width='1' height='1' fill='%23221710'/></svg>");
  border: 3px solid #3a2a1c; box-shadow: inset 0 0 0 1px #6e5438, inset 0 0 40px #000; image-rendering: pixelated; }
.c90 .esc { width: 5.2em; padding: .6em .3em; display: flex; flex-direction: column; gap: .7em; align-items: center; }
.c90 .ico { width: 4.6em; text-align: center; cursor: pointer; padding: .2em; border: 1px dashed transparent; line-height: 1; }
.c90 .ico img { width: 32px; height: 32px; image-rendering: pixelated; display: block; margin: 0 auto .2em; }
.c90 .ico span { background: #0d0a08; padding: 0 .2em; font-size: .95em; letter-spacing: .04em; }
.c90 .ico.sel span { background: #6e4a1e; color: #f4d58a; }
.c90 .ico.off { opacity: .45; cursor: default; }
.c90 .ico.pulsa span { animation: c90p 1s steps(2) infinite; }
@keyframes c90p { 50% { background: #8a5a1e; color: #fff0c0; } }
.c90 .barra { position: absolute; left: 0; right: 0; bottom: 0; height: 1.5em; background: #2a1e14; border-top: 2px solid #6e5438; display: flex; align-items: center; gap: .6em; padding: 0 6.5em 0 .5em; font-size: .9em; color: #c8b48a; }
.c90 .barra .ini { border: 2px outset #8a6e48; padding: 0 .4em; background: #3a2a1c; color: #f0d890; }
.c90 .barra .reloj { margin-left: auto; }
.c90 .vent { position: absolute; left: 5.6em; right: .5em; top: .45em; bottom: 1.9em; display: flex; flex-direction: column; background: #22170f;
  border: 2px solid #b39a70; box-shadow: 0 0 0 2px #3a2a1c, 0 0 0 3px #8a6e48, 4px 5px 0 #000; }
.c90 .tit { display: flex; align-items: center; gap: .5em; padding: .1em .4em; background: linear-gradient(90deg, #5a3414, #8a5a24 60%, #5a3414); color: #ffe6a8; letter-spacing: .12em; border-bottom: 2px solid #b39a70; }
.c90 .tit img { width: 16px; height: 16px; image-rendering: pixelated; }
.c90 .tit .x { margin-left: auto; border: 2px outset #c8a878; background: #6e4a24; color: #ffe6a8; width: 1.2em; text-align: center; cursor: pointer; line-height: 1; }
.c90 .cuerpo { flex: 1; display: flex; gap: .4em; padding: .4em; min-height: 0; }
.c90 .cat { flex: 1.9; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(8.2em, 1fr)); gap: .35em; align-content: start; padding-right: .2em; }
.c90 .prod { background: #2e2016; border: 2px solid #5a4430; box-shadow: inset 0 0 0 1px #1a120c; padding: .25em; display: flex; flex-direction: column; align-items: center; gap: .1em; }
.c90 .prod.tiene { border-color: #c89a48; background: #3a2818; }
.c90 .prod img { width: 40px; height: 40px; image-rendering: pixelated; }
.c90 .prod .nom { text-align: center; line-height: .95; min-height: 1.9em; font-size: .95em; }
.c90 .prod .pre { color: #f0c060; }
.c90 .cant { display: flex; align-items: center; gap: .3em; }
.c90 .cant b { min-width: 1.3em; text-align: center; font-weight: normal; color: #fff0c8; }
.c90 .bt { border: 2px outset #b39a70; background: #4a3420; color: #ffe6a8; min-width: 1.7em; height: 1.5em; line-height: 1.2; text-align: center; cursor: pointer; font: inherit; padding: 0; }
.c90 .bt:active { border-style: inset; }
.c90 .carro { flex: 1; min-width: 10em; display: flex; flex-direction: column; background: #170f0a; border: 2px inset #6e5438; padding: .3em .4em; }
.c90 .carro h4 { margin: 0 0 .2em; font-weight: normal; color: #f0c060; letter-spacing: .1em; border-bottom: 1px solid #5a4430; }
.c90 .lineas { flex: 1; overflow: auto; font-size: .95em; }
.c90 .lin { display: flex; gap: .3em; } .c90 .lin .q { color: #f0c060; min-width: 1.6em; } .c90 .lin .v { margin-left: auto; }
.c90 .vacio { color: #8a7458; }
.c90 .tot { border-top: 1px dashed #6e5438; margin-top: .2em; padding-top: .2em; font-size: .95em; }
.c90 .tot div { display: flex; } .c90 .tot div span:last-child { margin-left: auto; }
.c90 .tot .final { color: #ffe6a8; font-size: 1.15em; }
.c90 .tot .falta { color: #e07050; }
.c90 .pie { display: flex; gap: .8em; align-items: center; padding: .25em .5em; border-top: 2px solid #5a4430; background: #1e150e; font-size: .92em; color: #c8b48a; flex-wrap: wrap; }
.c90 .pie b { font-weight: normal; color: #f0d890; }
.c90 .conf { margin-left: auto; border: 2px outset #f0c878; background: linear-gradient(180deg, #e9bd5a, #c8922e); color: #2a1608; padding: .1em .7em; cursor: pointer; font: inherit; letter-spacing: .08em; }
.c90 .conf[disabled] { filter: grayscale(.7) brightness(.6); cursor: default; }
.c90 .doc { flex: 1; overflow: auto; padding: .4em .6em; background: #e8dcbc; color: #2a1c10; font-size: 1em; border: 2px inset #8a6e48; }
.c90 .doc h4 { margin: 0 0 .3em; font-weight: normal; border-bottom: 1px solid #8a6e48; }
`;

// --- dibujitos de 16×16 pixelados ---
function pix(dibujar) {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext && c.getContext('2d');
  if (!g) return '';
  const p = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  dibujar(p); return c.toDataURL();
}
const ICONOS = {
  tienda: () => pix((p) => { p(1, 3, 2, 1, '#c8b48a'); p(3, 4, 11, 1, '#c8b48a'); p(4, 5, 9, 4, '#8a5a24'); p(4, 5, 9, 1, '#e9bd5a'); p(5, 9, 8, 1, '#c8b48a'); p(5, 11, 2, 2, '#e8dcc0'); p(11, 11, 2, 2, '#e8dcc0'); }),
  camara: () => pix((p) => { p(2, 5, 10, 7, '#4a4a4e'); p(3, 6, 8, 5, '#2a2a2e'); p(12, 6, 3, 5, '#5a5a5e'); p(5, 7, 3, 3, '#1a1a1e'); p(6, 8, 1, 1, '#8a3a2a'); p(3, 3, 4, 2, '#5a5a5e'); }),
  archivo: () => pix((p) => { p(2, 4, 5, 2, '#c89a48'); p(2, 5, 12, 9, '#b0843a'); p(2, 6, 12, 1, '#d8b060'); p(4, 8, 8, 1, '#7a5420'); p(4, 10, 6, 1, '#7a5420'); }),
};
function iconoProducto(t) {
  if (t.tipo === 'tapas') return pix((p) => { [11, 9, 7, 5].forEach((y, i) => { p(3, y, 10, 2, i % 2 ? '#e8d6a8' : '#d8c08a'); p(2, y + 1, 12, 1, '#b8985c'); }); p(4, 3, 8, 2, '#f0e2bc'); });
  if (t.tipo === 'relleno') return pix((p) => { p(4, 4, 8, 10, '#d8cbb0'); p(4, 4, 8, 1, '#f0e8d8'); p(5, 7, 6, 6, t.c); p(5, 7, 6, 1, '#00000033'); p(6, 2, 4, 2, '#b8a890'); p(7, 3, 2, 1, '#8a3a2a'); });
  if (t.tipo === 'botella') return pix((p) => { p(6, 1, 4, 2, '#d8d8d8'); p(6, 3, 4, 2, t.c); p(5, 5, 6, 9, t.c); p(6, 6, 1, 7, '#ffffff55'); p(5, 9, 6, 3, '#e8dcc0'); });
  return pix((p) => { p(5, 3, 6, 1, '#c8c8c8'); p(4, 4, 8, 10, t.c); p(5, 5, 1, 8, '#ffffff44'); p(4, 8, 8, 2, '#e8dcc0'); p(5, 14, 6, 1, '#8a8a8a'); });
}

let estilo = false;
const carrito = {};   // índice de TIENDA → cantidad (queda guardado mientras dura la noche)
const historial = [];

/**
 * ctx: { panel, cuerpo, TIENDA, S, fmt, hora(), pagar(total) → bool, entregar(t, cant), toast, alCerrar }
 * TIENDA: [{ n, p, f, tipo: 'tapas'|'relleno'|'botella'|'lata', c }]
 */
export function abrirCompu90(ctx) {
  const { panel, cuerpo, TIENDA, S, fmt, toast } = ctx;
  if (!estilo) { const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); estilo = true; }
  panel.classList.add('compu90');
  const ico = { tienda: ICONOS.tienda(), camara: ICONOS.camara(), archivo: ICONOS.archivo() };
  const imgs = TIENDA.map(iconoProducto);
  let app = null;

  cuerpo.innerHTML = `<div class="c90">
    <div class="esc">
      <div class="ico pulsa" data-app="tienda"><img src="${ico.tienda}" alt=""><span>TIENDA</span></div>
      <div class="ico off" data-app="camara"><img src="${ico.camara}" alt=""><span>CÁMARA</span></div>
      <div class="ico" data-app="archivo"><img src="${ico.archivo}" alt=""><span>ARCHIVO</span></div>
    </div>
    <div class="zona"></div>
    <div class="barra"><span class="ini">INICIO</span><span class="abierta"></span><span class="reloj"></span></div>
  </div>`;
  const raiz = cuerpo.querySelector('.c90'), zona = raiz.querySelector('.zona');
  const reloj = () => { raiz.querySelector('.reloj').textContent = ctx.hora ? ctx.hora() : ''; };
  reloj();
  raiz.querySelectorAll('.ico').forEach((el) => el.onclick = (e) => { e.stopPropagation();
    raiz.querySelectorAll('.ico').forEach((o) => o.classList.toggle('sel', o === el));
    const a = el.dataset.app;
    if (a === 'camara') return toast('La cámara no tiene señal');
    abrir(a);
  });

  const total = () => TIENDA.reduce((s, t, i) => s + (carrito[i] || 0) * t.p, 0);
  function ventana(titulo, icono, html) {
    zona.innerHTML = `<div class="vent"><div class="tit"><img src="${icono}" alt="">${titulo}<span class="x">×</span></div>${html}</div>`;
    zona.querySelector('.x').onclick = (e) => { e.stopPropagation(); zona.innerHTML = ''; app = null; raiz.querySelector('.abierta').textContent = ''; raiz.querySelectorAll('.ico').forEach((o) => o.classList.remove('sel')); };
    raiz.querySelector('.abierta').textContent = '▣ ' + titulo;
  }
  function abrir(a) {
    app = a; raiz.querySelector('[data-app="tienda"]').classList.remove('pulsa');
    if (a === 'archivo') {
      const filas = historial.length ? historial.map((h) => `<div class="lin"><span>${h.hora}</span><span>&nbsp;${h.det}</span><span class="v">${fmt(h.total)}</span></div>`).join('') : '<p>Todavía no hiciste pedidos esta noche.</p>';
      ventana('ARCHIVO — PEDIDOS', ico.archivo, `<div class="cuerpo"><div class="doc"><h4>Pedidos de esta noche</h4>${filas}<p>Compras de mercadería de la noche: <b>${fmt(S.compras)}</b></p></div></div>`);
      return;
    }
    const cat = TIENDA.map((t, i) => `<div class="prod" data-i="${i}"><img src="${imgs[i]}" alt=""><div class="nom">${t.n}</div><div class="pre">${fmt(t.p)}</div>
      <div class="cant"><button class="bt menos">−</button><b>0</b><button class="bt mas">+</button></div></div>`).join('');
    ventana('DISTRIBUIDORA EL REPULGUE', ico.tienda, `<div class="cuerpo"><div class="cat">${cat}</div>
      <div class="carro"><h4>CARRITO</h4><div class="lineas"></div><div class="tot"></div></div></div>
      <div class="pie"><span>Entrega: <b>${DATOS_ENVIO.costo ? fmt(DATOS_ENVIO.costo) : 'sin cargo'}</b></span><span>Demora: <b>${DATOS_ENVIO.demora}</b></span>
      <span>Pago: <b>caja del día, después ahorros</b></span><button class="conf">CONFIRMAR PEDIDO</button></div>`);
    zona.querySelectorAll('.prod').forEach((el) => {
      const i = +el.dataset.i;
      el.querySelector('.mas').onclick = (e) => { e.stopPropagation(); carrito[i] = Math.min(9, (carrito[i] || 0) + 1); pintar(); };
      el.querySelector('.menos').onclick = (e) => { e.stopPropagation(); carrito[i] = Math.max(0, (carrito[i] || 0) - 1); if (!carrito[i]) delete carrito[i]; pintar(); };
    });
    zona.querySelector('.conf').onclick = (e) => { e.stopPropagation(); confirmar(); };
    pintar();
  }
  function pintar() {
    if (app !== 'tienda') return;
    zona.querySelectorAll('.prod').forEach((el) => { const n = carrito[+el.dataset.i] || 0; el.querySelector('b').textContent = n; el.classList.toggle('tiene', n > 0); });
    const items = Object.entries(carrito).filter(([, n]) => n > 0);
    zona.querySelector('.lineas').innerHTML = items.length
      ? items.map(([i, n]) => `<div class="lin"><span class="q">${n}×</span><span>${TIENDA[i].n}</span><span class="v">${fmt(n * TIENDA[i].p)}</span></div>`).join('')
      : '<div class="vacio">Sumá productos con +</div>';
    const sub = total(), fin = sub + DATOS_ENVIO.costo, plata = S.hoy + S.ahorros;
    zona.querySelector('.tot').innerHTML = `<div><span>Subtotal</span><span>${fmt(sub)}</span></div><div><span>Entrega</span><span>${DATOS_ENVIO.costo ? fmt(DATOS_ENVIO.costo) : 'sin cargo'}</span></div>
      <div class="final"><span>TOTAL</span><span>${fmt(fin)}</span></div><div><span>Demora</span><span>${DATOS_ENVIO.demora}</span></div>
      <div><span>Caja hoy</span><span>${fmt(S.hoy)}</span></div><div><span>Ahorros</span><span>${fmt(S.ahorros)}</span></div>
      ${fin > plata ? `<div class="falta"><span>No te alcanza</span><span>faltan ${fmt(fin - plata)}</span></div>` : ''}`;
    zona.querySelector('.conf').disabled = !items.length || fin > plata;
  }
  function confirmar() {
    const items = Object.entries(carrito).filter(([, n]) => n > 0);
    if (!items.length) return toast('El carrito está vacío');
    const fin = total() + DATOS_ENVIO.costo;
    if (!ctx.pagar(fin)) return toast('No te alcanza la plata');
    items.forEach(([i, n]) => ctx.entregar(TIENDA[i], n));
    historial.push({ hora: ctx.hora ? ctx.hora() : '', total: fin, det: items.map(([i, n]) => `${n}× ${TIENDA[i].n}`).join(', ') });
    items.forEach(([i]) => delete carrito[i]);
    toast(`Llegó el pedido: ${fmt(fin)}`); reloj(); pintar();
  }
  return { abrir, cerrar() { panel.classList.remove('compu90'); } };
}
// para las pruebas en node
export const _prueba = { carrito, historial };
