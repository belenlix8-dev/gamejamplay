// Repulgue — el turno en la casa de empanadas (Noche 1 con tutorial de Sergio).
// Vistas: ventanilla (clientes + vitrina), Sergio (jefe) y cocina (heladera, horno, mesada, compu, freezer).
import { esperarCarga } from './carga.js';
import { armarMesadaBoceto } from './mesada_boceto.js';
import * as THREE from 'three';
import { ps1Material } from './ps1.js';
import { CHARACTERS } from './characters.js';
import { createPixelRenderer, textTexture, W, H } from './post.js';
import { TEX, texMat } from './materiales.js';
import { prop } from './props.js';
import * as PSX from './texturas_psx.js';
import { crearEditor } from './editor.js';
import { mostrarRepulgue3D } from './repulgue3d.js';
import { mostrarCarga, motorLobo, MINIJUEGO_LOBO } from './carga_escena.js';
import { noche2, noche3, noche4, noche5 } from './noches.js';
import { abrirCompu90 } from './compu_tienda.js';
const COMPU_90 = new URLSearchParams(location.search).get('compu') !== '0';
import { armarMostrador, crearControl } from './mostrador_bolsas.js';
import { dibujarHeladeraVieja, VISTA_HELADERA_VIEJA } from './heladera_vieja.js';
// qué noche se juega (local.html?noche=2) y lo que quedó de la anterior (se guarda al cerrar bien cada turno)
const NOCHE = Math.max(1, Math.min(5, +new URLSearchParams(location.search).get('noche') || 1));
let PREVIA = null; try { PREVIA = JSON.parse(localStorage.getItem('repulgue_tras_n' + (NOCHE - 1)) || 'null'); } catch (e) {}
const ESTADO = { ...(PREVIA?.estado || {}) };   // por línea de pistas: 'completa' | 'parcial'
const mostroFoto = (PREVIA?.cuaderno || []).some((p) => p.t.startsWith('Ernesto miró el cartel de la foto'));   // noche 3: le mostró la foto a Ernesto
const DATOS = NOCHE === 2 ? noche2(ESTADO) : NOCHE === 3 ? noche3(ESTADO) : NOCHE === 4 ? noche4(ESTADO, { mostroFoto }) : NOCHE === 5 ? noche5(ESTADO, { ernestoRecuerdo: ESTADO.ernesto4 === 'completa', zahirDebe: ESTADO.zahir === 'completa', fotoVista: PREVIA?.objetos?.foto === 'vista' }) : null;
let foto = PREVIA?.objetos?.foto;   // noche 3: la foto vieja de Zahir → 'vista' | 'tiene'
let documento = PREVIA?.objetos?.documento;   // noche 4: el aviso viejo → 'tiene' | 'dejado'
const decisiones = { ...(PREVIA?.decisiones || {}) };   // lo que eligió el jugador en cada noche (para las siguientes)
function marcar(clave, como) { if (clave && ESTADO[clave] !== 'completa') ESTADO[clave] = como; }

// ================== datos del juego ==================
const SABORES = {
  carne: { n: 'Carne', c: '#b8702e', p: 900 },
  jyq: { n: 'Jamón y queso', c: '#d8b060', p: 900 },
  cebolla: { n: 'Cebolla y queso', c: '#e0c88a', p: 900 },
  verdura: { n: 'Verdura', c: '#a89048', p: 900 },
};
const BEBIDAS = {
  agua: { n: 'Agua', c: '#8ab8d8', p: 1000, e: '💧' },
  cola: { n: 'Cola', c: '#3a1a12', p: 1500, e: '🥤' },
  naranja: { n: 'Naranja', c: '#e8802a', p: 1500, e: '🍊' },
  lima: { n: 'Lima', c: '#c8e0a0', p: 1500, e: '🍋' },
  cerveza: { n: 'Cerveza', c: '#c8902a', p: 2500, e: '🍺' },
};
const ALQUILER = 6000, HOTEL = 2500;   // alquiler del local y la pieza del hotel (por noche)
const S = {
  vitrina: { carne: 0, jyq: 0, cebolla: 0, verdura: 0 },   // arranca vacía: hay que cocinar mientras se atiende
  congeladas: { carne: 0, jyq: 2, cebolla: 0, verdura: 0 },  // en el freezer, para recalentar
  tapas: 4, paqTapas: 2,                                         // tapas en la mesada / paquetes de 6 en la heladera
  relleno: { carne: 2, jyq: 0, cebolla: 0, verdura: 0 },         // porciones en los bowls de la mesada
  bolsas: { carne: 1, jyq: 1, cebolla: 1, verdura: 1 },          // bolsitas de relleno en la heladera (4 porciones c/u)
  bebidas: { agua: 2, cola: 2, naranja: 2, lima: 1, cerveza: 2 },
  placa: { sabor: null, n: 0, cong: 0 },   // bandeja de metal en la mesada: un solo sabor, hasta 5
  horno: [],           // dos rejillas: { sabor, n, t, ok, quema }
  bandeja: {},         // lo que vas a entregar
  hoy: 0, ahorros: 5000, minutos: 21 * 60,
  ventas: 0, compras: 0,   // solo para el balance: lo cobrado y lo gastado en mercadería esta noche (la plata se sigue moviendo con hoy y ahorros)
};
const precio = (k) => (SABORES[k] || BEBIDAS[k]).p;
const nombre = (k) => (SABORES[k] || BEBIDAS[k]).n;

// ================== render y escena ==================
const stage = document.getElementById('stage');
const px = createPixelRenderer(stage, { escala: 0.7 });
// Segunda revisión (rama prueba-reconstruccion-2): proporciones medidas sobre las referencias, vitrina hecha en Three.js, azulejos chicos, luz menos amarilla. Con false vuelve la primera reconstrucción.
const RECON2 = true;
// Horno de Meshy (rama prueba-horno-meshy): con false vuelve el horno de Tripo gris
const HORNO_MESHY = true;
// Retoque 3 (rama prueba-horno-meshy-2): horno de piedra lisa (horno_meshy2), azulejos más chicos y cálidos, luz más equilibrada. Con false vuelve la versión anterior.
const RETOQUE3 = true;
// Retoque 4 (rama prueba-horno-meshy-3): horno con la geometría corregida contra la referencia (horno_meshy3) y una sola abertura con barra. Con false vuelve el horno del retoque 3.
const RETOQUE4 = true;
// Retoque 5 (rama prueba-horno-meshy-4): solo materiales y sombras del horno (horno_meshy4: misma geometría). Con false vuelve el retoque 4.
const RETOQUE5 = true;
// Retoque 6 (rama prueba-horno-meshy-5): horno rehecho por secciones con planos rectos (horno_meshy5), medido sobre la referencia, de metal envejecido. Con false vuelve el retoque 5.
const RETOQUE6 = true;
// Retoque 7 (rama prueba-horno-meshy-6): mismo horno por secciones con menos fondo, campana más trapezoidal y la paleta marrón de la referencia (horno_meshy6). Con false vuelve el retoque 6.
const RETOQUE7 = true;
// Retoque 8 (rama prueba-horno-meshy-7): el frente del horno usa la textura pixelada de la referencia sobre la geometría de horno_meshy6 (horno_meshy7). Con false vuelve el retoque 7.
const RETOQUE8 = true;
const VIS9 = true;
const CLI1 = true;   // rama prueba-cliente-chat: una sola respuesta por charla (el chat se cierra), tocar al cliente = repite el pedido o charla, la paciencia se nota en gestos, caras y mensajes (false = como antes)
const RINCON_PC = true;   // rama prueba-rincon-pc: rincón de la compu como la referencia (false = como antes)
const UI13 = true;   // rama prueba-cocina-ui-4: sector lateral (flecha ‹ desde la ventanilla) con la heladera de gaseosas y la compu; lámpara nueva también en la ventanilla (false = como ui-3)
const UI12 = true;   // rama prueba-cocina-ui-3: rellenos solo al agarrarlos, horno con bandeja abajo y barras de cocción, botón volver = flecha, sin bandeja naranja ni cuadro en el mostrador (false = como ui-2)
const VIS9G = true;   // tanda 7: mostrador más cerca, heladera hasta el borde derecho, mesada más corta y gris, lámpara más baja y ancha (false = tanda 6)
const UI11 = true;   // rama prueba-cocina-ui-2: sin cuadro de texto de las estaciones (lo explica Sergio), textos más chicos, chat del cliente que se cierra solo, relleno de a uno y con aviso (false = como la rama ui-1)
const FONDO_LIMPIO = true;   // 14/12: sin mesa, silla ni pizarrón en el salón (false = como antes)
const SIN_ROTULOS = true;   // 14/12: los objetos nunca muestran su nombre; el tutorial marca el objeto con un aro que late, sin texto
const UI10 = true;   // rama prueba-cocina-ui-1: flechas a los costados, sin rótulos sobre los objetos, sin cuadro de pedido (se repite tocando al cliente), chat de Sergio abajo (false = interfaz de antes)
if (UI10) { const st = document.createElement('style'); st.textContent = `
  #emp { display: none !important; }
  #ticket { display: none !important; }
  .hot:not(.hl) { background: transparent !important; border-color: transparent !important; box-shadow: none !important; color: transparent !important; text-shadow: none !important; }
  .hot:not(.hl)::before { display: none !important; }
  ${SIN_ROTULOS ? `.hot.hl { color: transparent !important; text-shadow: none !important; background: transparent !important; width: 2.4em; height: 2.4em; padding: 0 !important; border-radius: 50% !important; border: 3px solid #ffd36a !important; box-shadow: 0 0 .8em rgba(255,200,100,.6), inset 0 0 .6em rgba(255,200,100,.4) !important; overflow: hidden; }
  .hot.hl::before { display: none !important; }` : ''}
  .arrow { top: 50% !important; bottom: auto !important; transform: translateY(-50%); font-size: 2.2em !important; padding: .05em .4em .15em !important; line-height: 1; background: rgba(20,12,8,.55) !important; }
  #toKitchen { right: 1% !important; left: auto !important; } #toWindow { left: 1% !important; right: auto !important; }
  #sergio { left: 15.5% !important; right: 15.5% !important; top: auto !important; bottom: 3% !important; min-height: 13%; padding: .42em 1.1em .5em !important; font-size: 1.26em !important; line-height: 1.06 !important; }
  #sergio .who { font-size: .95em !important; letter-spacing: .05em !important; }
  #sergio #sline { font-size: 1em !important; color: var(--crema); }`;
  if (UI11) st.textContent += `
  #talk, #sergio { left: 24% !important; right: 24% !important; min-height: 0 !important; font-size: 1em !important; padding: .3em .8em .38em !important; line-height: 1.05 !important; }
  #talk .who, #sergio .who { font-size: .85em !important; } #talk .opts button { font-size: .9em; padding: .05em .5em; }
  #talk.alto { top: 14% !important; bottom: auto !important; }
  #estacion { font-size: .78em !important; width: 24% !important; padding: .25em .5em .3em !important; } #estacion p.tip { display: none; }
  #toast { font-size: .85em !important; }`;
  if (UI12) st.textContent += `
  #estacion { width: auto !important; background: none !important; border: none !important; box-shadow: none !important; padding: 0 !important; left: 1.5% !important; bottom: 4% !important; }
  #estacion h4 { display: none; } #volverEst, #pclose { font-size: 1.9em !important; padding: 0 .35em .1em !important; line-height: 1; margin: 0 !important; }
  #barraAbajo { position: absolute; left: 50%; bottom: 3%; transform: translateX(-50%); display: none; gap: .7em; align-items: flex-end; z-index: 4; }
  #barraAbajo .chip { display: flex; flex-direction: column; align-items: center; min-width: 2.6em; padding: .2em .45em .1em; background: rgba(20,12,8,.82); border: 1px solid rgba(179,154,112,.6); border-radius: 6px; color: var(--crema); font-size: .8em; touch-action: none; cursor: grab; user-select: none; }
  #barraAbajo .dot { width: 1.5em; height: 1.1em; border-radius: 50% 50% 40% 40%; margin-bottom: .1em; border: 1px solid rgba(0,0,0,.5); }
  #barraAbajo .bandeja { min-width: 6.5em; } #barraAbajo .bandeja .dots { display: flex; gap: .15em; margin-bottom: .15em; } #barraAbajo .bandeja .dots i { width: .8em; height: .6em; border-radius: 50% 50% 40% 40%; display: block; }
  #cocBars { position: absolute; top: 4%; left: 50%; transform: translateX(-50%); display: none; gap: 1.2em; z-index: 4; pointer-events: none; }
  #cocBars .cb { width: 7em; height: .55em; background: rgba(20,12,8,.8); border: 1px solid rgba(179,154,112,.6); border-radius: 3px; overflow: hidden; } #cocBars .cb i { display: block; height: 100%; width: 0; }`; document.head.appendChild(st); }
const LUZ_REF = true;
const EXPLORAR_LIBRE = true;   // antes del primer cliente te movés libre; cuando llega, Sergio avisa que vuelvas al mostrador
const EXPLORA_SEG = 35;
let esperaJugador = false;     // el cliente se queda en la puerta hasta que estés en la ventanilla   // 14/12: en la mesada, penumbra cálida con un foco sobre la tabla y sombras, como su boceto (false = como estaba)
const MESADA_BOCETO = true;   // mesada acomodada como el boceto, misma cámara (false = como estaba)
const VIS9F = true;   // tanda 6: luz de la lámpara más baja, piso más oscuro, mesada vacía salvo en la vista de trabajo (false = tanda 5)
const VIS9E = true;   // tanda 5: mesada 5 cm más baja (MY), lámpara 12 cm más baja, heladera 7 % más ancha. false = tanda 4
const VIS9D = true;   // tanda 4: proporciones medidas contra la referencia (horno 1,04, mesada −8 % de ancho, repisa +17 % de largo). false = tanda 3
const VIS9C = true;   // tanda 3: heladera un poco más clara, pared más tostada, horno 10 % más ancho (false = tanda 2)
const VIS9B = true;   // tanda 2: heladera/mesada/repisa menos rojizas (textura desaturada), banda oscura en la pared, relleno más suave (false = tanda 1)
function desatTex(t, sat, mul) {   // copia la textura con menos saturación y un leve tinte; mismo tamaño, mismo filtro pixelado
  const im = t && t.image; if (!im || !im.width) return t;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = 0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]; for (let k = 0; k < 3; k++) a[i + k] = Math.max(0, Math.min(255, (l + (a[i + k] - l) * sat) * mul[k])); }
  g.putImageData(d, 0, 0);
  const n = new THREE.CanvasTexture(c); n.flipY = t.flipY; n.colorSpace = t.colorSpace; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.magFilter = n.minFilter = THREE.NearestFilter; n.generateMipmaps = false; return n;
}   // rama prueba-cocina-visual-1: paleta, luz y materiales de la cocina más cerca de la referencia (false = como antes)
// Horno nuevo (rama prueba-horno-meshy-8): GLB nuevo de 766 triángulos ajustado a las medidas de la referencia. 'propia' = su textura; 'ref' = frente con la textura de la referencia; false = vuelve la v7.
const HORNO_NUEVO = 'ref';
// Heladera (rama prueba-horno-meshy-8): la heladera de dos puertas usa el frente pixelado de la referencia (heladera_ref) y se saca la heladera de refrescos de la vista (el puesto de bebidas sigue funcionando). Con false vuelve lo anterior.
const HEL_REF = true;
const HEL_VIEJA = true;   // interior de heladera vieja como la referencia de Belén (rama prueba-heladera-vieja); false vuelve al de antes
// Lámpara de la cocina (rama prueba-horno-meshy-8): GLB nuevo de 722 triángulos (lampara_nueva) en lugar del cono. Con false vuelve el cono.
const LAMP_NUEVA = true;
// Mesada y repisa nuevas (rama prueba-horno-meshy-8): GLB de 780 y 790 triángulos en lugar de la mesa y el estante armados en Three.js. Con false vuelven los anteriores.
const MESA_NUEVA = true, REPISA_NUEVA = true;
const HELX = RECON2 ? -1.66 : -1.8;   // x de la heladera (antes estaba escrito a mano en cada lugar)
const EXP_BASE = RECON2 ? 1.6 : 1.7; px.setExposure(EXP_BASE); px.setGrade({ sepia: RETOQUE3 ? 0 : RECON2 ? 0.06 : 0.24, niveles: 24 });   // RECON2: menos sepia (la escena se veía amarilla)   // estilo PS1: poca resolución y pocos colores; sepia más suave para que vuelvan el bordó, el crema y el verde de la referencia
const scene = new THREE.Scene();
scene.background = new THREE.Color('#0a0e1a');
scene.fog = new THREE.Fog('#0b1422', 8, 34);   // la calle en penumbra azulada (el local queda cálido adentro)   // el barrio queda en penumbra: lo importante es el cliente
const ambL = new THREE.AmbientLight('#3a3028', 0.18); scene.add(ambL);
const hemiL = new THREE.HemisphereLight('#5a6684', '#3a2618', RETOQUE3 ? 0.3 : RECON2 ? 0.34 : 0.42); scene.add(hemiL);   // poca luz general: manda la lámpara
const camera = new THREE.PerspectiveCamera(48, W / H, 0.05, 80);
const M = (o) => ps1Material(o);
const add = (m, x, y, z) => { m.position.set(x, y, z); scene.add(m); return m; };
const box = (w, h, d, mat, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z);
const plane = (w, h, mat, x, y, z, rx = 0, ry = 0) => { const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), x, y, z); m.rotation.set(rx, ry, 0); return m; };
const glow = (c) => new THREE.MeshBasicMaterial({ color: c });

