const labels = {list:'List folder',read:'Load document',folder:'Create folder',create:'Create document',edit:'Save edited document',app:'Launch app',web:'Open HTTPS link',search:'Search the web'}
const historyKey='mochi.actions.v1'

export function planStep(op,target,body='',loaded=null){
  if(!Object.hasOwn(labels,op)) throw Error('Unknown action')
  target=target.trim()
  if(!target && op!=='list')throw Error('Enter a target.')
  if(op==='app'&&!['Notepad','Calculator'].includes(target))throw Error('Unsupported app')
  if(op==='search'){
    target='https://duckduckgo.com/?q='+encodeURIComponent(target)
    op='web'
  }
  if(op==='web'){
    const url=new URL(target)
    if(url.protocol!=='https:'||url.username||url.password)throw Error('Use HTTPS without credentials.')
    target=url.href
  }
  if(op==='edit'&&loaded?.target!==target)throw Error('Load this exact document before editing.')
  if(!['edit','create'].includes(op))body=''
  if(new TextEncoder().encode(body).length>65536)throw Error('Document exceeds 64 KiB.')
  return Object.freeze({op,target,body,original:op==='edit'?loaded.text:''})
}

export async function runPlan(steps,{approve,execute,record,signal}){
  for(const step of steps){
    if(signal.aborted)return 'Stopped'
    if(!await approve(step)||signal.aborted){record(step,'Cancelled');return 'Cancelled'}
    try{
      await execute(step)
      record(step,'Completed')
    }catch(error){
      record(step,'Failed')
      throw error
    }
    if(signal.aborted)return 'Stopped after current action'
  }
  return 'Completed'
}

