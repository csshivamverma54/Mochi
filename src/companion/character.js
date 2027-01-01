import * as T from 'three'
import { createMochi } from '../index.js'

/** Separate desktop renderer; the exported character and original viewer stay intact. */
export function mountCharacter(canvas, initial, onState = () => {}, onFailure = () => {}) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, .1, 20)
  const pivot = new T.Group()
  camera.position.set(0, .02, 6)
  const key = new T.DirectionalLight(0xffeed4, 2.2)
  const fill = new T.DirectionalLight(0x88e9ff, 3)
  key.position.set(-3, 5, 4)
  fill.position.set(2, 2, -4)
  scene.add(key, fill, new T.HemisphereLight(0xffffff, 0x9ea6b9, 1.9), pivot)
  let prefs = { ...initial }
  let actor = createMochi(prefs)
  pivot.add(actor.root)
  pivot.rotation.y = -.17
  let gaze = [0, 0], previous = 0, frameId = 0, lastState = '', lost = false, disposed = false

  function render(now = performance.now(), force = false) {
    if (lost || disposed || document.hidden) return
    const interval = prefs.quality <= 1 ? 1000 / 30 : 1000 / 60
    if (!force && previous && now - previous < interval - 1) return
    const dt = previous ? (now - previous) / 1000 : 0
    previous = now
    actor.update(dt, { gaze, motion: prefs.motion, idle: prefs.motion })
    canvas.dataset.mood = actor.mood
    canvas.dataset.outfit = actor.outfit
    const state = actor.state + ':' + actor.mood
    if (state !== lastState) {
      lastState = state
      onState(actor.state, actor.mood)
    }
    renderer.render(scene, camera)
  }
  function loop(now) {
    frameId = 0
    render(now)
    if (!disposed && !lost && prefs.motion && !document.hidden) frameId = requestAnimationFrame(loop)
  }
  function sync() {
    cancelAnimationFrame(frameId)
    frameId = 0
    previous = 0
    render(performance.now(), true)
    if (!disposed && !lost && prefs.motion && !document.hidden) frameId = requestAnimationFrame(loop)
  }
  function resize() {
    if (disposed || lost) return
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight)
    const aspect = w / h, r = 1.89 / Math.min(1, aspect)
    Object.assign(camera, { left: -r * aspect, right: r * aspect, top: r, bottom: -r })
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(prefs.quality <= 1 ? 1 : 1.75, devicePixelRatio))
    renderer.setSize(w, h, false)
    render(performance.now(), true)
  }
  function setPreferences(next) {
    const old = prefs
    prefs = { ...next }
    if (old.quality !== prefs.quality) {
      actor.dispose()
      actor = createMochi(prefs)
      pivot.add(actor.root)
      lastState = ''
    } else {
      actor.dress(prefs.outfit)
    }
    if (old.motion !== prefs.motion && prefs.motion) actor.express('normal', 0)
    resize()
    sync()
  }
  function express(mood, duration = 2600) {
    actor.express(mood, prefs.motion ? duration : Infinity)
    render(performance.now(), true)
  }
  const clamp = value => Math.max(-1, Math.min(1, value))
  const pointerMove = e => {
    actor.wake()
    const rect = canvas.getBoundingClientRect()
    gaze = [clamp((e.clientX - rect.left) * 2 / rect.width - 1), clamp((e.clientY - rect.top) * 2 / rect.height - 1)]
    if (!prefs.motion) render(performance.now(), true)
  }
  const pointerLeave = () => { gaze = [0, 0]; if (!prefs.motion) render(performance.now(), true) }
  const contextLost = e => {
    e.preventDefault()
    lost = true
    cancelAnimationFrame(frameId)
    onFailure(true)
  }
  const contextRestored = () => { lost = false; onFailure(false); resize(); sync() }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  document.addEventListener('visibilitychange', sync)
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerleave', pointerLeave)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  resize()
  sync()
  function portrait(){
    if(lost||disposed||!canvas.width||!canvas.height)return ''
    render(performance.now(),true)
    const frame=document.createElement('canvas')
    frame.width=frame.height=256
    const n=Math.min(canvas.width,canvas.height)
    frame.getContext('2d').drawImage(canvas,(canvas.width-n)/2,(canvas.height-n)/2,n,n,0,0,256,256)
    return frame.toDataURL('image/png').split(',')[1]
  }
  return { setPreferences, express, portrait, dispose() {
    disposed = true
    cancelAnimationFrame(frameId)
    observer.disconnect()
    document.removeEventListener('visibilitychange', sync)
    canvas.removeEventListener('pointermove', pointerMove)
    canvas.removeEventListener('pointerleave', pointerLeave)
    canvas.removeEventListener('webglcontextlost', contextLost)
    canvas.removeEventListener('webglcontextrestored', contextRestored)
    actor.dispose()
    renderer.dispose()
  } }
}