// --- el local por dentro: x de -4 a 14 (la cocina está a la derecha, x > 4) ---
const tl = new THREE.TextureLoader();
function psx(url, rx, ry, color = '#ffffff') { const t = tl.load(url); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return M({ map: t, color }); }
// azulejos grandes (cada uno ~45 cm) con el dibujo corrido al azar para que no se note la repetición
// PRUEBA (rama prueba-reconstruccion): interior como las referencias de Belen. Con false vuelven los azulejos, el piso y las cámaras de antes.
const RECON = true;
const paredBeige = (() => {   // pared de azulejos grandes beige, gastada e irregular (textura chica, pixelada)
  const t = textTexture(64, 64, (g) => { g.fillStyle = '#cdb48c'; g.fillRect(0, 0, 64, 64);
    let r = 7; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 380; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(120,90,55,${0.05 + rnd() * 0.12})` : `rgba(240,225,190,${0.05 + rnd() * 0.12})`; g.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * 64), 1 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 3)); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(110,80,45,${0.06 + rnd() * 0.06})`; g.fillRect(Math.floor(rnd() * 56), Math.floor(rnd() * 56), 6 + Math.floor(rnd() * 10), 5 + Math.floor(rnd() * 8)); }   // manchas de humedad
    g.fillStyle = 'rgba(120,96,64,0.35)'; g.fillRect(0, 31, 64, 1); g.fillRect(31, 0, 1, 64); g.fillRect(0, 63, 64, 1); g.fillRect(63, 0, 1, 64); });   // juntas
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const azulChico = (() => {   // azulejos de ~16 cm: cada uno con su tono, juntas finas, desgaste y alguna esquina saltada
  const t = textTexture(128, 128, (g) => { let r = 11; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = '#9c9282'; g.fillRect(0, 0, 128, 128);   // junta
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = (rnd() - 0.5) * 16, c = [194 + v, 189 + v * 0.95, 178 + v * 0.9].map((n) => Math.round(n));
      g.fillStyle = `rgb(${c})`; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 15);
      for (let i = 0; i < 9; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(90,70,50,0.10)' : 'rgba(255,248,230,0.10)'; g.fillRect(x * 16 + 1 + Math.floor(rnd() * 14), y * 16 + 1 + Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 3), 1); }
      if (rnd() < 0.08) { g.fillStyle = '#8a8070'; g.fillRect(x * 16 + 1 + (rnd() < 0.5 ? 0 : 12), y * 16 + 1 + (rnd() < 0.5 ? 0 : 12), 3, 3); } }   // esquina saltada
    for (let i = 0; i < 5; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(rnd() * 128, rnd() * 128); g.scale(10 + rnd() * 22, 8 + rnd() * 18); gr.addColorStop(0, 'rgba(110,85,55,0.16)'); gr.addColorStop(1, 'rgba(110,85,55,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); } });   // manchas de humedad
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const azulChico2 = (() => {   // RETOQUE3: azulejos de ~7,5 cm, beige y marrón suave, junta fina casi del mismo tono, desgaste sutil
  const t = textTexture(128, 128, (g) => { let r = 23; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = '#b29c7c'; g.fillRect(0, 0, 128, 128);   // junta: apenas más oscura que el azulejo
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = (rnd() - 0.5) * 24, m = rnd() < 0.22 ? -16 : 0;   // algunos más marrones
      const c = [200 + v + m, 178 + v * 0.95 + m * 1.1, 146 + v * 0.9 + m * 1.3].map((n) => Math.round(n));
      g.fillStyle = `rgb(${c})`; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 15);
      g.fillStyle = 'rgba(255,245,225,0.08)'; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 1);   // borde de arriba un poco más claro
      for (let i = 0; i < 7; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(80,60,40,0.09)' : 'rgba(255,248,230,0.08)'; g.fillRect(x * 16 + 1 + Math.floor(rnd() * 14), y * 16 + 1 + Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 2), 1); } }
    for (let i = 0; i < 6; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); g.save(); g.translate(rnd() * 128, rnd() * 128); g.scale(12 + rnd() * 26, 10 + rnd() * 20); gr.addColorStop(0, 'rgba(100,72,44,0.13)'); gr.addColorStop(1, 'rgba(100,72,44,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); } });   // manchas suaves
  t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const azul = (w, h) => { if (RETOQUE3) { const t = azulChico2.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 0.6), Math.max(1, h / 0.6)); /* azulejo de 7,5 cm */ t.offset.set(Math.random(), 0); return M({ map: t, color: '#d4cab8' }); }
  if (RECON2) { const t = azulChico.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 1.28), Math.max(1, h / 1.28)); t.offset.set(Math.random(), 0); return M({ map: t, color: '#ccc8c0' }); }
  if (RECON) { const t = paredBeige.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, w / 1.3), Math.max(1, h / 1.3)); return M({ map: t, color: '#e8d8bc' }); }
 const m = psx(PSX.azulejos_sucios, Math.max(1, w / 1.8), Math.max(1, h / 1.8), '#8a8070'); m.map.offset.set(Math.random(), Math.random()); return m; };
// zócalo de madera hasta 1,15 m con moldura arriba y abajo (corta los azulejos y le da peso a la pared)
function zocalo(w, x, z, ry) {
  const p = plane(w, 1.15, psx(PSX.zocalo_madera, Math.max(1, w / 1.1), 1, RECON2 ? '#6e3222' : RECON ? '#8a4a32' : '#9a8068'), x, 0.575, z, 0, ry);   // guarda de madera rojiza oscura
  const mold = psx(PSX.moldura_madera, Math.max(1, w / 1.5), 1, RECON2 ? '#4a2416' : RECON ? '#5e3220' : '#7a6050');
  const off = new THREE.Vector3(0, 0, 0.03).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
  [[1.17, 0.07], [0.06, 0.12], ...(RECON ? [[2.62, 0.08]] : [])].forEach(([y, h]) => { const b = box(w, h, 0.05, mold, x + off.x, y, z + off.z); b.rotation.y = ry; });   // con RECON: franja de madera arriba, como la referencia
  return p;
}
plane(18, 6, psx(PSX.piso_roble, 9, 3, '#9a8070'), 5, 0, 3, -Math.PI / 2);                // piso de madera gastada
box(18, 0.2, 6, psx(PSX.techo_mancha, 9, 3, '#b8ac98'), 5, 4.0, 3);                                           // techo manchado
box(0.2, 4, 6, azul(6, 4), -4, 2, 3); box(0.2, 4, 6, azul(6, 4), 14, 2, 3);                                 // paredes de los costados
box(18, 4, 0.2, VIS9B ? (() => {   // pared de atrás (la de la cocina): azulejos beige con más variación de tono y una banda marrón oscura
  const tt = textTexture(256, 864, (g) => { let r = 41; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    g.fillStyle = '#a8906f'; g.fillRect(0, 0, 256, 864);
    for (let y = 0; y < 54; y++) for (let x = 0; x < 16; x++) { const v = (rnd() - 0.5) * 30, m = rnd() < 0.2 ? -18 : rnd() > 0.88 ? 10 : 0;
      g.fillStyle = `rgb(${Math.round((VIS9C ? 198 : 204) + v + m)},${Math.round((VIS9C ? 166 : 182) + v * 0.95 + m * 1.1)},${Math.round((VIS9C ? 130 : 148) + v * 0.9 + m * 1.3)})`; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 15);
      g.fillStyle = 'rgba(255,245,225,0.07)'; g.fillRect(x * 16 + 1, y * 16 + 1, 15, 1);
      for (let i = 0; i < 6; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(80,60,40,0.09)' : 'rgba(255,248,230,0.07)'; g.fillRect(x * 16 + 1 + Math.floor(rnd() * 14), y * 16 + 1 + Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 2), 1); } }
    const fila = (yw) => Math.round(864 * (1 - yw / 4.05));   // altura del mundo -> fila de la textura
    g.fillStyle = '#4a2f1c'; g.fillRect(0, fila(2.1), 256, 14); g.fillStyle = '#34200f'; g.fillRect(0, fila(2.1) + 14, 256, 2);   // banda marrón oscura a ≈ 2 m
  });
  tt.magFilter = tt.minFilter = THREE.NearestFilter; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(18 / 1.2, 4 / 4.05);
  return M({ map: tt, color: VIS9C ? '#d2c2aa' : '#d4c8b4' }); })() : azul(18, 4), 5, 2, 6.1);                                                              // pared de atrás (no se ve casi)
if (RECON) zocalo(8.4, 0.25, 5.99, Math.PI);   // la pared de la cocina también lleva guarda
// pared del frente con la VENTANILLA (hueco de x -1.7 a 1.7, alto de 1.15 a 2.5)
// por fuera es ladrillo, como los edificios viejos de la cuadra (los azulejos van solo adentro)
const frente = (w, h) => { const a = azul(w, h), e = psx(PSX.ladrillo, w / 1.6, h / 1.6, '#a89884'); return [a, a, a, a, a, e]; };
box(2.3, 4, 0.25, frente(2.3, 4), -2.85, 2, 0); box(12.3, 4, 0.25, frente(12.3, 4), 7.85, 2, 0);
box(3.4, 1.15, 0.25, frente(3.4, 1.15), 0, 0.575, 0); box(3.4, 1.5, 0.25, frente(3.4, 1.5), 0, 3.25, 0);
zocalo(2.1, -2.85, 0.14, 0); zocalo(2.55, 3.1, 0.14, 0);                 // pared del frente, a los lados del mostrador
zocalo(6, -3.88, 3, Math.PI / 2); zocalo(6, 4.38, 3, -Math.PI / 2);     // costados
// --- el salón (referencia de Belen): piso a cuadros, estante con frascos, cuadro de empanada, pizarrón y una mesa con mantel ---
{
  const tt = (w, h, draw) => { const t = textTexture(w, h, draw); t.magFilter = t.minFilter = THREE.NearestFilter; return t; };
  // piso de baldosas a cuadros, gastado
  const cuad = tt(32, 32, (g) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? (VIS9 ? '#4e3222' : RECON2 ? '#43281a' : RECON ? '#4a2c1a' : '#3a3028') : (VIS9 ? '#a89a80' : RECON2 ? '#bcb09c' : RECON ? '#cbb48c' : '#a09078'); g.fillRect(x * 16, y * 16, 16, 16); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '60,44,30' : '210,196,170'},${0.08 + (i % 5) * 0.03})`; g.fillRect((i * 37) % 32, (i * 53) % 32, 1 + (i % 3), 1); } });
  cuad.wrapS = cuad.wrapT = THREE.RepeatWrapping; cuad.repeat.set(22, 7.33);
  plane(18, 6, M({ map: cuad, color: VIS9F ? '#8e8472' : VIS9 ? '#b0a690' : RECON2 ? '#bcae9a' : RECON ? '#c4b098' : '#b0a088' }), 5, 0.004, 3, -Math.PI / 2);
  // el salón es angosto: dos tabiques cortos a los costados de la ventanilla enmarcan la vista (como en la referencia)
  const TZ0 = 0.13, TZ1 = 2.1, TL = TZ1 - TZ0, tzc = (TZ0 + TZ1) / 2;
  [-2.45, 2.45].forEach((x) => { box(0.16, 4, TL, azul(TL, 4), x, 2, tzc); zocalo(TL, x - Math.sign(x) * 0.09, tzc, x < 0 ? Math.PI / 2 : -Math.PI / 2);
    box(0.24, 4, 0.12, psx(PSX.moldura_madera, 1, 2, '#5a4434'), x, 2, TZ1); });                     // canto de madera
  // tabique izquierdo: estante con frascos y cuadro de una empanada
  const izq = -2.36;
  box(0.26, 0.05, 1.3, psx(PSX.madera_oscura, 1, 0.2, '#7a5a40'), izq + 0.13, 2.75, 1.0);
  [0.5, 1.5].forEach((z) => box(0.2, 0.22, 0.04, M({ color: '#2a2018' }), izq + 0.1, 2.63, z));
  [['#6a7a4a', '#a8783a'], ['#8a6a3a', '#c8a060'], ['#5a6a5a', '#b89048']].forEach(([vid, tapa], i) => {
    const z = 0.55 + i * 0.42, h = 0.28 + (i % 2) * 0.05;
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 8), M({ color: vid })); f.position.set(izq + 0.13, 2.78 + h / 2, z); scene.add(f);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.05, 8), M({ color: tapa })); t.position.set(izq + 0.13, 2.8 + h, z); scene.add(t);
  });
  const cuadro = tt(32, 40, (g) => { g.fillStyle = '#6a1a14'; g.fillRect(0, 0, 32, 40); g.fillStyle = '#3a0e0a'; g.fillRect(2, 2, 28, 36);
    g.fillStyle = '#c8903c'; g.beginPath(); g.ellipse(16, 22, 11, 7, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e0b058'; g.beginPath(); g.ellipse(14, 20, 8, 4, -0.4, Math.PI, Math.PI * 2); g.fill();
    g.strokeStyle = '#8a5a24'; g.lineWidth = 1; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(7 + i * 3, 15 + i * 1.6); g.lineTo(9 + i * 3, 13 + i * 1.6); g.stroke(); } });
  if (!UI12) plane(0.62, 0.78, M({ map: cuadro }), -2.08, 2.05, 0.15);                                   // en la pared del frente, a la izquierda de la ventanilla
  // tabique derecho: pizarrón con el menú y los precios, escrito a tiza
  const der = 2.36;
  const piz = tt(64, 96, (g) => { g.fillStyle = '#5a3a22'; g.fillRect(0, 0, 64, 96); g.fillStyle = '#1e2620'; g.fillRect(4, 4, 56, 88);
    for (let i = 0; i < 50; i++) { g.fillStyle = 'rgba(200,210,200,.05)'; g.fillRect((i * 29) % 52 + 4, (i * 41) % 84 + 4, 7, 2); }
    g.fillStyle = '#d8d4c4'; g.textAlign = 'center'; g.font = 'bold 9px monospace'; g.fillText('EMPANADAS', 32, 16);
    g.fillStyle = '#e8c070'; g.font = 'bold 8px monospace'; g.fillText('$900 c/u', 32, 26);
    g.fillStyle = '#d8d4c4'; g.font = '7px monospace'; g.textAlign = 'left';
    ['Carne', 'J. y queso', 'Cebolla', 'Verdura'].forEach((t, i) => g.fillText('· ' + t, 9, 37 + i * 8));
    g.fillRect(12, 69, 40, 1);
    ['Gaseosa $1500', 'Agua    $1000', 'Cerveza $2500'].forEach((t, i) => g.fillText(t, 8, 78 + i * 7)); });
  if (!FONDO_LIMPIO) plane(1.0, 1.5, M({ map: piz }), der - 0.01, 2.2, 1.5, 0, -Math.PI / 2);
  // mesa con mantel a cuadros rojos y una silla, en el rincón
  const mantel = tt(16, 16, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#e8dcc8' : '#9a2a22'; g.fillRect(x * 4, y * 4, 4, 4); }
    g.fillStyle = 'rgba(160,60,50,.5)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 4, 0, 4, 16); } });
  mantel.wrapS = mantel.wrapT = THREE.RepeatWrapping; mantel.repeat.set(3, 3);
  const mx = -3.25, mz = UI13 ? 1.2 : 4.15;   /* UI13: la mesa se corre para dejar libre el costado izquierdo (heladera de gaseosas y compu) */
  if (!FONDO_LIMPIO) {   // 14/12: la mesa con la silla y el pizarrón se veían al fondo del mostrador; Belén pidió sacarlos
  box(1.0, 0.04, 0.9, M({ map: mantel }), mx, 0.78, mz);
  [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => { const c = box(a ? 0.02 : 1.0, 0.28, b ? 0.02 : 0.9, M({ map: mantel }), mx + a * 0.5, 0.64, mz + b * 0.45); });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(0.05, 0.76, 0.05, psx(PSX.madera_oscura, 0.2, 1, '#5a4030'), mx + a * 0.42, 0.38, mz + b * 0.38));
  prop(scene, "silla", { x: mx + 0.05, z: mz - 0.72, h: 1.0, ry: 0 });
  }
  // luz cálida tenue que baña las paredes del salón (la principal sigue siendo la lámpara de la ventanilla)
  const relleno = new THREE.PointLight('#ffb070', 0.7, 7, 1.6); relleno.position.set(0, 3.2, 3.0); scene.add(relleno);
}
box(3.5, 0.08, 0.5, M({ color: '#3a3634', metalness: 0.4, roughness: 0.6 }), 0, 1.15, 0.05);  // repisa de la ventanilla
[-1.72, 1.72].forEach((x) => box(0.08, 1.4, 0.3, M({ color: '#3e3a38' }), x, 1.85, 0));
box(3.5, 0.08, 0.3, M({ color: '#3e3a38' }), 0, 2.52, 0);
// persiana arriba de la ventanilla y cartel de precios
box(3.4, 0.3, 0.25, texMat(TEX.chapa(), 2, 0.3), 0, 2.67, -0.05);
const lista = textTexture(80, 40, (g) => {
  g.fillStyle = '#1a1210'; g.fillRect(0, 0, 80, 40); g.fillStyle = '#e8b04a'; g.font = 'bold 7px monospace'; g.fillText('EMPANADAS  $900', 3, 9);
  g.fillStyle = '#e8dcc4'; g.font = '6px monospace'; ['GASEOSA     $1500', 'AGUA        $1000', 'CERVEZA     $2500'].forEach((t, i) => g.fillText(t, 3, 19 + i * 8));
});
// (los precios ahora están en el pizarrón del salón)
// PRUEBA (rama prueba-mostrador): mostrador nuevo como la imagen de referencia. Con false vuelve el mostrador de siempre.
const MOSTRADOR_NUEVO = true;
// rama prueba-mostrador-bolsas: cartelitos por sabor, bolsas en el estante de abajo y entrega en el centro (?bolsas=0 vuelve a la bandeja)
const BOLSAS_MOSTRADOR = (() => { try { return new URLSearchParams(location.search).get('bolsas') !== '0'; } catch (e) { return true; } })();
let mostradorB = null, ctrlB = null;
const Y_TAPA = 1.12;                          // altura de la tapa de madera nueva (antes 1,09)
// Disposición (rama prueba-cocina): 'referencia' = caja a la izquierda, entrega al medio y vitrina a la derecha, como la imagen de Belen.
// Para que la tarjeta del pedido no tape la vitrina, en la ventanilla la tarjeta sube (clase .arriba). Las otras dos quedan para comparar:
// local.html?noche=N&mostrador=espejo (vitrina a la izquierda) o &mostrador=centrado (orden de la referencia corrido al centro).
const DISPO = (() => { try { const m = new URLSearchParams(location.search).get('mostrador'); return m === 'espejo' || m === 'centrado' ? m : 'referencia'; } catch (e) { return 'referencia'; } })();
const VIT = { x: DISPO === 'espejo' ? -1.25 : DISPO === 'centrado' ? 0.45 : 1.15, z: 0.55, s: 2.0 };   // vitrina de Tripo: 2 m de ancho, pegada a la ventana (así el diálogo de abajo no tapa las empanadas)
const mostradorViejo = [];                    // piezas del mostrador hecho con código; con el nuevo se ocultan (no se borran)
const _hijos0 = scene.children.length;
// mostrador con la VITRINA debajo de la ventanilla
box(3.6, 1.05, 0.9, psx(PSX.madera_oscura, 2.4, 1, '#6a5446'), 0, 0.525, 0.6);   // mostrador de madera oscura
plane(3.5, 0.82, psx(PSX.zocalo_madera, 3, 0.8, '#8a6a52'), 0, 0.55, 1.052);                 // frente con paneles
box(3.7, 0.12, 0.05, M({ color: '#1e1612' }), 0, 0.06, 1.06);                                 // zócalo negro gastado
[-1.8, 1.8].forEach((x) => box(0.08, 1.0, 0.08, psx(PSX.moldura_madera, 1, 1, '#6a5040'), x, 0.52, 1.03));  // esquineros
box(3.66, 0.05, 0.06, psx(PSX.moldura_madera, 3, 1, '#6a5040'), 0, 1.0, 1.07);              // moldura de arriba
{ const rayon = textTexture(64, 16, (g) => { g.clearRect(0, 0, 64, 16); g.strokeStyle = 'rgba(20,12,8,0.7)'; g.lineWidth = 1;   // rayones y patadas
  for (let i = 0; i < 9; i++) { g.beginPath(); const x = Math.random() * 64, y = 6 + Math.random() * 10; g.moveTo(x, y); g.lineTo(x + 3 + Math.random() * 8, y - 1 - Math.random() * 3); g.stroke(); } });
  plane(3.5, 0.5, new THREE.MeshBasicMaterial({ map: rayon, transparent: true, depthWrite: false }), 0, 0.35, 1.054); }
const vglass = new THREE.MeshBasicMaterial({ color: '#7a8a80', transparent: true, opacity: 0.04, depthWrite: false });   // vidrio más limpio: no tapa las empanadas
box(3.4, 0.35, 0.8, vglass, 0, 1.25, 0.62);
const vEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 0.35, 0.8)), new THREE.LineBasicMaterial({ color: '#4a4038' }));
vEdges.position.set(0, 1.25, 0.62); scene.add(vEdges);
box(3.4, 0.03, 0.8, M({ color: '#2e2a28', metalness: 0.5, roughness: 0.7 }), 0, 1.07, 0.62);                                // bandeja de la vitrina
[-0.85, 0, 0.85].forEach((x) => box(0.02, 0.33, 0.8, M({ color: '#241e1a' }), x, 1.25, 0.62)); // separadores por sabor
mostradorViejo.push(...scene.children.slice(_hijos0).filter((o) => o !== vEdges));
const vLight = new THREE.PointLight('#ffb868', 3.3, 2.4, 1.6); vLight.position.set(0, 1.4, 0.7); scene.add(vLight);
const SAB_X = MOSTRADOR_NUEVO ? { carne: VIT.x - 0.67, jyq: VIT.x - 0.23, cebolla: VIT.x + 0.23, verdura: VIT.x + 0.67 }   // un sabor por compartimento de la vitrina nueva
  : { carne: -1.27, jyq: -0.42, cebolla: 0.42, verdura: 1.27 };
const etiquetasVit = [];   // los cartelitos de la vitrina (en la noche 5 se apagan con el corte de luz)
Object.entries(SAB_X).forEach(([k, x]) => {
  const txt = { carne: 'CARNE', jyq: 'J. Y QUESO', cebolla: 'CEBOLLA', verdura: 'VERDURA' }[k];
  const t = textTexture(48, 10, (g) => {   // la letra se achica hasta entrar entera
    g.fillStyle = '#d8c8a8'; g.fillRect(0, 0, 48, 10); g.strokeStyle = '#5a3a24'; g.strokeRect(0.5, 0.5, 47, 9);
    let f = 8; do { g.font = `bold ${f}px monospace`; } while (g.measureText(txt).width > 44 && --f > 4);
    g.fillStyle = '#4a1e10'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 24, 5.5); });
  etiquetasVit.push(plane(0.72, 0.15, M({ map: t, color: '#e2d6ba', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.22 }), x, 1.13, 1.04, -0.5));   // etiqueta más clara: se lee de un vistazo
});
// empanadas de la vitrina (se rearman cuando cambia el stock)
const empGeo = new THREE.SphereGeometry(0.5, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const ridgeGeo = new THREE.TorusGeometry(0.5, 0.06, 3, 12, Math.PI);
const vitrinaGroup = new THREE.Group(); scene.add(vitrinaGroup);
function empanada(sabor) {
  const g = new THREE.Group();
  const c = new THREE.Color(SABORES[sabor].c);
  const body = new THREE.Mesh(empGeo, M({ color: c })); body.scale.set(0.2, 0.11, 0.13); g.add(body);
  const ridge = new THREE.Mesh(ridgeGeo, M({ color: c.clone().multiplyScalar(0.75) })); ridge.scale.set(0.2, 0.13, 0.13); ridge.rotation.x = -Math.PI / 2; ridge.position.y = 0.01; g.add(ridge);
  return g;
}
const hitGeo = new THREE.BoxGeometry(0.3, 0.25, 0.3), hitMat = new THREE.MeshBasicMaterial({ visible: false });
function drawVitrina() {
  vitrinaGroup.clear();
  for (const [k, x] of Object.entries(SAB_X)) for (let i = 0; i < (MOSTRADOR_NUEVO ? Math.min(S.vitrina[k], 8) : S.vitrina[k]); i++) {
    const e = empanada(k);
    if (MOSTRADOR_NUEVO) {   // 4 en el estante de abajo y 4 en el de arriba (2 × 2 por compartimento); si hay más, se ven 8 y el resto sigue contando
      const arriba = i >= 4, j = i % 4;
      e.scale.setScalar(1.0); e.position.set(x + (j % 2 ? 0.105 : -0.105), Y_TAPA + (arriba ? 0.355 : 0.095), VIT.z + (j < 2 ? 1 : -1) * (arriba ? 0.085 : 0.12)); e.rotation.y = (i % 2) * 0.3 - 0.15;
    } else { e.scale.setScalar(1.35); e.position.set(x - 0.24 + (i % 3) * 0.24, 1.1, 0.4 + Math.floor(i / 3) * 0.3); e.rotation.y = (i % 2) * 0.3 - 0.15; }
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.userData.sabor = k; if (MOSTRADOR_NUEVO) hit.scale.set(RECON ? 0.6 : 0.68, RECON ? 0.45 : 0.5, RECON ? 0.7 : 0.8);   // en la vitrina nueva los sabores están más juntos: la zona de toque no invade el compartimento de al lado
    e.add(hit); e.userData.sabor = k; vitrinaGroup.add(e);
  }
}
// la bandeja 3D arriba del mostrador (lo que vas juntando para el cliente)
const plato = new THREE.Group(); plato.position.set(0.95, 1.44, 0.5); scene.add(plato);
const bandejaM = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.45), M({ color: '#8a3a2a' })); if (!UI12) plato.add(bandejaM);
const platoItems = new THREE.Group(); plato.add(platoItems);
function drawPlato() {
  if (mostradorB) { platoItems.clear(); mostradorB.llenar(S.bandeja); return; }   // la bolsa activa muestra el pedido
  platoItems.clear(); let i = 0;
  for (const [k, n] of Object.entries(S.bandeja)) for (let j = 0; j < n; j++, i++) {
    let o;
    if (SABORES[k]) { o = empanada(k); o.scale.setScalar(0.8); o.position.y = 0.02; }
    else if ((k === 'agua' || k === 'cerveza') && botellaGeo) { o = new THREE.Mesh(botellaGeo, MAT_BOTELLA[k]); o.position.y = 0.015; }   // prueba: botella de Tripo
    else { const b = BEBIDAS[k]; o = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, k === 'cerveza' ? 0.26 : 0.18, 8), M({ color: b.c, emissive: b.c, emissiveIntensity: 0.2 })); o.position.y = k === 'cerveza' ? 0.14 : 0.1; }
    o.position.x = -0.32 + (i % 4) * 0.21; o.position.z = -0.1 + Math.floor(i / 4) * 0.2; platoItems.add(o);
  }
}
// empanada "volando" de la vitrina a la bandeja
const vuelos = [];
function volar(desde, sabor) {
  const e = empanada(sabor); e.position.copy(desde); scene.add(e);
  vuelos.push({ e, a: desde.clone(), b: mostradorB ? mostradorB.destino() : plato.position.clone().add(v3(-0.3 + Math.random() * 0.6, 0.05, 0)), t: 0 });
}
// caja registradora y timbre
const _hijos1 = scene.children.length;
box(0.5, 0.25, 0.4, M({ color: '#2a2a2e' }), 2.35, 1.2, 0.7);
box(0.42, 0.2, 0.06, M({ color: '#3a3a3e' }), 2.35, 1.42, 0.55).rotation.x = -0.4;
const cajaLed = textTexture(20, 6, (g) => { g.fillStyle = '#0a1a0a'; g.fillRect(0, 0, 20, 6); g.fillStyle = '#7aff7a'; g.font = '5px monospace'; g.fillText('$ 0', 2, 5); });
plane(0.3, 0.08, M({ map: cajaLed, emissive: '#ffffff', emissiveMap: cajaLed }), 2.35, 1.45, 0.52, -0.4);
box(3.66, 0.06, 0.95, psx(PSX.madera_oscura, 3, 0.6, '#5a463a'), 0, 1.06, 0.6);   // tapa de madera gastada
mostradorViejo.push(...scene.children.slice(_hijos1));
if (MOSTRADOR_NUEVO) {
  // Mueble: Mesa.glb de Tripo sin la vitrina que traía (4,7 m de largo, de tabique a tabique; 1,07 m de alto; 1,25 m de fondo)
  mostradorViejo.forEach((o) => (o.visible = false));
  const ps1Tex = (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } o.material = M({ map: mp, vertexColors: true }); } });
  prop(scene, 'mostrador_mesa', { x: 0, y: 0, z: 0.757, s: 4.7, onload: (m) => { ps1Tex(m); if (RECON) m.traverse((o) => { if (o.isMesh) o.material.color = new THREE.Color(RECON2 ? '#84604a' : '#9a7058'); }); } });   // con RECON: madera tostada más oscura
  if (RECON) box(4.74, 0.09, 1.19, psx(PSX.madera_oscura, 4, 1, RECON2 ? '#7e5030' : '#a26a3e'), 0, Y_TAPA - 0.045, 0.873);   // tapa gruesa de madera oscura (9 cm), como la referencia
  else box(4.74, 0.05, 1.15, psx(PSX.madera_oscura, 4, 1, '#9a6a40'), 0, Y_TAPA - 0.025, 0.873);   // tapa de madera maciza, con un poco de vuelo adelante
  if (RECON) {   // marco de madera robusto alrededor de la ventanilla, del lado de adentro
    const mm = psx(PSX.madera_oscura, 1, 3, RECON2 ? '#62402a' : '#7e4c2c');
    [-1.82, 1.82].forEach((x) => box(0.2, 1.62, 0.13, mm, x, 1.15 + 0.81, 0.19));   // jambas
    box(3.84, 0.24, 0.18, mm, 0, 2.62, 0.21);                                       // dintel
    box(3.84, 0.06, 0.08, psx(PSX.madera_oscura, 3, 1, '#4a2a18'), 0, 2.47, 0.27);   // listón debajo del dintel
  }
  const _hv0 = scene.children.length;
  // Vitrina: 4 compartimentos (un sabor cada uno) y dos estantes; el vidrio es de Three.js para que se vea transparente
  prop(scene, 'vitrina_empanadas', { x: VIT.x, y: Y_TAPA, z: VIT.z, s: VIT.s, onload: ps1Tex });
  const brillo = textTexture(32, 32, (g) => { g.clearRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, 0, 32, 32);
    g.fillStyle = 'rgba(255,255,255,0.8)'; [[4, 2], [20, 1]].forEach(([x, w]) => { for (let y = 0; y < 32; y++) g.fillRect((x + y * 0.6) % 32, y, w, 1); }); });
  brillo.magFilter = brillo.minFilter = THREE.NearestFilter;
  const vidrio = new THREE.MeshBasicMaterial({ map: brillo, color: '#d8e8e4', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });   // vidrio limpio con dos reflejos: deja ver las empanadas
  const yv0 = Y_TAPA + 0.07, yv1 = Y_TAPA + 0.6, d0 = 0.285, d1 = 0.16, inc = Math.atan2(d0 - d1, yv1 - yv0), largo = Math.hypot(d0 - d1, yv1 - yv0);
  [1, -1].forEach((lado) => { plane(1.92, largo, vidrio, VIT.x, (yv0 + yv1) / 2, VIT.z + lado * (d0 + d1) / 2, -lado * inc, 0); });   // vidrio de adelante y de atrás, inclinados
  plane(1.92, 2 * d1, vidrio, VIT.x, yv1 + 0.02, VIT.z, -Math.PI / 2);                                                       // vidrio de arriba
  { const f = new THREE.Shape([new THREE.Vector2(-d0, 0), new THREE.Vector2(d0, 0), new THREE.Vector2(d1, yv1 - yv0), new THREE.Vector2(-d1, yv1 - yv0)]);
    [-0.96, 0.96].forEach((dx) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(f), vidrio); m.rotation.y = Math.PI / 2; add(m, VIT.x + dx, yv0, VIT.z); }); }   // costados
  const vitrinaVieja = scene.children.slice(_hv0);
  if (RECON2) {   // vitrina hecha en Three.js, como la referencia: caja rectangular larga y baja, marco de madera oscura, vidrio, 2 niveles y 4 sabores
    vitrinaVieja.forEach((o) => (o.visible = false));
    const VW = 1.86, VD = 0.56, VH = 0.6, X = VIT.x, Z = VIT.z, Y = Y_TAPA;
    const mad = psx(PSX.madera_oscura, 2, 1, '#4a2c1a'), chapa = M({ color: '#9a968c', metalness: 0.5, roughness: 0.5 });
    box(VW, 0.09, VD, mad, X, Y + 0.045, Z);                                                            // base de madera
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => box(0.045, VH - 0.09, 0.045, mad, X + a * (VW / 2 - 0.022), Y + 0.09 + (VH - 0.09) / 2, Z + b * (VD / 2 - 0.022))));   // parantes
    [-1, 1].forEach((b) => box(VW, 0.045, 0.045, mad, X, Y + VH - 0.022, Z + b * (VD / 2 - 0.022)));   // travesaños de arriba, adelante y atrás
    [-1, 1].forEach((a) => box(0.045, 0.045, VD, mad, X + a * (VW / 2 - 0.022), Y + VH - 0.022, Z));    // travesaños de los costados
    [[0.095, 0.01], [0.345, 0.015]].forEach(([y, h]) => {                                                // bandejas de chapa, abajo y arriba, con sus separadores
      box(VW - 0.09, h, VD - 0.08, chapa, X, Y + y, Z);
      [-0.45, 0, 0.45].forEach((dx) => box(0.01, 0.035, VD - 0.1, chapa, X + dx, Y + y + 0.02, Z));
      box(VW - 0.09, 0.03, 0.01, chapa, X, Y + y + 0.012, Z + (VD - 0.08) / 2); });                  // pestaña de adelante
    const brillo2 = textTexture(32, 32, (g) => { g.clearRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(255,255,255,0.7)'; [[5, 2], [21, 1]].forEach(([x, w]) => { for (let y = 0; y < 32; y++) g.fillRect((x + y * 0.6) % 32, y, w, 1); }); });
    brillo2.magFilter = brillo2.minFilter = THREE.NearestFilter;
    const vid = new THREE.MeshBasicMaterial({ map: brillo2, color: '#dde8e4', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    const gh = VH - 0.1, gy = Y + 0.09 + gh / 2;
    [-1, 1].forEach((b) => plane(VW - 0.06, gh, vid, X, gy, Z + b * (VD / 2 - 0.005), 0, 0));         // vidrio de adelante y de atrás
    [-1, 1].forEach((a) => plane(VD - 0.06, gh, vid, X + a * (VW / 2 - 0.005), gy, Z, 0, Math.PI / 2)); // costados
    plane(VW - 0.06, VD - 0.06, vid, X, Y + VH - 0.004, Z, -Math.PI / 2, 0);                            // tapa de vidrio
  }
  // Caja registradora (pz_caja, ya aprobada): a la izquierda, con un tinte más oscuro para que no brille de más
  prop(scene, 'pz_caja', { x: DISPO === 'espejo' ? 1.95 : DISPO === 'centrado' ? -1.95 : RECON2 ? -1.35 : -1.5, y: Y_TAPA, z: RECON2 ? 0.7 : 0.92, l: RECON2 ? 0.62 : 0.5, ry: -Math.PI / 2, tint: '#9a9088' });
  // la vitrina interactiva sigue siendo la misma: solo se mueven su contorno de ayuda, su luz y los cartelitos
  vEdges.geometry.dispose(); vEdges.geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.0, 0.66, 0.6)); vEdges.position.set(VIT.x, Y_TAPA + 0.33, VIT.z); vEdges.visible = false;
  vLight.position.set(VIT.x, Y_TAPA + 0.5, VIT.z + 0.2);
  etiquetasVit.forEach((m, i) => { m.scale.set(0.6, 0.85, 1); m.position.set(Object.values(SAB_X)[i], Y_TAPA + 0.045, VIT.z + (RECON2 ? 0.285 : 0.3)); m.rotation.set(0, 0, 0); });
  plato.position.set(DISPO === 'espejo' ? 0.6 : DISPO === 'centrado' ? -1.05 : -0.4, Y_TAPA + 0.015, 0.75);   // zona de entrega despejada, frente a la ventanilla   // zona de entrega: entre la caja y la vitrina, frente a la ventanilla
  if (BOLSAS_MOSTRADOR) {   // el centro queda libre: la bandeja roja no se ve, el pedido va a una bolsa del estante de abajo
    mostradorB = armarMostrador({ scene, M, psx, PSX, Y_TAPA, VIT, SAB_X, centro: { x: plato.position.x, z: plato.position.z } });
    plato.visible = false;
    etiquetasVit.splice(0).forEach((m) => { m.visible = false; }); etiquetasVit.push(...mostradorB.etiquetas);   // los cartelitos nuevos (la noche 5 los apaga igual)
  }
}
// luces de adentro
const inLight = new THREE.PointLight('#ffd0a0', 0.7, 8, 1.6); inLight.position.set(0, 3.4, 2.5); scene.add(inLight);
// lámpara colgante sobre la ventanilla (pantalla de chapa, foco amarillento)
{ const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 4), M({ color: '#1a1a1a' })); cable.position.set(0, 3.45, 0.75); cable.scale.y = 1.9; scene.add(cable);
  const pant = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.26, 10, 1, true), M({ color: '#3a3430', side: THREE.DoubleSide, metalness: 0.3 })); pant.position.set(0, 2.92, 0.75); scene.add(pant);
  const foco = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glow(VIS9 ? '#ffcf90' : '#ffe2a0')); foco.position.set(0, 2.8, 0.75); scene.add(foco);
  if (UI13 && LAMP_NUEVA) { pant.visible = false; foco.visible = false; cable.scale.y = 1.2; cable.position.y = 3.55;
    prop(scene, 'lampara_nueva', { x: 0, y: 2.8 - 0.09, z: 0.75, s: 0.40, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map, em = o.material.emissiveMap; [mp, em].forEach((t) => { if (t) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; } }); o.material = M({ map: mp, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 1.0, side: THREE.DoubleSide }); } }) }); } }
const lampara = new THREE.SpotLight(RETOQUE3 ? '#ffe0c0' : RECON2 ? '#ffd6aa' : '#ffb25a', 17, 6, 0.7, 0.55, 1.6); lampara.position.set(0, 2.78, 0.75); lampara.target.position.set(0, 1.0, 1.0); scene.add(lampara, lampara.target);
const luzMostrador = new THREE.PointLight(RETOQUE3 ? '#ffdcb8' : RECON2 ? '#ffd0a0' : '#ffa850', RECON2 ? 5.2 : 6.5, 2.6, 2); luzMostrador.position.set(0, 1.75, 1.7); scene.add(luzMostrador);   // charco de luz cálida sobre el mostrador
[-2, 2].forEach((x) => add(new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), glow('#fff4dc')), x, 3.89, 1.5).rotation.x = Math.PI / 2);
const ventSpot = new THREE.SpotLight('#ffd8a0', 7, 9, 0.9, 0.7, 1.3);
ventSpot.position.set(0, 3.2, 1.2); ventSpot.target.position.set(0, 0, -2); ventSpot.castShadow = true; ventSpot.shadow.mapSize.set(1024, 1024); ventSpot.shadow.bias = -0.002;
scene.add(ventSpot, ventSpot.target);

// --- afuera: vereda, calle y barrio ---
const cartelFrente = textTexture(96, 14, (g) => { g.fillStyle = '#1a1210'; g.fillRect(0, 0, 96, 14); g.fillStyle = '#e8b04a'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.fillText('CASA DE EMPANADAS', 48, 10.5); });
// frente estilo local de barrio: marquesina verde con el nombre, toldo a rayas, puerta, persiana y dos pisos de departamentos arriba
const fachadaVieja = [];   // piezas del frente hecho con código; con la fachada nueva se ocultan (no se borran)
fachadaVieja.push(box(10.6, 0.85, 0.2, M({ color: '#1e3a2a' }), 1.2, 3.42, -0.32));                                  // marquesina (tapa la persiana enrollada)
fachadaVieja.push(plane(5.2, 0.62, M({ map: cartelFrente, emissive: '#ffffff', emissiveMap: cartelFrente, emissiveIntensity: 0.9 }), 0, 3.42, -0.43, 0, Math.PI));
{ const rayas = textTexture(32, 16, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d8ccb0' : '#8a2a22'; g.fillRect(i * 4, 0, 4, 16); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 12, 32, 4); });
  rayas.wrapS = THREE.RepeatWrapping; rayas.repeat.set(1.2, 1);
  const toldo = plane(4.2, 1.0, M({ map: rayas, side: THREE.DoubleSide }), 0, 2.78, -0.75, 0, Math.PI); toldo.rotation.x = -0.75; fachadaVieja.push(toldo);   // toldo inclinado sobre la ventanilla
  const flecos = textTexture(32, 4, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#d8ccb0' : '#8a2a22'; g.beginPath(); g.moveTo(i * 4, 0); g.lineTo(i * 4 + 4, 0); g.lineTo(i * 4 + 2, 4); g.fill(); } });
  flecos.wrapS = THREE.RepeatWrapping; flecos.repeat.set(1.2, 1);
  fachadaVieja.push(plane(4.2, 0.18, M({ map: flecos, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), 0, 2.36, -1.12, 0, Math.PI)); }
fachadaVieja.push(box(1.05, 2.3, 0.08, M({ color: '#2a1c14' }), 2.9, 1.15, -0.16));                                  // puerta de madera con vidrio
fachadaVieja.push(plane(0.7, 0.9, M({ color: '#1a2228', emissive: '#3a2a18', emissiveIntensity: 0.4 }), 2.9, 1.55, -0.205, 0, Math.PI));
fachadaVieja.push(box(0.06, 0.25, 0.06, M({ color: '#b8a070', metalness: 0.6 }), 2.55, 1.1, -0.23));
box(3.4, 2.9, 0.06, texMat(TEX.chapa(), 3, 2, { metalness: 0.3, roughness: 0.7, color: '#8a8478' }), 6.0, 1.45, -0.16);   // persiana bajada del local de al lado
box(3.5, 0.12, 0.14, M({ color: '#3a3a3a' }), 6.0, 2.95, -0.18);
{ const cartelito = textTexture(40, 12, (g) => { g.fillStyle = '#e8e0c8'; g.fillRect(0, 0, 40, 12); g.fillStyle = '#8a1a10'; g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.fillText('SE ALQUILA', 20, 8); });
  plane(0.8, 0.24, M({ map: cartelito }), 6.6, 1.6, -0.2, 0, Math.PI); }
const pisosTex = new THREE.TextureLoader().load(PSX.fachada_pisos); pisosTex.colorSpace = THREE.SRGBColorSpace; pisosTex.wrapS = THREE.RepeatWrapping; pisosTex.repeat.set(1.8, 1);
plane(18, 7, M({ map: pisosTex, color: '#a89a8a' }), 5, 7.5, -0.13, 0, Math.PI);                  // dos pisos de departamentos arriba del local
box(18.4, 0.35, 0.5, M({ color: '#3a2e26' }), 5, 11.1, -0.1);                                       // cornisa
box(18, 0.25, 0.3, psx(PSX.ladrillo, 9, 0.2, '#8a7a68'), 5, 4.0, -0.2);                             // moldura entre el local y los pisos
const cartelL = new THREE.PointLight('#ffc070', 4, 6, 1.4); cartelL.position.set(0, 3.0, -1.3); scene.add(cartelL);
plane(40, 4.5, texMat(TEX.baldosas('#7a746c'), 18, 2), 0, 0.02, -2.3, -Math.PI / 2);
box(40, 0.14, 0.2, M({ color: '#8a3a30' }), 0, 0.07, -4.6);
plane(40, 9, psx(PSX.asfalto, 10, 2.5, '#6a6670'), 0, 0, -9, -Math.PI / 2);
[-8.9, -8.75].forEach((z) => plane(40, 0.07, M({ color: '#b89a30' }), 0, 0.01, z, -Math.PI / 2));
prop(scene, 'farol_calle', { x: -5, z: -4.2, h: 4.9, ry: Math.PI / 2 });
const farol = new THREE.PointLight('#ffc880', 5, 9, 1.4); farol.position.set(-5, 4.3, -3.4); scene.add(farol);
// enfrente: una cuadra de edificios viejos de ladrillo con locales cerrados (pack "Pizzeria PSX" de Elbolilloduro, CC0)
plane(60, 3, psx(PSX.hormigon, 20, 1, '#6a6660'), 0, 0.02, -14.9, -Math.PI / 2);          // vereda de enfrente
box(60, 0.14, 0.2, M({ color: '#5a5650' }), 0, 0.07, -13.45);                                // cordón
{ let x = -29; [['pz_ed_12', 9.8, 13.4], ['pz_ed_04', 10.3, 16.1], ['pz_ed_09', 11.2, 15.1], ['pz_ed_14', 10.2, 12.9], ['pz_ed_06', 10.2, 16.6], ['pz_ed_19', 12.7, 13.7]].forEach(([n, w, d], i) => {
  prop(scene, n, { x: x + w / 2, z: -16.4 - d / 2, s: 1, ry: -Math.PI / 2, tint: i % 2 ? '#8a8480' : '#9a928a', onload: (m) => m.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((mt) => { mt.emissiveIntensity = 0.15; }); }) });
  x += w; }); }
prop(scene, 'arbol1', { x: 6.5, z: -3.6, h: 5 });
prop(scene, 'auto_rural', { x: -4, z: -6.2, l: 4.4, ry: Math.PI / 2 });
prop(scene, 'tacho_verde', { x: 3.2, z: -3.9, h: 1.1 });
prop(scene, 'banco2', { x: -2.6, z: -3.7, l: 1.8 });
// profundidad: segunda fila de casas, postes con cables, árboles pelados y un farol lejano que apenas alumbra
[[-7, -13.8, '#ffb070', 3.2], [13, -13.8, '#ff9a60', 2.6], [3, -14.5, '#7080b0', 1.6]].forEach(([x, z, c, i]) => { const l = new THREE.PointLight(c, i, 11, 1.5); l.position.set(x, 4.2, z); scene.add(l); });   // vidrieras y carteles de enfrente que apenas alumbran
// al lado del local: otro edificio pegado (el local es la planta baja que sobresale)
prop(scene, 'pz_ed_03', { x: -4.1 - 6.3, z: 9.35, s: 1, ry: Math.PI / 2, tint: '#7a7470' });
prop(scene, 'pz_ed_06', { x: 14.1 + 5.1, z: 8.3, s: 1, ry: Math.PI / 2, tint: '#7a7470' });
prop(scene, 'pz_semaforo', { x: 9.5, z: -4.3, s: 1, ry: Math.PI });
prop(scene, 'pz_arbol', { x: -9, z: -3.9, s: 1 }); prop(scene, 'pz_basura', { x: 4.2, z: -3.6, s: 1, ry: 0.5 });
prop(scene, 'arbol_seco', { x: -9.5, z: -14.2, h: 5.5 }); prop(scene, 'arbol_seco', { x: 7.5, z: -14.4, h: 6, ry: 2 });
{ const posteM = M({ color: '#2a2420' }), cableM = new THREE.LineBasicMaterial({ color: '#0a0a0c' });
  const postes = [-15, -5, 5, 15].map((x) => { box(0.18, 6.5, 0.18, posteM, x, 3.25, -12.2); box(1.4, 0.1, 0.1, posteM, x, 6.1, -12.2); return x; });
  [-0.6, 0, 0.6].forEach((dx) => { const pts = []; for (let i = 0; i <= 60; i++) { const x = -15 + i / 2, k = ((x + 15) % 10) / 10; pts.push(new THREE.Vector3(x + dx * 0, 6.15 - Math.sin(k * Math.PI) * 0.45, -12.2 + dx * 0.4)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableM)); }); }
prop(scene, 'farol_calle', { x: 9, z: -13.2, h: 4.9, ry: -Math.PI / 2 });
const farol2 = new THREE.PointLight('#ff9a50', 2.2, 7, 1.6); farol2.position.set(9, 4.3, -12.6); scene.add(farol2);
// alguna ventana lejana con la luz apagándose detrás de una cortina (chiquitas y tenues, que no distraigan)


// --- la cocina: contra la pared de atrás, todo junto (te das vuelta desde la ventanilla) ---
const ZK = 5.55;                                                    // frente de los muebles
// PRUEBA (rama prueba-cocina): cocina como la referencia de Belen (horno de piedra, mesa con estante y utensilios, heladera de dos puertas).
// Con false vuelven los muebles del pack Pizzeria PSX. Las estaciones, los toques y las mecánicas no cambian.
const COCINA_NUEVA = true;
box(0.2, 4, 6.2, azul(6.2, 4), 4.5, 2, 3);                                  // pared que cierra el local a la derecha
// heladera de bebidas con puerta de vidrio: latitas y botellas
const hb = new THREE.Group(); hb.visible = UI13 ? true : !HEL_REF; hb.position.set(RECON ? -3.25 : -3.08, 0, ZK + 0.3); if (UI13) { hb.position.set(-3.5, 0, 5.4); hb.rotation.y = -Math.PI / 2; } scene.add(hb);   // con RECON se corre 17 cm: la heladera grande es más ancha
const hbBody = M({ color: '#948e84', metalness: 0.4, roughness: 0.55 });   // acero, como la heladera de al lado
[[1.15, 0.12, 0.75, 0, 0.06], [1.15, 0.25, 0.75, 0, 2.08], [0.07, 2.2, 0.75, -0.54, 1.1], [0.07, 2.2, 0.75, 0.54, 1.1], [1.15, 2.2, 0.05, 0, 1.1, 0.35]].forEach(([w, h, d, x, y, z = 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hbBody); m.position.set(x, y, z); hb.add(m); });
const hbIn = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.9), M({ color: '#b8ccd0', emissive: '#90b8c4', emissiveIntensity: 0.42 })); hbIn.position.set(0, 1.1, 0.3); hbIn.rotation.y = Math.PI; hb.add(hbIn);
for (let i = 0; i < 5; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.6), M({ color: '#b8c0c4' })); st.position.set(0, 0.35 + i * 0.36, 0); hb.add(st); }
const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.95), new THREE.MeshBasicMaterial({ color: '#d8f0f8', transparent: true, opacity: 0.14, depthWrite: false })); vidrio.position.set(0, 1.1, -0.37); vidrio.rotation.y = Math.PI; hb.add(vidrio);
const manija = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.6, 0.05), M({ color: '#8a8a8a' })); manija.position.set(0.42, 1.2, -0.4); hb.add(manija);
const cartelHel = textTexture(40, 8, (g) => { g.fillStyle = COCINA_NUEVA ? '#7a2a1a' : '#2a6ab0'; g.fillRect(0, 0, 40, 8); g.fillStyle = '#fff'; g.font = 'bold 7px monospace'; g.textAlign = 'center'; g.fillText('BEBIDAS', 20, 7); });
const ch = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.2), M({ map: cartelHel, emissive: '#ffffff', emissiveMap: cartelHel, emissiveIntensity: 0.5 })); ch.position.set(0, 2.08, -0.38); ch.rotation.y = Math.PI; hb.add(ch);
const hbLuz = new THREE.PointLight('#c8e4f0', 2.4, 2.2, 1.5);   // la heladera de bebidas se distingue por su luz fría hbLuz.position.set(-3.08, 1.2, ZK - 0.3); scene.add(hbLuz);
const latas = new THREE.Group(); latas.visible = UI13 ? true : !HEL_REF; (UI13 ? hb : scene).add(latas);
// prueba fachada-tripo: botella retornable (una geometría, un material por bebida); se llena cuando carga el modelo
let botellaGeo = null;
const MAT_BOTELLA = {
  agua: M({ color: '#5f9ec4', transparent: true, opacity: 0.72, emissive: '#5f9ec4', emissiveIntensity: 0.15 }),   // celeste fuerte: con la luz cálida del local se ve vidrio claro
  cerveza: M({ color: '#6a3a16', transparent: true, opacity: 0.9, emissive: '#6a3a16', emissiveIntensity: 0.12 }),
  cola: M({ color: '#2a1810', transparent: true, opacity: 0.92, emissive: '#2a1810', emissiveIntensity: 0.1 }),     // preparados para cuando las gaseosas
  naranja: M({ color: '#d8741e', transparent: true, opacity: 0.88, emissive: '#d8741e', emissiveIntensity: 0.12 }), // vengan en botella (hoy son latas)
  lima: M({ color: '#86b83c', transparent: true, opacity: 0.88, emissive: '#86b83c', emissiveIntensity: 0.12 }),
};
function drawLatas() {   // cada fila es una bebida: botellas (agua, cerveza) o latitas
  latas.clear();
  Object.entries(BEBIDAS).forEach(([k, b], fila) => {
    const botella = k === 'agua' || k === 'cerveza';
    for (let i = 0; i < Math.min(5, S.bebidas[k]); i++) {
      const g = new THREE.Group(), mat = M({ color: b.c, emissive: b.c, emissiveIntensity: 0.15, ...(k === 'agua' ? { transparent: true, opacity: 0.75 } : {}) });
      if (botella && botellaGeo) g.add(new THREE.Mesh(botellaGeo, MAT_BOTELLA[k]));   // prueba: botella retornable de Tripo
      else if (botella) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8), mat); c.position.y = 0.11; g.add(c); const cu = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.045, 0.09, 6), mat); cu.position.y = 0.26; g.add(cu); }
      else { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.15, 8), mat); c.position.y = 0.075; g.add(c); const tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.01, 8), M({ color: '#c8c8c8' })); tapa.position.y = 0.155; g.add(tapa); }
      if (UI13) g.position.set(-0.38 + i * 0.18, 0.37 + (4 - fila) * 0.36, -0.18); else g.position.set((RECON ? -3.63 : -3.46) + i * 0.18, 0.37 + (4 - fila) * 0.36, ZK + 0.12); latas.add(g);
    }
  });
}
// heladera común (puertas que se abren): rellenos, tapas y empanadas congeladas
// (heladera, mesa, estantes, horno y tacho: pack "Pizzeria PSX" de Elbolilloduro, CC0)
const _hijosK = scene.children.length;   // desde acá hasta el tacho: muebles del pack que la cocina nueva oculta (no se borran)
const heladera = prop(scene, 'pz_heladera', { x: HELX, z: ZK + 0.05, h: 2.2, tint: '#b4aa98', onload: (m) => { if (COCINA_NUEVA) return;
  heladera.userData.puertas = ['Refrigerator.001', 'Refrigerator.002'].map((n) => { const p = m.getObjectByName(n); if (p) { p.userData.q0 = p.quaternion.clone(); p.userData.lado = p.position.x < 0 ? 1 : -1; } return p; }); } });
// mesada: muebles bajos con tapa de mármol, y alacenas arriba
const MY = VIS9E ? 0.90 : 0.95;                                                    // alto de la mesada
prop(scene, 'pz_mesa_prep', { x: 0.15, z: ZK - 0.03, s: 1, tint: '#bcb09c' });                    // mesa de acero con las bachas de ingredientes atrás
[1.75, 2.2].forEach((y) => prop(scene, 'pz_estante', { x: 0.15, y, z: ZK + 0.3, s: 1, tint: '#bcb09c' }));   // estantes de acero en la pared
prop(scene, 'pz_harina', { x: -0.35, y: 1.8, z: ZK + 0.32, h: 0.35 }); prop(scene, 'pz_harina', { x: -0.1, y: 1.8, z: ZK + 0.32, h: 0.35, ry: 0.4 });
[0.25, 0.35, 0.45].forEach((x) => prop(scene, 'pz_aceite', { x, y: 1.8, z: ZK + 0.32, h: 0.3 }));
[0.7, 0.85].forEach((x) => prop(scene, 'pz_salsa', { x, y: 1.8, z: ZK + 0.32, h: 0.2 }));
prop(scene, 'pz_bowl', { x: -0.3, y: 2.25, z: ZK + 0.32, l: 0.3 }); prop(scene, 'pz_amasadora', { x: 0.6, y: 2.25, z: ZK + 0.3, h: 0.45, ry: Math.PI });
prop(scene, 'pz_harina', { x: 0.75, y: 0.12, z: ZK - 0.05, h: 0.4, ry: 1.2 });             // bolsas abajo de la mesa
prop(scene, 'pz_tacho', { x: 1.4, z: ZK + 0.2, h: 0.75 });
const cocinaVieja = scene.children.slice(_hijosK);
const estFrascos = prop(scene, 'estante_frascos', { x: 4.2, z: ZK - 1.4, h: 1.9, ry: -Math.PI / 2 }); if (RECON) estFrascos.visible = false;   // no está en la referencia
// horno al lado de la mesada
const HNX = -0.2;   // horno nuevo: corrimiento en x para que quede donde está en la referencia
const HX = HORNO_MESHY ? 1.76 + (HORNO_NUEVO ? HNX + (VIS9D ? 0.02 : VIS9C ? 0.06 : 0) : 0) : RECON2 ? 1.65 : 2.3, HFRENTE = ZK - 0.465;                           // horno pizzero de dos pisos (frente)
const horno = prop(scene, 'pz_horno', { x: HX, z: ZK - 0.01, s: 1, onload: (m) => ['Pizza_oven.001', 'Pizza_oven.002'].forEach((n) => { const p = m.getObjectByName(n); if (p) p.visible = false; }) });
if (COCINA_NUEVA) {
  cocinaVieja.forEach((o) => (o.visible = false)); horno.visible = false;
  const ps1K = (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } o.material = M({ map: mp, vertexColors: true, side: THREE.DoubleSide }); } });
  // horno de piedra (Tripo): 2,3 m hasta la chimenea; la boca queda a la altura de las dos rejillas del juego
  const SH = RECON2 ? 3.4 : RECON ? 4.0 : 3.6;   // RECON2: 1,45 m de ancho, como en la referencia (horno ≈ 0,7 de la mesa)   // con RECON el horno es más grande, como la referencia (2,6 m hasta la chimenea)
  const hornoK = prop(scene, RECON ? 'horno_piedra_gris' : 'horno_piedra', { x: HX, z: HFRENTE + 0.4946 * SH * 0.3, s: SH, ry: Math.PI, onload: (m) => { ps1K(m); if (RECON) m.traverse((o) => { if (o.isMesh) { o.material.emissive = new THREE.Color('#3a3028'); o.material.emissiveIntensity = 0.45; } }); } }); hornoK.scale.z = 0.3; if (RECON2) hornoK.scale.x = 0.8;   // RECON2: 20 % más angosto, la boca queda a la misma altura (medido: horno ≈ 22 % del ancho de la imagen, mesa 31 %)   // Tripo lo hizo de 3,6 m de fondo: se achica el fondo para que la campana y la chimenea queden adelante de la pared
  if (HORNO_MESHY) {   // horno de Meshy rehecho a mano (3.328 triángulos): la boca se alinea sola con las rejillas del juego
    hornoK.visible = false;
    const hm = prop(scene, HORNO_NUEVO === 'ref' ? 'horno_nuevo_ref' : HORNO_NUEVO ? 'horno_nuevo' : RETOQUE8 ? 'horno_meshy7' : RETOQUE7 ? 'horno_meshy6' : RETOQUE6 ? 'horno_meshy5' : RETOQUE5 ? 'horno_meshy4' : RETOQUE4 ? 'horno_meshy3' : RETOQUE3 ? 'horno_meshy2' : 'horno_meshy', { x: HX, z: HFRENTE + 0.45, s: RETOQUE6 ? 1 : 1.35, ry: Math.PI, onload: (m) => {
      m.traverse((o) => { if (!o.isMesh) return; const zona = o.material.name, mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; }
        if (HORNO_NUEVO && zona === 'boca') { const tb = textTexture(16, 16, (g) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1, k = Math.abs(n) * 26 - 13; g.fillStyle = `rgb(${Math.round((VIS9 ? 212 : 232) + k * 0.4)},${Math.round((VIS9 ? 94 : 128) + k)},${Math.round((VIS9 ? 26 : 36) + k * 0.6)})`; g.fillRect(x, y, 1, 1); } }); tb.magFilter = THREE.NearestFilter; tb.minFilter = THREE.NearestFilter; o.material = M({ map: tb, color: '#ffffff', emissive: '#ffffff', emissiveMap: tb, emissiveIntensity: VIS9 ? 0.5 : 0.85, vertexColors: true }); o.castShadow = true; o.userData.zona = zona; return; }   /* interior del horno: naranja amarillento parejo, no oscuro */
        if (HORNO_NUEVO) { const GLOW = zona === 'boca' ? 0.75 : zona === 'ref' ? 0.85 : 0.3; o.material = M({ map: mp, vertexColors: true, metalness: 0, roughness: 0.9, ...(zona === 'ref' ? { color: '#2a2622' } : {}), emissive: '#ffffff', emissiveMap: mp, emissiveIntensity: GLOW }); o.castShadow = true; o.userData.zona = zona; return; }   /* horno nuevo: textura horneada; se le da algo de autoiluminación para que no quede negro */
        if (RETOQUE5) {   // metal oscuro semimate en campana, chimenea y patas; refractario mate en el cuerpo; solo la brasa del fondo brilla
          const MET = (RETOQUE6 ? { campana: [0.22, 0.5], chimenea: [0.2, 0.6], cuerpo: [0.15, 0.6], marco: [0.25, 0.45], moldura: [0.2, 0.55], patas: [0.2, 0.6], perillas: [0.2, 0.55] }   /* metal mate: sin mapa de entorno, más metalness solo lo oscurece; los reflejos suaves salen de la rugosidad media */ : { campana: [0.45, 0.62], chimenea: [0.4, 0.7], patas: [0.4, 0.72], perillas: [0.3, 0.7] })[zona];
          o.material = M({ map: mp, vertexColors: true, metalness: MET ? MET[0] : 0, roughness: MET ? MET[1] : 0.95, ...(zona === 'brasa' ? { emissive: '#ff6a20', emissiveMap: mp, emissiveIntensity: 0.85 } : RETOQUE8 && zona === 'ref' ? { color: '#2a2622', emissive: '#ffffff', emissiveMap: mp, emissiveIntensity: 0.85 } : RETOQUE7 && zona === 'boca' ? { emissive: '#ff7030', emissiveMap: mp, emissiveIntensity: 0.3 } : {}) });   /* RETOQUE7: las paredes de adentro reflejan un poco la brasa */
          o.castShadow = true; o.userData.zona = zona; return; }
        o.material = M({ map: mp, vertexColors: true, ...(zona === 'boca' ? { emissive: '#ff7a30', emissiveMap: mp, emissiveIntensity: RETOQUE4 ? 0.5 : RETOQUE3 ? 0.8 : 0.4 } : { emissive: '#1e1a16', emissiveIntensity: RETOQUE3 ? 0.15 : 0.3 }) }); o.userData.zona = zona; });
      hm.updateMatrixWorld(true); const bb = new THREE.Box3(); m.traverse((o) => { if (o.isMesh && o.userData.zona === 'boca') bb.expandByObject(o); });
      const c = bb.getCenter(new THREE.Vector3()); hm.position.x += HX - c.x; hm.position.z += HFRENTE + 0.03 - bb.min.z; hm.updateMatrixWorld(true);   // boca centrada en HX, frente en HFRENTE
      if (RETOQUE5) {   // sombra de contacto en el piso: una mancha oscura debajo del cuerpo y una más chica debajo de cada pata
        const bt = new THREE.Box3().setFromObject(m), cbt = bt.getCenter(new THREE.Vector3()), sbt = bt.getSize(new THREE.Vector3());
        const somb = textTexture(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
        const mS = new THREE.MeshBasicMaterial({ map: somb, transparent: true, depthWrite: false });
        const base = new THREE.Mesh(new THREE.PlaneGeometry(sbt.x * 1.15, sbt.z * 1.3), mS); base.rotation.x = -Math.PI / 2; base.position.set(cbt.x, 0.008, cbt.z); scene.add(base);
        m.traverse((o) => { if (!o.isMesh || o.userData.zona !== 'patas') return; const P = o.geometry.attributes.position, w = new THREE.Vector3(), pts = [];
          for (let i = 0; i < P.count; i++) { w.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (w.y < 0.05) pts.push(w.clone()); }
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = pts.filter((q) => Math.sign(q.x - cbt.x) === sx && Math.sign(q.z - cbt.z) === sz); if (!g.length) continue;
            const c = g.reduce((a, q) => a.add(q), new THREE.Vector3()).divideScalar(g.length); const b = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), mS); b.rotation.x = -Math.PI / 2; b.position.set(c.x, 0.01, c.z); scene.add(b); } });
      }
      const ch = new THREE.Box3(), v = new THREE.Vector3();   // la chimenea: vértices de arriba de 2,2 m
      m.traverse((o) => { if (!o.isMesh) return; const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.y > (RETOQUE4 ? 1.6 : 2.2)) ch.expandByPoint(v); } });
      if (!ch.isEmpty() && RECON2) { const cs = ch.getSize(new THREE.Vector3()), cc = ch.getCenter(new THREE.Vector3()), alto = 2.65 - ch.max.y + 0.02;
        if (alto > 0.01) box(cs.x * 0.92, alto, cs.z * 0.92, M({ color: '#2e2620' }), cc.x, ch.max.y - 0.01 + alto / 2, cc.z); } } });   // la chimenea sigue hasta el techo
    if (VIS9C) hm.scale.x *= VIS9D ? 1.04 : 1.10;   /* la referencia tiene el horno más ancho; se corrió 6 cm (HX) para que no se meta en la mesada */
    if (!RETOQUE6) hm.scale.set(1, RETOQUE4 ? 1.32 / 1.35 : 1, (RETOQUE4 ? 0.6 : 0.8) / 1.35);   // RETOQUE6: el modelo ya viene en metros   // RETOQUE4: alto medido contra la referencia (piso a campana ≈ 1,5 × el ancho del frente) y menos fondo (se veía mucho costado)   // 1,2 m de ancho, 2,5 m hasta la punta de la chimenea, 0,9 m de fondo
  }
  // mesa de trabajo (kitchen_furniture de Tripo, sin lo que traía arriba): la tapa queda a la altura de la mesada del juego
  const _hm0 = scene.children.length;
  const mesaK = prop(scene, 'cocina_mesa', { x: 0.05, y: -0.024, z: 6.0 - 0.232 * 2.111, s: 2.111, ry: Math.PI, onload: ps1K }); mesaK.scale.x = 1.1;   // un poco más larga: entran la bandeja, la tabla, la pila y los cuatro bowls
  box(0.836 * 2.111 * 1.1 + 0.02, 0.04, 0.464 * 2.111 + 0.02, psx(PSX.madera_oscura, 2, 1, RECON ? '#d4bc98' : '#b89670'), 0.05, MY - 0.02, 6.0 - 0.232 * 2.111);   // tapa de madera gastada (arriba quedaban marcas de la tabla y la olla que traía el modelo)
  const _hm1 = scene.children.length;
  if (RECON2) {   // mesa de trabajo hecha en Three.js: 2 m de ancho, tapa gruesa, patas firmes y estante abajo (la de Tripo quedaba flaca al lado del horno)
    scene.children.slice(_hm0).forEach((o) => (o.visible = false));
    const TW = 2.0, TD = 0.78, TX = 0.05, TZ = 6.0 - 0.02 - TD / 2, mt = psx(PSX.madera_oscura, 3, 1, '#9a7452'), mp = psx(PSX.madera_oscura, 1, 2, '#5c3c26');
    box(TW, 0.08, TD, mt, TX, MY - 0.04, TZ);                                                              // tapa gruesa, gastada
    box(TW - 0.12, 0.12, 0.03, mp, TX, MY - 0.14, TZ - TD / 2 + 0.06); box(TW - 0.12, 0.12, 0.03, mp, TX, MY - 0.14, TZ + TD / 2 - 0.06);   // faldones
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => box(0.1, MY - 0.08, 0.1, mp, TX + a * (TW / 2 - 0.09), (MY - 0.08) / 2, TZ + b * (TD / 2 - 0.08))));   // patas
    box(TW - 0.14, 0.04, TD - 0.12, mp, TX, 0.22, TZ);                                                     // estante de abajo
    prop(scene, 'olla', { x: TX + 0.55, y: 0.24, z: TZ, h: 0.34 });
    prop(scene, 'caja', { x: TX - 0.45, y: 0.24, z: TZ + 0.05, h: 0.3, tint: '#8a7660' });
    prop(scene, 'pz_harina', { x: TX - 0.05, y: 0.24, z: TZ, h: 0.36, ry: 1.2 });
  }
  if (MESA_NUEVA) {   // la mesada nueva reemplaza a la de Three.js (y a la olla, la caja y la harina de abajo: ya vienen en el modelo)
    scene.children.slice(_hm1).forEach((o) => (o.visible = false));
    const mN = prop(scene, 'mesada_nueva', { x: 0.05, z: 6.0 - 0.02 - 0.78 / 2, ry: Math.PI, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } const mq = VIS9B && mp ? (VIS9G ? desatTex(mp, 0.14, [1.1, 1.07, 1.02]) : desatTex(mp, 0.45, [1, 0.95, 0.88])) : mp; o.material = M({ map: mq, vertexColors: true, emissive: VIS9 ? '#b4a690' : '#ffffff', emissiveMap: mq, emissiveIntensity: VIS9 ? 0.26 : 0.22, ...(VIS9 ? { color: '#9a8c7c' } : {}) }); } }) });
    mN.scale.set(VIS9G ? 0.955 : VIS9D ? 1.03 : 1.12, MY / 0.89, 1.04);   /* 2,0 m de ancho, 0,78 de fondo, la tapa a MY */
  }
  // estante de pared con frascos y utensilios colgados, sobre la mesa (más angosto de fondo: va contra la pared)
  const estK = prop(scene, 'cocina_estante', { x: 0.05, y: 0.585 * 2.111 + (RECON2 ? -0.08 : 0.25), z: 6.0 - 0.208 * 2.111 * 0.5, s: 2.111, ry: Math.PI, onload: ps1K }); estK.scale.z = 0.5;
  if (REPISA_NUEVA) { estK.visible = false; const rpN = prop(scene, 'repisa_nueva', { x: 0.05, y: 1.27, z: 6.0 - 0.02 - 0.35 * 0.82 / 2, s: 0.82, ry: Math.PI, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } const mq = VIS9B && mp ? desatTex(mp, 0.5, [0.92, 0.88, 0.82]) : mp; o.material = M({ map: mq, vertexColors: true, emissive: '#ffffff', emissiveMap: mq, emissiveIntensity: 0.1, ...(VIS9 ? { color: '#8e7a66' } : {}) }); } }) }); if (VIS9D) rpN.scale.x *= 1.17; }   /* el estante nuevo: 1,5 m de ancho, el tope donde estaba el anterior */
  // heladera de dos puertas (Tripo): las puertas se abren igual que antes
  const helK = prop(scene, HEL_REF ? 'heladera_ref' : 'heladera_puertas', { x: HELX, z: ZK - 0.45 + 0.5 * 2.7377, s: 2.7377, ry: Math.PI, onload: (m) => { m.traverse((o) => { if (o.isMesh) o.userData.zona = o.material.name; }); ps1K(m);
    m.traverse((o) => { if (o.isMesh) { if (HEL_REF && o.userData.zona === 'ref') { o.material.color = new THREE.Color('#2a2622'); o.material.emissive = new THREE.Color(VIS9 ? '#a39b90' : '#ffffff'); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = VIS9 ? 0.7 : 0.8; } else if (HEL_REF) { o.material.color = new THREE.Color(VIS9 ? '#6e6258' : '#7a5a42'); o.material.emissive = new THREE.Color(VIS9 ? '#2a2420' : '#2a1c12'); o.material.emissiveIntensity = 0.5; } else { o.material.emissive = new THREE.Color('#4a4034'); o.material.emissiveIntensity = 0.5; } } });   // acero claro, como la referencia
    if (VIS9B) { const cache = new Map(); m.traverse((o) => { if (o.isMesh && o.material.map) { const t0 = o.material.map; if (!cache.has(t0)) cache.set(t0, desatTex(t0, VIS9C ? 0.3 : 0.35, VIS9C ? [1.55, 1.5, 1.38] : [1.45, 1.4, 1.32])); o.material.map = cache.get(t0); if (o.material.emissiveMap) o.material.emissiveMap = cache.get(t0); } }); }
    heladera.userData.puertas = ['PuertaIzq', 'PuertaDer'].map((n) => { const p = m.getObjectByName(n); if (p) { p.userData.q0 = p.quaternion.clone(); p.userData.lado = n === 'PuertaIzq' ? -1 : 1; } return p; }); } });
  if (RECON) helK.scale.x = RECON2 ? (VIS9E ? 0.95 * 1.07 * (VIS9G ? 1.26 : 1) : 0.95) : 1.2; if (VIS9G) helK.position.x -= 0.16;   /* crece hacia el borde derecho: el costado de la mesada queda donde estaba */   // como la referencia (RECON2: medida sobre la imagen, la heladera ocupa ≈ 21 % del ancho)
  if (!RECON) prop(scene, 'pz_tacho', { x: 1.27, z: ZK + 0.2, h: 0.75 });   // el tacho, entre la mesa y el horno (la referencia no lo tiene)
  // lámpara colgante sobre la mesa, como la del mostrador
  { const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.0, 4), M({ color: '#1a1a1a' })); cable.position.set(0.05, 3.5, 5.0); scene.add(cable); if (RECON2) { cable.scale.y = 0.12; cable.position.y = 2.58; }
    const pant = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 10, 1, true), M({ color: RECON ? '#5a524a' : '#3a3430', side: THREE.DoubleSide, metalness: 0.3, ...(RECON ? { emissive: '#7a5020', emissiveIntensity: 0.55 } : {}) })); pant.position.set(0.05, RECON2 ? 2.4 : RECON ? 2.78 : 2.95, 5.0); scene.add(pant);
    if (LAMP_NUEVA) { pant.visible = false; cable.visible = false; prop(scene, 'lampara_nueva', { x: 0.05, y: 2.2 - (VIS9G ? 0.22 : VIS9E ? 0.12 : 0), z: 5.0, s: VIS9G ? 0.40 : 0.33, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map, em = o.material.emissiveMap; [mp, em].forEach((t) => { if (t) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; } }); o.material = M({ map: mp, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 1.0, side: THREE.DoubleSide }); } }) }); }   /* la pantalla trae el foco y el tallo; el cable viejo sobra */
    const foco = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow('#ffe2a0')); foco.position.set(0.05, (RECON2 ? 2.29 : RECON ? 2.67 : 2.84) - (VIS9G ? 0.22 : VIS9E ? 0.12 : 0), 5.0); scene.add(foco);
    const luzK = new THREE.SpotLight(RETOQUE3 ? '#ffe0c0' : RECON2 ? '#ffd6aa' : '#ffb25a', VIS9F ? 6.0 : 9, 5, 0.85, 0.6, 1.6); luzK.position.set(0.05, (RECON2 ? 2.27 : RECON ? 2.65 : 2.82) - (VIS9G ? 0.22 : VIS9E ? 0.12 : 0), 5.0); luzK.target.position.set(0.05, 0.9, 5.6); scene.add(luzK, luzK.target); }
}
if (RECON2) {   // techo bajo de tablas, solo sobre la cocina (el salón conserva el suyo: ahí están el pizarrón y los frascos altos)
  const tablas = textTexture(64, 64, (g) => { g.fillStyle = '#3a2416'; g.fillRect(0, 0, 64, 64); let r = 5; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 4; i++) { const v = (rnd() - 0.5) * 20; g.fillStyle = `rgb(${92 + v},${62 + v * 0.8},${40 + v * 0.6})`; g.fillRect(i * 16 + 1, 0, 14, 64);
      for (let k = 0; k < 10; k++) { g.fillStyle = 'rgba(30,18,10,0.25)'; g.fillRect(i * 16 + 2 + Math.floor(rnd() * 12), Math.floor(rnd() * 64), 1, 4 + Math.floor(rnd() * 10)); } } });
  tablas.magFilter = tablas.minFilter = THREE.NearestFilter; tablas.wrapS = tablas.wrapT = THREE.RepeatWrapping; tablas.repeat.set(7, 1.5);
  const techoK = box(6.6, 0.06, 1.8, M({ map: tablas, color: '#b8a898' }), 0.05, 2.65, 6.0 - 0.9);
  [-2.2, -0.7, 0.8, 2.3].forEach((x) => box(0.12, 0.12, 1.8, psx(PSX.madera_oscura, 1, 2, '#3e2616'), x, 2.56, 6.0 - 0.9));   // vigas
  const cano = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 8), M({ color: '#3a3632', metalness: 0.4, roughness: 0.6 })); cano.position.set(HX, 2.31, 5.72); if (!HORNO_MESHY) scene.add(cano);   // caño de la chimenea hasta el techo
}
// compu para pedir mercadería
if (UI13) {   // sector lateral: pared izquierda, la compu mira hacia +x
  const zc = 3.9, xc = -3.5;
  if (RINCON_PC) {   // rama prueba-rincon-pc: escritorio de madera oscura gastada, CRT grande, mouse, portalápices, papeles y lámpara colgante (false = el escritorio de antes)
    const mad = (rx, ry, c) => psx(PSX.madera_oscura, rx, ry, c);
    // escritorio sólido: tapa gruesa, dos laterales, trasera y un estante bajo (todo de la misma madera)
    box(0.72, 0.06, 1.5, mad(1.2, 2.4, '#6a4a30'), xc - 0.01, 0.92, zc);
    [-1, 1].forEach((s) => box(0.66, 0.89, 0.06, mad(1, 1, '#4e3422'), xc - 0.01, 0.445, zc + s * 0.72));
    box(0.04, 0.86, 1.38, mad(1, 1.4, '#4a3020'), xc - 0.33, 0.43, zc);
    box(0.62, 0.05, 1.38, mad(1, 2, '#5a3e2a'), xc - 0.01, 0.28, zc);
    box(0.05, 0.1, 1.42, mad(1, 2, '#3e2818'), xc + 0.35, 0.86, zc);   // faja delantera
    // monitor CRT grande, color crema sucio
    const crema = M({ color: '#b5a688' }), cremaO = M({ color: '#8f8268' });
    const mxc = xc - 0.12;   // centro del cuerpo
    box(0.2, 0.03, 0.3, cremaO, mxc + 0.02, 0.965, zc);            // base
    box(0.07, 0.05, 0.12, cremaO, mxc + 0.02, 1.0, zc);              // cuello
    box(0.28, 0.5, 0.6, crema, mxc - 0.02, 1.27, zc);                // carcasa
    box(0.22, 0.38, 0.46, cremaO, mxc - 0.24, 1.25, zc);             // trasera (el tubo)
    box(0.03, 0.44, 0.54, M({ color: '#2a2622' }), mxc + 0.125, 1.27, zc);   // marco oscuro
    const pant = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.35), glow('#4f7f90')); pant.position.set(mxc + 0.145, 1.28, zc); pant.rotation.y = Math.PI / 2; scene.add(pant);
    [[-0.12, 0.1], [-0.12, 0.0], [-0.12, -0.1]].forEach(([dz, dy]) => { const ic = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.035), glow('#d6e2e6')); ic.position.set(mxc + 0.147, 1.28 + dy + 0.09, zc + dz * 1.4 - 0.1); ic.rotation.y = Math.PI / 2; scene.add(ic); });   // iconitos
    box(0.01, 0.015, 0.03, glow('#7a2a1a'), mxc + 0.147, 1.07, zc + 0.22);   // lucecita de encendido
    // teclado y mouse (con su pad), en el borde del escritorio
    box(0.17, 0.025, 0.46, M({ color: '#2a2622' }), xc + 0.17, 0.963, zc - 0.02); box(0.13, 0.012, 0.4, M({ color: '#4a443c' }), xc + 0.17, 0.98, zc - 0.02); box(0.05, 0.014, 0.2, M({ color: '#2a2622' }), xc + 0.2, 0.985, zc - 0.02);   // teclado oscuro
    box(0.17, 0.006, 0.17, M({ color: '#2a2622' }), xc + 0.15, 0.953, zc + 0.5);
    const mouse = box(0.07, 0.025, 0.04, cremaO, xc + 0.15, 0.97, zc + 0.5); mouse.rotation.y = 0.2;
    // detalles de oficina vieja: portalápices, papeles
    const porta = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.1, 6), M({ color: '#2e2a26' })); porta.position.set(xc - 0.28, 1.0, zc - 0.55); scene.add(porta);
    [['#d8b04a', 0.012, 0.02], ['#b8442a', -0.016, 0.0], ['#3a5a7a', 0.0, -0.02]].forEach(([c, dx, dz], i) => { const l = box(0.012, 0.16 + i * 0.015, 0.012, M({ color: c }), xc - 0.28 + dx, 1.08, zc - 0.55 + dz); l.rotation.z = dx * 3; });
    for (let i = 0; i < 4; i++) { const h = box(0.26, 0.006, 0.19, M({ color: i % 2 ? '#cfc4a6' : '#d8cdb0' }), xc - 0.12, 0.956 + i * 0.006, zc - 0.5 + 0.0); h.rotation.y = 0.12 * (i - 1.5); }
    const hoja = box(0.2, 0.003, 0.15, M({ color: '#d8cdb0' }), xc + 0.02, 0.953, zc - 0.28); hoja.rotation.y = -0.5;   // hoja suelta
    // lámpara colgante cálida sobre el escritorio (la misma de la ventanilla)
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.9, 4), M({ color: '#1a1a1a' })); cab.position.set(xc + 0.05, 3.0, zc); scene.add(cab);
    prop(scene, 'lampara_nueva', { x: xc + 0.05, y: 2.0, z: zc, s: 0.4, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map, em = o.material.emissiveMap; [mp, em].forEach((q) => { if (q) { q.magFilter = THREE.NearestFilter; q.minFilter = THREE.NearestFilter; } }); o.material = M({ map: mp, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 1.0, side: THREE.DoubleSide }); } }) });
    const sp = new THREE.SpotLight('#ffc67a', 14, 4.5, 0.8, 0.6, 1.5); sp.position.set(xc + 0.05, 1.95, zc); sp.target.position.set(xc + 0.1, 0.95, zc); scene.add(sp, sp.target);   // el cono de luz cae sobre el escritorio
  } else {
  prop(scene, 'mesa_trabajo', { x: xc, z: zc, h: 0.95, l: 1.0, ry: Math.PI / 2 });
  { const mx0 = xc - 0.2;   // monitor armado en código (el GLB no se veía contra el zócalo oscuro)
    box(0.06, 0.34, 0.5, M({ color: '#6a6e72' }), mx0, 1.25, zc); box(0.16, 0.02, 0.2, M({ color: '#5a5e62' }), mx0, 0.96, zc); box(0.03, 0.12, 0.05, M({ color: '#5a5e62' }), mx0, 1.02, zc);
    const pant = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.27), glow('#7ac0e0')); pant.position.set(mx0 + 0.035, 1.25, zc); pant.rotation.y = Math.PI / 2; scene.add(pant); }
  prop(scene, 'teclado', { x: xc + 0.12, y: 0.95, z: zc, l: 0.42, ry: Math.PI / 2 });
  }
  const lM = new THREE.PointLight('#9fd8ff', 0.8, 1.2, 2); lM.position.set(-3.2, 1.2, zc); scene.add(lM);   // resplandor de la pantalla
  const lL = new THREE.PointLight('#ffd9b0', 2.6, 6, 1.4); lL.position.set(-2.6, 2.3, 4.6); scene.add(lL);
  const lF = new THREE.PointLight('#c8e4f0', 1.6, 2.4, 1.5); lF.position.set(-3.0, 1.5, 5.4); scene.add(lF);
} else {
prop(scene, 'mesa_trabajo', { x: 3.75, z: ZK + 0.3, h: 0.95, l: 1.0, ry: Math.PI });
prop(scene, 'monitor', { x: 3.75, y: 0.95, z: ZK + 0.35, h: 0.42, ry: Math.PI });
prop(scene, 'teclado', { x: 3.75, y: 0.95, z: ZK + 0.05, l: 0.42, ry: Math.PI });
}
const kLight = new THREE.PointLight(RETOQUE3 ? '#ffe6cc' : RECON2 ? '#ffdcb8' : '#ffcc96', VIS9F ? 2.0 : RETOQUE3 ? 2.8 : RECON2 ? 3.2 : 3.9, 8, 1.3); kLight.position.set(0.4, RECON2 ? 2.4 : 3.5, 4.3); scene.add(kLight);
if (VIS9) { [[-1.6, 2.0, 4.3, VIS9B ? 0.6 : 1.1], [2.9, 2.0, 4.3, VIS9B ? 0.5 : 0.9]].forEach(([x, y, z, i]) => { const f = new THREE.PointLight('#d89458', i, 6, 1.4); f.position.set(x, y, z); scene.add(f); }); }   // luz de relleno cálida: levanta las zonas negras de los costados

// --- Sergio, el dueño ---
const byId = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));
const SERGIO_POMELO = true;   // rama prueba-personajes-nuevos: Sergio es el oso Pomelo de Tripo con textura (false = el oso anterior)
const sergio = byId[SERGIO_POMELO ? 'oso-pomelo' : 'oso-ia'].build();
sergio.group.position.set(-3.0, 0, 2.6); sergio.group.rotation.y = 0.9; scene.add(sergio.group);

scene.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
drawVitrina(); drawLatas();

// ================== cámara: vistas fijas con transiciones suaves ==================
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const VIEWS = {
  afuera: { pos: v3(0, 2.7, -9.5), look: v3(0, 1.7, 0), vel: 0.6 },
  calle: { pos: v3(0, 2.0, -2.5), look: v3(0, 3.5, -16), vel: 3 },   // (solo para probar)
  frente: { pos: v3(1, 2.2, -12), look: v3(1, 4.5, 0), vel: 3 },   // (solo para probar)
  ventana: RECON ? { pos: v3(UI12 ? 0.3 : 0, UI12 ? 1.85 : 1.95, VIS9G ? (UI12 ? 3.55 : 3.65) : 4.15), look: v3(UI12 ? 0.35 : 0.05, UI12 ? 1.38 : 1.5, -0.6), fov: VIS9G ? 50 : 52 } : { pos: v3(0, 2.25, 3.55), look: v3(0, 1.5, -0.6), fov: 53 },   // con RECON: más atrás y más baja, se ve la mesada entera        // de cerca: la ventanilla, la lámpara y la vitrina llenan la pantalla
  lateral: { pos: v3(-1.3, 1.8, 2.3), look: v3(-3.7, 0.95, 4.5), fov: 56, vel: 3 },
  jefe: { pos: v3(-0.4, 2.2, 4.6), look: v3(-3.0, 1.9, 2.5), vel: 1.2 },
  cocina: RECON2 ? { pos: v3(0.05, 1.45, 1.75), look: v3(0.05, 1.08, 5.5), fov: 50 } : RECON ? { pos: v3(0.3, 1.6, 1.75), look: v3(0.3, 1.3, 6.0), fov: 54 } : { pos: v3(0.4, 2.45, 0.45), look: v3(0.4, 1.2, 6.0) },   // con RECON: de frente y más cerca, como la referencia
  mirar: { pos: v3(0.5, 2.05, 1.4), look: v3(-1.5, 1.3, -8), fov: 55, vel: 1.6 },   // noche 2: mirar la calle por la ventanilla
  mesadaV: { pos: v3(0.1, 1.95, ZK - 0.85), look: v3(0.1, MY, ZK + 0.2), vel: 3.5 },
  heladeraV: HEL_VIEJA ? VISTA_HELADERA_VIEJA(HELX, ZK, v3) : RECON2 ? { pos: v3(HELX + 0.14, 1.34, ZK - 1.9), look: v3(HELX + 0.14, 1.12, ZK + 0.1), vel: 3.5 } : RECON ? { pos: v3(-1.75, 1.32, ZK - 2.2), look: v3(-1.8, 1.0, ZK + 0.1), vel: 3.5 } : COCINA_NUEVA ? { pos: v3(-1.75, 1.42, ZK - 2.05), look: v3(-1.8, 1.12, ZK + 0.1), vel: 3.5 } : { pos: v3(-1.9, 1.35, ZK - 2.1), look: v3(-1.8, 1.05, ZK + 0.1), vel: 3.5 },
  hornoV: { pos: v3(HX, 1.5, ZK - 1.75), look: v3(HX, 1.0, ZK), vel: 3.5 },
};
let view = 'afuera';
const camPos = VIEWS.afuera.pos.clone();
const dirDe = (V) => { const d = V.look.clone().sub(V.pos); return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
let camYaw = dirDe(VIEWS.afuera).yaw, camPitch = dirDe(VIEWS.afuera).pitch;
function goView(v) { view = v; if (LUZ_REF && MESADA_BOCETO) { px.setExposure(v === 'mesadaV' ? 0.85 : EXP_BASE); px.setVignette(v === 'mesadaV' ? 0.9 : 0.55); } if (UI13 && typeof sergio !== 'undefined') sergio.group.visible = (v !== 'lateral'); if (VIS9F) { mesa3d.visible = (v === 'mesadaV'); placa3d.visible = UI12 ? false : (v === 'mesadaV'); } $('ticket').classList.toggle('mini', v !== 'ventana'); $('ticket').classList.toggle('arriba', v === 'ventana' && MOSTRADOR_NUEVO && DISPO === 'referencia');   /* la tarjeta sube: abajo a la derecha está la vitrina */ $('talk').classList.toggle('alto', v === 'cocina'); /* en la cocina el diálogo va arriba: abajo está el piso con las manchas */ if (v !== 'ventana' && !onNext && $('talk').style.display === 'block') cerrarTalk(); emit('view:' + v); refreshHot(); }

// ================== interfaz ==================
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('es-AR');   // negativos como -$5.200
function toast(msg, ms = 1800) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => (t.style.display = 'none'), ms); }
if (NOCHE > 1 && PREVIA) S.ahorros = PREVIA.ahorros;
function updateMoney() { $('today').textContent = fmt(S.hoy); $('total').textContent = fmt(S.ahorros); }
function updateTray() {
  const items = Object.entries(S.bandeja).filter(([, n]) => n > 0);
  const aOscuras = typeof apagon !== 'undefined' && apagon && !vela;   // noche 5: sin luz no se sabe qué sabor es
  $('trayItems').innerHTML = items.length ? items.map(([k, n]) => `<span class="chip">${n}× ${aOscuras && SABORES[k] ? 'empanada' : nombre(k)}</span>`).join('') : 'vacía';
  $('tray').style.display = items.length ? 'flex' : 'none';
}
$('clearTray').onclick = () => {   // lo que sacaste vuelve a su lugar
  for (const [k, n] of Object.entries(S.bandeja)) { if (SABORES[k]) S.vitrina[k] += n; else S.bebidas[k] += n; }
  S.bandeja = {}; updateTray(); drawVitrina(); drawLatas(); drawPlato();
};
function addTray(k) { S.bandeja[k] = (S.bandeja[k] || 0) + 1; updateTray(); setTimeout(drawPlato, SABORES[k] ? 450 : 0); emit('tray:' + k); }

// --- puntos tocables sobre la escena ---
const HOTS = {
  heladera: { view: UI13 ? 'lateral' : 'cocina', at: UI13 ? v3(-3.4, 1.55, 5.4) : v3(-3.0, 1.5, ZK - 0.1), label: 'Bebidas', open: () => openHeladera() },
  horno: { view: 'cocina', at: v3(HX, 1.6, ZK - 0.4), label: 'Horno', open: () => estacion('hornoV') },
  mesada: { view: 'cocina', at: v3(0.15, 1.3, ZK - 0.1), label: 'Mesada', open: () => estacion('mesadaV') },
  compu: { view: UI13 ? 'lateral' : 'cocina', at: UI13 ? v3(-3.4, 1.5, 3.9) : v3(3.75, 1.7, ZK), label: 'Compu', open: () => openCompu() },
  freezer: { view: 'cocina', at: v3(HELX, 1.7, ZK - 0.35), label: 'Heladera', open: () => estacion('heladeraV') },
};
let highlight = null;
const hotEls = {};
for (const [id, h] of Object.entries(HOTS)) {
  const b = document.createElement('button'); b.className = 'hot'; b.dataset.ico = id; b.textContent = h.label;   // el ícono lo dibuja el CSS
  b.onclick = (e) => { e.stopPropagation(); h.open(); };
  $('hot').appendChild(b); hotEls[id] = b;
}
function refreshHot() {
  for (const [id, h] of Object.entries(HOTS)) { hotEls[id].style.display = h.view === view && !panelOpen ? '' : 'none'; hotEls[id].classList.toggle('hl', highlight === id); }
  $('toKitchen').style.display = (view === 'ventana' || (UI13 && view === 'lateral')) && !panelOpen ? '' : 'none';
  $('toWindow').style.display = (view === 'cocina' || (UI13 && view === 'ventana')) && !panelOpen ? '' : 'none';
  $('toKitchen').classList.toggle('hl', highlight === 'toKitchen');
  $('toWindow').classList.toggle('hl', highlight === 'toWindow');
  $('deliver').classList.toggle('hl', highlight === 'deliver');
  vEdges.material.color.set(highlight === 'vitrina' ? '#ffd36a' : '#4a4038'); if (MOSTRADOR_NUEVO) vEdges.visible = highlight === 'vitrina';
  $('ovenBadge')?.remove();
  const listos = S.horno.filter((h) => estadoH(h) === 'lista').length;
  hotEls.horno.textContent = 'Horno' + (S.horno.length ? ` (${listos}/${S.horno.length})` : '');
}
if (UI10) { $('toKitchen').textContent = '›'; $('toWindow').textContent = '‹'; }
$('toKitchen').onclick = () => { if (locked && highlight !== 'toKitchen') return toast('Primero escuchá a Sergio'); goView(UI13 && view === 'lateral' ? 'ventana' : 'cocina'); };
$('toWindow').onclick = () => { if (locked && highlight !== 'toWindow') return toast('Primero escuchá a Sergio'); goView(UI13 && view === 'ventana' ? 'lateral' : 'ventana'); };

// --- tocar o arrastrar una empanada de la vitrina a la bandeja ---
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let agarrada = null;
function pickVitrina(e) {
  const r = px.renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(vitrinaGroup.children, true).find((h) => h.object.userData.sabor);
}
px.renderer.domElement.addEventListener('pointerdown', (e) => {
  if (est && tocarEstacion(e)) return;
  if (limpiar(e)) return;
  if (view !== 'ventana' || panelOpen) return;
  const h = pickVitrina(e);
  if (UI10 && !h && cliente && cliente.estado === 'ventana' && cliente.preguntado && $('talk').style.display !== 'block') { const r = px.renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); if (ray.intersectObject(cliente.inst.group, true).length) return CLI1 ? hablarCliente() : mostrarTicket(); }   /* tocar al cliente: repite el pedido (o charla) */
  if (h && apagon && !vela) return openVitrinaOscura();   // noche 5: a oscuras, por el repulgue
  if (ctrlB) {   // mostrador con bolsas: tocar o arrastrar la empanada a una bolsa, y la bolsa al centro
    let pick = null; if (h) { let o = h.object; while (o.parent !== vitrinaGroup) o = o.parent; pick = { obj: o, sabor: o.userData.sabor }; }
    if (ctrlB.down(e, pick)) { px.renderer.domElement.setPointerCapture?.(e.pointerId); return; }
  }
  if (!h) { const r = px.renderer.domElement.getBoundingClientRect(); if ((e.clientY - r.top) / r.height > 0.62) toast(Object.values(S.vitrina).some(Boolean) ? 'Tocá una empanada' : 'La vitrina está vacía: andá a la cocina'); return; }
  let obj = h.object; while (obj.parent !== vitrinaGroup) obj = obj.parent;
  agarrada = { obj, sabor: obj.userData.sabor, x0: e.clientX, y0: e.clientY };
  px.renderer.domElement.setPointerCapture?.(e.pointerId);
});
px.renderer.domElement.addEventListener('pointermove', (e) => {
  if (ctrlB && ctrlB.move(e)) return;
  if (!agarrada) return;
  const r = px.renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3(); ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5), p);
  if (p) agarrada.obj.position.copy(p);
});
px.renderer.domElement.addEventListener('pointerup', (e) => {
  if (ctrlB && ctrlB.up(e)) return;
  if (!agarrada) return;
  const { obj, sabor } = agarrada; agarrada = null;
  const desde = obj.getWorldPosition(new THREE.Vector3());
  S.vitrina[sabor]--; drawVitrina(); volar(desde, sabor); addTray(sabor); toast(`+1 ${SABORES[sabor].n} a la bandeja`);
});

// --- panel grande ---
let panelOpen = null;
function openPanel(title, html, name) {
  panelOpen = name; $('ptitle').textContent = title; $('pbody').innerHTML = html; $('panel').style.display = 'flex'; refreshHot(); emit('open:' + name);
}
function closePanel() { const was = panelOpen; panelOpen = null; $('panel').style.display = 'none'; $('panel').classList.remove('compu90'); refreshHot(); emit('close:' + was); }
$('pclose').onclick = closePanel;

function openVitrina() {
  const cards = Object.entries(SABORES).map(([k, s]) => `<div class="card ${S.vitrina[k] ? '' : 'empty'} ${highlight === 'v:' + k ? 'hl' : ''}" data-k="${k}">
    <div class="ico-emp" style="--c:${s.c}"></div>${s.n}<br><span class="n">${S.vitrina[k] ? S.vitrina[k] + ' en la vitrina' : 'NO QUEDA'}</span></div>`).join('');
  openPanel('Vitrina — tocá una empanada para ponerla en la bandeja', `<div class="grid">${cards}</div><p class="tip">Si falta un sabor: pedile al cliente que espere y hacela en la cocina, o decile que no hay.</p>`, 'vitrina');
  $('pbody').querySelectorAll('.card').forEach((c) => c.onclick = () => {
    const k = c.dataset.k;
    if (!S.vitrina[k]) return toast(`No queda de ${SABORES[k].n.toLowerCase()}`);
    S.vitrina[k]--; addTray(k); drawVitrina(); toast(`+1 ${SABORES[k].n} a la bandeja`); openVitrina();
  });
}
// --- bandeja de metal: un solo sabor, hasta 5 empanadas ---
const MAX_PLACA = 5;
function puedePlaca(k) {
  if (S.placa.n >= MAX_PLACA) { toast(`La bandeja está llena (${MAX_PLACA}). Metela al horno.`, 2400); return false; }
  if (k && S.placa.sabor && S.placa.sabor !== k) { toast(`La bandeja ya tiene ${SABORES[S.placa.sabor].n.toLowerCase()}. Un sabor por bandeja.`, 2600); return false; }
  return true;
}
function aPlaca(k, cong = false) { S.placa.sabor = k; S.placa.n++; if (cong) S.placa.cong++; drawPlaca(); }
const placaTxt = () => S.placa.n ? `Bandeja: <b>${S.placa.n}/${MAX_PLACA}</b> de ${SABORES[S.placa.sabor].n.toLowerCase()}` : `Bandeja vacía (un sabor, hasta ${MAX_PLACA})`;
const metal = M({ color: '#a4a6aa', metalness: 0.6, roughness: 0.35 });
function hacerPlaca() {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.015, 0.32), metal));
  [[0, 0.16, 0.5, 0.02], [0, -0.16, 0.5, 0.02], [0.25, 0, 0.02, 0.32], [-0.25, 0, 0.02, 0.32]].forEach(([x, z, w, d]) => { const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), metal); r.position.set(x, 0.015, z); g.add(r); });
  return g;
}
function llenarPlaca(items, sabor, n, coccion = 0) {   // coccion 0 → cruda, 1 → dorada, 2 → quemada
  items.clear(); if (!sabor) return;
  const col = new THREE.Color('#ecdcb4').lerp(new THREE.Color(SABORES[sabor].c), Math.min(1, coccion)).lerp(new THREE.Color('#1e140e'), Math.max(0, Math.min(1, coccion - 1)));
  for (let i = 0; i < n; i++) {
    const e = empanada(sabor); e.scale.setScalar(0.62); e.position.set(-0.16 + (i % 3) * 0.16, 0.01, -0.07 + Math.floor(i / 3) * 0.14); e.rotation.y = Math.PI;
    e.traverse((o) => { if (o.isMesh) o.material = M({ color: col }); });
    items.add(e);
  }
}
const placa3d = hacerPlaca(); placa3d.position.set(-0.55, MY + 0.01, ZK + 0.0); scene.add(placa3d);
const placaItems = new THREE.Group(); placa3d.add(placaItems);
let mesaTerminadas = null;
function drawPlaca() { llenarPlaca(placaItems, S.placa.sabor, S.placa.n, 0); if (mesaTerminadas) mesaTerminadas(S.placa.sabor, S.placa.n); }

// ================= estaciones 3D (mesada, heladera, horno) =================
let est = null;   // estación abierta
const est$ = () => $('estacion');
function estacion(v) {
  est = v; goView(v); refreshHot();
  if (v === 'heladeraV') abrirHeladera(true);
  if (v === 'hornoV') puertaHorno.userData.abrir = true;
  dibujarEstacion();
  if (REPULGUE_REANUDAR && v === 'mesadaV' && armado && armado.paso === 'repulgue' && !armado.cerrada) setTimeout(() => { if (est === 'mesadaV' && armado && armado.paso === 'repulgue' && !armado.cerrada) mostrarRepulgue(); }, 350);   // volvió a la mesada con una empanada a medio hacer: sigue el repulgue
  emit('open:' + { mesadaV: 'mesada', heladeraV: 'freezer', hornoV: 'horno' }[v]);
}
function salirEstacion() {
  if (est === 'heladeraV') abrirHeladera(false);
  if (est === 'hornoV') puertaHorno.userData.abrir = false;
  est = null; if (UI12) { actualizarBarraAbajo(); barrasCoccion(); } est$().style.display = 'none'; $('rep2').style.display = 'none'; goView('cocina'); emit('close:estacion');
}
// ---- UI12: rellenos y bandeja abajo, barras de cocción arriba ----
const barraAbajo = document.createElement('div'); barraAbajo.id = 'barraAbajo'; $('stage').appendChild(barraAbajo);
const cocBars = document.createElement('div'); cocBars.id = 'cocBars'; cocBars.innerHTML = '<div class="cb"><i></i></div><div class="cb"><i></i></div>'; $('stage').appendChild(cocBars);
let barraSig = '';
function barrasCoccion() {
  const hay = est === 'hornoV' && S.horno.length > 0; cocBars.style.display = hay ? 'flex' : 'none'; if (!hay) return;
  [0, 1].forEach((i) => { const h = S.horno[i], cb = cocBars.children[i]; cb.style.visibility = h ? 'visible' : 'hidden'; if (!h) return;
    const f = Math.min(1, h.t / (h.quema + 4)); cb.firstChild.style.width = (f * 100) + '%'; cb.firstChild.style.background = estadoH(h) === 'quemada' ? '#c83a2a' : h.t >= h.ok ? '#4ab84a' : '#d6a24a'; });
}
function fantasmaBowl(k) { const g = new THREE.Group(); const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.07, 10), M({ color: '#d8d8d8' })); const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 10), M({ color: SABORES[k].c })); rl.position.y = 0.03; g.add(bw, rl); return g; }
function actualizarBarraAbajo() {
  // con la mesada del boceto los rellenos y la bandeja están sobre la mesa: no va la fila de abajo (14/12, pedido de Belén)
  const rel = !MESADA_BOCETO && est === 'mesadaV' && !(armado && armado.paso === 'repulgue'), ban = (est === 'hornoV' || (est === 'mesadaV' && !MESADA_BOCETO)) && S.placa.n > 0;
  const sig = [est, JSON.stringify(S.relleno), S.placa.n, S.placa.sabor, armado && armado.paso].join('|'); if (sig === barraSig) return; barraSig = sig;
  barraAbajo.innerHTML = ''; barraAbajo.style.display = rel || ban ? 'flex' : 'none';
  if (rel) Object.keys(SABORES).forEach((k) => {
    const c = document.createElement('div'); c.className = 'chip'; c.style.opacity = S.relleno[k] ? 1 : 0.4;
    c.innerHTML = `<div class="dot" style="background:${SABORES[k].c}"></div>${S.relleno[k]}`; barraAbajo.appendChild(c);
    c.onpointerdown = (ev) => {
      ev.preventDefault(); ev.stopPropagation(); if (agarre) return;
      const nombreR = SABORES[k].n.toLowerCase();
      if (!S.relleno[k]) return toast(`Relleno de ${nombreR}: se acabó. Buscá la bolsita en la heladera`, 2600);
      toast(`Relleno de ${nombreR} · quedan ${S.relleno[k]}`, 2200);
      agarre = { tipo: 'bowl', sabor: k, pid: ev.pointerId, mov: false }; fantasma.clear(); fantasma.add(fantasmaBowl(k));
      try { c.setPointerCapture(ev.pointerId); } catch (e2) {}
      c.onpointermove = (e2) => { if (!agarre || e2.pointerId !== agarre.pid) return; agarre.mov = true; rayDe(e2); const p = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(MY + 0.08)), p)) fantasma.position.copy(p); };
      c.onpointerup = c.onpointercancel = (e2) => { if (!agarre || e2.pointerId !== agarre.pid) return; const u = agarre; agarre = null; const fp = fantasma.position.clone(); fantasma.clear();
        if (u.mov && (Math.abs(fp.x - tabla.position.x) > 0.4 || Math.abs(fp.z - tabla.position.z) > 0.3)) return toast('Soltá el relleno sobre la tapa, en la tabla', 2200);
        ponerRelleno(u.sabor); };
    };
  });
  if (ban) {
    const b = document.createElement('div'); b.className = 'chip bandeja'; const col = SABORES[S.placa.sabor].c;
    b.innerHTML = `<div class="dots">${Array.from({ length: S.placa.n }, () => `<i style="background:${col}"></i>`).join('')}</div>Bandeja ${S.placa.n}`; barraAbajo.appendChild(b);
    let x0 = 0, y0 = 0;
    b.onpointerdown = (ev) => { ev.preventDefault(); ev.stopPropagation(); x0 = ev.clientX; y0 = ev.clientY; if (est !== 'hornoV') return toast('La bandeja se mete en el horno', 2000); try { b.setPointerCapture(ev.pointerId); } catch (e2) {} b.style.cursor = 'grabbing';
      b.onpointermove = (e2) => { b.style.transform = `translate(${e2.clientX - x0}px, ${e2.clientY - y0}px)`; };
      b.onpointerup = b.onpointercancel = () => { b.style.transform = ''; b.style.cursor = ''; meterBandeja(); }; };
  }
}
function dibujarEstacion() {
  const e = est$(); if (!est) { e.style.display = 'none'; return; }
  e.style.display = 'block';
  let html = '';
  if (est === 'mesadaV') {
    const paso = !armado ? 'Tocá (o arrastrá) una <b>tapa</b> de la pila hasta la tabla.' : armado.paso === 'relleno' ? 'Ahora tocá (o arrastrá) un <b>bowl de relleno</b> hasta la tapa.' : 'Repulgue: pasá el dedo en <b>zigzag</b> por el borde.';
    const rell = Object.entries(S.relleno).filter(([, n]) => n).map(([k, n]) => `${SABORES[k].n.split(' ')[0].toLowerCase()} ${n}`).join(', ') || 'nada (buscalo en la heladera)';
    if (UI11) html = ''; else
    html = `<h4>Mesada</h4><p>${paso}</p><p class="tip">${placaTxt()} · Tapas: ${S.tapas} · Relleno: ${rell}</p>`;
  } else if (est === 'heladeraV') {
    if (UI11) html = ''; else
    html = `<h4>Heladera</h4><p>Tocá lo que quieras llevar: <b>bolsitas de relleno</b> (van a los bowls de la mesada), <b>paquetes de tapas</b> o <b>congeladas</b> de arriba (van directo a la bandeja).</p><p class="tip">${placaTxt()}</p>`;
  } else if (est === 'hornoV') {
    const rej = [0, 1].map((i) => {
      const h = S.horno[i]; if (!h) return `<div class="rej">Rejilla ${i + 1}<br><span class="tip">vacía</span></div>`;
      const st = estadoH(h);
      return `<div class="rej" data-h="${i}">${dial(h)}<div>${h.n}× ${SABORES[h.sabor].n}</div><button class="sacar ${st === 'lista' && highlight === 'horno' ? 'hl' : ''}" data-h="${i}">${st === 'quemada' ? 'Tirar (quemadas)' : st === 'lista' ? '¡Sacar!' : 'Cocinándose…'}</button></div>`;
    }).join('');
    if (UI12) html = ''; else
    html = `<h4>Horno</h4><p class="tip">Sacá la bandeja con la aguja en lo <b style="color:#6ad86a">verde</b>. En lo <b style="color:#e86a5a">rojo</b> se quema.</p><div class="rejs">${rej}</div><button id="meter" class="${S.placa.n && highlight === 'horno' ? 'hl' : ''}">Meter bandeja ${S.placa.n ? `(${S.placa.n}× ${SABORES[S.placa.sabor].n})` : '(vacía)'}</button>`;
  }
  e.innerHTML = html + `<button id="volverEst">${UI12 ? '←' : '← Volver'}</button>`; if (UI12) { actualizarBarraAbajo(); drawRejillas(); }
  $('volverEst').onclick = (ev) => { ev.stopPropagation(); salirEstacion(); };
  if (est === 'hornoV' && !UI12) {
    $('meter').onclick = (ev) => { ev.stopPropagation(); meterBandeja(); };
    e.querySelectorAll('button.sacar').forEach((b) => b.onclick = (ev) => { ev.stopPropagation(); sacarBandeja(+b.dataset.h); });
  }
}

// ---------- mesada 3D: pila de tapas, tabla, bowls de relleno ----------
const mesa3d = new THREE.Group(); scene.add(mesa3d); if (VIS9F) { mesa3d.visible = false; placa3d.visible = false; }   /* la mesada se ve vacía; las cosas aparecen al trabajar en ella (vista mesadaV) */
const tabla = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.34), M({ color: '#b8925a' })); tabla.position.set(0.12, MY + 0.012, ZK + 0.12); mesa3d.add(tabla);
const pila = new THREE.Group(); pila.position.set(0.68, MY, ZK + 0.12); mesa3d.add(pila);
const tapaGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.012, 14), tapaMat = M({ color: '#ecdcb4' });
function drawPila() {
  pila.clear();
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), hitMat); hit.userData.tipo = 'pila'; hit.position.y = 0.06; pila.add(hit);
  for (let i = 0; i < Math.min(10, S.tapas); i++) { const t = new THREE.Mesh(tapaGeo, tapaMat); t.position.set((i % 2) * 0.006, 0.008 + i * 0.013, 0); t.userData.tipo = 'pila'; t.castShadow = LUZ_REF; pila.add(t); }
}
const bowls = {};
Object.keys(SABORES).forEach((k, i) => {
  const g = new THREE.Group(); g.position.set(-0.27 - i * 0.17, MY, ZK + 0.33); mesa3d.add(g);
  const bw = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.07, 10), M({ color: '#d8d8d8' })); bw.position.y = 0.035; g.add(bw);
  const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 10), M({ color: SABORES[k].c })); rl.position.y = 0.065; g.add(rl);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), hitMat); hit.position.y = 0.06; g.add(hit);
  [bw, rl, hit].forEach((o) => { o.userData.tipo = 'bowl'; o.userData.sabor = k; });
  const etq = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.045), M({ map: textTexture(30, 9, (c) => { c.fillStyle = '#efe6d2'; c.fillRect(0, 0, 30, 9); c.fillStyle = '#5a2a1a'; c.font = 'bold 6px monospace'; c.textAlign = 'center'; c.fillText(SABORES[k].n.split(' ')[0].toUpperCase().slice(0, 8), 15, 7); }) }));
  etq.position.set(0, 0.002, -0.1); etq.rotation.set(-Math.PI / 2, 0, Math.PI); etq.scale.setScalar(1.3); if (!UI11) g.add(etq);
  if (UI12) g.visible = false;   /* los rellenos no están en la mesa: aparecen abajo y se agarran de ahí */
  bowls[k] = { g, rl };
});
function drawBowls() { for (const [k, b] of Object.entries(bowls)) { b.rl.visible = S.relleno[k] > 0; b.rl.scale.y = 0.4 + Math.min(1, S.relleno[k] / 4) * 0.6; } }
if (MESADA_BOCETO) { mesaTerminadas = armarMesadaBoceto({ mesa3d, tabla, pila, bowls, MY, ZK, tapaGeo, tapaMat }).terminadas; mesaTerminadas(S.placa.sabor, S.placa.n); }
const enTabla = new THREE.Group(); tabla.add(enTabla); enTabla.position.y = 0.02;
let armado = null;   // { paso: 'relleno' | 'repulgue', sabor, cerrada }
function drawTabla() {
  enTabla.clear(); if (!armado) return;
  if (armado.cerrada) { const e = empanada(armado.sabor); e.scale.setScalar(1.1); e.traverse((o) => { if (o.isMesh) o.material = M({ color: '#ecdcb4' }); }); e.rotation.y = Math.PI; enTabla.add(e); return; }
  const t = new THREE.Mesh(tapaGeo, tapaMat); t.scale.setScalar(1.25); enTabla.add(t);
  if (armado.paso === 'repulgue') { const r = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 4), M({ color: SABORES[armado.sabor].c })); r.scale.y = 0.45; r.position.y = 0.012; enTabla.add(r); }
}
function ponerTapa() {
  if (armado) return toast(armado.paso === 'relleno' ? 'Ya hay una tapa: ponele relleno' : 'Terminá el repulgue');
  if (!puedePlaca()) return;
  if (!S.tapas) return toast('No quedan tapas en la mesada: buscá un paquete en la heladera', 2600);
  S.tapas--; armado = { paso: 'relleno' }; drawPila(); drawTabla(); dibujarEstacion(); emit('tapa');
}
function ponerRelleno(k) {
  if (!armado) return toast('Primero poné una tapa en la tabla');
  if (armado.paso !== 'relleno') return toast('Terminá el repulgue');
  if (!puedePlaca(k)) return;
  if (!S.relleno[k]) return toast(`El bowl de ${SABORES[k].n.toLowerCase()} está vacío: buscá la bolsita en la heladera`, 2600);
  S.relleno[k]--; armado = { paso: 'repulgue', sabor: k }; drawBowls(); drawTabla(); dibujarEstacion(); emit('relleno:' + k); mostrarRepulgue();
}
// repulgue en zigzag: hay que cruzar el borde de la empanada de un lado al otro, a lo largo de toda la curva
// rama prueba-repulgue-3d: el repulgue se hace sobre una empanada 3D en la tabla, con las manos (false = el recuadro de antes)
const REPULGUE_3D = true;
const REPULGUE_REANUDAR = true;   // rama prueba-junta-arreglos: al volver a la mesada con la masa rellena se reabre el repulgue (false = como antes)
function mostrarRepulgue() {
  if (REPULGUE_3D) return mostrarRepulgue3D($('rep2'), { N: 10, texturas: { madera: PSX.madera_oscura, azulejos: PSX.azulejos_sucios }, onFin: terminarRepulgue, motor: MINIJUEGO_LOBO ? motorLobo : null });
  const N = 10, el = $('rep2');
  el.innerHTML = `<svg viewBox="0 0 300 170" id="repsvg"><path d="M40 150 A110 110 0 0 1 260 150 Z" fill="#ecdcb4" stroke="#b8945a" stroke-width="3"/><circle cx="150" cy="118" r="30" fill="${SABORES[armado.sabor].c}" opacity=".8"/>
    ${[...Array(N)].map((_, i) => { const a = Math.PI - (i + 0.5) / N * Math.PI; return `<path class="seg" data-i="${i}" d="M${150 + Math.cos(a) * 92} ${150 - Math.sin(a) * 92} L${150 + Math.cos(a) * 122} ${150 - Math.sin(a) * 122}" stroke="#d8c8a0" stroke-width="7" stroke-linecap="round"/>`; }).join('')}
    <path d="M28 150 A122 122 0 0 1 272 150" fill="none" stroke="#ffffff44" stroke-dasharray="6 6"/></svg><div class="tip">Pasá el dedo en zigzag por el borde ↕↕↕ (<span id="repN">0</span>/${N})</div>`;
  el.style.display = 'block';
  const svg = $('repsvg'), done = new Set(); let lado = null, down = false;
  const pto = (e) => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
  const marca = (i) => { if (done.has(i)) return; done.add(i); svg.querySelector(`.seg[data-i="${i}"]`).setAttribute('stroke', '#a8742a'); $('repN').textContent = done.size; if (done.size >= N - 1) terminarRepulgue(); };
  const mover = (e) => {
    const q = pto(e), dx = q.x - 150, dy = 150 - q.y, d = Math.hypot(dx, dy); if (dy < -10) return;
    const s2 = d > 107 ? 1 : -1;
    if (lado !== null && s2 !== lado) { const a = Math.atan2(Math.max(0, dy), dx); marca(Math.min(N - 1, Math.max(0, Math.floor((Math.PI - a) / Math.PI * N)))); }
    lado = s2;
  };
  svg.onpointerdown = (e) => { down = true; svg.setPointerCapture?.(e.pointerId); lado = null; mover(e); };
  svg.onpointermove = (e) => { if (down) mover(e); };
  svg.onpointerup = () => { down = false; lado = null; };
}
function terminarRepulgue() {
  if (!armado || armado.cerrada) return;
  armado.cerrada = true; drawTabla();
  setTimeout(() => { $('rep2').style.display = 'none'; const k = armado.sabor; armado = null; aPlaca(k); drawTabla(); dibujarEstacion(); toast(`A la bandeja (${S.placa.n}/${MAX_PLACA}). Hacé otra o llevala al horno.`, 2400); emit('armada'); }, 500);
}

// ---------- heladera 3D: se abren las puertas y adentro están las cosas ----------
const helItems = new THREE.Group(); scene.add(helItems); helItems.visible = false;
let helAbierta = 0, helObjetivo = 0; const EJE_Y = new THREE.Vector3(0, 1, 0);
function abrirHeladera(si) { helObjetivo = si ? 1 : 0; drawHeladera(); }
// heladera nueva: adentro como la referencia (bandejas de relleno al medio, paquetes de tapas abajo, congeladas arriba)
const protoK = {};   // geometrías de Tripo que se usan adentro (se cargan una vez, escondidas)
if (!RECON) prop(scene, 'bandeja_relleno', { y: -60, s: 1, onload: (m) => { m.visible = false; m.traverse((o) => { if (o.isMesh && !protoK.bandeja) {
  const g = o.geometry.clone(); g.computeBoundingBox(); const b = g.boundingBox, k = 1 / (b.max.x - b.min.x); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k);
  // una copia por sabor: lo que es carne (rojizo, adentro de la bandeja) toma el color del relleno; la bandeja queda igual
  const col = g.getAttribute('color'), pos = g.getAttribute('position'), n = col.count, it = col.itemSize; const carne = []; let lum = 0;
  for (let i = 0; i < n; i++) { const r = col.getX(i), gg = col.getY(i), bb = col.getZ(i); if (pos.getY(i) > 0.08 && r > 0.05 && r > gg * 1.35) { carne.push(i); lum += r * 0.3 + gg * 0.59 + bb * 0.11; } }
  lum /= carne.length || 1; protoK.bandeja = {};
  Object.keys(SABORES).forEach((sab) => { const gs = g.clone(), c = gs.getAttribute('color'), base = new THREE.Color(SABORES[sab].c);
    if (sab !== 'carne') carne.forEach((i) => { const l = (col.getX(i) * 0.3 + col.getY(i) * 0.59 + col.getZ(i) * 0.11) / lum; c.setXYZ(i, Math.min(1, base.r * l * 0.8), Math.min(1, base.g * l * 0.8), Math.min(1, base.b * l * 0.8)); });
    protoK.bandeja[sab] = gs; });
  protoK.matBandeja = M({ vertexColors: true }); drawHeladera(); } }); } });
if (!RECON) prop(scene, 'paquete_tapas', { y: -60, s: 1, onload: (m) => { m.visible = false; m.traverse((o) => { if (o.isMesh && !protoK.tapas) {
  const g = o.geometry.clone(); g.computeBoundingBox(); const b = g.boundingBox, k = 1 / (b.max.x - b.min.x); g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.rotateX(-Math.PI / 2);   // acostado, con la etiqueta para arriba
  const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } protoK.tapas = g; protoK.matTapas = M({ map: mp, vertexColors: true, emissive: '#5a4630', emissiveIntensity: 0.6 });   /* abajo de los estantes quedan en sombra */ drawHeladera(); } }); } });
// bowls de acero con relleno y tapas redondas (Three.js: formas simples con textura pixelada)
const geoBowlH = new THREE.LatheGeometry([[0.0, 0.0], [0.07, 0.0], [0.115, 0.035], [0.14, 0.075], [0.135, 0.08], [0.105, 0.045], [0.0, 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
const matBowlH = M({ color: '#a8a49a', metalness: 0.5, roughness: 0.45, side: THREE.DoubleSide });
const geoRellH = new THREE.SphereGeometry(0.115, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);   // montañita de relleno
const RELLENO_C = { carne: ['#7a2e1c', '#a8482c'], jyq: ['#d89a88', '#e8c870'], cebolla: ['#e4d498', '#c8b070'], verdura: ['#3e6a24', '#6a9a3a'] };
const matRellH = Object.fromEntries(Object.entries(RELLENO_C).map(([k, [a, b]]) => { const t = textTexture(16, 16, (g) => { g.fillStyle = a; g.fillRect(0, 0, 16, 16); let r = k.length * 31; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.55 ? b : 'rgba(30,15,8,0.35)'; g.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2)); } });
  t.magFilter = t.minFilter = THREE.NearestFilter; return [k, M({ map: t })]; }));
const geoTapaH = new THREE.CylinderGeometry(0.13, 0.13, 0.012, 12);
const matTapaH = (() => { const t = textTexture(16, 16, (g) => { g.fillStyle = '#e6d2a4'; g.fillRect(0, 0, 16, 16); for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? '#d4bc8a' : '#f2e2bc'; g.fillRect((i * 7) % 16, (i * 11) % 16, 1, 1); } }); t.magFilter = t.minFilter = THREE.NearestFilter; return M({ map: t }); })();
const matForro = M(RECON ? { color: '#8a8272', emissive: '#2a261e', emissiveIntensity: 0.2 } : { color: '#9a8e76', emissive: '#3a3226', emissiveIntensity: 0.22 }), matEstanteH = M({ color: '#c8c4b8', metalness: 0.3 });
const matTaper = new THREE.MeshLambertMaterial({ color: '#e8eee8', transparent: true, opacity: 0.42, depthWrite: false });
function drawHeladeraNueva() {
  if (HEL_VIEJA) return dibujarHeladeraVieja(helItems, { X: HELX, S, sabores: SABORES, rellenoC: RELLENO_C, empanada });
  const X = HELX, Z0 = 5.17, Z1 = 5.86, ZC = (Z0 + Z1) / 2, X0 = RECON2 ? -0.52 : RECON ? -0.66 : -0.56, X1 = RECON2 ? 0.52 : RECON ? 0.66 : 0.56, Y0 = 0.42, Y1 = 1.96;   // con RECON la heladera es 20 % más ancha
  const add2 = (o, x, y, z, d) => { o.position.set(X + x, y, z); Object.assign(o.userData, d); o.traverse((c) => Object.assign(c.userData, d)); helItems.add(o); };
  const plano = (w, h, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matForro); m.position.set(X + x, y, z); m.rotation.set(rx, ry, 0); helItems.add(m); };
  plano(X1 - X0, Y1 - Y0, 0, (Y0 + Y1) / 2, Z1, 0, Math.PI);                                   // fondo
  [X0, X1].forEach((x) => plano(Z1 - Z0, Y1 - Y0, x, (Y0 + Y1) / 2, ZC, 0, x < 0 ? Math.PI / 2 : -Math.PI / 2));   // costados
  plano(X1 - X0, Z1 - Z0, 0, Y0, ZC, -Math.PI / 2, 0); plano(X1 - X0, Z1 - Z0, 0, Y1, ZC, Math.PI / 2, 0);            // piso y techo
  const luzH = new THREE.PointLight('#ffe0b0', 1.2, 1.6, 1.6); luzH.position.set(X, Y1 - 0.12, Z0 + 0.15); helItems.add(luzH);
  [0.95, 1.45].forEach((y) => { const st = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 - 0.02, 0.02, Z1 - Z0 - 0.04), matEstanteH); st.position.set(X, y - 0.01, ZC); helItems.add(st); });
  const cols = RECON2 ? [0.36, 0.12, -0.12, -0.36] : RECON ? [0.45, 0.15, -0.15, -0.45] : [0.39, 0.13, -0.13, -0.39];   // mirando la heladera: carne a la izquierda y verdura a la derecha, como en la vitrina
  // arriba: congeladas en tápers, con la tapa del color del sabor
  Object.keys(SABORES).forEach((k, i) => { for (let j = 0; j < Math.min(3, S.congeladas[k]); j++) {
    const c = new THREE.Group(); const cj = new THREE.Mesh(new THREE.BoxGeometry(RECON2 ? 0.215 : RECON ? 0.26 : 0.2, RECON2 ? 0.1 : RECON ? 0.09 : 0.06, RECON ? 0.22 : 0.17), RECON2 ? matTaper : M({ color: '#ece6d8' })); c.add(cj);
    if (RECON2) [-0.05, 0.05].forEach((dx) => { const e = empanada(k); e.scale.setScalar(0.55); e.position.set(dx, -0.035, 0); e.rotation.y = 0.3 + dx * 4; c.add(e); });   // se ven las empanadas adentro   // el origen de cada objeto queda en su centro: ahí apuntan las pruebas
    const tp = new THREE.Mesh(new THREE.BoxGeometry(RECON2 ? 0.225 : RECON ? 0.27 : 0.21, 0.012, RECON ? 0.23 : 0.18), M({ color: RECON ? RELLENO_C[k][0] : SABORES[k].c })); tp.position.y = RECON ? 0.051 : 0.036; c.add(tp);
    add2(c, cols[i], (RECON ? 1.495 : 1.48) + j * (RECON ? 0.105 : 0.075), Z0 + 0.22, { tipo: 'cong', sabor: k }); } });
  if (RECON) {   // como la referencia: bowls de relleno al medio y pilas de tapas redondas abajo
    // medio: un bowl de acero por sabor; el relleno se ve más alto si hay más bolsitas (cada toque saca una)
    Object.keys(SABORES).forEach((k, i) => { const n = S.bolsas[k]; if (!n) return;
      const g = new THREE.Group(), b = new THREE.Mesh(geoBowlH, matBowlH); g.add(b);
      const r = new THREE.Mesh(geoRellH, matRellH[k]); r.position.y = 0.045 + Math.min(n, 3) * 0.008; r.scale.y = 0.6 + Math.min(n, 3) * 0.25; g.add(r);
      if (RECON2) g.scale.setScalar(0.86); add2(g, cols[i], 0.96, Z0 + 0.3, { tipo: 'bolsa', sabor: k }); });
    // abajo: una bandeja de chapa y, arriba, una pila de tapas por paquete (6 tapas cada una)
    const bj = new THREE.Mesh(new THREE.BoxGeometry(RECON2 ? 0.98 : 1.2, 0.02, 0.42), matEstanteH); bj.position.set(X, Y0 + 0.01, Z0 + 0.32); helItems.add(bj);
    if (RECON2) { for (let j = 0; j < Math.min(4, S.paqTapas); j++) { const g = new THREE.Group();   // dos pilas, como la referencia: cada paquete son 6 tapas, y el segundo va arriba del primero
        for (let d = 0; d < 6; d++) { const t = new THREE.Mesh(geoTapaH, matTapaH); t.scale.set(1.2, 1.6, 1.2); t.position.set(Math.sin(d * 2.1 + j) * 0.008, 0.01 + d * 0.019, Math.cos(d * 1.7 + j) * 0.008); t.rotation.y = d; g.add(t); }
        add2(g, j % 2 ? -0.25 : 0.19, Y0 + 0.02 + Math.floor(j / 2) * 0.118, Z0 + 0.3, { tipo: 'tapas' }); }
      return; }
    for (let j = 0; j < Math.min(4, S.paqTapas); j++) { const g = new THREE.Group();
      for (let d = 0; d < 6; d++) { const t = new THREE.Mesh(geoTapaH, matTapaH); t.position.set(Math.sin(d * 2.1 + j) * 0.006, 0.006 + d * 0.011, Math.cos(d * 1.7 + j) * 0.006); t.rotation.y = d; g.add(t); }
      add2(g, [-0.05, -0.3, -0.55, 0.22][j], Y0 + 0.02, Z0 + 0.3, { tipo: 'tapas' }); }   // del centro hacia la derecha: abajo a la izquierda está el cartel de la estación
    return;
  }
  // medio: bandejas de relleno (una por bolsita, hasta dos apiladas)
  Object.keys(SABORES).forEach((k, i) => { for (let j = 0; j < Math.min(2, S.bolsas[k]); j++) {
    let b; if (protoK.bandeja) { b = new THREE.Mesh(protoK.bandeja[k], protoK.matBandeja); b.scale.setScalar(0.23); b.position.y = -0.03; } else { b = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.06, 0.23), M({ color: SABORES[k].c })); }
    const g = new THREE.Group(); g.add(b); add2(g, cols[i], 0.98 + j * 0.065, Z0 + 0.24 + j * 0.03, { tipo: 'bolsa', sabor: k }); } });
  // abajo: paquetes de tapas, en dos pilas
  for (let j = 0; j < Math.min(4, S.paqTapas); j++) {
    let p; if (protoK.tapas) { p = new THREE.Mesh(protoK.tapas, protoK.matTapas); p.scale.setScalar(0.4); p.rotation.x = 0.95; /* apoyados contra el fondo, con la etiqueta hacia la puerta */ } else { p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.3), M({ color: '#ecdcb4' })); }
    const g = new THREE.Group(); g.add(p); add2(g, j % 2 ? 0.26 : -0.26, Y0 + 0.13, Z0 + (j < 2 ? 0.42 : 0.24), { tipo: 'tapas' }); }   // dos filas: los primeros atrás, los otros adelante
}
function drawHeladera() {
  helItems.clear();
  if (COCINA_NUEVA) return drawHeladeraNueva();
  const X = HELX, Z = ZK - 0.4, add2 = (o, x, y, d) => { o.position.set(X + x, y, Z); Object.assign(o.userData, d); o.traverse((c) => Object.assign(c.userData, d)); helItems.add(o); };
  const fondo = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.75), M({ color: '#b4b6b0', emissive: '#a0aab0', emissiveIntensity: 0.1 })); fondo.position.set(X, 1.02, Z + 0.06); fondo.rotation.y = Math.PI; helItems.add(fondo);
  [0.45, 0.85, 1.35].forEach((y) => { const st = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.015, 0.12), M({ color: '#c8d0d4' })); st.position.set(X, y - 0.01, Z); helItems.add(st); });
  // arriba (freezer): cajas de congeladas, con el color del sabor
  Object.keys(SABORES).forEach((k, i) => { for (let j = 0; j < Math.min(3, S.congeladas[k]); j++) { const c = new THREE.Group(); const cj = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.1), M({ color: '#f4f8fa' })); c.add(cj); const et = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.018, 0.104), M({ color: SABORES[k].c })); c.add(et); add2(c, -0.21 + i * 0.14, 1.375 + j * 0.055, { tipo: 'cong', sabor: k }); } });
  // medio: bolsitas de relleno
  Object.keys(SABORES).forEach((k, i) => { for (let j = 0; j < Math.min(2, S.bolsas[k]); j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 5), M({ color: SABORES[k].c })); b.scale.set(1.05, 0.7, 0.8); add2(b, -0.21 + i * 0.14 + j * 0.03, 0.88 + j * 0.04, { tipo: 'bolsa', sabor: k }); } });
  // abajo: paquetes de tapas
  for (let j = 0; j < Math.min(4, S.paqTapas); j++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), M({ color: '#ecdcb4' })); add2(p, -0.12 + (j % 2) * 0.24, 0.47 + Math.floor(j / 2) * 0.055, { tipo: 'tapas' }); }
}
function tocarHeladera(o) {
  const { tipo, sabor: k } = o.userData;
  if (tipo === 'bolsa') { if (!S.bolsas[k]) return; S.bolsas[k]--; S.relleno[k] += 4; drawBowls(); toast(`Bolsita de ${SABORES[k].n.toLowerCase()} → bowl de la mesada (+4)`, 2400); emit('bolsa:' + k); }
  else if (tipo === 'tapas') { if (!S.paqTapas) return; S.paqTapas--; S.tapas += 6; drawPila(); toast('Paquete de tapas → mesada (+6)'); emit('paqtapas'); }
  else if (tipo === 'cong') { if (!S.congeladas[k] || !puedePlaca(k)) return; S.congeladas[k]--; aPlaca(k, true); toast(`${SABORES[k].n} congelada → bandeja (${S.placa.n}/${MAX_PLACA})`); emit('freezer:' + k); }
  drawHeladera(); dibujarEstacion();
}

// ---------- horno 3D: la puerta baja y adentro están las rejillas ----------
const T_CRUDA = 22, T_QUEMA = 36, T_CONG = 13, T_CONG_QUEMA = 26;
let sinQuemar = true;   // en el tutorial no se quema
const hornoIn = new THREE.Group(); hornoIn.position.set(HX + 0.04, 0, HFRENTE - 0.012); scene.add(hornoIn);
const PISOS = RETOQUE6 ? [0.865, 1.025] : RETOQUE4 ? [0.825, 1.005] : HORNO_MESHY ? [0.835, 0.99] : RECON2 ? [0.757, 0.935] : RECON ? [0.89, 1.1] : COCINA_NUEVA ? [0.8, 0.99] : [0.85, 1.21];          // altura de cada piso del horno (el horno de piedra tiene una sola boca, con dos rejillas adentro)
const HB = RETOQUE6 ? 0.61 : HORNO_MESHY ? 0.7 : RECON2 ? 0.75 : RECON ? 1.1 : COCINA_NUEVA ? 1.0 : 0.68, HA = RETOQUE6 ? 0.155 : RETOQUE4 ? 0.175 : HORNO_MESHY ? 0.155 : RECON2 ? 0.18 : RECON ? 0.21 : COCINA_NUEVA ? 0.19 : 0.22;   // ancho de la boca y alto de cada puerta
PISOS.forEach((y) => { const boca = new THREE.Mesh(new THREE.PlaneGeometry(HB - 0.02, HA - 0.02), M({ color: '#1a1210', emissive: '#a83a10', emissiveIntensity: 0.3 })); boca.position.set(0, y + HA / 2 - 0.02, 0.006); boca.rotation.y = Math.PI; if (!RETOQUE4) hornoIn.add(boca); });   // RETOQUE4: se ve el interior hondo del modelo
const rejillas = PISOS.map((y) => {
  const g = new THREE.Group(); g.position.set(0, y + 0.01, RETOQUE4 ? 0.13 : -0.07); hornoIn.add(g);   // RETOQUE4: las rejillas quedan adentro de la boca
  if (RETOQUE4) { const fe = M({ color: '#2a2624', metalness: 0.4 });   // rejilla de varillas finas: no tapa el interior encendido
    [-0.1, 0.1].forEach((z) => { const r = new THREE.Mesh(new THREE.BoxGeometry(HB - 0.08, 0.008, 0.008), fe); r.position.z = z; g.add(r); });
    for (let i = 0; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.2), fe); r.position.x = -(HB - 0.1) / 2 + i * (HB - 0.1) / 5; g.add(r); } }
  else g.add(new THREE.Mesh(new THREE.BoxGeometry(HB - 0.08, 0.008, 0.22), M({ color: '#6a6a6a', metalness: 0.5 })));
  const items = new THREE.Group(); const p = hacerPlaca(); p.scale.setScalar(COCINA_NUEVA ? 0.85 : 0.78); p.add(items); p.position.y = 0.01; g.add(p);
  g.userData = { placa: p, items }; return g;
});
// una puerta de acero con visor por piso; se bajan las dos cuando mirás el horno
const puertasH = PISOS.map((y) => {
  const d = new THREE.Group(); d.position.set(0, y - 0.005, -0.015); hornoIn.add(d);
  const v = new THREE.Mesh(new THREE.BoxGeometry(HB, HA, 0.025), M(RETOQUE3 ? { color: '#2e2824', metalness: 0.4, roughness: 0.7 } : RECON ? { color: '#6a645c', metalness: 0.4, roughness: 0.6 } : COCINA_NUEVA ? { color: '#4a3a30', metalness: 0.4, roughness: 0.6 } : { color: '#8a8a86', metalness: 0.5, roughness: 0.5 })); v.position.y = HA / 2; d.add(v);   // en el horno de piedra, puertas de hierro
  const vis = new THREE.Mesh(new THREE.PlaneGeometry(HB * (RETOQUE3 ? 0.9 : 0.74), RETOQUE3 ? HA * 0.84 : RECON ? 0.12 : 0.08),   // RETOQUE3: visor casi del tamaño de la puerta: la boca se lee ancha y naranja
    M({ color: '#2a1810', emissive: RETOQUE3 ? '#ff6420' : RECON ? '#ff8a30' : '#c85a18', emissiveIntensity: RETOQUE3 ? 0.8 : RECON ? 0.95 : 0.35 }));   // con RECON el visor brilla como la boca de la referencia
  vis.position.set(0, HA / 2, -0.014); vis.rotation.y = Math.PI; d.add(vis);   // (antes esta línea había quedado adentro del comentario y el visor no se veía)
  const mj = new THREE.Mesh(new THREE.BoxGeometry(HB * 0.74, 0.025, 0.035), M({ color: '#2a2a2a', metalness: 0.4 })); mj.position.set(0, HA - 0.03, -0.03); d.add(mj);
  return d;
});
const puertaHorno = puertasH[0];
if (RETOQUE4) {   // una sola abertura, como la referencia: las puertas no se dibujan (siguen existiendo y animándose) y cruza una barra oscura a media altura
  puertasH.forEach((d) => (d.visible = false));
  const barra = new THREE.Mesh(new THREE.BoxGeometry(HB * 0.9, 0.045, 0.04), M({ color: '#1e1a18', metalness: 0.4, roughness: 0.7 }));
  barra.position.set(0, PISOS[1] - 0.005, -0.03); hornoIn.add(barra);
}
if (COCINA_NUEVA) { const brasa = new THREE.PointLight('#ff9a50', RETOQUE5 ? 0.9 : RETOQUE4 ? 1.0 : RETOQUE3 ? 0.7 : HORNO_MESHY ? 0.6 : 1.6, RETOQUE7 ? 0.32 : RETOQUE6 ? 0.4 : RETOQUE5 ? 0.3 : RETOQUE4 ? 0.5 : RETOQUE3 ? 1.1 : HORNO_MESHY ? 1.7 : 2.2, 1.6); brasa.position.set(HX, RETOQUE6 ? 1.0 : RETOQUE4 ? 0.95 : HORNO_MESHY ? 0.98 : RECON2 ? 1.05 : 1.25, HFRENTE + (RETOQUE7 ? 0.24 : RETOQUE6 ? 0.42 : RETOQUE5 ? 0.27 : RETOQUE4 ? 0.12 : HORNO_MESHY ? -0.45 : -0.7)); /* RETOQUE4: la brasa está adentro de la boca: ilumina el interior, no la fachada */ scene.add(brasa); }   // el horno de piedra siempre tiene algo de brasa: se ve la boca
const hornoLuz = new THREE.PointLight('#ff8a40', 0, 1.6, 1.5); hornoLuz.position.set(HX, 1.05, HFRENTE - 0.25); scene.add(hornoLuz);
function dial(h) {
  const tot = h.quema + 6, R = 40, arc = (a0, a1, c) => { const p = (a) => [50 + R * Math.sin(a * 2 * Math.PI / tot), 50 - R * Math.cos(a * 2 * Math.PI / tot)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `<path d="M${x0} ${y0} A${R} ${R} 0 ${a1 - a0 > tot / 2 ? 1 : 0} 1 ${x1} ${y1}" stroke="${c}" stroke-width="12" fill="none"/>`; };
  return `<svg class="dial" viewBox="0 0 100 100" width="4.6em">${arc(0, h.ok, '#6a6a6a')}${arc(h.ok, h.quema, '#4ab84a')}${arc(h.quema, tot - 0.01, '#c83a2a')}<line class="aguja" x1="50" y1="50" x2="50" y2="14" stroke="#fff4d8" stroke-width="4" stroke-linecap="round" transform="rotate(${agujaT(h) / tot * 360} 50 50)"/><circle cx="50" cy="50" r="5" fill="#fff4d8"/></svg>`;
}
const agujaT = (h) => Math.min(h.quema + 6, sinQuemar ? Math.min(h.t, h.quema - 1) : h.t);   // en el tutorial la aguja no pasa a lo rojo
const estadoH = (h) => (h.t >= h.quema && !sinQuemar ? 'quemada' : h.t >= h.ok ? 'lista' : 'cruda');
function drawRejillas() { if (UI12) barrasCoccion(); rejillas.forEach((g, i) => { const h = S.horno[i]; g.userData.placa.visible = !!h; if (h) llenarPlaca(g.userData.items, h.sabor, h.n, estadoH(h) === 'quemada' ? 2 : Math.min(1, agujaT(h) / h.ok)); }); }
function meterBandeja() {
  if (!S.placa.n) return toast('La bandeja está vacía: armá empanadas en la mesada o sacá congeladas', 2600);
  if (S.horno.length >= 2) return toast('Las dos rejillas están ocupadas');
  const todasCong = S.placa.cong === S.placa.n;
  S.horno.push({ sabor: S.placa.sabor, n: S.placa.n, t: 0, ok: todasCong ? T_CONG : T_CRUDA, quema: todasCong ? T_CONG_QUEMA : T_QUEMA });
  S.placa = { sabor: null, n: 0, cong: 0 }; drawPlaca(); drawRejillas(); emit('horno:meter'); dibujarEstacion();
}
function sacarBandeja(i) {
  const h = S.horno[i]; if (!h) return; const e = estadoH(h);
  if (e === 'cruda') return toast('Todavía están crudas');
  S.horno.splice(i, 1);
  if (e === 'quemada') { toast(`Se quemaron ${h.n}… a la basura`, 2400); ensuciar(2); }
  else { S.vitrina[h.sabor] += h.n; drawVitrina(); toast(`¡${h.n} de ${SABORES[h.sabor].n.toLowerCase()} a la vitrina!`); emit('horno:sacar'); }
  drawRejillas(); dibujarEstacion();
}
// tocar objetos de las estaciones (con arrastre: lo que agarrás de la mesada lo soltás sobre la tabla)
let agarre = null; const fantasma = new THREE.Group(); scene.add(fantasma);
function rayDe(e) { const r = px.renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pickEst(e, objs) { rayDe(e); return ray.intersectObjects(objs, true).find((h) => h.object.userData.tipo); }
function tocarEstacion(e) {
  if (UI12 && est === 'hornoV') { rayDe(e); const hit = ray.intersectObjects(rejillas, true)[0]; if (hit) { let o = hit.object; while (o && !rejillas.includes(o)) o = o.parent; const i = rejillas.indexOf(o); if (i >= 0) { if (S.horno[i]) sacarBandeja(i); else toast('Rejilla vacía'); return true; } } return false; }   /* sacar: tocar o arrastrar la bandeja del horno */
  if (est === 'heladeraV') { const h = pickEst(e, helItems.children); if (h) { tocarHeladera(h.object); return true; } }
  if (est === 'mesadaV') {
    if (UI11 && agarre) return true;   /* de a una cosa por vez */
    const h = pickEst(e, mesa3d.children); if (!h) return false;
    const u = h.object.userData;
    agarre = { ...u, pid: e.pointerId };
    if (UI11) toast(u.tipo === 'pila' ? 'Una tapa: llevala a la tabla' : `Relleno de ${SABORES[u.sabor].n.toLowerCase()}${S.relleno[u.sabor] ? ' · quedan ' + S.relleno[u.sabor] : ' · vacío'}`, 2200); fantasma.clear();
    fantasma.add(u.tipo === 'pila' ? new THREE.Mesh(tapaGeo, tapaMat) : new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 4), M({ color: SABORES[u.sabor].c })));
    fantasma.position.copy(h.point); return true;
  }
  return false;
}
px.renderer.domElement.addEventListener('pointermove', (e) => { if (!agarre || (UI11 && e.pointerId !== agarre.pid)) return; rayDe(e); agarre.mov = true; const p = new THREE.Vector3(); if (ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(MY + 0.08)), p)) fantasma.position.copy(p); });
px.renderer.domElement.addEventListener('pointerup', (e) => { if (!agarre || (UI11 && e && e.pointerId !== agarre.pid)) return; const u = agarre; agarre = null; const fp = fantasma.position.clone(); fantasma.clear();
  if (UI11 && u.mov && (Math.abs(fp.x - tabla.position.x) > 0.4 || Math.abs(fp.z - tabla.position.z) > 0.3)) return toast(u.tipo === 'pila' ? 'Soltá la tapa sobre la tabla' : 'Soltá el relleno sobre la tapa, en la tabla', 2200);   /* hay que soltarlo sobre la tabla */
  if (u.tipo === 'pila') ponerTapa(); else if (u.tipo === 'bowl') ponerRelleno(u.sabor); });

// --- bebidas (heladera con vidrio) ---
function openHeladera() {
  const cards = Object.entries(BEBIDAS).map(([k, b]) => `<div class="card ${S.bebidas[k] ? '' : 'empty'} ${highlight === 'b:' + k ? 'hl' : ''}" data-k="${k}">
    <div class="ico-beb ${k === 'agua' || k === 'cerveza' ? 'botella' : 'lata'}" style="--c:${b.c}"></div>${b.n}<br><span class="n">${S.bebidas[k]} en la heladera</span></div>`).join('');
  openPanel('Heladera de bebidas — tocá para sacar', `<div class="grid">${cards}</div>`, 'heladera');
  $('pbody').querySelectorAll('.card').forEach((c) => c.onclick = () => {
    const k = c.dataset.k;
    if (!S.bebidas[k]) return toast(`No queda ${BEBIDAS[k].n.toLowerCase()}. Pedí más en la compu.`);
    S.bebidas[k]--; addTray(k); drawLatas(); toast(`+1 ${BEBIDAS[k].n} a la bandeja`); openHeladera();
  });
}
// compatibilidad: los nombres viejos abren las estaciones
const openMesada = () => estacion('mesadaV'), openHorno = () => estacion('hornoV'), openFreezer = () => estacion('heladeraV');
// --- limpieza: entre cliente y cliente se ensucia; tocá las manchas para limpiarlas ---
const manchas = new THREE.Group(); scene.add(manchas);
const manchaTex = textTexture(16, 16, (g) => { g.fillStyle = 'rgba(70,40,20,.85)'; g.beginPath(); g.arc(8, 8, 6, 0, 7); g.fill(); g.beginPath(); g.arc(12, 11, 3, 0, 7); g.fill(); g.beginPath(); g.arc(4, 12, 2, 0, 7); g.fill(); });
function ensuciar(n = 1) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: manchaTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6;
    m.position.set(RECON2 ? -2.0 + Math.random() * 4.1 : -2.4 + Math.random() * 5.6, 0.015,   // RECON2: la cámara de la cocina es más cerrada; así ninguna mancha queda fuera de cuadro
    RECON ? 4.55 + Math.random() * 0.4 : 4.2 + Math.random() * 0.5); manchas.add(m);   // franja del piso que se ve entera desde la cámara de la cocina, sin muebles adelante (antes z 3,2–5: parte quedaba fuera de cuadro)
  }
}
function limpiar(e) {
  if (view !== 'cocina' || panelOpen || !manchas.children.length) return false;
  const r = px.renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(manchas.children)[0]; if (!h) return false;
  manchas.remove(h.object); { const n = manchas.children.length; toast(!n ? '¡Todo limpio!' : n === 1 ? 'Limpio. Queda 1 mancha' : `Limpio. Quedan ${n} manchas`); } emit('limpiar'); return true;
}
// --- compu: pedir mercadería ---
const TIENDA = [
  { n: '2 paquetes de tapas (x12)', p: 1800, f: () => (S.paqTapas += 2), tipo: 'tapas' },
  ...Object.entries(SABORES).map(([k, s]) => ({ n: `2 bolsitas de ${s.n.toLowerCase()}`, p: 2400, f: () => (S.bolsas[k] += 2), tipo: 'relleno', c: s.c })),
  ...Object.entries(BEBIDAS).map(([k, b]) => ({ n: `${b.n} x6`, p: k === 'cerveza' ? 6000 : 4000, f: () => (S.bebidas[k] += 6), tipo: k === 'cerveza' ? 'lata' : 'botella', c: b.c })),
];
function openCompu() {
  if (COMPU_90) {
    openPanel('Compu', '', 'compu');
    abrirCompu90({ panel: $('panel'), cuerpo: $('pbody'), TIENDA, S, fmt, toast, hora: () => $('clock').textContent,
      pagar: (total) => { if (S.hoy + S.ahorros < total) return false; const deHoy = Math.min(S.hoy, total); S.hoy -= deHoy; S.ahorros -= total - deHoy; S.compras += total; updateMoney(); return true; },
      entregar: (t, n) => { for (let k = 0; k < n; k++) t.f(); drawLatas(); } });
    return;
  }
  const cards = TIENDA.map((t, i) => `<div class="card" data-i="${i}">${t.n}<br><span class="n">${fmt(t.p)}</span></div>`).join('');
  openPanel('Compu — Distribuidora "El Repulgue"', `<p class="tip">Ahorros: ${fmt(S.ahorros)} · Caja de hoy: ${fmt(S.hoy)}. Se paga primero con la caja del día.</p><div class="grid">${cards}</div>`, 'compu');
  $('pbody').querySelectorAll('.card').forEach((c) => c.onclick = () => {
    const t = TIENDA[+c.dataset.i];
    if (S.hoy + S.ahorros < t.p) return toast('No te alcanza la plata');
    const deHoy = Math.min(S.hoy, t.p); S.hoy -= deHoy; S.ahorros -= t.p - deHoy; S.compras += t.p;
    t.f(); updateMoney(); drawLatas(); toast(`Llegó: ${t.n}`); openCompu();
  });
}

// ================== clientes ==================
const CLIENTES = DATOS ? DATOS.clientes : [   // noche 1: 6 clientes (como el día 1 de That's not my Neighbor o Papers, Please), con tiempo libre entre medio
  { id: 'ernesto', nombre: 'Ernesto', pedido: { cebolla: 2, cola: 1 }, paciencia: Infinity,
    hola: 'Buenas noches. ¿Usted es nuevo? No recuerdo su olor.', pide: 'Dos de cebolla y una cola.',
    gracias: 'Gracias. Muy… prolijo el repulgue.', pista: 'Ernesto dice que no se acuerda de mi olor. Acá se fijan en el olor de todos.', mal: 'Esto no es lo que pedí. Pero bueno, sos nuevo.' },
  { id: 'perro-ia', clave: 'benitez', nombre: 'Comisario Benítez', pedido: { jyq: 2, agua: 1 }, paciencia: 80,
    hola: 'Buenas. Ronda de rutina.', pide: 'Dos de jamón y queso y un agua. Y míreme a los ojos.',
    gracias: 'Bien. Lo tengo en la mira, ¿eh? Es un decir. Saludos a la señora.', pista: 'Benítez me mandó saludos "a la señora". Nunca le dije que estoy casado.', parcial: 'Benítez dijo que estaba de ronda. Me pidió que lo mire a los ojos.', mal: 'Mmm. Esto no es lo que le pedí. Anotado.' },
  // ojo: el id 'benitez' es el muñeco por piezas que en characters.js se llamaba Benítez; acá lo usa Lucho. El Comisario Benítez es el modelo 'perro-ia'.
  { id: 'benitez', clave: 'lucho', nombre: 'Lucho', pedido: { carne: 2, naranja: 1 }, paciencia: 75,
    hola: '¡Ay! Perdón, me asusté con el ruido del horno.', pide: 'Dos de carne y una de naranja… si no es molestia.',
    gracias: 'Gracias, gracias. Cuidate, eh. Dicen que anda alguien raro de noche.', pista: 'Lucho: "anda alguien raro de noche". ¿Habla de mí o de otro?', parcial: 'Lucho me pidió perdón: dijo que se asustó con el ruido del horno.', mal: 'Ah… esto no era. Bueno, no importa, me voy.' },
  { id: 'erica', clave: 'erica', nombre: 'Erica', pedido: { cebolla: 2, lima: 1 }, paciencia: 80,
    hola: '¡Mirá vos! El inquilino del 12 trabajando acá.', pide: 'Dos de cebolla y una de lima. Y contame, ¿de dónde dijiste que venías?',
    gracias: 'Mmm, ricas. ¿Sabés que en el 12 paraba una chica muy fina? Se fue sin pagar. No te olvides de pagar vos, querido.', pista: 'Erica: en el cuarto 12 paraba "una chica muy fina" que se fue sin pagar.', parcial: 'Erica me llamó "el inquilino del 12". Me preguntó de dónde venía.', mal: 'Esto no es lo que pedí. Se lo voy a comentar a Sergio.' },
  { id: 'ernesto', clave: 'ernesto', nombre: 'Ernesto', pedido: { verdura: 1, cola: 1 }, paciencia: 80,
    hola: 'Volví. Me olvidé de algo… o de alguien.', pide: 'Una de verdura y otra cola. ¿Vio a una cierva por acá, alguna vez?',
    gracias: 'Una cierva de pollera rosa. La vi subir a un auto de la Patrulla. Yo no le dije nada, ¿eh?', pista: 'Ernesto vio a una cierva de pollera rosa subir a un auto de la Patrulla.', parcial: 'Ernesto me preguntó si vi a una cierva por acá.', mal: 'No era esto. Qué raro está usted hoy.' },
  { id: 'cuervo-ia', clave: 'zahir', nombre: 'Zahir', misterioso: true, pedido: { verdura: 2, cerveza: 1 }, paciencia: 85,
    hola: 'Psst. Vos. El nuevo. ¿Sabés lo que quiero?', pide: 'Dos de verdura y una cerveza. Y no le cuentes a nadie que vine.',
    gracias: 'Te debo una. Si algún día estas te dejan con hambre… yo tengo otra cosa. Carne de verdad, de la que acá no se vende.', pista: 'Zahir vende "carne de verdad, de la que acá no se vende". Sabe lo que soy.', parcial: 'Zahir me pidió que no le cuente a nadie que vino.', mal: '¿Me estás cargando? Esto no es lo mío.' },
];
let cliente = null, colaIdx = 0;
function nuevoCliente() {
  if (typeof figuraActiva !== 'undefined' && figuraActiva) return;   // noche 5: mientras pasa la figura no llega nadie (la figura llama al próximo cuando se va)
  if (colaIdx >= CLIENTES.length) return finDelTurno();
  const d = CLIENTES[colaIdx++];
  const inst = byId[d.id].build();
  inst.group.position.set(10, 0, -0.9); inst.group.rotation.y = -Math.PI / 2; scene.add(inst.group);
  cliente = { d, inst, estado: 'llega', pedido: { ...d.pedido }, preguntado: false, paciencia: d.paciencia, pacMax: d.paciencia, esperando: false, espero: false };   // pacMax: la paciencia de este cliente (para la barra)
  emit('cliente:llega');
  if (EXPLORAR_LIBRE && !locked && !esperaJugador && (view !== 'ventana' || panelOpen)) toast('¡Hay un cliente! Volvé al mostrador para atenderlo', 3500);
}
function mirarCamara(g) { g.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z); }
function clienteEnVentana() {
  cliente.estado = 'ventana'; mirarCamara(cliente.inst.group);
  // momento 1: la charla (solo el diálogo de abajo). Momento 2: se va el diálogo y queda la tarjeta con el pedido.
  const d = cliente.d, pedir = () => decir(d.nombre, d.pide, [], () => pasarAlPedido());
  if (d.evento === 'patrulla') eventoPatrulla();
  else if (d.evento === 'objetos') eventoObjetos();
  else if (d.evento === 'documento') eventoDocumento();
  else if (d.evento === 'vela') eventoVela();
  else if (d.misterioso) decir(d.nombre, d.hola, opcionesCliente());   // los raros hay que sacarles el pedido
  else decir(d.nombre, d.hola, [], () => { cliente.oyo = true; if (d.oir) anotar(d.oir);   // oyo: el protagonista escuchó el saludo y el pedido
    if (d.evento === 'mostrarFoto' && foto === 'tiene') decir(d.nombre, '…', [   // noche 3: se le puede mostrar la foto
      ['Mostrarle la foto', () => { toast('Le mostrás la foto por la ventanilla.', 2200); decir(d.nombre, d.reaccion, [], () => { anotar(d.notaReaccion); pedir(); }); }],
      ['No decir nada', pedir]]);
    else if (d.evento === 'mostrarDoc' && documento === 'tiene') decir(d.nombre, '…', [   // noche 4: se le puede mostrar el aviso
      ['Mostrarle el papel', () => { decisiones.mostroDocBenitez = true; decir(d.nombre, d.verDoc, [], () => { anotar(d.notaDoc); pedir(); }); }],
      ['No decir nada', pedir]]);
    else if (d.evento === 'linterna' && (decisiones.llamoFigura || documento === 'tiene')) {   // noche 5: Benítez pregunta por el grito y/o por el papel
      const papel = () => (documento === 'tiene' ? decir(d.nombre, d.siDoc, [], pedir) : pedir());
      if (decisiones.llamoFigura) decir(d.nombre, d.siLlamo, d.respuestas.map(([l, r], i) => [l, () => { decisiones.contoFiguraABenitez = i === 1; decir(d.nombre, r, [], papel); }]));
      else papel();
    }
    else if (d.evento === 'delantal' && foto === 'tiene') decir(d.nombre, d.delantal, d.excusas.map(([l, r]) => [l, () => decir(d.nombre, r, [], pedir)]));   // la foto asoma del delantal
    else pedir(); });
  emit('cliente:ventana');
}
function opcionesCliente() {
  const o = [];
  if (!cliente.preguntado) o.push(['¿Qué va a llevar?', () => { emit('preguntar'); cliente.oyo = true; decir(cliente.d.nombre, cliente.d.pide, [], () => pasarAlPedido()); }]);
  else {
    if (!cliente.espero) o.push(['Espere un momentito', () => { cliente.espero = true; cliente.paciencia += 40; cliente.pacMax += 40; if (CLI1) decir(cliente.d.nombre, 'Bueno… pero no tarde mucho.', [], null, 3000); else decir(cliente.d.nombre, 'Bueno… pero no tarde mucho.', opcionesCliente()); emit('esperar'); }]);
    o.push(['No hay de eso', () => {
      const falta = Object.keys(cliente.pedido).filter((k) => SABORES[k] && !S.vitrina[k] && !(S.bandeja[k] >= cliente.pedido[k]));
      if (!falta.length) return decir(cliente.d.nombre, '¿Cómo que no? Si lo veo desde acá.', CLI1 ? [] : opcionesCliente(), null, CLI1 ? 3000 : 0);
      falta.forEach((k) => delete cliente.pedido[k]); mostrarTicket();
      if (!Object.keys(cliente.pedido).length) { decir(cliente.d.nombre, 'Entonces nada. Chau.', []); return irse(false); }
      if (CLI1) decir(cliente.d.nombre, 'Ufa. Bueno, entonces lo otro nomás.', [], null, 3000); else decir(cliente.d.nombre, 'Ufa. Bueno, entonces lo otro nomás.', opcionesCliente());
    }]);
  }
  return o;
}
// ---- CLI1: la paciencia corre por segundo (como siempre) y el cliente la muestra con gestos, globito y mensajes ----
const CHARLA = {
  _: ['Qué noche más fría.', 'Hace rato que no pasaba por acá.', 'Las empanadas de acá tienen buena fama.', 'Hay poca gente hoy, ¿no?'],
  benitez: ['Todo tranquilo en el barrio. Por ahora.', 'La ronda de noche es larga…', 'Huele bien esa cocina.'],
  lucho: ['¿Escuchaste eso? …No, nada. Qué nervios.', 'Siempre me asusta el viento.', 'No me gusta quedarme mucho tiempo en la calle.'],
  erica: ['Qué noche, ¿no? Todo el barrio anda despierto.', 'Yo veo todo, pero no digo nada. Bah, casi nada.', 'Linda ventanilla tienen.'],
  ernesto: ['Trabajo de noche, ya me acostumbré.', 'Qué bien huele ese horno.', 'Uno duerme de día, qué le vas a hacer.'],
  zahir: ['Mm.', 'Tranquilo. No muerdo.', 'Todo tiene su precio.'],
};
const IMP1 = ['¿Falta mucho?', 'Eh… ¿hola?', 'Tengo cosas que hacer, ¿sabés?', '¿Se olvidó de mí?'];
const IMP2 = ['¡Me estoy cansando!', '¡Ya pasó un montón!', '¡Último aviso!', '¡Apurate, por favor!'];
const elige = (a) => a[Math.floor(Math.random() * a.length)];
function nivelPac() { if (!cliente || cliente.paciencia === Infinity) return 0; const r = cliente.paciencia / cliente.pacMax; return r <= 0.3 ? 2 : r <= 0.6 ? 1 : 0; }
function modoPac() { const n = nivelPac(); return n === 2 ? 'imp2' : n === 1 ? 'imp1' : 'idle'; }
const emoteEl = document.createElement('div'); emoteEl.id = 'emote'; emoteEl.style.cssText = 'position:absolute;display:none;z-index:6;transform:translate(-50%,-100%);font:bold 1.5em monospace;color:#fff;text-shadow:0 0 4px #000,2px 2px 0 #000;pointer-events:none'; $('stage').appendChild(emoteEl);
function emote() {   // el globito sobre la cabeza: … cuando se impacienta, 💢 cuando se enoja
  const n = nivelPac(); const ver = cliente && cliente.estado === 'ventana' && n > 0 && view === 'ventana';
  if (!ver) { emoteEl.style.display = 'none'; return; }
  emoteEl.textContent = n === 2 ? '💢' : (Math.floor(performance.now() / 700) % 3 === 0 ? '…' : Math.floor(performance.now() / 700) % 3 === 1 ? '..' : '.');
  const p = cliente.inst.group.position.clone(); p.y += 2.55 * cliente.inst.group.scale.y; p.project(camera);
  emoteEl.style.left = ((p.x + 1) / 2 * 100) + '%'; emoteEl.style.top = ((1 - p.y) / 2 * 100) + '%'; emoteEl.style.display = 'block';
  if (n === 2) emoteEl.style.transform = `translate(-50%,-100%) scale(${1 + 0.15 * Math.sin(performance.now() / 120)})`; else emoteEl.style.transform = 'translate(-50%,-100%)';
}
function avisoPaciencia() {   // al cruzar cada umbral: cambia el gesto y el cliente avisa (una vez por nivel)
  const n = nivelPac(); if (n < (cliente.nivelAv || 0)) { cliente.nivelAv = n; if ($('talk').style.display !== 'block') cliente.inst.setMode?.(modoPac()); return; }   // si lo hiciste esperar, se calma
  if (n <= (cliente.nivelAv || 0)) return; cliente.nivelAv = n;
  cliente.inst.setMode?.(modoPac());
  if ($('talk').style.display !== 'block') decir(cliente.d.nombre, elige(n === 2 ? IMP2 : IMP1), [], null, 3200);
}
function hablarCliente() {   // tocar al cliente: repite el pedido (con las dos opciones), o charla de otra cosa, o se queja si ya no aguanta
  const n = nivelPac();
  if (n === 2) return decir(cliente.d.nombre, elige(IMP2), [], null, 3000);
  if (Math.random() < 0.4) { const c = CHARLA[cliente.d.clave] || CHARLA._; return decir(cliente.d.nombre, elige(Math.random() < 0.3 ? CHARLA._ : c), [], null, 3500); }
  mostrarTicket();
}
function pasarAlPedido() { cliente.preguntado = true; $('talk').style.display = 'none'; mostrarTicket(); emit('pedido'); }
function mostrarTicket() {
  if (!cliente || cliente.estado !== 'ventana') return;
  if ($('talk').style.display === 'block') { cliente.ticketPend = true; return; }   // un solo panel por vez: espera a que termine la charla
  cliente.ticketPend = false;
  if (UI10) { const lista = Object.entries(cliente.pedido).map(([k, n]) => `${n} de ${nombre(k)}`).join(' y '); return decir(cliente.d.nombre, lista ? `Quiero ${lista}.` : '…', opcionesCliente(), null, 7000); }
  $('ticket').style.display = 'block';
  $('ticketList').innerHTML = Object.entries(cliente.pedido).map(([k, n]) => `<div class="it"><span class="q">${n}×</span> ${nombre(k)}</div>`).join('');
  const ops = $('ticketOps'); ops.innerHTML = '';
  if (!cliente.espero) { const b = document.createElement('button'); b.className = 'espere'; b.textContent = 'Que espere'; b.onclick = (e) => { e.stopPropagation(); cliente.espero = true; cliente.paciencia += 40; cliente.pacMax += 40; decir(cliente.d.nombre, 'Bueno… pero no tarde mucho.', [], null, 2200); emit('esperar'); }; ops.appendChild(b); }
  const nh = document.createElement('button'); nh.className = 'nohay'; nh.textContent = 'No hay'; nh.onclick = (e) => {
    e.stopPropagation();
    const falta = Object.keys(cliente.pedido).filter((k) => SABORES[k] && !S.vitrina[k] && !(S.bandeja[k] >= cliente.pedido[k]));
    if (!falta.length) return decir(cliente.d.nombre, '¿Cómo que no? Si lo veo desde acá.', [], null, 2200);
    falta.forEach((k) => delete cliente.pedido[k]);
    if (!Object.keys(cliente.pedido).length) { $('ticket').style.display = 'none'; decir(cliente.d.nombre, 'Entonces nada. Chau.', [], null, 2500); return irse(false); }
    decir(cliente.d.nombre, 'Ufa. Bueno, entonces lo otro nomás.', [], null, 2200);
  }; ops.appendChild(nh);
}
$('deliver').onclick = () => {
  if (!cliente || cliente.estado !== 'ventana') return toast('No hay nadie en la ventanilla');
  if (!cliente.preguntado) return toast('Primero preguntale qué quiere');
  if (view !== 'ventana') return toast('Volvé a la ventanilla para entregar');
  let cobro = 0, ok = true;
  for (const [k, n] of Object.entries(cliente.pedido)) { const dado = Math.min(n, S.bandeja[k] || 0); cobro += dado * precio(k); if (dado < n) ok = false; }
  for (const [k, n] of Object.entries(S.bandeja)) if (n > (cliente.pedido[k] || 0)) ok = false;
  S.bandeja = {}; updateTray(); drawPlato(); $('ticket').style.display = 'none';
  decir(cliente.d.nombre, ok ? (foto === 'tiene' && cliente.d.graciasFoto) || cliente.d.gracias : cliente.d.mal, [], null, ok ? 5500 : 3500);
  if (ok && cliente.d.notaRecupera) anotar(cliente.d.notaRecupera);   // lo que no se había escuchado en noches anteriores
  if (ok && cliente.d.recupera) marcar(cliente.d.recupera, 'completa');
  if (ok && cliente.d.pista) { anotar(cliente.d.pista); marcar(cliente.d.clave, 'completa'); }
  if (ok) cliente.anotado = true;   // atendido bien: no queda la nota a medias (aunque esta vez no haya pista nueva)
  if (!ok) cobro = Math.round(cobro * 0.6);
  if (cliente.trato) cobro = 0;   // noche 3: el pedido de Zahir se pagó con la foto
  cliente.cobro = cobro; cliente.estado = 'paga';
  const c = $('cash'); c.textContent = cliente.trato ? 'Pagado con la foto — tocá para seguir' : `${fmt(cobro)} — tocá para cobrar`; c.style.display = 'block';
  mostradorB?.aCentro();   // la bolsa cerrada queda en el centro hasta cobrar
  emit('entregar');
};
$('cash').onclick = () => {
  mostradorB?.reponer();   // la bolsa entregada se va con el cliente
  $('cash').style.display = 'none'; S.hoy += cliente.cobro; S.ventas += cliente.cobro; updateMoney(); toast(`+${fmt(cliente.cobro)} a la caja`);
  emit('cobrar'); irse(true);
};
if (mostradorB) ctrlB = crearControl({
  mostrador: mostradorB, camera, canvas: px.renderer.domElement,
  rayDe: (e) => { const r = px.renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray; },
  agregar: (obj, sabor) => { const desde = obj.getWorldPosition(new THREE.Vector3()); S.vitrina[sabor]--; drawVitrina(); volar(desde, sabor); addTray(sabor); toast(`+1 ${SABORES[sabor].n} a la bolsa`); },
  redibujar: () => drawVitrina(),
  entregar: () => $('deliver').onclick(),
  hayItems: () => Object.values(S.bandeja).some((n) => n > 0),
  toast, nombre: (k) => (SABORES[k] ? SABORES[k].n : nombre(k)),
});
// ---------- ambiente: zumbido de heladera y de tubo, hecho por código (nada de música) ----------
let ambiente = null;
function arrancarAmbiente() {
  if (ambiente) return;
  try {
    const cfg = JSON.parse(localStorage.getItem('repulgue_cfg') || '{}'); const vol = (cfg.musica ?? 0.5) * 0.06;
    const ac = new AudioContext(), g = ac.createGain(); g.gain.value = vol; g.connect(ac.destination);
    const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 50; const f1 = ac.createBiquadFilter(); f1.type = 'lowpass'; f1.frequency.value = 140; o1.connect(f1).connect(g); o1.start();   // heladera
    const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 100; const g2 = ac.createGain(); g2.gain.value = 0.12; const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1200; f2.Q.value = 6; o2.connect(f2).connect(g2).connect(g); o2.start();   // tubo
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.13; const lg = ac.createGain(); lg.gain.value = vol * 0.35; lfo.connect(lg).connect(g.gain); lfo.start();
    ambiente = { ac, g };
  } catch (e) {}
}
addEventListener('pointerdown', arrancarAmbiente, { once: true });
// ---------- el cuaderno: lo que los clientes dejan escapar ----------
const pistas = [];
function anotar(t) { if (pistas.includes(t)) return; pistas.push(t); $('cuadN').textContent = pistas.length; $('cuad').style.display = ''; $('cuad').classList.add('nuevo'); setTimeout(() => $('cuad').classList.remove('nuevo'), 2400); toast('Lo anoté en el cuaderno', 2000); }
const previas = PREVIA?.cuaderno || [];   // [{ n: noche, t: texto }]
const listaP = (ps) => '<ol class="pistas">' + ps.map((p) => `<li>${p}</li>`).join('') + '</ol>';
$('cuad').onclick = (e) => { e.stopPropagation();
  const viejas = [...new Set(previas.map((p) => p.n))].map((n) => `<p class="tip">Noche ${n}</p>` + listaP(previas.filter((p) => p.n === n).map((p) => p.t))).join('');
  const hoy = pistas.length ? (previas.length ? `<p class="tip">Noche ${NOCHE}</p>` : '') + listaP(pistas) : (previas.length ? `<p class="tip">Noche ${NOCHE}: todavía nada.</p>` : '<p class="tip">Todavía no anoté nada. Escuchá a los clientes.</p>');
  const objs = foto === 'tiene' || documento === 'tiene' ? `<p class="tip">En el delantal: ${foto === 'tiene' ? '<button id="verFoto">Foto vieja</button> ' : ''}${documento === 'tiene' ? '<button id="verDoc">Aviso viejo</button>' : ''}</p>` : '';
  openPanel('Cuaderno', objs + viejas + hoy, 'cuaderno');
  if ($('verFoto')) $('verFoto').onclick = (ev) => { ev.stopPropagation(); verFoto(false, () => $('cuad').click()); };
  if ($('verDoc')) $('verDoc').onclick = (ev) => { ev.stopPropagation(); verDoc(() => $('cuad').click()); }; };
if (previas.length) { $('cuad').style.display = ''; }
function irse() { if (!cliente) return; if (CLI1) emoteEl.style.display = 'none';
  if (!cliente.anotado && cliente.oyo && cliente.d.parcial) { anotar(cliente.d.parcial); cliente.anotado = true; marcar(cliente.d.clave, 'parcial'); }   // pedido mal o se fue después de hablar: queda solo lo que escuchó (lo que iba a revelar al agradecer se puede recuperar en otra noche)
  cliente.estado = 'se_va'; cliente.inst.group.rotation.y = -Math.PI / 2; }

// ---------- noche 2: pasa la patrulla por la calle ----------
// el auto entra por la izquierda, afloja frente al local y se va; la luz roja y azul entra por la ventanilla.
// Mientras pasa, el cliente se calla y la paciencia no corre. Mirarla no cambia nada… salvo que el auto afloja un poco más.
let patrulla = null;
const patAuto = NOCHE === 2 ? prop(scene, 'patrullero', { x: -40, z: -7.4, l: 4.6, ry: Math.PI / 2 }) : null;
const luzR = new THREE.PointLight('#ff2a1a', 0, 9, 1.6), luzA = new THREE.PointLight('#2a5aff', 0, 9, 1.6);
const luzAdentro = new THREE.PointLight('#ff2a1a', 0, 7, 1.5); luzAdentro.position.set(0, 2.4, 0.6);
if (patAuto) { luzR.position.set(-0.4, 1.9, 0); luzA.position.set(0.4, 1.9, 0); patAuto.add(luzR, luzA); scene.add(luzAdentro); }
function motor() {   // motor del patrullero, hecho por código (sube y baja con la distancia)
  try { const cfg = JSON.parse(localStorage.getItem('repulgue_cfg') || '{}'); const vol = (cfg.musica ?? 0.5) * 0.5;
    const ac = ambiente?.ac || new AudioContext(), g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination);
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 38; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; o.connect(f).connect(g); o.start();
    return { set(x) { const k = Math.max(0, 1 - Math.abs(x) / 30); g.gain.value = vol * k * k; o.frequency.value = 34 + k * 12; }, stop() { try { o.stop(); g.disconnect(); } catch (e) {} } };
  } catch (e) { return { set() {}, stop() {} }; }
}
function eventoPatrulla() {
  const d = cliente.d; cliente.oyo = true;
  decir(d.nombre, d.hola, [], () => {
    patrulla = { t: 0, lento: 4, mirada: false, sonido: motor() };
    cliente.inst.group.rotation.y = Math.PI; cliente.inst.setMode?.('idle');   // se da vuelta a mirar la calle
    toast('Se escucha un motor que se acerca despacio…', 2600);
    setTimeout(() => { if (patrulla) { mostrarSergio('Sergio', DATOS.patrulla.sergio); setTimeout(() => { if ($('sline').textContent === DATOS.patrulla.sergio) $('sergio').style.display = 'none'; }, 4500); } }, 2600);
    decir(d.nombre, '…', [
      ['Mirar la calle', () => { if (!patrulla) return; patrulla.mirada = true; patrulla.lento += 2.5; $('talk').style.display = 'none'; goView('mirar'); }],
      ['Seguir con lo tuyo', () => { $('talk').style.display = 'none'; }],
    ]);
  });
}
function finPatrulla() {
  const p = patrulla; patrulla = null; p.sonido.stop(); luzR.intensity = luzA.intensity = luzAdentro.intensity = 0;
  if (p.mirada) setTimeout(() => { mostrarSergio('Sergio', DATOS.patrulla.mirar); setTimeout(() => { if ($('sline').textContent === DATOS.patrulla.mirar) $('sergio').style.display = 'none'; }, 4500); }, 1500);
  if (!cliente || cliente.d.evento !== 'patrulla') return;
  if (view === 'mirar') goView('ventana');
  mirarCamara(cliente.inst.group);
  const d = cliente.d;
  decir(d.nombre, d.trasPatrulla, [], () => { anotar(d.notaPatrulla); cliente.anotado = true; marcar(d.clave, ESTADO[d.clave] === 'completa' ? 'completa' : 'parcial'); pasarAlPedido(); });
}
function moverPatrulla(t, dt) {
  const p = patrulla; p.t += dt; let x;
  if (p.t < 6) { const k = p.t / 6; x = -32 + 29 * (1 - (1 - k) * (1 - k)); }                 // llega y afloja
  else if (p.t < 6 + p.lento) x = -3 + 6 * ((p.t - 6) / p.lento);                              // pasa despacito frente al local
  else if (p.t < 12 + p.lento) { const k = (p.t - 6 - p.lento) / 6; x = 3 + 34 * k * k; }      // acelera y se va
  else return finPatrulla();
  patAuto.position.x = x; p.sonido.set(x);
  const on = Math.floor(t * 5) % 2, cerca = Math.max(0, 1 - Math.abs(x) / 9);
  luzR.intensity = on ? 7 : 0; luzA.intensity = on ? 0 : 7;
  luzAdentro.color.set(on ? '#ff2a1a' : '#2a5aff'); luzAdentro.intensity = 3.5 * cerca;
}

// ---------- noche 3: los objetos de Zahir y la foto vieja ----------
// La foto se dibuja con código, chiquita y pixelada como todo el juego: sepia, rayada, con una esquina arrancada.
// Se la reconoce a ella (orejas de cierva, blusa crema, pollera rosa desteñida); a los demás no se les ve la cara.
function dibujarFoto(cv, dorso) {
  const g = cv.getContext('2d'), Wf = cv.width, Hf = cv.height; let sem = 7;
  const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  g.imageSmoothingEnabled = false;
  if (dorso) {
    g.fillStyle = '#d6c9a8'; g.fillRect(0, 0, Wf, Hf);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,96,60,${rnd() * 0.18})`; g.fillRect(rnd() * Wf | 0, rnd() * Hf | 0, 1, 1); }
    g.fillStyle = '#2e2a3a'; g.font = 'italic 9px Georgia, serif'; g.fillText('Los de siempre,', 14, 30); g.fillText('frente al', 22, 42);
    g.fillStyle = 'rgba(150,120,80,.55)'; g.beginPath(); g.ellipse(80, 46, 34, 20, -0.3, 0, 7); g.fill();   // mancha de agua: lo demás no se lee
    g.fillStyle = 'rgba(110,86,56,.5)'; g.beginPath(); g.ellipse(84, 44, 26, 13, -0.3, 0, 7); g.fill();
    g.strokeStyle = 'rgba(46,42,58,.35)'; g.beginPath(); g.moveTo(62, 44); g.lineTo(70, 41); g.lineTo(76, 45); g.stroke();
    return;
  }
  const sky = g.createLinearGradient(0, 0, 0, Hf); sky.addColorStop(0, '#c2b28e'); sky.addColorStop(1, '#8a7656'); g.fillStyle = sky; g.fillRect(0, 0, Wf, Hf);
  g.fillStyle = '#6e5f48'; g.fillRect(6, 14, Wf - 12, 46);                                       // la fachada
  g.fillStyle = '#4a3e2e'; [14, 26, 98, 110].forEach((x) => g.fillRect(x, 22, 6, 9));             // ventanas
  g.fillStyle = '#3a3024'; g.fillRect(48, 30, 32, 30); g.fillStyle = '#6e5f48'; for (let x = 50; x < 80; x += 4) g.fillRect(x, 32, 2, 28);   // el portón con rejas
  g.fillStyle = '#d2c3a2'; g.fillRect(38, 18, 52, 9); g.fillStyle = '#2e261c'; g.font = 'bold 7px monospace'; g.fillText('ATORIO', 63, 25);   // el cartel…
  g.fillStyle = '#8a7656'; g.beginPath(); g.moveTo(38, 17); g.lineTo(62, 17); g.lineTo(58, 21); g.lineTo(63, 24); g.lineTo(59, 28); g.lineTo(38, 28); g.fill();   // …roto: falta el principio
  g.fillStyle = '#7a6a50'; g.fillRect(0, 60, Wf, Hf - 60);                                         // la vereda
  const persona = (x, alto, cuerpo, cabeza, a = 1) => { g.globalAlpha = a; g.fillStyle = cuerpo; g.fillRect(x - 5, 84 - alto, 10, alto - 8); g.fillRect(x - 4, 76, 3, 8); g.fillRect(x + 1, 76, 3, 8);
    g.fillStyle = cabeza; g.fillRect(x - 3, 84 - alto - 7, 7, 7); g.globalAlpha = 1; };
  persona(18, 34, '#3a3228', '#2a241c'); g.fillStyle = '#2a241c'; g.fillRect(12, 42, 13, 2); g.fillRect(14, 38, 9, 4);   // alto, de sombrero: la cara en sombra
  // ella: orejas de cierva, blusa crema, pollera rosa desteñida
  g.fillStyle = '#e4d8bc'; g.fillRect(36, 58, 10, 10); g.fillStyle = '#c4949a'; g.fillRect(35, 67, 12, 9);
  g.fillStyle = '#a27c56'; g.fillRect(38, 76, 2, 8); g.fillRect(42, 76, 2, 8); g.fillRect(37, 50, 8, 8);
  g.fillStyle = '#d8c09a'; g.fillRect(39, 54, 4, 3); g.fillStyle = '#a27c56'; g.fillRect(35, 47, 3, 4); g.fillRect(44, 47, 3, 4);
  g.fillStyle = '#1e1810'; g.fillRect(39, 52, 1, 1); g.fillRect(42, 52, 1, 1);
  for (let k = 0; k < 3; k++) persona(62 + k * 1.5, 32, '#4e4234', '#3a3024', 0.35);              // éste se movió: sale corrido
  g.fillStyle = 'rgba(30,24,16,.55)'; g.fillRect(80, 40, 18, 44); persona(88, 33, '#423828', '#241e16');   // a la sombra
  persona(110, 35, '#5a4c3a', '#3a3024');
  g.fillStyle = '#1b1612'; g.beginPath(); g.moveTo(Wf, 0); g.lineTo(Wf - 30, 0); g.lineTo(Wf - 22, 8); g.lineTo(Wf - 16, 26); g.lineTo(Wf - 8, 34); g.lineTo(Wf, 46); g.fill();   // esquina arrancada
  for (let i = 0; i < 700; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(30,22,12,${v * 0.25})` : `rgba(240,225,190,${(v - 0.5) * 0.2})`; g.fillRect(rnd() * Wf | 0, rnd() * Hf | 0, 1, 1); }   // grano
  g.strokeStyle = 'rgba(235,220,185,.35)'; g.lineWidth = 1; [[10, 70, 50, 5], [70, 80, 120, 64], [30, 10, 34, 60]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });   // rayones
  g.fillStyle = 'rgba(235,220,185,.22)'; g.fillRect(0, 45, Wf, 1);                                // el doblez
  const vig = g.createRadialGradient(Wf / 2, Hf / 2, 20, Wf / 2, Hf / 2, 80); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(40,24,8,.55)'); g.fillStyle = vig; g.fillRect(0, 0, Wf, Hf);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#e8c48c'; g.fillRect(0, 0, Wf, Hf); g.globalCompositeOperation = 'source-over';   // virado al sepia
  g.strokeStyle = '#d8ccb0'; g.lineWidth = 4; g.strokeRect(2, 2, Wf - 4, Hf - 4);                   // el borde blanco de las fotos viejas
}
const lienzoFoto = (id) => `<canvas id="${id}" width="128" height="88" style="display:block;margin:.3em auto;height:42vh;width:auto;max-width:100%;image-rendering:pixelated;box-shadow:0 0 0 2px #1b1612"></canvas>`;
const botonesP = (bs) => `<p style="text-align:center">${bs.map(([id, l]) => `<button id="${id}">${l}</button>`).join(' ')}</p>`;
function verFoto(dorso, volver) {   // ver la foto desde el cuaderno (y darla vuelta)
  openPanel('Foto vieja', lienzoFoto('cvFoto') + botonesP([['fVuelta', dorso ? 'Ver el frente' : 'Dar vuelta'], ['fVolver', 'Volver al cuaderno']]), 'foto');
  dibujarFoto($('cvFoto'), dorso);
  $('fVuelta').onclick = (e) => { e.stopPropagation(); verFoto(!dorso, volver); };
  $('fVolver').onclick = (e) => { e.stopPropagation(); volver(); };
}
function eventoObjetos() {   // Zahir trae cosas para cambiar; la foto es una de ellas
  const d = cliente.d, c = cliente; c.oyo = true;
  const pedir = () => decir(d.nombre, d.pide, [], () => pasarAlPedido());
  const terminar = (linea) => { if (c.objetosFin) return; c.objetosFin = true; if (panelOpen) closePanel(); if (cliente !== c) return; decir(d.nombre, linea, [], pedir); };
  const panel = (msg, html, nombre) => {
    openPanel(nombre === 'objetos' ? 'Lo que trae Zahir' : 'Foto vieja', `<p class="tip">Zahir: “${msg}”</p>` + html, nombre);
    listeners.push({ ev: 'close:' + nombre, fn: () => terminar(foto ? d.rechazar : d.ahoraNo) });   // si cerrás con la X, Zahir lo toma como un no
  };
  const objetos = (msg) => {
    panel(msg, `<div class="grid">${d.objetos.map((o) => `<div class="card" data-k="${o.k}"><div class="big">${o.k === 'foto' ? '▭' : o.k === 'reloj' ? '◴' : '▯'}</div>${o.nombre}</div>`).join('')}</div>`, 'objetos');
    $('pbody').querySelectorAll('.card').forEach((el) => el.onclick = (e) => { e.stopPropagation(); const o = d.objetos.find((x) => x.k === el.dataset.k);
      if (o.k === 'foto') verFotoZ(false); else objetos(o.dice); });
  };
  const verFotoZ = (dorso, fase = 'mirar') => {   // mirar → (¿la conocés?) → trato
    if (!foto) foto = 'vista';
    const msg = { mirar: d.sobreFoto, conoce: d.mirala, conoce2: d.mirala2, trato: d.trato }[fase];
    const vuelta = ['fVuelta', dorso ? 'Ver el frente' : 'Dar vuelta'];
    const bs = fase === 'mirar' ? [vuelta, ['fDisimula', 'Una foto vieja nomás'], ['fMira', 'Quedarse mirándola']]
      : fase === 'conoce' ? [['fNo', d.respuesta]] : fase === 'conoce2' ? [] : [vuelta, ['fSi', 'Trato hecho'], ['fNoGracias', 'No, gracias']];
    panel(msg, lienzoFoto('cvFoto') + botonesP(bs), 'fotoZ');
    dibujarFoto($('cvFoto'), dorso);
    const on = (id, fn) => { if ($(id)) $(id).onclick = (e) => { e.stopPropagation(); fn(); }; };
    on('fVuelta', () => verFotoZ(!dorso, fase));
    on('fDisimula', () => verFotoZ(dorso, 'trato'));
    on('fMira', () => { c.miroDeMas = true; verFotoZ(dorso, 'conoce'); });
    on('fNo', () => verFotoZ(dorso, 'conoce2'));
    if (fase === 'conoce2') setTimeout(() => { if (panelOpen === 'fotoZ' && !c.objetosFin && cliente === c) verFotoZ(dorso, 'trato'); }, 2600);
    on('fSi', () => { foto = 'tiene'; c.trato = true; toast('Guardás la foto en el delantal.', 2400); terminar(d.aceptar); });
    on('fNoGracias', () => terminar(d.rechazar));
  };
  decir(d.nombre, d.hola, [['A ver qué traés', () => { $('talk').style.display = 'none'; objetos('Mirá tranquilo. Tocá lo que quieras.'); }],
    ['Ahora no', () => { c.objetosFin = true; decir(d.nombre, d.ahoraNo, [], () => pasarAlPedido()); }]]);
}

// ---------- noche 4: el aviso viejo de Zahir y el golpe atrás del local ----------
// El aviso se dibuja con código: papel amarillento, roto y manchado. Solo se leen «AVISO», el final de un nombre y dos fragmentos.
function dibujarDoc(cv) {
  const g = cv.getContext('2d'), Wd = cv.width, Hd = cv.height; let sem = 11;
  const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#cfc19c'; g.fillRect(0, 0, Wd, Hd);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(110,84,48,${rnd() * 0.2})`; g.fillRect(rnd() * Wd | 0, rnd() * Hd | 0, 1, 1); }
  g.fillStyle = '#2a2420'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('AVISO', Wd / 2, 14); g.textAlign = 'left';
  const garabato = (x, y, w) => { g.fillStyle = 'rgba(52,44,38,.55)'; for (let i = 0; i < w; i += 3 + (rnd() * 3 | 0)) g.fillRect(x + i, y, 2 + (rnd() * 2 | 0), 1); };
  g.fillStyle = 'rgba(70,56,40,.6)'; g.fillRect(14, 20, 62, 6);                                  // el nombre, borroneado…
  g.fillStyle = '#2a2420'; g.font = '7px monospace'; g.fillText('…atorio', 78, 26);              // …menos el final
  garabato(8, 34, 104); garabato(8, 40, 70);
  g.fillStyle = '#2a2420'; g.fillText('…suspensión de actividades…', 10, 49);
  garabato(8, 56, 104); garabato(8, 62, 50);
  g.fillText('…personal trasladado…', 18, 71);
  garabato(8, 78, 90);
  g.strokeStyle = 'rgba(120,40,40,.45)'; g.lineWidth = 2; g.beginPath(); g.arc(96, 80, 7, 0, 7); g.stroke();   // un sello que no se lee
  g.fillStyle = 'rgba(140,108,64,.45)'; g.beginPath(); g.ellipse(30, 82, 22, 9, 0.2, 0, 7); g.fill();          // mancha de agua (la fecha estaba ahí)
  g.fillStyle = 'rgba(140,108,64,.3)'; g.beginPath(); g.ellipse(100, 26, 14, 8, -0.4, 0, 7); g.fill();
  g.fillStyle = 'rgba(240,230,200,.25)'; g.fillRect(Wd / 2, 0, 1, Hd);                            // el doblez
  g.fillStyle = '#1b1612'; g.beginPath(); g.moveTo(0, Hd); for (let x = 0; x <= Wd; x += 6) g.lineTo(x, Hd - 3 - rnd() * 5); g.lineTo(Wd, Hd); g.fill();   // borde de abajo, arrancado
}
const lienzoDoc = (id) => `<canvas id="${id}" width="120" height="90" style="display:block;margin:.3em auto;height:40vh;width:auto;max-width:100%;image-rendering:pixelated;box-shadow:0 0 0 2px #1b1612"></canvas>`;
function verDoc(volver) {   // ver el aviso desde el cuaderno
  openPanel('Aviso viejo', lienzoDoc('cvDoc') + `<p class="tip">Se lee: «AVISO» · «…atorio» · «…suspensión de actividades…» · «…personal trasladado…»</p>` + botonesP([['dVolver', 'Volver al cuaderno']]), 'doc');
  dibujarDoc($('cvDoc')); $('dVolver').onclick = (e) => { e.stopPropagation(); volver(); };
}
function eventoDocumento() {
  const d = cliente.d, c = cliente, DOC = DATOS.documento; c.oyo = true;
  const pedir = () => decir(d.nombre, d.pide, [], () => pasarAlPedido());
  const terminar = (guardo) => { if (c.docFin) return; c.docFin = true; if (panelOpen) closePanel();
    if (guardo) { documento = 'tiene'; DOC.notas.forEach(anotar); toast('Guardás el papel en el delantal.', 2400); } else documento = 'dejado';
    if (cliente === c) decir(d.nombre, guardo ? d.guardar : d.dejar, [], pedir); };
  const panelDoc = () => {
    openPanel('Papel viejo', lienzoDoc('cvDoc') + `<p class="tip">Se lee: «AVISO» · «…atorio» · «…suspensión de actividades…» · «…personal trasladado…». El resto está borrado.</p>`
      + (foto === 'tiene' ? `<p class="tip"><i>${DOC.conFoto}</i></p>` : '') + botonesP([...(foto === 'tiene' ? [['dFoto', 'Mirar la foto']] : []), ['dGuardar', 'Guardarlo'], ['dDejar', 'Dejarlo']]), 'docZ');
    dibujarDoc($('cvDoc'));
    listeners.push({ ev: 'close:docZ', fn: () => terminar(false) });   // cerrar con la X es dejarlo
    if ($('dFoto')) $('dFoto').onclick = (e) => { e.stopPropagation(); listeners.push({ ev: 'close:foto', fn: () => terminar(false) }); verFoto(false, panelDoc); };
    $('dGuardar').onclick = (e) => { e.stopPropagation(); terminar(true); };
    $('dDejar').onclick = (e) => { e.stopPropagation(); terminar(false); };
  };
  decir(d.nombre, d.hola, [[d.pregunta, () => decir(d.nombre, d.respuesta, [], () => { $('talk').style.display = 'none'; panelDoc(); })],
    ['Ahora no', () => { c.docFin = true; decir(d.nombre, d.ahoraNo, [], () => pasarAlPedido()); }]]);
}
// el golpe: suena atrás del local mientras Lucho está en la ventanilla, solo con el horno apagado. No se ve qué lo hace.
let ruidoHecho = false, ruidoT = 0, ruidoVentana = 0, ruidoPend = null;
function sonidoGolpe() {
  try { const cfg = JSON.parse(localStorage.getItem('repulgue_cfg') || '{}'); const vol = (cfg.musica ?? 0.5) * 0.9;
    const ac = ambiente?.ac || new AudioContext();
    const golpe = (t0, fuerza) => { const n = ac.sampleRate * 0.3, buf = ac.createBuffer(1, n, ac.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.05));
      const s = ac.createBufferSource(); s.buffer = buf; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ac.createGain(); g.gain.value = vol * fuerza;
      s.connect(f).connect(g).connect(ac.destination); s.start(ac.currentTime + t0); };
    golpe(0, 1); golpe(0.45, 0.55);
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, ac.currentTime + 0.9); o.frequency.linearRampToValueAtTime(58, ac.currentTime + 1.6);   // un chirrido de metal
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; const g2 = ac.createGain(); g2.gain.setValueAtTime(0, ac.currentTime); g2.gain.linearRampToValueAtTime(vol * 0.12, ac.currentTime + 1.0); g2.gain.linearRampToValueAtTime(0, ac.currentTime + 1.7);
    o.connect(bp).connect(g2).connect(ac.destination); o.start(ac.currentTime + 0.9); o.stop(ac.currentTime + 1.8);
  } catch (e) {}
}
function revisarRuido(dt) {   // pasa SIEMPRE durante la visita de Lucho, esté o no el horno ocupado
  const c = cliente;
  if (ruidoPend) {   // la charla con Lucho después del golpe: cuando el diálogo esté libre y él siga ahí
    if (cliente !== ruidoPend || !['ventana', 'paga'].includes(c.estado)) { ruidoPend = null; return; }
    if ($('talk').style.display === 'block' || panelOpen) return;
    ruidoPend = null; const R = c.d.ruido;
    decir(c.d.nombre, '…', [[R.pregunta, () => { decisiones.preguntoLucho = true; anotar(R.notaPregunta); decir(c.d.nombre, R.responde, [], null, 5000); }], [R.sigue, () => cerrarTalk()]]);
    return;
  }
  if (ruidoHecho || !c || c.d.evento !== 'ruido' || c.estado === 'llega') return;
  ruidoVentana += dt;
  const libre = c.preguntado && $('talk').style.display !== 'block' && !panelOpen;
  ruidoT = libre ? ruidoT + dt : 0;
  if (ruidoT < 1.5 && ruidoVentana < 25 && c.estado !== 'se_va') return;   // apenas te pidió; si no, a los 25 s; y si ya se va, igual suena
  ruidoHecho = true; const R = c.d.ruido, horno = S.horno.length > 0;
  sonidoGolpe(); toast('Un golpe seco, atrás del local.', 2600);
  setTimeout(() => { anotar(horno ? R.notaHorno : R.nota); if (cliente === c && ['ventana', 'paga'].includes(c.estado)) ruidoPend = c; }, 2700);
}

