import './style.css'
import * as T from 'three'
import { createMochi, moods, outfits } from './index.js'

const $ = (s) => document.querySelector(s)
const canvas = $('canvas'),
  expression = $('#expression'),
  outfit = $('#outfit'),
  motion = $('#motion')
const title = (s) => s[0].toUpperCase() + s.slice(1)
for (const mood of moods) expression.add(new Option(title(mood), mood))
for (const name of Object.keys(outfits)) outfit.add(new Option(name, name))
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches
let yaw = -0.17,
  pitch = 0,
  drag = null,
  gaze = [0, 0],
  elapsed = 0
const clamp = (v) => Math.max(-1, Math.min(1, v))
function start() {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 20)
  const scene = new T.Scene(),
    pivot = new T.Group(),
    actor = createMochi()
  const key = new T.DirectionalLight(0xffeed4, 2.2),
    fill = new T.DirectionalLight(0x88e9ff, 3)
  camera.position.set(0, 0.02, 6)
  key.position.set(-3, 5, 4)
  fill.position.set(2, 2, -4)
  scene.add(key, fill, new T.HemisphereLight(0xffffff, 0x9ea6b9, 1.9), pivot)
  pivot.add(actor.root)
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas,
      aspect = w / Math.max(1, h)
    const r = 2.02 / Math.min(1, aspect)
    Object.assign(camera, {
      left: -r * aspect,
      right: r * aspect,
      top: r,
      bottom: -r,
    })
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.8, devicePixelRatio))
    renderer.setSize(w, h, false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function animate(now) {
    const dt = elapsed ? (now - elapsed) / 1000 : 0
    elapsed = now
    pivot.rotation.set(pitch, yaw, 0, 'YXZ')
    actor.update(dt, { gaze, motion: moving, idle: moving })
    canvas.dataset.mood = actor.mood
    canvas.dataset.outfit = actor.outfit
    renderer.render(scene, camera)
  }
  function syncMotion() {
    motion.textContent = moving ? 'Pause motion' : 'Play motion'
    renderer.setAnimationLoop(moving && !document.hidden ? animate : null)
    if (!document.hidden) animate(performance.now())
  }
  const refresh = () => {
    if (!moving) animate(performance.now())
  }
  function choose() {
    actor.express(
      expression.value === 'auto' ? 'normal' : expression.value,
      expression.value === 'auto' ? 0 : Infinity,
    )
    refresh()
  }
  function wave() {
    expression.value = 'auto'
    actor.express('wave', moving ? 2100 : Infinity)
    refresh()
  }
  expression.onchange = choose
  outfit.onchange = () => {
    actor.dress(outfit.value)
    refresh()
  }
  motion.onclick = () => {
    moving = !moving
    if (moving) choose()
    syncMotion()
  }
  $('#wave').onclick = wave
  $('#reset').onclick = () => {
    yaw = -0.17
    pitch = 0
    gaze = [0, 0]
    refresh()
  }
  canvas.onpointerdown = (e) => {
    if (drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId, yaw, pitch }
    actor.wake()
  }
  canvas.onpointermove = (e) => {
    actor.wake()
    if (drag && drag.id === e.pointerId) {
      yaw = drag.yaw + (e.clientX - drag.x) * 0.012
      pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.009)
      refresh()
    } else if (moving) {
      const rect = canvas.getBoundingClientRect()
      gaze = [
        clamp(((e.clientX - rect.left) * 2) / rect.width - 1),
        clamp(((e.clientY - rect.top) * 2) / rect.height - 1),
      ]
    }
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) wave()
    drag = null
  }
  canvas.onpointercancel = () => (drag = null)
  canvas.onpointerleave = () => (gaze = [0, 0])
  canvas.onkeydown = (e) => {
    if (e.key === 'Enter') {
      wave()
      return
    }
    const turns = {
      ArrowLeft: [-0.18, 0],
      ArrowRight: [0.18, 0],
      ArrowUp: [0, -0.12],
      ArrowDown: [0, 0.12],
    }
    const turn = turns[e.key]
    if (!turn) return
    e.preventDefault()
    yaw += turn[0]
    pitch = clamp(pitch + turn[1])
    actor.wake()
    refresh()
  }
  document.addEventListener('visibilitychange', syncMotion)
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return
    renderer.setAnimationLoop(null)
    observer.disconnect()
    actor.dispose()
    renderer.dispose()
  })
  syncMotion()
}
if (canvas.getContext('webgl2', { alpha: true, antialias: true })) start()
else {
  $('#hint').textContent =
    'Mochi needs WebGL 2. Enable hardware acceleration and reload.'
  document
    .querySelectorAll('select,button')
    .forEach((el) => (el.disabled = true))
}
