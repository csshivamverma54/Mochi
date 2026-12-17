# Mochi

A standalone 3D companion built with Three.js. The model, articulated hands, curved visor and facial expressions are generated in the browser. The demo has 14 expressions and five outfits. It runs independently of [AI/ML Island](https://github.com/csshivamverma54/Island).

## Run the viewer

Use Node.js 22.17 or later in the 22 series and a WebGL 2 browser.

```sh
git clone https://github.com/csshivamverma54/Mochi.git
cd Mochi
npm ci
npm run dev
```

Open the localhost address printed by Vite. Drag to rotate, tap to wave or use the arrow keys and Enter with the viewer focused. Select Racer and Wave to see the starting flag. Automatic mode reacts to idle time and pointer movement. The viewer respects reduced motion.

## Add Mochi to a Three.js scene

Import the companion in a Vite application with Three.js installed. The caller owns the camera, renderer and scene lighting.

```js
import { createMochi } from './src/index.js'

const mochi = createMochi({ quality: 2, outfit: 'Researcher' })
scene.add(mochi.root)
mochi.express('wave', 2000)

let last = performance.now()
renderer.setAnimationLoop((time) => {
  mochi.update((time - last) / 1000, { gaze: [0, 0] })
  renderer.render(scene, camera)
  last = time
})
```

Pass quality 0–3, elapsed seconds per frame and normalized gaze coordinates from −1 to 1. Expression duration is in milliseconds. Use `mochi.dress('Reader')` to switch accessories and `mochi.dispose()` when removing the character. The module exports `moods` and `outfits` for constructing controls.

## Production and tests

Run `npm run build` followed by `npm run preview`. With Google Chrome installed, run `npm test` after building. Playwright exercises the production viewer at desktop and phone viewport sizes.

The character is procedural. The local font is Space Grotesk. See [font license](FONT-LICENSE) and [Three.js license](THREE-LICENSE).
