import { rig } from './rig.js'
import { expressions } from './face.js'
import { stateMachine } from './state.js'

export const moods = Object.keys(expressions)
export const outfits = {
  Classic: '',
  Engineer: 'chip',
  Researcher: 'foundry',
  Reader: 'book',
  Racer: 'racing',
}

/** A renderer-independent companion. Pass elapsed seconds between updates. */
export function createMochi({ quality = 2, outfit = 'Classic' } = {}) {
  if (!Number.isInteger(quality) || quality < 0 || quality > 3)
    throw new RangeError('Quality must be 0 through 3')
  const model = rig(quality),
    brain = stateMachine()
  let time = 0,
    mood = 'normal',
    active = 'Classic',
    state = 'IDLE'
  function dress(name) {
    if (!Object.hasOwn(outfits, name)) throw new RangeError('Unknown outfit')
    active = name
  }
  function express(name, duration = Infinity) {
    if (!moods.includes(name)) throw new RangeError('Unknown expression')
    brain.wake()
    brain.act('POSING', name, duration, 3)
  }
  function update(dt, { gaze = [0, 0], motion = true, idle = true } = {}) {
    const step = motion ? Math.min(0.08, Math.max(0, dt)) : 0
    time += step
    const next = brain.read(performance.now(), idle, false, false, false)
    mood = next.mood
    state = next.state
    model.pose(mood, time, gaze, 0, 0, outfits[active], motion ? 0.82 : 0, step)
  }
  dress(outfit)
  update(0)
  return {
    root: model.root,
    dress,
    express,
    update,
    wake: brain.wake,
    get mood() {
      return mood
    },
    get state() {
      return state
    },
    get outfit() {
      return active
    },
    dispose() {
      model.root.removeFromParent()
      model.dispose()
    },
  }
}
