# gamejamplay

Juego de terror para la **2026 Jam** de itch.io (entrega hasta el 31/12/2026).

Un humano disfrazado de lobo trabaja de noche en una casa de empanadas, en un barrio donde todos son animales y los humanos están prohibidos. Busca a su esposa, una cierva, mientras el hambre crece.

- 3D low-poly estilo PS1, hecho para la web (HTML5 + [Three.js](https://threejs.org/)), se juega en PC y celular.
- Concepto completo: en el proyecto "Juego Jammm" (`concepto-juego.md`).

## Estructura

| Archivo | Qué hace |
|---|---|
| `personajes.html` | Visor de personajes: se abre en el navegador y deja girar a cada uno. |
| `src/ps1.js` | Efecto PS1: render en baja resolución y vértices que tiemblan. |
| `src/textures.js` | Texturas pixel art (por ahora generadas por código; se pueden reemplazar por PNG dibujados a mano). |
| `src/characters.js` | Modelos low-poly de los personajes y sus fichas. |

## Probarlo en la compu

Hace falta un servidor local (los módulos no cargan con doble clic):

```
npx serve .
```

y abrir `http://localhost:3000/personajes.html`.

## Uso de IA (para la página de itch.io)

- Código: asistido por IA (Claude).
- Arte: modelos y texturas dirigidos y editados a mano.
- Música y sonido: sin IA.

## Créditos de objetos 3D (packs gratis)

- **Sergio (oso Pomelo)** — esqueleto y animación de reposo: Rigged and animated with Marrow by bxzex (marrowrig.com) (`models/oso_pomelo_rig.glb`).
- **House** de Elbolilloduro — https://elbolilloduro.itch.io — cama, mesita de luz, velador, ropero, foco y caja de la pieza del hotel (`models/props/ho_*`).
- **PSX Forest Asset Collection** de StarkCrafts — https://starkcrafts.itch.io/psx-forest-asset-collection-by-starkcrafts — pinos de la ruta y de la portada (`models/props/pino*`). El autor confirmó en los comentarios que se puede usar en juegos comerciales y en jams.
- Fotos de fachada del pack Pizzeria PSX (Elbolilloduro, CC0) para los pisos de arriba del local (`textures/fachada_pisos.png`, `textures/ladrillo.png`).

- **Pizzeria PSX** de Elbolilloduro (CC0) — https://elbolilloduro.itch.io/pizzeria-psx — heladera, horno pizzero, mesa de preparación, estantes, frascos, tacho y los edificios de la calle (`models/props/pz_*`).
- **PSX Style Cars** — GGBotNet (CC0): https://ggbot.itch.io/psx-style-cars
- **Retro Psx Street Furniture** — Kkryy: https://kkryy.itch.io/streetfurniture
- **Low Poly Household Items Pack** — LowPolyAssets (CC0): https://lowpolyassets.itch.io/low-poly-household-item-pack
- **PSX Prop asset pack** — Wosek_One: https://wosek-one.itch.io/psx-prop-asset-pack
- **Awesome PSX Asset Collection** — BEDTIMESTORIES: https://bedtimestories.itch.io/awesome-psx-asset-collection
- **PSX Kitchen Pack** — punga9: https://punga9.itch.io/psx-kitchen-pack
- **Retro PSX Style Tree Pack** — Elegant Crow: https://elegantcrow.itch.io/psx-retro-style-tree-pack
- **Retro Tree Pack (CC0)** — Pizza Doggy: https://pizzadoggy.itch.io/retro-tree-pack
- **Free psx-style assets** — jamzuz: https://jamzuz.itch.io/free-psx-style-assets
- **Lamp Post Bench TrashCan** — loafbrr (CC0): https://loafbrr.itch.io/lamp-post-bench-trashcan
- **Retro House Pack** — Elegant Crow (CC0): https://elegantcrow.itch.io/retro-house-pack
- **Low Poly Interior Asset Pack** — Dragomy: https://dragomy.itch.io/ps1-interior-pack-small
- **PSX Derelict Furniture** — Daniel Jurys: https://daniel-jurys.itch.io/psx-derelict-furniture

- City Survival Lite (carrito, carpa, barril, caja de cartón) — pack gratuito, uso comercial permitido.
- PSX style modular fences — valsekamerplant (CC0): cercas de madera, muro de ladrillo, reja.
- PS1 Style Road Barriers — Retroarchy (CC0): guardarrail.
- Barriers Retro PSX — gataki (uso libre personal y comercial): valla, cono, barrera.
- Animated Appliances PSX Style — indddx (CC BY 4.0): heladera con puertas que se abren.
- PSX Style Low Poly Stove — Duhgless (CC0): horno.
- PS1 Kitchen Pack (versión gratis) — Assets by Tyler at (Dazed Crow Games): muebles bajos y alacenas.
- Retro Furniture Set with Dithering — chikievna (CC0): estante con frascos.
- Old Retro Junk — heyitscdr (CC0): tacho de cocina, máquina expendedora, lata genérica.
- PSX Horror Textures (FREE Sample) y PSX Anomaly Horror Textures (Free Sampler) — Art by bitkiln: azulejos sucios, madera oscura, piso de roble, techo manchado, asfalto.

## Créditos de interfaz, letra y música
- **Imagen de la portada** — Belen (`ui/portada.jpg`, sin los textos: el menú y el subtítulo los dibuja el juego).
- **FREE PSX UI** — rohhsa (https://rohhsa.itch.io): marcos del menú de inicio (`ui/panel.png`, `ui/panel_rojo.png`).
- **Analog Mono** — Andrew Gleeson (https://gleeson.itch.io/analog-mono): letra del menú (`fonts/AnalogMono.ttf`).
- **VT323** — Peter Hull, licencia SIL Open Font License 1.1 (https://fonts.google.com/specimen/VT323): letra pixelada de la interfaz y los diálogos (`fonts/VT323.woff2`).
- **"Mansion"**, de *Breezy's Resident Horror* — RyanAvx (https://ryanavx.itch.io/psx-survival-horror-music-pack): música del menú (`audio/mansion.mp3`). Música hecha por una persona, no con IA.

