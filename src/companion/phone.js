import {registerPlugin} from '@capacitor/core'
import './phone.css'
const bridge=registerPlugin('MochiPhone')
const $=id=>document.getElementById(id)
const paths={
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0Z M5 11v1a7 7 0 0 0 14 0v-1 M12 19v3',
 chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z M8 9h8 M8 13h5',
 tasks:'M8 5h12M8 12h12M8 19h12 M2 5l1 1 2-2M2 12l1 1 2-2M2 19l1 1 2-2',
 float:'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 gear:'M3 7h5m4 0h9M3 17h10m4 0h4M8 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 timer:'M4 13a8 8 0 1 0 16 0 8 8 0 1 0-16 0 M12 10v4l3 1M10 2h4',
 stop:'M6 6h12v12H6Z'
}
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
export function setupPhone({portrait,local,react,ask,cancel,busy}){
  document.body.classList.add('sky')
  $('companion').insertAdjacentHTML('beforeend',`
    <div id="land" aria-hidden="true"><i></i><i></i><i></i></div>
    <div id="voice-home"><button id="listen" aria-label="Talk to Mochi">${icon('mic')}</button><span id="voice-state" role="status">Tap to talk</span></div>
    <nav id="dock" aria-label="Shortcuts"></nav>`)
  document.body.insertAdjacentHTML('beforeend',`
    <dialog id="float-panel"><h2>Float over other apps</h2><p>Allow Mochi to display over other apps, then tap Start. Press Home to keep the companion with you.</p><p>Drag to move it. Tap for commands, or use × to stop. Listening starts only when you choose Talk.</p><output id="float-status"></output><button id="floating">Start</button><button id="close-float">Close</button></dialog>`)
  for(const [id,name,label] of [['chat-toggle','chat','Chat'],['desk-open','tasks','Tasks'],['focus-start','timer','Focus'],['float-open','float','Float']]){
    const button=$(id)||document.createElement('button')
    button.id=id;button.innerHTML=icon(name)+label;$('dock').append(button)
  }
  $('settings-toggle').innerHTML=icon('gear')
  $('settings-panel').insertAdjacentHTML('afterbegin','<label class="setting-row">Speech language<select id="language"><option value="en-IN">English (India)</option><option value="hi-IN">हिन्दी</option><option value="mr-IN">मराठी</option><option value="en-US">English (US)</option></select></label><button class="secondary-button" id="test-voice">Test voice</button><small id="voice-note"></small>')
  $('speaker').parentElement.hidden=true
  $('language').value=localStorage.getItem('voice.lang')||'en-IN'
  $('language').onchange=()=>localStorage.setItem('voice.lang',$('language').value)
  const settings=$('settings-panel')
  const group=(name,symbol,...items)=>{
    const card=document.createElement('section')
    card.className='preference'
    card.innerHTML='<h3>'+icon(symbol)+name+'</h3>'
    card.append(...items)
    settings.append(card)
  }
  const row=id=>$(id).closest('label')
  const test=document.createElement('button')
  test.textContent='Try mic'
  test.onclick=()=>listen('local')
  const controls=document.createElement('div')
  controls.className='voice-actions'
  controls.append(test,$('test-voice'))
  const info=$('motion').parentElement.nextElementSibling
  info.textContent='Android may process speech online. Try “time” or “note buy milk”.'
  const server=settings.querySelector('input[type=url]')
  const advanced=document.createElement('details')
  advanced.innerHTML='<summary>AI server</summary>'
  advanced.append(server,$('model-row'),$('model-row').nextElementSibling||document.createTextNode(''))
  group('Voice','mic',row('language'),controls,$('voice-note'),info)
  group('My Mochi','gear',row('outfit'),row('quality'),row('motion'))
  group('Conversation','chat',row('tone'),row('ai'),advanced,$('semantic').closest('details'))
  group('My data','tasks',$('transfer'))
  settings.append($('settings-status'))
  let speaking='',listening=false
  function report(text){
    $('voice-state').textContent=text
    $('voice-note').textContent=text
    $('feedback').textContent=text
  }
  function idle(){
    speaking=''
    $('listen').innerHTML=icon('mic')
    $('read').textContent='Read reply'
    $('interrupt').hidden=true
    report('Tap to talk')
  }
  function stop(){
    if(!speaking)return
    bridge.stopSpeech().catch(()=>{})
    idle()
  }
  bridge.addListener('spoken',e=>{if(e.id===speaking)idle()}).catch(()=>{})
  async function say(text){
    stop()
    const id=String(Date.now())
    speaking=id
    $('listen').innerHTML=icon('stop')
    $('read').textContent='Stop voice'
    $('interrupt').hidden=false
    report('Speaking · tap to stop')
    try{await bridge.speak({id,text,rate:Number($('speed').value)||1,language:$('language').value})}
    catch(e){idle();report(e.message)}
  }
  async function listen(mode){
    if(speaking||busy()){cancel();idle();return}
    if(listening)return
    if($('chat-input').value.trim()){report('Finish the draft in Chat first.');return}
    if(!localStorage.getItem('phone.speech')){
      if(!confirm('Android speech recognition may process audio online. Tap to talk runs local commands. Dictate lets you review text. Speak to AI sends one phrase to your configured model.'))return
      localStorage.setItem('phone.speech','yes')
    }
    listening=true
    report('Listening…');react('curious')
    try{
      const {text}=await bridge.listen({language:$('language').value})
      const phrase=text.trim()
      if(!phrase)return idle()
      if(phrase.length>500){report('Please use a shorter phrase.');return}
      if(mode==='draft'){$('chat-input').value=phrase;report('Review before sending.');return}
      if(mode==='ai'&&$('ai').checked){ask(phrase);return}
      const command=phrase.replace(/[.?!]$/,'').trim().replace(/^focus (\d+) minutes?$/i,'focus $1')
      if(/^clear notes$/i.test(command)&&!confirm('Clear all notes?'))return idle()
      const reply=local(command)
      if(reply)await say(reply)
    }catch(e){idle();report(e.message)}
    finally{listening=false}
  }
  $('listen').onclick=()=>listen('local')
  $('dictate').onclick=()=>listen('draft')
  $('talk').onclick=()=>{if(confirm('Send one spoken request directly to your AI server with selected memories?'))listen('ai')}
  $('read').onclick=()=>speaking?stop():say([...document.querySelectorAll('.assistant p')].at(-1).textContent)
  $('test-voice').onclick=()=>speaking?stop():say({'hi-IN':'नमस्ते, मैं मोची हूँ।','mr-IN':'नमस्कार, मी मोची आहे.'}[$('language').value]||'Hi, I’m Mochi. How can I help?')
  const panel=$('float-panel')
  async function refresh(){
    try{
      const state=await bridge.status()
      $('floating').textContent=state.active?'Stop floating':state.allowed?'Start':'Allow overlay'
      $('float-status').textContent=state.active?'Floating now':state.allowed?'Permission granted':'Permission needed'
    }catch(e){$('float-status').textContent=e.message}
  }
  $('float-open').onclick=()=>{stop();panel.showModal();refresh()}
  $('close-float').onclick=()=>panel.close()
  $('floating').onclick=async()=>{
    try{
      const state=await bridge.status()
      if(!state.allowed&&!state.active){await bridge.permission();return}
      await bridge.floating({on:!state.active,image:state.active?'':portrait(),language:$('language').value,motion:$('motion').checked})
      $('float-status').textContent=state.active?'Stopping…':'Starting…'
      setTimeout(refresh,800)
    }catch(e){$('float-status').textContent=e.message}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(panel.open)refresh()})
  async function receive(){
    if(document.hidden)return
    const {text}=await bridge.takeCommand().catch(()=>({}))
    if(!text)return
    if(panel.open)panel.close()
    if(!$('settings-panel').hidden)$('settings-hide').click()
    if($('chat-panel').hidden)$('chat-toggle').click()
    $('chat-input').blur()
    const command=text.trim().replace(/[.?!]$/,'').trim().replace(/^focus (\d+) minutes?$/i,'focus $1')
    if(/^clear notes$/i.test(command)&&!confirm('Clear all notes?'))return
    local(command)
  }
  document.addEventListener('visibilitychange',receive)
  window.addEventListener('focus',receive)
  receive()
  return {say,stop}
}
