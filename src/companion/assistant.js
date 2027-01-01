/** Local-first assistant. No model, network, shell, or OS access. */
export const PREFERENCE_KEY = 'mochi.preferences.v1'
export const NOTES_KEY = 'mochi.notes.v1'
export const ALL_OUTFITS = ['Classic', 'Engineer', 'Researcher', 'Reader', 'Racer']
export const defaultPreferences = Object.freeze({ outfit: 'Classic', quality: 1, motion: true, pinned: true })

function readJSON(storage, key, fallback) {
  try {
    return JSON.parse(storage?.getItem(key) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
function writeJSON(storage, key, value) {
  try {
    if (!storage) return false
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function normalizePreferences(value = {}, reducedMotion = false) {
  value = value && typeof value === 'object' ? value : {}
  return {
    outfit: ALL_OUTFITS.includes(value.outfit) ? value.outfit : defaultPreferences.outfit,
    quality: Number.isInteger(value.quality) && value.quality >= 0 && value.quality <= 3
      ? value.quality : defaultPreferences.quality,
    motion: typeof value.motion === 'boolean' ? value.motion : !reducedMotion,
    pinned: typeof value.pinned === 'boolean' ? value.pinned : defaultPreferences.pinned,
  }
}
export function loadPreferences(storage, reducedMotion = false) {
  return normalizePreferences(readJSON(storage, PREFERENCE_KEY, {}), reducedMotion)
}
export function savePreferences(storage, preferences) {
  return writeJSON(storage, PREFERENCE_KEY, normalizePreferences(preferences))
}

export function createLocalAssistant({ storage, now = () => Date.now() } = {}) {
  const loaded = readJSON(storage, NOTES_KEY, [])
  let notes = Array.isArray(loaded)
    ? loaded.filter((item) => typeof item === 'string' && item.trim() && item.length <= 400).slice(0, 50)
    : []
  let focusEnd = null
  const result = (text, mood = 'normal') => ({ text, mood })
  const remainingSeconds = () => focusEnd === null ? 0 : Math.max(0, Math.ceil((focusEnd - now()) / 1000))
  function tick() {
    if (focusEnd === null || now() < focusEnd) return null
    focusEnd = null
    return result('Focus session complete! Take a little break.', 'excited')
  }
  function handle(input) {
    const raw = String(input ?? '').trim()
    if (!raw) return result('What would you like to do?', 'curious')
    const command = raw.toLowerCase()
    if (['hello', 'hi', 'hey', 'hello mochi', 'hi mochi'].includes(command))
      return result('Hi! I’m Mochi. Ready when you are.', 'happy')
    if (['time', 'what time is it', 'what time is it?'].includes(command))
      return result('It’s ' + new Date(now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.', 'proud')
    if (['date', 'today', 'what is the date?', 'what is the date'].includes(command))
      return result(new Date(now()).toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + '.', 'proud')
    if (command === 'help')
      return result('Try: hi, time, date, focus 25, stop focus, note <text>, notes, or clear notes. I can do these locally; full AI conversation is coming later.', 'curious')
    if (/^focus(?:\s|$)/i.test(raw)) {
      const match = /^focus\s+(\d+)$/i.exec(raw)
      if (!match || Number(match[1]) < 1 || Number(match[1]) > 120)
        return result('Choose a whole number of minutes from 1 to 120, such as focus 25.', 'confused')
      if (focusEnd !== null && remainingSeconds() > 0)
        return result('A focus session is already active. Say stop focus before starting another.', 'focused')
      const minutes = Number(match[1])
      focusEnd = now() + minutes * 60_000
      return result('Focus time: ' + minutes + ' minute' + (minutes === 1 ? '' : 's') + '. You’ve got this!', 'focused')
    }
    if (command === 'stop focus') {
      const active = focusEnd !== null && remainingSeconds() > 0
      focusEnd = null
      return result(active ? 'Focus session stopped.' : 'There is no active focus session.', 'normal')
    }
    if (command === 'notes')
      return result(notes.length ? notes.map((note, i) => (i + 1) + '. ' + note).join('\n') : 'You don’t have any notes yet.', 'curious')
    if (command === 'clear notes') {
      notes = []
      return result(writeJSON(storage, NOTES_KEY, notes) ? 'Your saved notes are cleared.' : 'Notes cleared for this session. I couldn’t update local storage.', 'normal')
    }
    if (command === 'note' || /^note\s+/i.test(raw)) {
      const note = raw.slice(4).trim()
      if (!note || note.length > 400) return result('Write note followed by 1–400 characters.', 'confused')
      if (notes.length >= 50) return result('You have 50 notes. Review them or clear notes before adding another.', 'confused')
      notes.push(note)
      return result(writeJSON(storage, NOTES_KEY, notes) ? 'Saved your note on this device.' : 'Note added for this session. Local storage is unavailable.', 'happy')
    }
    return result('I’m in local companion mode, so I don’t have general AI conversation yet. Try help for my available commands.', 'confused')
  }
  return { handle, tick, remainingSeconds, get notes() { return [...notes] } }
}
