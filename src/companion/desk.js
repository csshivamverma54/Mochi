import {mobile,schedulePhone} from './mobile.js'
import {parseReminder,quiet,complete,instructions,steps,validatePack} from './planner.js'
import {conversation} from './dialogue.js'

export function setupDesk({storage,invoke,openPlan,updatePreferences,assistant,prepare}){
  const $=id=>document.getElementById(id)
  const desk=$('desk'),ai=conversation()
  desk.innerHTML=`
  <header><h2>Tasks & routines</h2><button id="desk-close">Close</button></header>
  <nav><button data-view="today">Tasks</button><button data-view="routines">Plan</button><button data-view="packs">Packs</button><button data-view="options">Settings</button></nav>
  <output role="status" id="desk-status"></output>
  <div id="today">
    <label>Reminder<input id="natural" maxlength="180" placeholder="Study SQL in 20 minutes"></label>
    <button id="parse">Preview time</button>
    <label>Task<input id="subject" maxlength="180"></label>
    <label>Local date and time<input type="datetime-local" id="when"></label>
    <select id="repeat" aria-label="Repeat"><option value="once">Once</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select>
    <button id="schedule">Save reminder</button>
    <p id="tip"></p><div id="task-list"></div>
  </div>
  <div id="routines" hidden>
    <label>Describe your steps<textarea id="request" rows="4" maxlength="1500" placeholder="Open Calculator then search for SQL examples"></textarea></label>
    <button id="local-plan">Build locally</button><button id="ai-plan">Draft with Ollama</button>
    <p>AI receives only this request and the action format. File edits and automatic execution are excluded. Every step needs approval.</p>
    <pre id="draft"></pre><button id="inspect" hidden>Review steps</button><button id="keep" hidden>Save routine</button>
  </div>
  <div id="packs" hidden>
    <p>Data-only packs can change appearance or suggest steps. No executable plugins. Import only trusted files.</p>
    <input type="file" accept=".json" id="import-pack" aria-label="Import JSON pack">
    <div id="pack-list"></div>
  </div>
  <div id="options" hidden>
    <label>Preferred Ollama chat model<input id="preferred" maxlength="100" placeholder="Use default"></label>
    <button id="save-model">Save model choice</button>
    <p>Use an installed model tag. AI access still requires enabling it in Settings each session.</p>
    <label>Theme<select id="theme"><option>Lagoon</option><option>Plum</option><option>Contrast</option></select></label>
    <label>Local voice<select id="speaker"><option value="">Default English</option></select></label>
    <label>Speech speed<input id="speed" type="range" min="0.6" max="1.5" step="0.1"></label>
    <label><input id="tips" type="checkbox"> Suggest focus sessions</label>
    <label><input id="alerts" type="checkbox"> Windows reminders</label>
    <label><input id="login" type="checkbox" disabled> Start at Windows login</label>
    <label>Quiet from<input type="time" id="from"></label><label>Until<input type="time" id="until"></label>
    <p>Equal times disable quiet hours. Use Hide to tray to keep reminders active. Closing Mochi stops alerts until reopened. Overdue items remain available.</p>
  </div>`
  const key='mochi.desk.v1'
  const status=text=>$('desk-status').textContent=text
  let data={tasks:[],packs:[],theme:'Lagoon',speed:1,speaker:'',from:'22:00',until:'08:00',tips:false,alerts:false}
  let draft=[],version=0,broken=false
  try{
    const saved=JSON.parse(storage.getItem(key))
    if(saved){
      if(!Array.isArray(saved.tasks)||!Array.isArray(saved.packs))throw Error()
      saved.packs.forEach(validatePack)
      Object.assign(data,saved)
    }
  }catch{broken=true;status('Saved data unavailable. Session only.')}
  function save(requestPermission=false){
    try{
      if(broken)throw Error()
      storage.setItem(key,JSON.stringify(data))
      if(mobile)schedulePhone(data,requestPermission)
    }
    catch{status('Could not save changes. Session only.')}
  }
  function button(parent,label,fn){
    const b=document.createElement('button')
    b.textContent=label;b.onclick=fn;parent.append(b)
  }
  function view(id){
    for(const section of ['today','routines','packs','options'])$(section).hidden=section!==id
    for(const b of desk.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===id))
    desk.scrollTop=0
  }
  desk.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view))
  function open(){prepare();view('today');draw();desk.showModal()}
  $('desk-open').onclick=$('due-banner').onclick=open
  $('desk-close').onclick=()=>desk.close()
  desk.onclose=()=>{version++;ai.reset();$('ai-plan').textContent='Draft with Ollama'}
  const local=t=>new Date(t-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16)
  $('parse').onclick=()=>{
    try{
      const task=parseReminder($('natural').value)
      editing=null;$('schedule').textContent='Save reminder'
      $('subject').value=task.title
      $('when').value=local(Math.ceil(task.due/60000)*60000)
      $('repeat').value=task.repeat
      status('Check the local time, then save.')
    }catch(e){status(e.message)}
  }
  $('schedule').onclick=()=>{
    const title=$('subject').value.trim(),due=Date.parse($('when').value)
    if(!title||!(due>Date.now())||local(due)!==$('when').value)return status('Enter a task and a valid future local time.')
    if(!editing&&data.tasks.length>=100)return status('Remove old tasks first. Limit 100.')
    const next={title,due,repeat:$('repeat').value}
    if(editing){
      if(editing.paused)next.paused=true
      if(editing.due===due&&editing.snooze)next.snooze=editing.snooze
      data.tasks[data.tasks.indexOf(editing)]=next
      editing=null
    }
    else data.tasks.push(next)
    $('subject').value=$('natural').value=$('when').value=''
    $('schedule').textContent='Save reminder';status('Reminder saved.');save();draw()
  }
  let editing=null
  function draw(){
    const list=$('task-list')
    list.replaceChildren()
    for(const task of [...data.tasks].sort((a,b)=>Number(!!a.done)-Number(!!b.done)||a.due-b.due)){
      const row=document.createElement('article')
      const title=document.createElement('strong')
      title.textContent=(task.done?'✓ ':'')+task.title
      const detail=document.createElement('p')
      detail.textContent=new Date(task.snooze||task.due).toLocaleString()+' · '+task.repeat
      row.append(title,detail)
      const update=changes=>{Object.assign(task,changes);save();draw()}
      if(!task.done){
        button(row,'Done',()=>update(complete(task,Date.now())))
        button(row,'Snooze 10m',()=>update({snooze:Math.max(task.snooze||task.due,Date.now())+600000,notified:false}))
        button(row,task.paused?'Resume':'Pause',()=>update({paused:!task.paused}))
      }
      button(row,'Edit',()=>{
        editing=task;$('subject').value=task.title;$('repeat').value=task.repeat
        $('when').value=local(task.due);$('schedule').textContent='Update reminder';$('subject').focus()
      })
      button(row,'Delete',()=>{if(confirm('Delete this reminder?')){if(editing===task){editing=null;$('schedule').textContent='Save reminder'}data.tasks=data.tasks.filter(t=>t!==task);save();draw()}})
      list.append(row)
    }
    tick()
  }
  function tick(){
    const now=new Date()
    const active=data.tasks.filter(t=>!t.done&&!t.paused)
    const due=active.filter(t=>(t.snooze||t.due)<=+now)
    const muted=quiet(now,data.from,data.until)||assistant.remainingSeconds()>0
    $('due-banner').hidden=!due.length||muted
    $('due-banner').textContent=due.length+' due · View tasks'
    $('tip').textContent=muted?'Alerts paused during quiet hours or focus.':due.length?due.length+' due now':!active.length?'No active reminders.':''
    if(data.tips&&!muted&&active.length){
      const next=active.sort((a,b)=>(a.snooze||a.due)-(b.snooze||b.due))[0]
      const mins=Math.ceil(((next.snooze||next.due)-now)/60000)
      $('tip').textContent+=' '+(mins<=0?'Start with '+next.title+'.':mins>=25?'You have time for a 25-minute focus session before '+next.title+'.':'Prepare for '+next.title+' in '+mins+' min.')
    }
    if(!muted&&invoke&&data.alerts&&due.some(t=>!t.notified)){
      due.forEach(t=>t.notified=true);save()
      invoke('remind').catch(()=>status('Windows alert unavailable. Check due tasks here.'))
    }
  }
  setInterval(tick,15000)
  document.addEventListener('visibilitychange',tick)
  if(data.preferred)$('model').value=data.preferred
  $('preferred').value=data.preferred||''
  $('save-model').onclick=()=>{
    const tag=$('preferred').value.trim()
    if(tag&&!/^[a-zA-Z0-9._:/-]+$/.test(tag))return status('Enter a valid model tag.')
    data.preferred=tag
    $('model').value=tag||$('model').defaultValue
    $('model').dispatchEvent(new Event('change'))
    status('Model choice updated.');save()
  }
  function voices(){
    const list=$('speaker')
    list.replaceChildren(new Option('Default English',''))
    for(const v of window.speechSynthesis?.getVoices()||[])if(v.localService)list.add(new Option(v.name+' '+v.lang,v.voiceURI))
    list.value=data.speaker
  }
  voices()
  window.speechSynthesis?.addEventListener?.('voiceschanged',voices)
  for(const id of ['theme','speaker','speed','tips','alerts','from','until']){
    const field=$(id),prop=field.type==='checkbox'?'checked':'value'
    field[prop]=data[id]
    field.onchange=()=>{
      if(field.type==='time'&&!field.value){field.value=data[id];return}
      data[id]=field[prop];document.body.dataset.theme=data.theme;save();tick()
    }
  }
  document.body.dataset.theme=data.theme
  $('alerts').disabled=!invoke
  if(mobile){
    const field=$('alerts')
    field.disabled=false
    field.checked=!!data.phoneAlerts
    field.parentElement.lastChild.textContent=' Android reminders'
    field.parentElement.parentElement.querySelector('p:last-child').textContent='Android may delay reminders. Quiet hours move notifications to the next allowed time. Focus mutes the in-app banner only.'
    field.onchange=()=>{
      data.phoneAlerts=field.checked
      save(field.checked)
    }
    if(data.phoneAlerts)schedulePhone(data)
  }
  if(invoke){
    const login=$('login')
    async function startup(enabled){
      login.disabled=true
      try{login.checked=await invoke('startup',{enabled});login.disabled=false}
      catch{login.checked=false;status('Startup setting unavailable.')}
    }
    startup(null)
    login.onchange=()=>startup(login.checked)
  }
  function show(items){
    draft=items
    $('draft').textContent=items.map((s,i)=>(i+1)+'. '+s.op+' · '+s.target+(s.body?'\n'+s.body:'')).join('\n')
    $('inspect').hidden=$('keep').hidden=!items.length
  }
  function cancel(){$('ai-plan').textContent='Draft with Ollama';version++;ai.reset();$('ai-plan').disabled=false;show([])}
  $('request').oninput=cancel
  $('local-plan').onclick=()=>{
    cancel()
    try{show(instructions($('request').value.trim()));status('Review before running.')}catch(e){status(e.message)}
  }
  $('ai-plan').onclick=async()=>{
    if($('ai-plan').textContent==='Cancel draft'){cancel();$('ai-plan').textContent='Draft with Ollama';return}
    if(!$('ai').checked||!$('request').value.trim())return status('Enable local AI in Settings and enter a request.')
    cancel()
    const id=version
    $('ai-plan').textContent='Cancel draft'
    status('Drafting…')
    try{
      const reply=await ai.ask('Return only a JSON array of up to 12 objects with op and target strings, optional body for create. Allowed ops: app (Calculator or Notepad), web (HTTPS), search, list, read, folder, create (new .txt or .md). Use relative paths. Never edit or delete. Return [] if unsupported. Request: '+$('request').value,$('model').value)
      if(id!==version)return
      show(steps(JSON.parse(reply)))
      status('Draft only. Check each action.')
    }catch{if(id===version)status('No valid plan. Try a simpler request or build locally.')}
    finally{if(id===version)$('ai-plan').textContent='Draft with Ollama'}
  }
  $('inspect').onclick=()=>{desk.close();openPlan(draft)}
  const builtins=[{name:'Study session',version:1,theme:'Lagoon',outfit:'Reader',steps:[{op:'app',target:'Notepad'},{op:'app',target:'Calculator'}]},{name:'Research mode',version:1,theme:'Plum',outfit:'Researcher'}]
  function install(p){
    validatePack(p)
    if(JSON.stringify(p).length>64000)throw Error('Routine too large to save.')
    if(data.packs.length>=20||data.packs.some(x=>x.name===p.name))throw Error('Choose a unique name. Limit 20.')
    data.packs.push(p);save();drawPacks();view('packs')
  }
  $('keep').onclick=()=>{
    const name=prompt('Routine name. Steps and document contents are saved locally in plain text.')
    if(name)try{install({name,version:1,steps:draft.map(({op,target,body})=>({op,target,body}))})}catch(e){status(e.message)}
  }
  $('import-pack').onchange=async e=>{
    const file=e.target.files[0];e.target.value=''
    if(!file)return
    try{
      if(file.size>65536)throw Error('Limit 64 KiB.')
      install(JSON.parse(await file.text()))
      status('Added locally. Review before applying.')
    }catch(e){status(e.message)}
  }
  function drawPacks(){
    const list=$('pack-list')
    list.replaceChildren()
    for(const p of [...builtins,...data.packs]){
      const row=document.createElement('article')
      const name=document.createElement('strong')
      name.textContent=[p.name,p.theme,p.outfit].filter(Boolean).join(' · ')
      row.append(name)
      if(p.theme||p.outfit)button(row,'Apply look',()=>{
        if(p.theme){$('theme').value=p.theme;$('theme').onchange()}
        if(p.outfit)updatePreferences({outfit:p.outfit})
        status('Appearance updated.')
      })
      if(p.steps)button(row,'Preview routine',()=>{cancel();$('request').value='';show(steps(p.steps));view('routines')})
      button(row,'Export JSON',()=>{
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}))
        link.download='mochi-pack.json'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),10000)
      })
      if(data.packs.includes(p))button(row,'Remove',()=>{data.packs=data.packs.filter(x=>x!==p);save();drawPacks()})
      list.append(row)
    }
  }
  drawPacks();tick()
}