// ---------- noche 5: el apagón, la vitrina a oscuras (por el repulgue), la vela de Zahir, la figura en la vereda y la linterna ----------
let apagon = false, vela = false, figuraActiva = false;
const guardadoLuces = [];
function cortarLuz() {
  if (apagon) return; apagon = true;
  scene.traverse((o) => { if (o.isLight && ![hornoLuz, luzR, luzA, luzAdentro].includes(o) && !o.userData.n5) { guardadoLuces.push([o, o.intensity]); o.intensity *= o.isAmbientLight || o.isHemisphereLight ? 0.35 : 0.04; } });
  etiquetasVit.forEach((m) => (m.visible = vela));
  try { if (ambiente) ambiente.g.gain.value = 0; } catch (e) {}   // se corta el zumbido de la heladera
  toast('Se cortó la luz.', 2600); updateTray();
  setTimeout(() => { mostrarSergio('Sergio', 'Tranquilo: el horno es a gas. Acordate de los repulgues.'); setTimeout(() => { if ($('sline').textContent.startsWith('Tranquilo')) $('sergio').style.display = 'none'; }, 4500); }, 1400);
}
function volverLuz() {
  if (!apagon) return; apagon = false;
  guardadoLuces.splice(0).forEach(([o, i]) => (o.intensity = i));
  etiquetasVit.forEach((m) => (m.visible = true));
  try { if (ambiente) { const cfg = JSON.parse(localStorage.getItem('repulgue_cfg') || '{}'); ambiente.g.gain.value = (cfg.musica ?? 0.5) * 0.06; } } catch (e) {}
  toast('Volvió la luz.', 2600); updateTray();
}
// la vela que vende Zahir: arriba de la vitrina; con ella se leen los cartelitos y la vitrina funciona como siempre
const velaObj = new THREE.Group(); velaObj.visible = false; scene.add(velaObj);
{ const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 6), M({ color: '#e8dcc0' })); c.position.y = 0.06; velaObj.add(c);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); fl.scale.y = 1.8; fl.position.y = 0.14; velaObj.add(fl);
  const l = new THREE.PointLight('#ffb060', 0, 3.2, 1.6); l.position.y = 0.2; l.userData.n5 = true; velaObj.add(l); velaObj.userData.luz = l;
  velaObj.position.set(-1.25, 1.43, 0.75); if (MOSTRADOR_NUEVO) velaObj.position.set(VIT.x + (DISPO === 'espejo' ? 0.75 : -0.75), Y_TAPA + 0.62, VIT.z); }   // (provisional: vela hecha con geometría simple)
