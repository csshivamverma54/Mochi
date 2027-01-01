import test from 'node:test'
import assert from 'node:assert/strict'
import { createLocalAssistant, loadPreferences, savePreferences, normalizePreferences, PREFERENCE_KEY, NOTES_KEY } from '../../src/companion/assistant.js'

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed))
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }
}

test('default preferences honor reduced motion and preserve explicit preference', () => {
  assert.deepEqual(loadPreferences(memoryStorage(), true), { outfit:'Classic', quality:1, motion:false, pinned:true })
  assert.equal(normalizePreferences({ motion:true }, true).motion, true)
})
test('malformed preference data is repaired; round trip persists valid preferences', () => {
  const storage = memoryStorage({ [PREFERENCE_KEY]:'{oops' })
  assert.equal(loadPreferences(storage).quality, 1)
  assert.deepEqual(normalizePreferences({ outfit:'Missing', quality:99, motion:0, pinned:null }),
    { outfit:'Classic', quality:1, motion:true, pinned:true })
  assert.equal(savePreferences(storage, { outfit:'Reader', quality:0, motion:false, pinned:false }), true)
  assert.deepEqual(loadPreferences(storage), { outfit:'Reader', quality:0, motion:false, pinned:false })
})
test('local assistant distinguishes supported commands and unsupported conversation', () => {
  const assistant = createLocalAssistant({ now: () => new Date(2027,0,1,11,0).getTime() })
  assert.equal(assistant.handle('  HI ').mood, 'happy')
  assert.match(assistant.handle('time').text, /It’s/)
  assert.match(assistant.handle('date').text, /2027/)
  assert.match(assistant.handle('help').text, /focus 25/)
  assert.match(assistant.handle('What is gradient descent?').text, /Enter runs local commands/)
})
test('focus timer uses wall time and completes once', () => {
  let time = 0
  const assistant = createLocalAssistant({ now: () => time })
  assert.equal(assistant.handle('focus 1').mood, 'focused')
  assert.equal(assistant.remainingSeconds(), 60)
  time += 30001
  assert.equal(assistant.remainingSeconds(), 30)
  assert.match(assistant.handle('focus 25').text, /already active/)
  assert.equal(assistant.tick(), null)
  time += 29999
  assert.equal(assistant.remainingSeconds(), 0)
  assert.equal(assistant.tick().mood, 'excited')
  assert.equal(assistant.tick(), null)
})
test('timer validates bounds and supports stop', () => {
  const a = createLocalAssistant({ now: () => 10 })
  for (const invalid of ['focus', 'focus -1', 'focus 0', 'focus 121', 'focus 1.5', 'focus ten'])
    assert.match(a.handle(invalid).text, /whole number/)
  a.handle('focus 120')
  assert.equal(a.remainingSeconds(), 7200)
  assert.match(a.handle('stop focus').text, /stopped/)
  assert.equal(a.remainingSeconds(), 0)
  assert.match(a.handle('stop focus').text, /no active/)
})
test('notes keep original text and survive recreation; clear resets saved data', () => {
  const storage = memoryStorage()
  const a = createLocalAssistant({storage})
  assert.match(a.handle('note Research ChanWeave').text, /Saved/)
  assert.equal(a.handle('note <img src=x onerror=alert(1)>').mood, 'happy')
  assert.deepEqual(createLocalAssistant({storage}).notes, ['Research ChanWeave', '<img src=x onerror=alert(1)>'])
  a.handle('clear notes')
  assert.deepEqual(createLocalAssistant({storage}).notes, [])
})
test('notes enforce length/count and reject malformed stored entries', () => {
  const storage = memoryStorage({ [NOTES_KEY]:JSON.stringify([null, 3, '', 'x'.repeat(401), 'valid']) })
  const a = createLocalAssistant({storage})
  assert.deepEqual(a.notes, ['valid'])
  assert.match(a.handle('note ' + 'a'.repeat(401)).text, /1–400/)
  for (let i=0;i<49;i++) a.handle('note ' + i)
  assert.match(a.handle('note last').text, /50 notes/)
  assert.equal(a.notes.length, 50)
})
test('blocked or quota-exceeded storage falls back to honest session-only operation', () => {
  const storage = { getItem(){throw Error('denied')},setItem(){throw Error('denied')} }
  assert.equal(loadPreferences(storage).quality, 1)
  assert.equal(savePreferences(storage, { quality:0 }), false)
  const a = createLocalAssistant({storage})
  assert.match(a.handle('note test').text, /session/)
  assert.deepEqual(a.notes, ['test'])
  assert.match(a.handle('clear notes').text, /couldn’t update/)
})