export function setupActions(invoke,storage,prepare){
  const d=document.querySelector('#actions')
  const el=id=>d.querySelector('#'+id)
  d.innerHTML=`
  <header><h2>Desktop actions</h2><button id="leave">Close</button></header>
  <p id="platform"></p>
  <section><button id="connect">Choose project folder</button><button id="revoke">Disconnect</button></section>
  <small id="root"></small>
  <label>Action<select id="operation"></select></label>
  <label id="path-label"><span id="target-label"></span><input id="target" maxlength="2048"></label>
  <label id="apps">Application<select id="app"><option>Calculator</option><option>Notepad</option></select></label>
  <label id="editor">Document contents<textarea rows="7" id="document" spellcheck="false"></textarea></label>
  <section><button id="add">Add step</button><button id="clear-plan">Clear steps</button></section>
  <ol id="steps"></ol>
  <button id="run">Review & run</button><button id="stop" hidden>Stop remaining steps</button>
  <section hidden id="approval"><strong>Approve this step?</strong><pre id="preview"></pre><button id="allow">Approve once</button><button id="deny">Cancel plan</button></section>
  <output id="result" role="status"></output>
  <pre id="results"></pre>
  <details><summary>Action history</summary><p>Last 50 actions on this device. Names, URLs and contents are omitted.</p><button id="erase">Clear history</button><ol id="history"></ol></details>`
  const op=el('operation'), target=el('target'), editor=el('document'), result=el('result')
  for(const [key,name] of Object.entries(labels))op.add(new Option(name,key))
  let root='',loaded=null,queue=[],controller,respond,history=[]
  try{
    const saved=JSON.parse(storage.getItem(historyKey)||'[]')
    if(Array.isArray(saved))history=saved.filter(x=>typeof x==='string').slice(0,50)
  }catch{}
  function drawHistory(){
    el('history').replaceChildren(...history.map(text=>Object.assign(document.createElement('li'),{textContent:text})))
    try{storage.setItem(historyKey,JSON.stringify(history))}catch{el('platform').textContent='History available only this session.'}
  }
  function record(step,status){
    history.unshift(new Date().toLocaleString()+' · '+labels[step.op]+' · '+status)
    history.length=Math.min(history.length,50)
    drawHistory()
  }
  el('erase').onclick=()=>{history=[];drawHistory()}
  function draw(){
    el('root').textContent=root||'No folder connected'
    el('steps').replaceChildren(...queue.map((s,i)=>{
      const li=document.createElement('li')
      li.textContent=labels[s.op]+' · '+(s.target||'Project root')+' '
      const remove=document.createElement('button')
      remove.textContent='Remove'
      remove.onclick=()=>{queue.splice(i,1);draw()}
      li.append(remove)
      return li
    }))
    el('run').disabled=!invoke||!queue.length
    el('connect').disabled=!invoke
    el('revoke').disabled=!root
  }
  function change(){
    const type=op.value
    el('apps').hidden=type!=='app'
    el('path-label').hidden=type==='app'
    el('editor').hidden=!['create','edit'].includes(type)
    el('target-label').textContent=type==='web'?'HTTPS address':type==='search'?'Search terms':type==='list'?'Folder (blank for project root)':'Relative path'
    target.placeholder=type==='web'?'https://…':type==='search'?'Search query':type==='folder'?'docs':'docs/plan.md'
    target.value=type==='edit'?loaded?.target||'':''
    editor.value=type==='edit'?loaded?.text||'':''
  }
  op.onchange=change
  function clear(){
    queue=[];loaded=null;op.value='list';change()
    el('results').textContent=el('preview').textContent=result.textContent=''
    draw()
  }
  async function connect(revoke){
    const draft=!root && !revoke ? queue : []
    root=''
    clear()
    el('connect').disabled=true
    el('leave').disabled=true
    try{root=await invoke('choose_folder',{revoke});queue=draft}
    catch(e){result.textContent=String(e)}
    finally{el('leave').disabled=false;draw()}
  }
  el('connect').onclick=()=>connect(false)
  el('revoke').onclick=()=>connect(true)
  el('clear-plan').onclick=()=>{queue=[];draw()}
  el('add').onclick=()=>{
    try{
      const step=planStep(op.value,op.value==='app'?el('app').value:target.value,editor.value,loaded)
      if(invoke&&!root&&!['app','web'].includes(step.op))throw Error('Connect a folder first.')
      if(queue.length>=12)throw Error('Limit 12 steps.')
      queue.push(step)
      result.textContent='Step added. Changes to the editor won’t change queued steps.'
      draw()
    }catch(e){result.textContent=e.message}
  }
  function approve(step){
    const file=!['app','web'].includes(step.op)
    el('preview').textContent=[labels[step.op],file?root:'',step.target,
      step.op==='edit'?'Original\n'+step.original:'',
      ['create','edit'].includes(step.op)?'New contents\n'+step.body:''].filter(Boolean).join('\n')
    el('approval').hidden=false
    el('deny').focus()
    return new Promise(resolve=>{respond=ok=>{respond=null;el('approval').hidden=true;el('preview').textContent='';resolve(ok)}})
  }
  el('allow').onclick=()=>respond?.(true)
  el('deny').onclick=()=>respond?.(false)
  function stop(){controller?.abort();respond?.(false)}
  el('stop').onclick=stop
  d.oncancel=e=>{if(controller||el('leave').disabled){e.preventDefault();stop()}}
  el('run').onclick=async()=>{
    if(!invoke||controller)return
    controller=new AbortController()
    el('results').textContent=''
    result.textContent='Waiting for approval'
    for(const field of d.querySelectorAll('button,input,textarea,select'))field.disabled=!['allow','deny','stop'].includes(field.id)
    el('stop').hidden=false
    try{
      result.textContent=await runPlan(queue,{approve,record,signal:controller.signal,execute:async step=>{
        result.textContent='Running '+labels[step.op]
        const value=await invoke('desktop_action',{...step})
        if(step.op==='read'){
          loaded={target:step.target,text:value}
          op.value='edit';change()
        }else if(step.op==='edit'){loaded={target:step.target,text:step.body};op.value='edit';change()}
        el('results').textContent+=labels[step.op]+' · '+step.target+'\n'+(step.op==='read'?'Loaded into editor':value||'Empty')+'\n'
      }})
    }catch(e){result.textContent='Stopped. '+String(e)}
    finally{
      controller=null
      queue=[]
      el('stop').hidden=true
      for(const field of d.querySelectorAll('button,input,textarea,select'))field.disabled=false
      draw()
    }
  }
  document.querySelector('#actions-open').onclick=()=>{
    prepare()
    el('platform').textContent=invoke?'Each step needs approval. Stop skips future steps. Completed actions remain. Use trusted folders only.':'Browser preview. Plan steps here and run them in the Windows app.'
    drawHistory();draw();change();d.showModal()
  }
  el('leave').onclick=()=>d.close()
  d.onclose=()=>{clear();if(root)connect(true)}
  return steps=>{document.querySelector("#actions-open").click();queue=[...steps];draw();result.textContent="Draft only. Connect a folder before running file steps.";if(queue.some(s=>!["web","app"].includes(s.op)))el("run").disabled=true}
}