function prenderVela() { vela = true; velaObj.visible = true; velaObj.userData.luz.intensity = 2.6; etiquetasVit.forEach((m) => (m.visible = true)); updateTray(); }
// vitrina a oscuras: cuatro tarjetas con el dibujo del repulgue, sin nombre y en otro orden cada vez
function svgRepulgue(k) {
  const pts = [], n = 14; for (let i = 0; i <= n; i++) { const a = Math.PI + Math.PI * i / n; pts.push([30 + Math.cos(a) * 26, 30 + Math.sin(a) * 20]); }
  const cuerpo = `<path d="M4 30 ${pts.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')} Z" fill="#c8955a" stroke="#4a2a14" stroke-width="1.5"/>`;
  let borde = '';
  const en = (i, r) => { const a = Math.PI + Math.PI * i; return [30 + Math.cos(a) * 26 * r, 30 + Math.sin(a) * 20 * r]; };
  if (k === 'carne') for (let i = 1; i < 12; i++) { const [x0, y0] = en(i / 12, 0.78), [x1, y1] = en(i / 12 + 0.05, 1.0); borde += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#4a2a14" stroke-width="2"/>`; }
  if (k === 'jyq') for (let i = 1; i < 8; i++) { const [x0, y0] = en(i / 8, 0.8), [x1, y1] = en(i / 8, 1.0); borde += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#4a2a14" stroke-width="1.2"/><line x1="${x0 + 2}" y1="${y0}" x2="${x1 + 2}" y2="${y1}" stroke="#4a2a14" stroke-width="1.2"/>`; }
  if (k === 'cebolla') [0.25, 0.5, 0.75].forEach((t) => { const [x, y] = en(t, 1.0), [xa, ya] = en(t - 0.04, 0.96), [xb, yb] = en(t + 0.04, 0.96), [xp, yp] = en(t, 1.22); borde += `<path d="M${xa} ${ya} L${xp} ${yp} L${xb} ${yb}" fill="#c8955a" stroke="#4a2a14" stroke-width="1.5"/>`; });
  if (k === 'verdura') { const arc = Array.from({ length: 15 }, (_, i) => en(i / 14, 0.86)); borde += `<path d="M${arc.map((p) => p.join(' ')).join(' L')}" fill="none" stroke="#4a2a14" stroke-width="1.2"/>`; }
  return `<svg viewBox="0 0 60 36" width="78" height="47">${cuerpo}${borde}</svg>`;
}
function openVitrinaOscura() {
  const ks = Object.keys(SABORES).sort(() => Math.random() - 0.5);
  openPanel('A oscuras — reconocé el repulgue', `<div class="grid">${ks.map((k) => `<div class="card" data-k="${k}">${svgRepulgue(k)}</div>`).join('')}</div><p class="tip">Sin luz no se leen los cartelitos. La clave de los repulgues está en el cuaderno.</p>`, 'vitrinaOscura');
  $('pbody').querySelectorAll('.card').forEach((c) => c.onclick = (e) => { e.stopPropagation(); const k = c.dataset.k;
    if (!S.vitrina[k]) return toast('No queda de esa');
    S.vitrina[k]--; addTray(k); drawVitrina(); toast('+1 empanada a la bandeja'); closePanel(); });
}
// la figura en la vereda: una silueta que parece una cierva con pollera; camina, se frena y sigue. Nunca se da vuelta.
let figura = null;
const negroMat = new THREE.MeshStandardMaterial({ color: '#3a3d4a', roughness: 1, metalness: 0 });   // casi negra: solo se le ven los bordes con la luz de atrás
const luzFigura = new THREE.PointLight('#8090c0', 0, 3.5, 1.4); luzFigura.userData.n5 = true; scene.add(luzFigura);   // un resplandor frío detrás (provisional)
function eventoFigura() {
  figuraActiva = true; const F = DATOS.figura;
  const inst = byId['cierva-ia'].build(); inst.group.position.set(11, 0, -1.7); inst.group.rotation.y = -Math.PI / 2; scene.add(inst.group);
  figura = { inst, t: 0, fase: 'viene', elegido: false };
  toast(view === 'ventana' ? 'Pasos en la vereda…' : 'Se escuchan pasos en la vereda…', 2600);
  const elegir = (llamo) => { if (!figura || figura.elegido) return; figura.elegido = true; $('talk').style.display = 'none';
    decisiones.llamoFigura = llamo; anotar(llamo ? F.notaLlamo : F.notaCallo); if (llamo) { figura.extra = 1.2; toast('«¿Sos vos?»', 2000); } };
  figura.elegir = elegir;
  setTimeout(() => { if (figura) decir('…', F.aviso, [[F.llamar, () => elegir(true)], [F.callar, () => elegir(false)]]); }, 5200);
}
function moverFigura(dt) {
  const f = figura, g = f.inst.group; f.t += dt;
  g.traverse((o) => { if (o.isMesh && !o.userData.negro) { o.material = negroMat; o.userData.negro = true; } });   // silueta: a oscuras no se le ve nada más
  luzFigura.position.set(g.position.x, 1.9, g.position.z - 1.1); luzFigura.intensity = 4;
  if (f.fase === 'viene') { f.inst.setMode?.('walk'); g.position.x -= dt * 0.8; if (g.position.x <= 0.4) { f.fase = 'quieta'; f.t = 0; f.inst.setMode?.('idle'); g.rotation.y = Math.PI; } }   // se frena de espaldas al local
  else if (f.fase === 'quieta') { if (f.t > 3.2 + (f.extra || 0)) { f.fase = 'se_va'; g.rotation.y = -Math.PI / 2; } }
  else { f.inst.setMode?.('walk'); g.position.x -= dt * 0.9;
    if (g.position.x < -12) { scene.remove(g); luzFigura.intensity = 0; if (!f.elegido) { f.elegir(false); } figura = null; figuraActiva = false; if (!cliente && !locked) setTimeout(() => { if (!cliente) nuevoCliente(); }, 6000); } }
  f.inst.update?.(clock.getElapsedTime());
}
// la linterna de Benítez: un haz que entra por la ventanilla mientras él está
const linterna = new THREE.SpotLight('#e8f0ff', 0, 6, 0.35, 0.5, 1.2); linterna.userData.n5 = true; linterna.position.set(0.3, 1.75, -0.7); scene.add(linterna, linterna.target);
function moverLinterna(t) {
  const on = apagon && cliente && cliente.d.evento === 'linterna' && ['ventana', 'paga'].includes(cliente.estado);
  linterna.intensity = on ? 7 : 0; if (on) linterna.target.position.set(Math.sin(t * 0.7) * 1.2, 1.2, 2.5);
}
function despuesDeCliente(cl) {   // la luz se corta y vuelve según quién se fue
  if (!DATOS || NOCHE !== 5) return;
  if (cl.clave === DATOS.apagonDespues) cortarLuz();
  if (cl.clave === DATOS.luzVuelveDespues) volverLuz();
  if (cl.evento === 'figuraDespues') setTimeout(eventoFigura, 2500);
}
function eventoVela() {   // Zahir: vender la vela; si la foto quedó sin llevar en la noche 3, ofrecerla
  const d = cliente.d, c = cliente; c.oyo = true;
  const pedir = () => decir(d.nombre, d.pide, [], () => pasarAlPedido());
  const foto3 = () => { if (!d.fotoVieja || foto === 'tiene') return pedir();
    decir(d.nombre, d.fotoVieja, [['Me la llevo', () => { foto = 'tiene'; c.trato = true; decisiones.recuperoFotoN5 = true; anotar('Zahir todavía tenía la foto vieja. Esta vez me la quedé, a cambio de su pedido.'); anotar('FOTO VIEJA: ella, con otras personas frente a un portón. No reconozco a nadie más. Un cartel roto dice «…ATORIO».'); toast('Guardás la foto en el delantal.', 2200); pedir(); }],
      ['No', () => { decisiones.recuperoFotoN5 = false; pedir(); }]]); };
  decir(d.nombre, d.hola, [[d.precioVela ? `Comprar la vela (${fmt(d.precioVela)})` : 'Aceptar la vela', () => {
      if (S.hoy + S.ahorros < d.precioVela) { toast('No te alcanza la plata'); decisiones.velaN5 = false; return decir(d.nombre, 'Sin plata no hay luz. Así es el negocio.', [], foto3); }
      const deHoy = Math.min(S.hoy, d.precioVela); S.hoy -= deHoy; S.ahorros -= d.precioVela - deHoy; S.compras += d.precioVela; updateMoney();
      decisiones.velaN5 = true; prenderVela(); decir(d.nombre, d.ofertaVela, [], foto3); }],
    ['No, gracias', () => { decisiones.velaN5 = false; decir(d.nombre, 'Como quieras. A oscuras se ve mejor lo que pasa afuera.', [], foto3); }]]);
}

// ---------- PRUEBA (rama prueba-fachada-tripo): modelos de Tripo optimizados ----------
// Fachada de El Repulgue, valija de Zahir, radio vieja y botella retornable. Todo es visual: no cambia pedidos, cocina ni noches.
// Los originales de Tripo quedan fuera del juego (carpeta de la prueba); acá van las copias livianas (models/props/*.glb.js).
const ESC_FACHADA = 6.84;   // escala que hace coincidir la ventana de la fachada con la ventanilla real (3,44 m de ancho)
const fachadaNueva = prop(scene, 'fachada_repulgue', { x: -0.366, y: -0.318, z: -0.867, s: ESC_FACHADA,   // prop() centra el modelo: así el frente de la fachada queda en z -0.20, pegado a la pared
   ry: Math.PI, onload: (m) => {
  m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; }
    o.material = M({ map: mp, vertexColors: true }); o.castShadow = false; o.receiveShadow = true; } });   // material PS1 del local; la "foto de frente" pixelada
  fachadaVieja.forEach((o) => (o.visible = false));   // el frente viejo hecho con código queda oculto (se puede volver a mostrar)
} });
// valija de Zahir: aparece en el mostrador de afuera, a su lado, mientras él está en la ventanilla (todas las noches en que viene)
const valija = prop(scene, 'valija_zahir', { x: 0.72, y: 1.19, z: -0.5, l: 0.5, ry: Math.PI + 0.15, onload: (m) => m.traverse((o) => { if (o.isMesh) o.material = M({ vertexColors: true }); }) });
valija.visible = false;
const esZahir = () => cliente && cliente.d.nombre === 'Zahir' && ['ventana', 'paga'].includes(cliente.estado);
// radio vieja: arriba de la heladera de la cocina, apagada (solo ambientación: no suena ni dice nada)
prop(scene, 'radio_vieja', { x: HELX - 0.25, y: 2.2, z: 5.62, l: 0.3, ry: Math.PI, onload: (m) => m.traverse((o) => { if (o.isMesh) { const mp = o.material.map; if (mp) { mp.magFilter = THREE.NearestFilter; mp.minFilter = THREE.NearestFilter; } o.material = M({ map: mp, vertexColors: true }); } }) });
// botella retornable: una sola geometría para todas las botellas; cada bebida tiene su material (vidrio teñido)
prop(scene, 'botella_retornable', { y: -50, s: 1, onload: (m) => {   // se carga escondida, solo para sacarle la geometría
  m.traverse((o) => { if (o.isMesh && !botellaGeo) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld.clone().premultiply(new THREE.Matrix4().makeTranslation(0, 50, 0)));
    g.computeBoundingBox(); const b = g.boundingBox, k = 0.3 / (b.max.y - b.min.y); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.deleteAttribute('color'); botellaGeo = g; } });
  m.visible = false; drawLatas(); drawPlato();
} });
const botella = (k) => new THREE.Mesh(botellaGeo, MAT_BOTELLA[k]);

