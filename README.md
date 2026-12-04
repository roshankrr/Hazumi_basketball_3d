# HAZUMI No.1 — The Street Ball

A single-page, scroll-driven 3D product film for a **$89** street basketball (**demo store — nothing is sold or charged**). Built with vanilla JavaScript, raw Three.js, and Vite, with zero external 3D models, audio files, or tween libraries.

## Screenshots

![HAZUMI No.1 — Hero & Product Card](docs/hero.png)

## Stack

- **3D & Rendering**: Raw `three` (`PerspectiveCamera` fixed at the origin, `THREE.NeutralToneMapping`, `RoomEnvironment` PMREM reflections)
- **Bundler**: Vite
- **Typography**: `Anton` (display), `Plus Jakarta Sans` (body), `Mrs Saint Delafield` (signature wordmark)
- **Audio**: Pure Web Audio API synthesis (opt-in on entry or via header toggle)

## Chapters

0. **Hero Card Dock**: Ball docks inside the product card slot with tap-kick bounce and drag-to-spin.
1. **01 / Skin**: Macro close-up with pointer-driven raking light over procedural 3D Worley micro-pebble grain.
2. **02 / Construction**: Staggered 8-panel explosion (`Together` / `Apart` slider) revealing the nylon-wound carcass, red tracer thread, and clearcoat butyl bladder, tracked by 4 SVG callouts.
3. **03 / Bounce**: Playable 4-substep bounce physics (`1.80 m` drop -> `1.30 m` apex), grab & throw, squash-and-stretch, contact shadow, and a 320-point dust pool.
4. **04 / Colourways**: Spherical ink-wipe shader with a wet advancing edge across **Washi** (`#E8E2D4`), **Sumi** (`#232326`), and **Kaki** (`#C4612F`), plus rubber channel recolouring.
5. **05 / Specs**: Size 7 and game-weight specification table with orbital spec rings.
6. **Finale / Night Court**: Night-mode transition, product card dock, demo bag counter, and email notify form.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## URL Parameters

- `?skip` — Skip the loader overlay gate
- `?act=N` — Deep-link directly to chapter `N` (`0`–`6`)
- `?still` — Render static frames (disables baseline spin)
- `?debug` — Show the debug telemetry HUD and expose `window.hazumi.run(seconds)`

## Project Structure

- `index.html` — Semantic page shell, loader overlay, fixed chrome, chapters, and footer
- `public/favicon.svg` — Kaki & Sumi SVG basketball favicon
- `src/content.js` — Single source of truth for all UI copy
- `src/ball.js` — 8-panel ball geometry, 3D Worley pebble & ink-wipe shaders, carcass, spec ring, and 320-point dust pool
- `src/textures.js` — Procedural equirectangular normal, roughness, and detail maps
- `src/director.js` — 7-cue framing table, slot measurement, and plateau easing
- `src/spring.js` — Fixed `1/240s` substepped scalar spring
- `src/audio.js` — Procedural Web Audio synthesizer (ambient beds, night crickets, and impact/UI one-shots)
- `src/main.js` — Renderer setup, `LoadingManager` gate, pointer interactions, and frame loop
- `src/style.css` — Layout, typography, parallax backgrounds, and responsive styles
