import { invoke } from '@tauri-apps/api/core'
import { suggest, reaction, retrieve } from './context.js'
let phoneVoice, retrieval, voiced = false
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
  return body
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
  phoneVoice?.invalidate()
  if (panel === "chat") { stopVoice(); propose("") }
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
    if(document.body.classList.contains('sky')){ $('#settings-panel').scrollTop=0; $('#settings-hide').focus({preventScroll:true}) }else $('#outfit').focus()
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
function submit(raw, fromComposer=false) {
  if (!raw.trim()) return
  const response = assistant.handle(raw)
  if(response.unknown && phoneVoice){
    if(fromComposer){
      const destination=phoneVoice.route(raw.trim())
      if(destination!=='local')return false
    }
    response.text=phoneVoice.hint()
  }
  addMessage('user', raw.trim())
  addMessage('assistant', response.text)
  // Keep the compact bubble concise; complete replies stay in the conversation.
  const short = response.text.length > 104 ? 'I’ve put the details in our conversation.' : response.text
  say(short, response.mood)
  refreshFocus()
  return response.text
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
$('#chat-form').onsubmit = async e => {
  e.preventDefault()
  const input = $('#chat-input')
  if (!input.value.trim()) return
  if(phoneVoice?.pending())return
  if(phoneVoice?.device(input.value.trim()))return
  const draft=input.value
  if(phoneVoice&&await phoneVoice.byName(draft.trim()))return
  if(input.value!==draft||submit(draft,true)===false)return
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
  if (e.key === "Escape" && panel) togglePanel(panel)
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

import { conversation } from './dialogue.js'
const dialogue = conversation()
const input = $('#chat-input'), feedback = $('#feedback')
let generation = 0, busy = false
let bubble
function resetAI(cancelOnly = false) {
  retrieval?.abort()
  voiced = false
  stopVoice()
  if (bubble) bubble.textContent += ' [Stopped]'
  bubble = null
  generation++
  if (cancelOnly === true) dialogue.cancel()
  else dialogue.reset()
  busy = false
  $('#ask').textContent = phoneVoice?'Ask Ollama':'Ask AI'
  feedback.textContent = cancelOnly === true ? 'Reply stopped.' : 'AI context cleared. Visible messages remain.'
  character?.express('normal', 0)
}
$('#forget').onclick = resetAI
$('#model').onchange = resetAI
$('#ai').onchange = () => {
  resetAI()
  const enabled = $('#ai').checked
  $('#talk').hidden = $('#model-row').hidden = $('#ask').hidden = $('#forget').hidden = !enabled
  $('#mode-label').textContent = enabled ? 'Local commands + AI' : 'Local companion'
  feedback.textContent = enabled ? (phoneVoice ? 'Ollama is enabled separately.' : 'Enter runs commands. Ask AI uses Ollama.') : ''
}
$('#ask').onclick = async () => {
  if (busy) return resetAI(true)
  const text = input.value.trim(), model = $('#model').value.trim()
  if (!text || !model) { feedback.textContent = 'Enter a prompt and choose a model in Settings.'; return }
  const aloud = voiced
  voiced = false
  stopVoice()
  $('#interrupt').hidden = !aloud
  propose(text)
  const id = ++generation
  busy = true
  input.value = ''
  addMessage('user', text)
  $('#ask').textContent = 'Cancel AI'
  feedback.textContent = 'Waiting for Ollama…'
  character?.express('thinking',45000)
  try {
    const selected = facts.filter(item => shared.has(item))
    let memories = selected, fallback = false
    if ($('#semantic').checked && selected.length) {
      retrieval = new AbortController()
      try { memories = await retrieve(text,selected,retrieval.signal) }
      catch { memories = selected.slice(0,4); fallback = true }
      if (id !== generation) return
    }
    const reply = await dialogue.ask(text,model,{
      style: $('#tone').value,
      memories,
      display(part) {
        if (id !== generation) return
        if (!bubble) {
          bubble = addMessage('assistant','')
          character?.express('focused',90000)
        }
        const log = $('#messages')
        const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 30
        bubble.textContent = part
        feedback.textContent = 'Writing…'
        if (follow) log.scrollTop = log.scrollHeight
      }
    })
    if (id !== generation) return
    bubble = null
    const [mood, greeting] = reaction(text)
    say(reply.length > 100 || mood !== 'happy' ? greeting : reply,mood)
    feedback.textContent = fallback ? 'Embeddings unavailable. Used first four selected facts.' : ''
    $('#interrupt').hidden = true
    if (aloud && (panel === 'chat' || phoneVoice) && !document.hidden) speak(reply)
  } catch {
    if (id !== generation) return
    stopVoice()
    if (bubble) bubble.textContent += " [Interrupted]"
    bubble = null
    if (!input.value) input.value = text
    feedback.textContent = 'No reply. Check Ollama, model name and allowed origin.'
    say('Local commands are still available.','confused')
  } finally {
    if (id === generation) { busy = false; $('#ask').textContent = phoneVoice?'Ask Ollama':'Ask AI' }
  }
}
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
const speech = window.speechSynthesis
let recording, playback, limit
function stopVoice() {
  phoneVoice?.stop()
  $('#interrupt').hidden = true
  clearTimeout(limit)
  const previous = recording
  recording = playback = null
  previous?.abort()
  speech?.cancel()
  $('#dictate').textContent = 'Dictate'
  $('#read').textContent = 'Read reply'
  feedback.textContent = ''
}
$('#interrupt').onclick = () => busy ? resetAI(true) : stopVoice()
$('#talk').onclick = () => {
  if (busy) resetAI(true)
  stopVoice()
  if (input.value.trim()) { feedback.textContent = 'Send or clear your draft first.'; return }
  listen(true)
}
$('#dictate').onclick = () => listen(false)
function listen(auto) {
  if (recording) return stopVoice()
  if (!Recognition) { feedback.textContent = 'Dictation unavailable here. Type your message.'; return }
  if (!confirm(auto ? 'Your speech service may process audio remotely. Send one spoken phrase directly to Ollama with selected context and read its answer aloud?' : 'Your browser may send audio to its speech service. Dictate one phrase for review?')) return
  stopVoice()
  try {
    const mic = recording = new Recognition()
    mic.lang = navigator.language || 'en-IN'
    mic.onresult = e => {
      if (recording !== mic) return
      const draft = (input.value + ' ' + e.results[0][0].transcript).trim()
      stopVoice()
      input.value = draft.slice(0,500)
      feedback.textContent = draft.length > 500 ? 'Draft shortened to 500 characters. Review before sending.' : 'Review your draft before sending.'
      if (auto && draft.length <= 500 && draft && !busy && $('#ai').checked && draft === e.results[0][0].transcript.trim()) {
        voiced = true
        $('#ask').click()
        voiced = false
      } else input.focus()
    }
    mic.onerror = () => {
      if (recording === mic) { stopVoice(); feedback.textContent = 'Dictation failed. Check microphone permission or type instead.' }
    }
    mic.onend = () => { if (recording === mic) stopVoice() }
    $('#dictate').textContent = 'Cancel mic'
    feedback.textContent = 'Listening…'
    limit = setTimeout(stopVoice,20000)
    $('#interrupt').hidden = false
    character?.express('curious',2000)
    mic.start()
  } catch { stopVoice(); feedback.textContent = 'Could not start dictation.' }
}
$('#read').onclick = () => {
  if (playback) return stopVoice()
  stopVoice()
  speak([...document.querySelectorAll('.assistant p')].at(-1).textContent)
}
function speak(text) {
  if(phoneVoice)return phoneVoice.say(text)
  const voice = speech?.getVoices().find(v=>v.localService && v.voiceURI && v.voiceURI === $('#speaker')?.value) || speech?.getVoices().find(v => v.localService && v.lang.startsWith('en'))
  if (!voice) { feedback.textContent = 'No local English voice available. Try again or read the text.'; return }
  const utterance = playback = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.rate = Number($('#speed')?.value)||1
  utterance.onend = utterance.onerror = () => { if (playback === utterance) stopVoice() }
  $('#read').textContent = 'Stop voice'
  $('#interrupt').hidden = false
  speech.speak(utterance)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoice() })
window.addEventListener('pagehide', () => { stopVoice(); resetAI() })

const memoryKey = 'mochi.facts.v1'
let facts = []
const shared = new Set()
const statusLine = $('#memory-status')
let writing = false, ready = false
async function initializeMemory() {
  try {
    const saved = JSON.parse(storage?.getItem(memoryKey) || '[]')
    if (!Array.isArray(saved) || saved.length > 64 ||
        saved.some(x => typeof x !== 'string' || !x.trim() || x.length > 160)) throw Error()
    facts = native ? await invoke('memories',{operation:'load',items:saved}) : saved
    if (native && saved.length) storage.removeItem(memoryKey)
    ready = true
    drawFacts()
  } catch {
    statusLine.textContent = 'Could not load memory. Saving disabled.'
  }
}
async function changeFact(operation, fact) {
  if (!ready || writing) return false
  writing = true
  try {
    const next = operation === 'add' ? [...facts,fact] : facts.filter(x=>x!==fact)
    if (!native) storage.setItem(memoryKey,JSON.stringify(next))
    facts = native ? await invoke('memories',{operation,items:[fact]}) : next
    shared.delete(fact)
    resetAI()
    drawFacts()
    statusLine.textContent = 'Saved locally. AI context reset.'
    return true
  } catch {
    statusLine.textContent = 'Could not update memory.'
    return false
  } finally { writing = false }
}
function propose(text) {
  const item = suggest(text)
  $('#candidate').textContent = item
  $('#proposal').hidden = !item || facts.includes(item) || facts.length >= 64 || !ready
}
$('#dismiss').onclick = () => propose('')
$('#approve').onclick = async () => {
  if (await changeFact('add',$('#candidate').textContent)) {
    propose('')
    feedback.textContent = 'Saved. Select it in Settings to share it.'
  } else feedback.textContent = 'Memory could not be saved.'
}
$('#semantic').onchange = resetAI
function drawFacts() {
  const list = $('#facts')
  list.replaceChildren()
  for (const fact of facts) {
    const label = document.createElement('label')
    const check = document.createElement('input')
    check.type = 'checkbox'
    check.checked = shared.has(fact)
    check.onchange = () => {
      if (check.checked) shared.add(fact)
      else shared.delete(fact)
      resetAI()
      statusLine.textContent = shared.size + ' selected for Ask AI. Context reset.'
    }
    label.append(check, fact)
    const remove = document.createElement('button')
    remove.textContent = 'Delete'
    remove.onclick = () => {
      changeFact('delete',fact)
    }
    list.append(label, remove)
  }
}
$('#remember').onsubmit = async event => {
  event.preventDefault()
  const fact = $('#fact').value.trim()
  if (!fact || facts.includes(fact) || facts.length >= 64) {
    statusLine.textContent = 'Use a unique fact. Limit 64 memories.'
    return
  }
  if (await changeFact('add',fact)) $('#fact').value = ''
}
$('#tone').onchange = () => {
  resetAI()
  try { storage.setItem('mochi.style', $('#tone').value) }
  catch { $('#settings-status').textContent = 'Style applies to this session only.' }
}
try {
  const tone = storage?.getItem('mochi.style')
  if ([...$('#tone').options].some(o => o.value === tone)) $('#tone').value = tone
} catch {}
initializeMemory()

import { setupReview } from './review.js'
setupReview(storage, () => {
  stopVoice()
  if (busy) resetAI(true)
}, mood => character?.express(mood))

import { setupActions } from './actions.js'
const openPlan=setupActions(native ? invoke : null,storage,()=>{stopVoice();if(busy)resetAI(true)})

import {setupDesk} from './desk.js'
setupDesk({storage,invoke:native?invoke:null,openPlan,updatePreferences,assistant,prepare(){
  stopVoice()
  if(busy)resetAI(true)
}})

import {setupMobile} from './mobile.js'
setupMobile({storage,getFacts:()=>{if(!ready)throw Error();return [...facts]},addFact:fact=>changeFact('add',fact)})

import { mobile as onAndroid } from './mobile.js'
import { setupPhone } from './phone.js'
if(onAndroid)phoneVoice=setupPhone({
  message:addMessage,
  portrait:()=>character?.portrait()||'',
  local:submit,react:m=>character?.express(m),
  ask:text=>{if(!busy){input.value=text;voiced=true;$('#ask').click();voiced=false}},
  cancel:()=>{if(busy)resetAI(true);stopVoice()},
  busy:()=>busy
})