// persiana de la ventanilla (al final del turno se baja)
const persiana = box(3.4, 1.4, 0.05, texMat(TEX.chapa(), 2, 1, { metalness: 0.3, roughness: 0.6 }), 0, 3.4, -0.17);
let cierreT0 = null;
function finDelTurno() {
  if (cierreT0 === null) {   // primero: bajar la persiana, apagar y volver al hotel
    goView('ventana'); $('ticket').style.display = 'none'; $('tray').style.display = 'none'; $('talk').style.display = 'none';
    toast('Fin del turno: bajás la persiana…', 2600); cierreT0 = clock.getElapsedTime();
    if (DATOS?.balanceAntes) { setTimeout(() => finDelTurno(), 3000); return; }   // noche 4: primero el balance
    if (DATOS) {   // noches 2+: los textos del cierre van de a uno; las notas se anotan con el último
      const ls = typeof DATOS.cierre === 'function' ? DATOS.cierre(foto, documento) : DATOS.cierre, ns = typeof DATOS.notasCierre === 'function' ? DATOS.notasCierre(foto, documento) : [DATOS.notaCierre];
      ls.forEach((l, k) => setTimeout(() => { $('negro').style.display = 'flex'; $('negro').textContent = l; if (k === ls.length - 1) ns.forEach(anotar); }, 3200 + k * 5200));
      setTimeout(() => { $('negro').style.display = 'none'; finDelTurno(); }, 3200 + ls.length * 5200 + 300);
      return;
    } else {
      setTimeout(() => { $('negro').style.display = 'flex'; $('negro').textContent = 'Sergio, mientras cerraba: "El chico de antes también preguntaba por una cierva. Una noche dejó el delantal y no volvió." Después se rió, como si fuera un chiste.'; anotar('Sergio: el empleado anterior también preguntaba por una cierva. No se fue del país.'); }, 3200);
      setTimeout(() => { $('negro').textContent = 'Bajé la persiana, apagué las luces y volví caminando al hotel.'; }, 9200);
    }
    setTimeout(() => { $('negro').style.display = 'none'; finDelTurno(); }, 12500);
    return;
  }
  const total = S.hoy - ALQUILER - HOTEL;
  S.ahorros += total; updateMoney();
  const bien = S.ahorros >= 0;
  // el balance muestra cada concepto por separado; la cuenta de la plata no cambia (las compras ya se descontaron al hacerlas)
  const neto = S.ventas - S.compras - ALQUILER - HOTEL, nM = manchas.children.length, menos = (n) => (n ? fmt(-n) : fmt(0));
  openPanel('Fin del turno', `<p>Ventas de la noche: <b>${fmt(S.ventas)}</b></p><p>Compras de mercadería: <b>${menos(S.compras)}</b></p><p>Alquiler del local: <b>${menos(ALQUILER)}</b></p><p>Hotel (cuarto 12): <b>${menos(HOTEL)}</b></p><p>Resultado de la noche: <b>${fmt(neto)}</b></p><p>Ahorros: <b>${fmt(S.ahorros)}</b></p>${nM ? `<p class="tip">Sergio: "Dejaste ${nM} ${nM === 1 ? 'mancha' : 'manchas'} en el piso. Mañana limpiás antes de irte."</p>` : ''}
    <p class="tip">${bien ? (DATOS ? DATOS.fin : 'Sobreviviste a la primera noche. El hambre… empieza mañana.') : 'No te alcanzó para el alquiler. Vas a tener que repetir la noche.'}</p>
    <button id="otra">${bien ? (NOCHE < 5 ? `Empezar la noche ${NOCHE + 1}` : `Noche ${NOCHE + 1} (próximamente)`) : 'Repetir la noche'}</button>`, 'fin');
  const guardar = () => { try {   // lo que pasa a la noche siguiente: la plata, qué se escuchó de cada línea, los objetos, las decisiones y el cuaderno
    localStorage.setItem('repulgue_tras_n' + NOCHE, JSON.stringify({ ahorros: S.ahorros, estado: ESTADO, objetos: { foto, documento }, decisiones, cuaderno: [...previas, ...pistas.map((t) => ({ n: NOCHE, t }))] }));
  } catch (e) {} };
  const siguiente = () => { if (bien && NOCHE < 5) location.href = `local.html?noche=${NOCHE + 1}`; else location.reload(); };
  if (bien && DATOS?.balanceAntes) {   // noche 4: después del balance, el cierre narrativo (y se guarda al final, con sus notas)
    $('otra').textContent = 'Seguir';
    $('otra').onclick = () => { closePanel();
      const ls = DATOS.cierre(foto, documento, decisiones), ns = DATOS.notasCierre(foto, documento, decisiones);
      $('negro').style.display = 'flex';
      ls.forEach((l, k) => setTimeout(() => { $('negro').textContent = l; if (k === ls.length - 1) ns.forEach(anotar); }, k * 5200));
      setTimeout(() => { $('negro').style.display = 'none'; guardar();
        openPanel(`Fin de la noche ${NOCHE}`, `<p class="tip">${DATOS.fin}</p><button id="otra">${NOCHE < 5 ? `Empezar la noche ${NOCHE + 1}` : 'Continuará (los finales todavía no están)'}</button>`, 'fin'); $('otra').onclick = siguiente; }, ls.length * 5200 + 300); };
    return;
  }
  if (bien) guardar();
  $('otra').onclick = siguiente;
}

