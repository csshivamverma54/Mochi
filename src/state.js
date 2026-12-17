export function stateMachine() {
  let since = performance.now(),
    priority = 0,
    until = 0,
    mood = 'normal',
    state = 'IDLE'
  function act(next, expression, duration = 1500, level = 2) {
    const now = performance.now()
    if (now < until && level < priority) return
    priority = level
    until = now + duration
    state = next
    mood = expression
  }
  return {
    act,
    wake() {
      since = performance.now()
    },
    read(time, idle, following, guiding, listening) {
      if (time < until) return { state, mood }
      const wait = idle ? (time - since) / 1000 : 0
      if (guiding) return { state: 'GUIDING', mood: 'proud' }
      if (wait > 90) return { state: 'SLEEPING', mood: 'sleeping' }
      if (wait > 45) return { state: 'SLEEPY', mood: 'sleepy' }
      if (listening) return { state: 'LISTENING', mood: 'curious' }
      if (wait > 15 && wait % 9 < 4)
        return { state: 'OBSERVING', mood: 'curious' }
      return { state: following ? 'FOLLOWING' : 'IDLE', mood: 'normal' }
    },
  }
}
