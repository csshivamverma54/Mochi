import {registerPlugin} from '@capacitor/core'
import './phone.css'
import {isDeviceCommand} from './device.js'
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
export function setupPhone({message,portrait,local,react,ask,cancel,busy}){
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
  const cloud=document.createElement('div')
  cloud.innerHTML=`
    <p>Groq receives your question or speech transcript. No notes or saved facts are included automatically.</p>
    <div class="voice-actions"><button id="groq-save">Add key</button><button id="groq-remove">Remove</button></div>
    <label class="setting-row">Remember six exchanges<input id="groq-memory" type="checkbox"></label>
    <p>Shares recent Groq turns across Chat and Float. History is encrypted on this device. Switching off deletes it.</p>
    <button id="groq-clear">Clear Groq memory</button>
    <small role="status" id="groq-info"></small>`
  group('Groq AI','chat',cloud)
  const actions=document.createElement('div')
  actions.className='quick-actions'
  actions.hidden=true
  actions.innerHTML='<button id="groq-send">Ask Groq</button><button id="groq-talk">Talk to Groq</button>'
  $('chat-form').before(actions)
  $('ask').textContent='Ask Ollama'
  $('talk').textContent='Speak to Ollama'
  $('ai').parentElement.firstChild.textContent='Enable Ollama'
  const routeLabel=document.createElement('label')
  routeLabel.className='groq-route'
  routeLabel.innerHTML='<input type="checkbox" id="use-groq" checked> Send questions to Groq · commands stay local'
  actions.prepend(routeLabel)
  const enabled=()=>!actions.hidden&&$('use-groq').checked
  function updateRoute(){
    $('chat-input').placeholder=enabled()?'Ask Groq or type a command':'Local command'
    $('chat-form').querySelector('button').setAttribute('aria-label',enabled()?'Send question to Groq or run command':'Run local command')
  }
  $('use-groq').onchange=updateRoute
  let current=null,approved=false
  function route(text){
    if(!enabled())return 'local'
    if(!approved){
      approved=confirm('Use Groq for questions sent with Enter or ↑ this session? Unrecognized commands also go to Groq. Notes, focus timers and other recognized commands stay local. Cancel keeps this draft and switches to local commands.')
      if(!approved){
        $('use-groq').checked=false
        updateRoute()
        return 'keep'
      }
    }
    if(busy()||listening){report('Finish the current turn first.');return 'keep'}
    groq(text,false)
    return 'sent'
  }
  function hint(){
    return actions.hidden?'Try help for commands, or add a key in Settings → Groq AI.':'For questions, type in Chat and tap Ask Groq. Use help for local commands.'
  }
  async function configure(action){
    try{
      const state=await bridge.groqSettings({action})
      actions.hidden=!state.saved
      if(action==='remove'||action==='save')approved=false
      updateRoute()
      $('groq-save').textContent=state.saved?'Replace key':'Add key'
      $('groq-memory').checked=state.memory
      $('groq-remove').disabled=$('groq-memory').disabled=$('groq-clear').disabled=!state.saved
      $('groq-info').textContent=state.saved?(action==='clear'?'Memory cleared. Visible chat stays on screen.':'Key saved. Use Ask Groq in Chat.'):'No key saved.'
    }catch(e){if(action!=='status')$('groq-info').textContent=e.message}
  }
  configure('status')
  $('groq-save').onclick=()=>configure('save')
  $('groq-remove').onclick=()=>{if(confirm('Remove key and encrypted Groq memory?'))configure('remove')}
  $('groq-memory').onchange=e=>configure(e.target.checked?'on':'off')
  $('groq-clear').onclick=()=>{if(confirm('Delete Groq memory?'))configure('clear')}
  function displayCloud(text){
    const log=$('messages')
    const follow=log.scrollHeight-log.scrollTop-log.clientHeight<45
    current.node.textContent=text
    if(follow)log.scrollTop=log.scrollHeight
  }
  bridge.addListener('groqChunk',event=>{
    if(current&&event.id===current.id)displayCloud(event.text)
  }).catch(()=>{})
  async function groq(text,aloud){
    if(current){bridge.groqStop().catch(()=>{});return}
    if(deviceBusy||busy()||listening&&!aloud||!text){report('Enter a question or finish the current turn.');return}
    stop()
    $('chat-input').value=''
    message('user',text)
    const id=String(Date.now())
    current={id,node:message('assistant','…')}
    $('groq-send').textContent='Stop Groq'
    $('groq-talk').disabled=$('ask').disabled=true
    report('Asking Groq…')
    try{
      const result=await bridge.groqAsk({text,id,tone:$('tone').value})
      displayCloud(result.text)
      report('Tap to talk')
      if(aloud&&!document.hidden&&!$('chat-panel').hidden)await say(result.text)
    }catch(e){
      displayCloud(e.message||'Groq unavailable.')
      if(!$('chat-input').value)$('chat-input').value=text
      report('Check Groq settings or retry.')
    }finally{
      current=null
      $('groq-send').textContent='Ask Groq'
      $('groq-talk').disabled=$('ask').disabled=false
    }
  }
  $('groq-send').onclick=()=>groq($('chat-input').value.trim(),false)
  $('groq-talk').onclick=()=>{if(confirm('Send one speech transcript to Groq and read the answer aloud?'))listen('groq')}
  group('My Mochi','gear',row('outfit'),row('quality'),row('motion'))
  group('Conversation','chat',row('tone'),row('ai'),advanced,$('semantic').closest('details'))
  const deviceHelp=document.createElement('div')
  deviceHelp.innerHTML=`<p>Say or type an installed app name to open it. Use Float for controls inside the app.</p>
    <div id="phone-controls"></div><output id="device-result" role="status"></output>
    <details><summary>More voice commands</summary><p>Open YouTube · Go home · Pause music · Previous track · Next track · Set volume to 40% · Open Bluetooth settings · Open display settings · Open sound settings · Timer for 10 minutes · Alarm at 7:30 am · Search Maps for Borivali · Search YouTube for Python</p>
    <p>Undo restores the last media volume change if the volume is unchanged. Searches open an external app after confirmation.</p></details>`
  group('Device actions','tasks',deviceHelp)
  for(const command of ['Battery level','Free storage','Volume level','Volume down','Volume up','Undo volume','Open Wi-Fi settings','Open app settings']){
    const control=document.createElement('button')
    control.textContent=command
    control.onclick=()=>device(command,false,true)
    $('phone-controls').append(control)
  }
  const screen=document.createElement('div')
  screen.innerHTML=`<p>Float can read visible labels and interact with supported screens. Android Accessibility grants broad access. Enable Mochi screen controls only if you want this. Screen text stays local.</p>
    <div class="voice-actions"><button id="screen-settings">Accessibility</button><button id="practice">Practice</button></div>
    <p>Start Float first. Open Practice and tap floating Mochi → Demo. In a launchable app, tap Use app in Float, then try “show buttons”, “scroll down” or “click Search then type Python”.</p>
    <p>Save steps keeps one local routine without typed text. Replay asks before running. Stop cancels pending steps.</p><output id="practice-status"></output>`
  group('Screen controls','gear',screen)
  $('screen-settings').onclick=()=>device('Open accessibility settings',false,true)
  $('practice').onclick=async()=>{
    try{await bridge.practice()}catch(e){$('practice-status').textContent=e.message}
  }
  group('My data','tasks',$('transfer'))
  settings.append($('settings-status'))
  const web=document.createElement('button')
  web.id='mochi-web'
  web.textContent='Browse'
  $('dictate').parentElement.prepend(web)
  function browse(query){
    bridge.browse({query}).catch(()=>report('Unable to open Mochi Browser.'))
  }
  web.onclick=()=>browse($('chat-input').value.trim())
  let revision=0
  function invalidate(){revision++}
  $('chat-input').addEventListener('input',invalidate)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)invalidate()})
  async function byName(text,aloud=false){
    if(!text||text.length>80||/^(note|notes|focus|help|time|date|clear notes|stop focus)( |$)/i.test(text))return false
    const start=revision
    deviceBusy=true
    let found=false
    try{found=(await bridge.appMatch({name:text})).found}
    catch(e){
      if(e.code!=='UNIMPLEMENTED'){
        report('App lookup failed. Retry or select Ask Groq directly.')
        return true
      }
    }finally{deviceBusy=false}
    if(start!==revision||document.hidden)return true
    if(!found)return false
    if(!aloud&&$('chat-input').value.trim()!==text)return true
    return device('open '+text,aloud)
  }
  let deviceBusy=false
  function device(text,aloud=false,shortcut=false){
    const webRequest=text.match(/^(?:browse|research online|search (?:the )?web for|open browser to|open(?= +https:\/\/)) +(.+)$/i)
    if(webRequest||/^open browser$/i.test(text)){
      browse(webRequest?.[1]||'')
      if(!shortcut)$('chat-input').value=''
      return true
    }
    if(/^(read screen|scroll up|scroll down|show buttons|click|press|tap|type|expect|run routine|screen help)( |$)/i.test(text)){
      const tip='Use the floating Mochi panel above the target app for screen commands.'
      message('assistant',tip);report(tip);return true
    }
    if(!isDeviceCommand(text))return false
    if(deviceBusy||current||busy()){report('Finish the current request first.');return true}
    const original=$('chat-input').value
    const start=revision
    deviceBusy=true
    if(!shortcut)$('chat-input').value=''
    $('device-result').textContent='Working…'
    message('user',text)
    report('Running on your phone…')
    bridge.deviceCommand({text}).then(async reply=>{
      message('assistant',reply.text)
      $('device-result').textContent=reply.text
      report(reply.text)
      if(aloud&&!document.hidden)await say(reply.text)
    }).catch(e=>{
      const error=e.message||'Device command unavailable.'
      if(!shortcut&&start===revision&&!$('chat-input').value)$('chat-input').value=original
      $('device-result').textContent=error
      message('assistant',error)
      report(error)
    })
      .finally(()=>deviceBusy=false)
    return true
  }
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
    catch(e){if(speaking===id){idle();report(e.message)}}
  }
  async function listen(mode){
    if(speaking||busy()){cancel();idle();return}
    if(listening||deviceBusy||current)return
    if($('chat-input').value.trim()){report('Finish the draft in Chat first.');return}
    if(!localStorage.getItem('phone.speech')){
      if(!confirm('Android speech recognition may process audio online. Tap to talk runs local commands. Dictate lets you review text. Speak to AI sends one phrase to Ollama. Talk to Groq sends one transcript to Groq.'))return
      localStorage.setItem('phone.speech','yes')
    }
    listening=true
    report('Listening…');react('curious')
    try{
      const {text}=await bridge.listen({language:$('language').value})
      const phrase=text.trim()
      if(!phrase)return idle()
      if(phrase.length>500){report('Please use a shorter phrase.');return}
      if(mode==="groq"){await groq(phrase,true);return}
      if(mode==='draft'){$('chat-input').value=phrase;report('Review before sending.');return}
      if(mode==='ai'&&$('ai').checked){ask(phrase);return}
      const command=phrase.replace(/[.?!]$/,'').trim().replace(/^focus (\d+) minutes?$/i,'focus $1')
      if(/^clear notes$/i.test(command)&&!confirm('Clear all notes?'))return idle()
      if(device(command,true)||await byName(command,true))return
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
    if(!device(command))local(command)
  }
  document.addEventListener('visibilitychange',receive)
  window.addEventListener('focus',receive)
  receive()
  return {say,stop,route,hint,device,byName,invalidate,pending:()=>!!current||deviceBusy}
}