// ================== diálogo y tutorial de Sergio ==================
let onNext = null, locked = true;
let talkTimer = null;
// lo largo se dice en partes cortas: cada toque, una intervención
function trozos(text, max = 78) {
  if (text.length <= max) return [text];
  const fr = text.match(/[^.!?…]+[.!?…]+["»”]?\s*|[^.!?…]+$/g) || [text], out = [];
  for (const f of fr) { const t = f.trim(); if (out.length && (out[out.length - 1] + ' ' + t).length <= max) out[out.length - 1] += ' ' + t; else out.push(t); }
  return out;
}
function decir(who, text, opts = [], next = null, ms = 0) {   // ms: se borra sola (la charla es en el momento)
  const pt = trozos(text);
  if (pt.length > 1) return decir(who, pt[0], [], () => decir(who, pt.slice(1).join(' '), opts, next, ms));
  if (UI11 && !ms && !next && !opts.length) ms = 4500;   /* el cliente habla y se va solo */
  clearTimeout(talkTimer); if (ms) talkTimer = setTimeout(() => { if (!onNext) cerrarTalk(); }, ms);
  if ($('ticket').style.display === 'block' && cliente) { $('ticket').style.display = 'none'; cliente.ticketPend = true; }
  $('talk').style.display = 'block'; if (UI11) $('talk').classList.toggle('alto', $('sergio').style.display === 'block'); $('who').textContent = who; $('line').textContent = text;
  $('opts').innerHTML = ''; opts.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = (e) => { e.stopPropagation(); fn(); }; $('opts').appendChild(b); });
  onNext = next; $('next').style.display = next ? '' : 'none';
  if (cliente && cliente.estado === 'ventana') cliente.inst.setMode?.(who === cliente.d.nombre ? 'talk' : (CLI1 ? modoPac() : 'idle'));
}
function cerrarTalk() { $('talk').style.display = 'none'; if (CLI1 && cliente && cliente.estado === 'ventana') cliente.inst.setMode?.(modoPac()); if (cliente && cliente.ticketPend && cliente.preguntado) mostrarTicket(); }
$('talk').onclick = () => { if (onNext) { const f = onNext; onNext = null; f(); } else if (!$('opts').children.length) cerrarTalk(); };

