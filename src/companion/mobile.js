import {Capacitor} from '@capacitor/core'
import {seal,unseal,merge} from './transfer.js'
export const mobile=Capacitor.getPlatform()==='android'
const $=id=>document.getElementById(id)
let tail=Promise.resolve()
export function schedulePhone(data,request=false){
  if(!mobile)return
  tail=tail.then(async()=>{
    const {LocalNotifications:n}=await import('@capacitor/local-notifications')
    const existing=await n.getPending()
    if(existing.notifications.length)await n.cancel(existing)
    if(!data.phoneAlerts)return
    const permission=request?await n.requestPermissions():await n.checkPermissions()
    if(permission.display!=='granted')throw Error()
    const notifications=[]
    for(const t of data.tasks){
      if(t.paused||t.done)continue
      const at=new Date(t.snooze||t.due)
      if(at<=new Date())continue
      const time=at.toTimeString().slice(0,5),a=data.from,b=data.until
      if(a>b?time>=a||time<b:time>=a&&time<b){
        if(time>=a&&a>b)at.setDate(at.getDate()+1)
        at.setHours(...b.split(':').map(Number),0,0)
      }
      notifications.push({id:notifications.length+1,title:'Mochi',body:'A reminder is due. Open Tasks to review.',schedule:{at}})
    }
    if(notifications.length)await n.schedule({notifications})
  }).catch(()=>{$('desk-status').textContent='Phone notifications unavailable. Check Android permissions.'})
}
export function setupMobile({storage,getFacts,addFact}){
  if(mobile){
    document.body.classList.add('phone')
    $('actions-open').hidden=true
    $('snap').hidden=true
    $('login').parentElement.hidden=true
    $('model-row').nextElementSibling.textContent='Ask AI requires Ollama on this phone or a trusted HTTPS Ollama server. Your computer’s localhost is separate.'
    const server=document.createElement('input')
    server.placeholder='https://your-private-server'
    server.type='url'
    server.setAttribute('aria-label','Optional Ollama HTTPS origin')
    $('ai').parentElement.after(server)
    server.onchange=()=>{
      window.mochiOrigin=''
      $('ai').checked=false
      $('ai').dispatchEvent(new Event('change'))
      if(!server.value)return
      try{
        const u=new URL(server.value)
        if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error()
        if(confirm('Send AI prompts, selected memories and approved reviews to '+u.origin+' for this session? Only use a trusted private server.')){window.mochiOrigin=u.origin;return}
      }catch{alert('Enter an HTTPS origin without credentials or paths.')}
      server.value=''
    }
    import('@capacitor/app').then(({App})=>App.addListener('backButton',()=>{
      const d=document.querySelector('dialog[open]')
      if(d){if(d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();return}
      if(!$('chat-panel').hidden)$('chat-hide').click()
      else if(!$('settings-panel').hidden)$('settings-hide').click()
      else App.minimizeApp()
    })).catch(()=>{})
  }
  const transfer=document.createElement('details')
  transfer.id='transfer'
  transfer.innerHTML=`<summary>Transfer between devices</summary>
    <p>Encrypted copy of notes, saved facts and unfinished tasks. Keep the passphrase separate. Imported reminders start paused.</p>
    <input type="password" id="passphrase" placeholder="Passphrase · 12+ characters" autocomplete="off">
    <button id="export-data">Create encrypted copy</button>
    <input id="load-data" aria-label="Select encrypted copy" type="file">
    <textarea id="payload" rows="3" placeholder="Or paste encrypted copy"></textarea>
    <button id="merge-data">Preview import</button><output id="transfer-log"></output>`
  $('settings-panel').append(transfer)
  const status=t=>$('transfer-log').textContent=t
  function snapshot(){
    const desk=JSON.parse(storage.getItem('mochi.desk.v1')||'{"tasks":[]}')
    return {facts:getFacts(),notes:JSON.parse(storage.getItem('mochi.notes.v1')||'[]'),tasks:desk.tasks}
  }
  $('load-data').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    $('payload').value=''
    if(file.size>1200000)return status('File too large.')
    $('payload').value=await file.text()
  }
  async function work(exporting){
    const pass=$('passphrase').value
    $('export-data').disabled=$('merge-data').disabled=true
    status('Working…')
    try{
      if(exporting){
        const data=snapshot()
        data.tasks=data.tasks.filter(t=>!t.done)
        const text=await seal(data,pass)
        $('payload').value=text
        if(mobile){
          const {Filesystem,Directory,Encoding}=await import('@capacitor/filesystem')
          const {Share}=await import('@capacitor/share')
          const file=await Filesystem.writeFile({path:'Mochi-backup.txt',directory:Directory.Cache,data:text,encoding:Encoding.UTF8})
          await Share.share({files:[file.uri]})
        }else{
          const link=document.createElement('a')
          link.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}))
          link.download='Mochi-backup.txt'
          link.click()
          setTimeout(()=>URL.revokeObjectURL(link.href),30000)
        }
        status('Encrypted copy ready. You can also copy the text above.')
      }else{
        const incoming=await unseal($('payload').value,pass)
        const old=snapshot(),next=merge(old,incoming)
        if(!confirm('Add '+(next.notes.length-old.notes.length)+' notes, '+(next.facts.length-old.facts.length)+' facts and '+(next.tasks.length-old.tasks.length)+' paused reminders? Mochi will reload.'))return status('Cancelled.')
        const desk=JSON.parse(storage.getItem('mochi.desk.v1')||'{"packs":[]}')
        for(const fact of next.facts.slice(old.facts.length))if(!await addFact(fact))throw Error()
        storage.setItem('mochi.notes.v1',JSON.stringify(next.notes))
        storage.setItem('mochi.desk.v1',JSON.stringify({...desk,tasks:next.tasks}))
        location.reload()
      }
    }catch{status('Transfer incomplete. Check the passphrase, file and storage. Existing items are kept.')}
    finally{$('passphrase').value='';$('export-data').disabled=$('merge-data').disabled=false}
  }
  $('export-data').onclick=()=>work(true)
  $('merge-data').onclick=()=>work(false)
}
