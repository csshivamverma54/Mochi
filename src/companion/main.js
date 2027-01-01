import './style.css'
import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { LogicalSize } from '@tauri-apps/api/dpi'
import { mountCharacter } from './character.js'
import { ALL_OUTFITS, loadPreferences, savePreferences, normalizePreferences, createLocalAssistant } from './assistant.js'

const $ = selector => document.querySelector(selector)
let storage
try { storage = window.localStorage } catch { /* usable in session-only mode */ }
let prefs = loadPreferences(storage, matchMedia('(prefers-reduced-motion: reduce)').matches)
const assistant = createLocalAssistant({ storage })
const native = isTauri() ? getCurrentWindow() : null
if (native) document.body.classList.add('native')
const canvas = $('#mochi-canvas')
let character, panel = null, characterMood = 'normal', resizeQueue = Promise.resolve()
function showFallback(show) {
  $('#fallback').hidden = !show
  canvas.hidden = show
}
try {
  character = mountCharacter(canvas, prefs, (_state, mood) => {
    characterMood = mood
    refreshState()
  }, showFallback)
} catch {
  showFallback(true)
}
function refreshState() {
  const label = assistant.remainingSeconds() > 0 ? 'Focusing'
    : characterMood === 'sleeping' ? 'Asleep'
    : characterMood === 'sleepy' ? 'Sleepy'
    : characterMood === 'thinking' ? 'Thinking'
    : characterMood === 'wave' ? 'Waving'
    : characterMood === 'confused' ? 'Curious'
    : 'Ready'
  $('#state-text').textContent = label
}
function say(text, mood = 'normal') {
  $('#speech').textContent = text
  character?.express(mood)
}
function addMessage(role, text) {
  const entry = document.createElement('div')
  entry.className = 'message ' + role
  const label = document.createElement('span')
  label.textContent = role === 'user' ? 'You' : 'Mochi'
  const body = document.createElement('p')
  body.textContent = text
  entry.append(label, body)
  const log = $('#messages')
  log.append(entry)
  while (log.children.length > 80) log.firstElementChild.remove()
  log.scrollTop = log.scrollHeight
}
function fitWindow() {
  if (!native) return
  const focused = assistant.remainingSeconds() > 0
  const height = panel === 'chat' ? 710 : panel === 'settings' ? 640 : focused ? 475 : 423
  const width = panel ? 404 : 368
  resizeQueue = resizeQueue.catch(() => {}).then(async () => {
    try { await native.setSize(new LogicalSize(width, height)) }
    catch { /* manual resize and scrolling remain available */ }
  })
}
function togglePanel(next) {
  panel = panel === next ? null : next
  $('#chat-panel').hidden = panel !== 'chat'
  $('#settings-panel').hidden = panel !== 'settings'
  $('#chat-toggle').setAttribute('aria-expanded', String(panel === 'chat'))
  $('#settings-toggle').setAttribute('aria-expanded', String(panel === 'settings'))
  fitWindow()
  if (panel === 'chat') {
    $('#chat-input').focus()
    $('#messages').scrollTop = $('#messages').scrollHeight
  } else if (panel === 'settings') {
    $('#outfit').focus()
  }
}
function refreshFocus() {
  const seconds = assistant.remainingSeconds()
  const old = !$('#focus-box').hidden
  const active = seconds > 0
  $('#focus-box').hidden = !active
  $('#focus-start').disabled = active
  $('#focus-time').textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  refreshState()
  if (active !== old) fitWindow()
}
function submit(raw) {
  if (!raw.trim()) return
  addMessage('user', raw.trim())
  const response = assistant.handle(raw)
  addMessage('assistant', response.text)
  // Keep the compact bubble concise; complete replies stay in the conversation.
  const short = response.text.length > 104 ? 'I’ve put the details in our conversation.' : response.text
  say(short, response.mood)
  refreshFocus()
}
function syncSettings() {
  $('#outfit').value = prefs.outfit
  $('#quality').value = String(prefs.quality)
  $('#motion').checked = prefs.motion
  $('#pin').setAttribute('aria-pressed', String(prefs.pinned))
}
function updatePreferences(change) {
  prefs = normalizePreferences({ ...prefs, ...change })
  character?.setPreferences(prefs)
  syncSettings()
  $('#settings-status').textContent = savePreferences(storage, prefs) ? 'Saved on this device.' : 'Storage unavailable; settings apply to this session.'
}
for (const name of ALL_OUTFITS) $('#outfit').add(new Option(name, name))
syncSettings()
$('#outfit').onchange = e => updatePreferences({ outfit: e.target.value })
$('#quality').onchange = e => updatePreferences({ quality: Number(e.target.value) })
$('#motion').onchange = e => updatePreferences({ motion: e.target.checked })
$('#chat-toggle').onclick = () => togglePanel('chat')
$('#chat-hide').onclick = () => { togglePanel('chat'); $('#chat-toggle').focus() }
$('#settings-toggle').onclick = () => togglePanel('settings')
$('#settings-hide').onclick = () => { togglePanel('settings'); $('#settings-toggle').focus() }
$('#chat-form').onsubmit = e => {
  e.preventDefault()
  const input = $('#chat-input')
  if (!input.value.trim()) return
  submit(input.value)
  input.value = ''
  input.focus()
}
document.querySelectorAll('[data-command]').forEach(button => {
  button.onclick = () => submit(button.dataset.command)
})
$('#focus-start').onclick = () => submit('focus 25')
$('#stop-focus').onclick = () => submit('stop focus')
function wave() { say('Hello there! ✨', 'wave') }
$('#wave').onclick = wave
canvas.onclick = wave
canvas.onkeydown = e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); wave() }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && panel) togglePanel(panel)
})

if (native) {
  const onNativeError = () => say('That window action couldn’t be completed.', 'confused')
  native.setAlwaysOnTop(prefs.pinned).catch(onNativeError)
  $('#drag-region').addEventListener('pointerdown', e => {
    if (e.button === 0 && !e.target.closest('button')) {
      e.preventDefault()
      native.startDragging().catch(onNativeError)
    }
  })
  $('#pin').onclick = async () => {
    const next = !prefs.pinned
    $('#pin').disabled = true
    try { await native.setAlwaysOnTop(next); updatePreferences({ pinned: next }) }
    catch { onNativeError() }
    finally { $('#pin').disabled = false }
  }
  $('#minimize').onclick = () => native.minimize().catch(onNativeError)
  $('#close').onclick = () => native.close().catch(onNativeError)
}
refreshFocus()
const ticker = setInterval(() => {
  const completed = assistant.tick()
  if (completed) { addMessage('assistant', completed.text); say(completed.text, completed.mood) }
  refreshFocus()
}, 500)
window.addEventListener('pagehide', e => {
  if (e.persisted) return
  clearInterval(ticker)
  character?.dispose()
})