const listeners = [];
function emit(ev) { for (const l of [...listeners]) if (l.ev === ev || (l.ev.endsWith('*') && ev.startsWith(l.ev.slice(0, -1)))) { listeners.splice(listeners.indexOf(l), 1); l.fn(ev); } }
const esperar = (ev) => new Promise((res) => listeners.push({ ev, fn: res }));
// Sergio habla en su propio cuadro (arriba). Lo leés, tocás y se va.
// Si te equivocás varias veces, vuelve a aparecer con una pista corta.
let sNext = null, esperando = null, intentos = 0;
$('sergio').onclick = (e) => {
  e.stopPropagation();
  if (sNext) { const f = sNext; sNext = null; f(); return; }
  $('sergio').style.display = 'none';            // ya lo leíste: se va y te deja hacer
};
document.addEventListener('click', (e) => {     // cuento los toques que no dieron en lo que pide Sergio
  if (!esperando || $('sergio').style.display !== 'none') return;
  if (!e.target.closest('button, .card')) return;
  setTimeout(() => {
    if (!esperando) return;
    if (++intentos >= 4) { intentos = 0; mostrarSergio('Pista', esperando.pista, true); }
  }, 60);
}, true);
function mostrarSergio(who, text, pista = false) {
  if (UI11 && $('talk').style.display === 'block' && !$('opts').children.length) { $('talk').style.display = 'none'; clearTimeout(talkTimer); }   /* Sergio no se superpone con el cliente */
  $('sergio').style.display = 'block'; $('sergio').classList.toggle('pista', pista);
  $('sergio').querySelector('.who').textContent = pista ? 'PISTA' : 'SERGIO';
  $('sline').textContent = text;
}
async function jefe(text, { vista = 'jefe', hl = null, until = null, pista = null, cond = null } = {}) {
  if (vista && view !== vista) goView(vista);
  highlight = hl; refreshHot();
  const pt = trozos(text);
  for (const p of pt.slice(0, -1)) { mostrarSergio('Sergio', p); $('snext').textContent = '▼'; sergio.setMode?.('talk'); await new Promise((res) => (sNext = res)); }
  text = pt[pt.length - 1];
  mostrarSergio('Sergio', text);
  $('snext').textContent = until ? '▼ tocá para cerrar' : '▼';
  if (until) setTimeout(() => { if (esperando && $('sline').textContent === text && !$('sergio').classList.contains('pista')) $('sergio').style.display = 'none'; }, 7000);   // se muestra una vez y se va solo
  sergio.setMode?.('talk');
  if (until) {
    esperando = { pista: pista || text }; intentos = 0;
    do { await esperar(until); } while (cond && !cond());
    esperando = null;
  } else await new Promise((res) => (sNext = res));
  sergio.setMode?.('idle');
  $('sergio').style.display = 'none';
  highlight = null; refreshHot();
}

async function inicioNoche() {   // noches 2 en adelante: pantalla negra, Sergio saluda y arranca el turno
  locked = true; $('negro').style.display = 'flex'; $('negro').textContent = DATOS.entrada[0];
  await new Promise((r) => setTimeout(r, 1800)); $('negro').textContent = DATOS.entrada[1];
  await new Promise((r) => setTimeout(r, 3200)); $('negro').style.display = 'none';
  await new Promise((r) => setTimeout(r, 1800));
  goView('jefe'); await new Promise((r) => setTimeout(r, 1200));
  for (const t of DATOS.sergio) await jefe(t, { vista: 'jefe' });
  if (DATOS.notaInicio) anotar(DATOS.notaInicio);
  $('plata').style.display = 'block';
  locked = false; sinQuemar = false; highlight = null; goView('ventana');
  setTimeout(() => { if (!cliente) nuevoCliente(); }, 20000);   // un rato para cocinar antes del primero
}
async function volverAlMostrador() {   // llegó el primer cliente mientras explorabas: Sergio te llama y marca el camino
  const enVentana = () => view === 'ventana' && !panelOpen && !est;
  if (enVentana()) return;
  toast('¡Hay un cliente!', 2500);
  mostrarSergio('Sergio', '¡Hay un cliente! Volvé al mostrador a atenderlo.'); $('snext').textContent = '▼ tocá para cerrar'; sergio.setMode?.('talk');
  while (!enVentana()) {
    highlight = view === 'lateral' ? 'toKitchen' : view === 'cocina' ? 'toWindow' : null; refreshHot();
    await esperar('view:*');
  }
  sergio.setMode?.('idle'); $('sergio').style.display = 'none'; highlight = null; refreshHot();
}
async function tutorial() {
  locked = true;
  await new Promise((r) => setTimeout(r, 2600));   // zoom desde la vereda al local vacío
  goView('jefe');
  await new Promise((r) => setTimeout(r, 1800));
  await jefe('¡Llegaste! Bienvenido a la Casa de Empanadas. Yo soy Sergio, el dueño.');
  await jefe('Vos atendés por la ventanilla. Abajo está la vitrina… vacía. Todo lo que vendas lo vas a cocinar vos. Hoy te enseño.', { vista: 'ventana' });
  if (EXPLORAR_LIBRE) {
    await jefe('Todavía no vino nadie. Recorré el local tranquilo: la cocina está atrás tuyo. Cuando llegue alguien te aviso.', { vista: 'ventana' });
    locked = false; highlight = null; refreshHot();
    await new Promise((r) => setTimeout(r, EXPLORA_SEG * 1000));
    esperaJugador = true; nuevoCliente();
    await volverAlMostrador();
    locked = true;
    await jefe('Cuando llega un cliente, primero charlás: tocá el diálogo para seguir. Al final te queda una tarjeta con el pedido.', { vista: 'ventana' });
    esperaJugador = false;
    if (cliente && cliente.estado === 'llega' && cliente.inst.group.position.x <= 0) clienteEnVentana();
  } else {
  await jefe('Cuando llega un cliente, primero charlás: tocá el diálogo para seguir. Al final te queda una tarjeta con el pedido.', { vista: 'ventana' });
  nuevoCliente();
  }
  await esperar('pedido');                                                     // mientras el cliente habla, Sergio no aparece
  await jefe('No tenemos nada hecho. Pedile que espere: las vas a hacer vos.', { vista: null, until: 'esperar', pista: 'Tocá "Que espere" en la tarjeta del pedido.' });
  await jefe('La cocina está atrás tuyo: date vuelta con la flecha de la derecha.', { vista: null, hl: 'toKitchen', until: 'view:cocina', pista: 'Tocá la flecha › de la derecha.' });
  await jefe('Para la de cebolla falta relleno. Abrí la heladera.', { vista: null, hl: 'freezer', until: 'open:freezer', pista: 'Tocá el botón "Heladera".' });
  await jefe('Tocá la bolsita de cebolla (la amarilla clarita): queda guardada para la mesada.', { vista: null, until: 'bolsa:cebolla', pista: 'Tocá la bolsita del medio, la de cebolla.' });
  await jefe('Ahora volvé y andá a la mesada.', { vista: null, hl: 'mesada', until: 'open:mesada', pista: 'Tocá la flecha ← y después "Mesada".' });
  await jefe('Agarrá una tapa de la pila y llevala a la tabla…', { vista: null, until: 'tapa', pista: 'Tocá (o arrastrá) la pila de tapas de la izquierda.' });
  await jefe('…ponele relleno de cebolla, que lo agarrás de abajo…', { vista: null, until: 'relleno:cebolla', pista: 'Arrastrá el relleno de cebolla (el amarillo clarito de abajo) hasta la tapa.' });
  await jefe('…y hacé el repulgue: pasá el dedo en zigzag por el borde.', { vista: null, until: 'armada', pista: 'Arrastrá el dedo cruzando la línea del borde, arriba y abajo, de punta a punta.' });
  await jefe('Va a la bandeja de metal. Cada bandeja es de UN sabor, hasta 5. Hacé una más de cebolla, que Erica siempre pide.', { vista: null, until: 'armada', pista: 'Tapa → relleno de cebolla → zigzag por el borde.' });
  await jefe('Ahora meté la bandeja al horno. Mirá la barrita de arriba: sacala cuando esté en verde; en rojo se queman.', { vista: null, hl: 'horno', until: 'horno:meter', pista: 'Tocá la flecha ←, después "Horno", y arrastrá (o tocá) la bandeja de abajo.' });
  closePanel();
  await jefe('Mientras se cocina, en la heladera hay empanadas congeladas para otra bandeja. Sacá una de jamón y queso.', { vista: null, hl: 'freezer', until: 'freezer:jyq', pista: 'Volvé, abrí la Heladera y tocá una caja congelada de arriba (la de borde dorado: jamón y queso).' });
  await jefe('Otra más, así llenamos la vitrina.', { vista: null, until: 'freezer:jyq', pista: 'Tocá otra caja de jamón y queso.' });
  closePanel();
  await jefe('Las congeladas se recalientan más rápido. Meté esa bandeja en la otra rejilla.', { vista: null, hl: 'horno', until: 'horno:meter', pista: 'Volvé, tocá "Horno" y arrastrá (o tocá) la bandeja de abajo.' });
  closePanel();
  if (!UI13) { await jefe('El cliente también pidió una cola: sacala de la heladera de bebidas.', { vista: null, hl: 'heladera', until: 'tray:cola', pista: 'Tocá "Bebidas" y después "Cola".' });
  closePanel(); }
  // las dos bandejas (cebolla y jamón y queso) salen antes de terminar el tutorial: si no, la de congeladas se quemaba apenas se apagaba la protección del horno
  if (!S.vitrina.cebolla || S.horno.length) await jefe('Fijate el horno: sacá las que estén doradas. Van directo a la vitrina.', { vista: null, hl: 'horno', until: 'horno:sacar', pista: 'Andá al Horno y tocá cada bandeja para sacarla: la de cebolla y la de jamón y queso.', cond: () => S.vitrina.cebolla >= 2 && !S.horno.length });
  closePanel();
  if (UI13) {
    await jefe('Ahora a la ventanilla. Las gaseosas y la compu están en un costado: de la ventanilla, la flecha de la izquierda.', { vista: null, hl: 'toWindow', until: 'view:ventana', pista: 'Tocá la flecha ‹ de la izquierda.' });
    await jefe('Tocá otra vez la flecha ‹ de la izquierda para ir al costado.', { vista: null, hl: 'toWindow', until: 'view:lateral', pista: 'Tocá la flecha ‹.' });
    await jefe('El cliente también pidió una cola: sacala de la heladera de gaseosas. Más tarde, en la compu, pedís mercadería.', { vista: null, hl: 'heladera', until: 'tray:cola', pista: 'Tocá "Bebidas" y después "Cola".' });
    closePanel();
    await jefe('Volvé a la ventanilla con la flecha › de la derecha.', { vista: null, hl: 'toKitchen', until: 'view:ventana', pista: 'Tocá la flecha ›.' });
  } else
  await jefe('Ahora date vuelta a la ventanilla.', { vista: null, hl: 'toWindow', until: 'view:ventana', pista: 'Tocá la flecha ‹ de la izquierda.' });
  await jefe(mostradorB ? 'Poné las dos de cebolla en una bolsa de abajo y llevala al centro del mostrador.' : 'Poné las dos de cebolla en la bandeja del mostrador y tocá "Entregar".', { vista: null, hl: 'vitrina', until: 'entregar', pista: mostradorB ? 'Tocá una de cebolla y después una bolsa de abajo (o arrastrala). Repetí y llevá la bolsa al centro.' : 'Tocá dos veces las empanadas de cebolla de la vitrina y después "Entregar" arriba a la izquierda.' });
  await jefe('Ahora cobrale: tocá la plata y va a la caja.', { vista: null, until: 'cobrar', pista: 'Tocá el botón verde con la plata.' });
  await jefe('¡Muy bien! Al final de la noche se paga el alquiler del local y tu pieza del hotel con lo que hiciste. Si no te alcanza… repetís la noche.', { vista: 'jefe' });
  await jefe('Entre cliente y cliente vas a tener un rato: aprovechá para hornear y limpiar las manchas del piso (tocalas). En la compu del costado izquierdo pedís mercadería. Te dejo solo. Suerte.', { vista: 'jefe' });
  $('plata').style.display = 'block';
  locked = false; sinQuemar = false; highlight = null; goView('ventana');
  setTimeout(() => { if (!cliente) nuevoCliente(); }, 2500);
}

// ================== loop ==================
const clock = new THREE.Clock();
let last = 0, hornoSig = '';
const tmp = new THREE.Vector3();
px.renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime(), dt = Math.min(0.1, t - last); last = t;
  // cámara
  const V = VIEWS[view];
  const vv = V.vel ?? 3, td = dirDe(V);
  camPos.lerp(V.pos, Math.min(1, dt * vv));
  let dy = td.yaw - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  camYaw += dy * Math.min(1, dt * vv * 1.15); camPitch += (td.pitch - camPitch) * Math.min(1, dt * vv * 1.15);
  camera.position.copy(camPos); camera.position.y += Math.sin(t * 0.8) * 0.01;
  { const f = V.fov ?? 48; if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * Math.min(1, dt * vv); camera.updateProjectionMatrix(); } }
  camera.lookAt(camera.position.x + Math.sin(camYaw) * Math.cos(camPitch), camera.position.y + Math.sin(camPitch), camera.position.z + Math.cos(camYaw) * Math.cos(camPitch));
  // horno
  for (const h of S.horno) h.t += dt;
  if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) { const avisa = S.horno.some((h) => estadoH(h) === 'lista' && h.t - h.ok < 0.3); if (avisa) toast('¡Bandeja lista en el horno!', 2200); }
  helAbierta += (helObjetivo - helAbierta) * Math.min(1, dt * 5);
  if (heladera.userData.puertas) heladera.userData.puertas.forEach((p) => { if (p) p.quaternion.setFromAxisAngle(EJE_Y, p.userData.lado * 1.75 * helAbierta).multiply(p.userData.q0); });
  helItems.visible = helAbierta > 0.3;
  const pa = puertaHorno.userData.abrir ? 1 : 0; puertasH.forEach((d) => { d.rotation.x += (-1.5 * pa - d.rotation.x) * Math.min(1, dt * 5); });
  hornoLuz.intensity = S.horno.length ? 2.5 : 0.7;   // el horno siempre tiene un resplandor (piloto); más fuerte cuando cocina
  if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) drawRejillas();
  if (est === 'hornoV') {
    const sig = S.horno.map(estadoH).join('') + S.placa.n;
    if (sig !== hornoSig) { hornoSig = sig; dibujarEstacion(); }
    document.querySelectorAll('#estacion [data-h] .aguja').forEach((el) => { const h = S.horno[+el.closest('[data-h]').dataset.h]; if (h) el.setAttribute('transform', `rotate(${agujaT(h) / (h.quema + 6) * 360} 50 50)`); });
  }
  if (false) {
    // solo se redibuja si una empanada cambió de estado (si no, el toque se pierde en el celu)
    const sig = S.horno.map(estadoH).join('') + S.placa.n;
    if (sig !== hornoSig) { hornoSig = sig; openHorno(); }
    document.querySelectorAll('#pbody [data-h] .aguja').forEach((el) => { const h = S.horno[+el.closest('[data-h]').dataset.h]; if (h) el.setAttribute('transform', `rotate(${agujaT(h) / (h.quema + 6) * 360} 50 50)`); });
  }
  // hora del turno (1 minuto de juego cada 2 segundos)
  $('empN').textContent = Object.values(S.vitrina).reduce((a, b) => a + b, 0);
  S.minutos += dt / 2; $('clock').textContent = `${Math.floor(S.minutos / 60) % 24}:${String(Math.floor(S.minutos % 60)).padStart(2, '0')}`;
  // cliente
  if (cliente) {
    const g = cliente.inst.group;
    if (cliente.estado === 'llega') {
      cliente.inst.setMode?.('walk'); g.position.x -= dt * 1.4; g.position.y = (cliente.inst.setMode ? 0 : Math.abs(Math.sin(t * 8)) * 0.05);
      if (g.position.x <= 0) { g.position.x = 0; g.position.y = 0; cliente.inst.setMode?.('idle'); if (!(EXPLORAR_LIBRE && esperaJugador)) clienteEnVentana(); }
    } else if (cliente.estado === 'se_va') {
      cliente.inst.setMode?.('walk'); g.position.x -= dt * 1.6;
      if (g.position.x < -11) { scene.remove(g); const fue = cliente.d; cliente = null; despuesDeCliente(fue); ensuciar(1 + (Math.random() < 0.4 ? 1 : 0)); if (!locked) setTimeout(() => { if (!cliente) nuevoCliente(); }, 16000 + Math.random() * 10000); }   // tiempo libre: cocinar o limpiar
    } else if (cliente.estado === 'ventana' && cliente.paciencia !== Infinity && !patrulla) {   // la paciencia corre desde que llega a la ventanilla (antes, recién después de escuchar el pedido)
      cliente.paciencia -= dt; if (CLI1) { avisoPaciencia(); emote(); }
      $('pac').style.width = Math.max(0, Math.min(100, cliente.paciencia / cliente.pacMax * 100)) + '%';   // sobre la paciencia real de cada cliente (antes, siempre sobre 80 s)
      if (cliente.paciencia <= 0) { if (CLI1) emoteEl.style.display = 'none'; $('ticket').style.display = 'none'; decir(cliente.d.nombre, '¡Me cansé de esperar! Me voy.', [], null, 3000); irse(false); }
    }
    cliente?.inst.update?.(t);
  }
  sergio.update?.(t);
  if (patrulla && patAuto) moverPatrulla(t, dt);
  if (NOCHE === 4) revisarRuido(dt);
  if (NOCHE === 5) { if (figura) moverFigura(dt); moverLinterna(t); }
  valija.visible = !!esZahir();   // prueba fachada-tripo: la valija acompaña a Zahir
  for (let i = vuelos.length - 1; i >= 0; i--) { const f = vuelos[i]; f.t += dt * 2.4; const k = Math.min(1, f.t); f.e.position.lerpVectors(f.a, f.b, k); f.e.position.y += Math.sin(k * Math.PI) * 0.35; if (k >= 1) { scene.remove(f.e); vuelos.splice(i, 1); } }
  if (highlight === 'vitrina') vEdges.material.color.setHSL(0.12, 0.9, 0.55 + Math.sin(t * 6) * 0.2);
  if (mostradorB) { mostradorB.update(dt); ctrlB?.update(); }
  // puntos tocables pegados a los objetos
  for (const [id, h] of Object.entries(HOTS)) {
    if (hotEls[id].style.display === 'none') continue;
    tmp.copy(h.at).project(camera);
    const L = Math.round(Math.min(93, Math.max(7, (tmp.x + 1) / 2 * 100)) * 2) / 2 + '%', T = Math.round(Math.min(85, Math.max(18, (1 - tmp.y) / 2 * 100)) * 2) / 2 + '%';   // redondeado: los botones no tiemblan
    if (hotEls[id].style.left !== L) hotEls[id].style.left = L; if (hotEls[id].style.top !== T) hotEls[id].style.top = T;
  }
  if (Math.floor(t * 2) !== Math.floor((t - dt) * 2)) refreshHot();
  if (!apagon) farol.intensity = 5 + (Math.random() < 0.01 ? -4 : 0);
  if (cierreT0 !== null) { const k = Math.min(1, (t - cierreT0) / 2.2); persiana.position.y = 3.4 - (3.4 - 1.85) * k * k * (3 - 2 * k); }
  editorLocal?.tick();
  px.render(scene, camera);
});
updateMoney(); updateTray(); refreshHot(); drawPlato(); drawPlaca(); drawPila(); drawBowls(); drawHeladera();
$('hud').style.display = 'block'; $('plata').style.display = 'none';
$('hud').firstChild.textContent = 'NOCHE ' + NOCHE;
// CARGA1: la pantalla de carga tapa todo hasta que terminen de cargar los modelos y objetos (antes el juego arrancaba con la escena a medio armar)
const CARGA1 = true;   // rama prueba-carga (false = arranca de una, como antes)
// rama prueba-carga-repulgue: mientras carga, unas manos le hacen el repulgue a una empanada; cada décimo de la carga es un pliegue (false = la barra sola)
const CARGA_ESCENA = true;
// rama prueba-carga-video: atrás de la barra va el video de Belén editado (ui/carga_repulgue.mp4); si no carga, o con false, vuelve la escena 3D
const CARGA_VIDEO = false;   // carga 3D con el guante de lobo (el video sigue en prueba-carga-video)
{ const cg = document.getElementById('cargando');
  let escena = null;
  if (!CARGA_VIDEO) cg?.classList.remove('convideo');
  const vid = CARGA_VIDEO && cg?.classList.contains('convideo') ? window.cargaVideo : null;
  if (!vid) window.cargaVideo?.parar(), cg?.classList.remove('convideo');
  try { if (!vid && CARGA_ESCENA && cg) { cg.classList.add('escena3d'); escena = mostrarCarga(cg.querySelector('.escena'), { texturas: { madera: PSX.madera_oscura, azulejos: PSX.azulejos_sucios }, barra: document.getElementById('cargandoBarra') }); } }
  catch (e) { console.warn('pantalla de carga sin escena', e); cg?.classList.remove('escena3d'); escena = null; }
  const arrancar = () => { if (cg) { cg.style.transition = 'opacity .5s'; cg.style.opacity = 0; setTimeout(() => { escena?.parar(); vid?.parar(); cg.remove(); }, 600); } if (DATOS) inicioNoche(); else tutorial(); };
  if (CARGA1 && cg) esperarCarga((h, t) => { if (escena) escena.progreso(h, t); else { const b = document.getElementById('cargandoBarra'); if (b && t) b.style.width = Math.max(3, Math.round(h / t * 100)) + '%'; } })
    .then(() => escena ? escena.terminar() : vid ? vid.terminar() : null).then(() => requestAnimationFrame(() => requestAnimationFrame(arrancar)));
  else arrancar(); }
// modo editor (se prende en Opciones del menú): cada vista guarda sus propios ajustes
let editorLocal = null;
try { if (JSON.parse(localStorage.getItem('repulgue_cfg') || '{}').editor) {
  const base = { near: scene.fog.near, far: scene.fog.far, fc: scene.fog.color.getHex(), hi: hemiL.intensity, hc: hemiL.color.getHex(), ai: ambL.intensity };
  editorLocal = crearEditor({ THREE, scene, camera, stage: $('stage'), shots: VIEWS, getShot: () => view, hemi: hemiL, amb: ambL, clave: 'repulgue_editor_local_v1',
    resetAmbiente: () => { scene.fog.near = base.near; scene.fog.far = base.far; scene.fog.color.setHex(base.fc); hemiL.intensity = base.hi; hemiL.color.setHex(base.hc); ambL.intensity = base.ai; } });
} } catch (e) { console.warn('editor', e); }
window.debug = { S, emit, goView, estacion: (v) => estacion(v), cliente: () => nuevoCliente(), fin: () => finDelTurno(), donde(tipo, sabor) {   // para las pruebas: dónde está en pantalla un objeto de las estaciones
  let o = null; [helItems, mesa3d].forEach((g) => g.traverse((c) => { if (!o && c.userData.tipo === tipo && (!sabor || c.userData.sabor === sabor)) o = c; }));
  if (!o) return null; const p = o.getWorldPosition(new THREE.Vector3()).project(camera), r = px.renderer.domElement.getBoundingClientRect();
  return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
}, dondeEmpanada(k) {   // para las pruebas: dónde está en pantalla una empanada de la vitrina
  const e = vitrinaGroup.children.find((o) => o.userData.sabor === k); if (!e) return null;
  const p = e.getWorldPosition(new THREE.Vector3()).project(camera), r = px.renderer.domElement.getBoundingClientRect();
  return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height };
} };
