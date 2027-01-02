import {conversation} from './dialogue.js'
import {capture,extract,snapshot} from './sources.js'

export function setupReview(storage,prepare,express){
  const dialog=document.querySelector('#review')
  const get=id=>dialog.querySelector('#'+id)
  dialog.innerHTML=`
  <form>
    <div class="panel-title"><h2 id="review-heading">Review with Mochi</h2><button type="button" id="discard">Close & clear</button></div>
    <p>Only the reviewed material below goes to Ollama. Remove private details first. No chat history or memories are included.</p>
    <div class="quick-actions"><button type="button" id="snap">Capture once</button><button type="button" id="choose">Open file</button><button type="button" id="remove">Clear source</button></div>
    <input type="file" id="source-file" hidden>
    <p>Paste text or a screenshot, or choose code, logs, UTF-8 text, PDF, DOCX, PNG, JPEG or WebP. Files up to 5 MB. Images need a vision model.</p>
    <img hidden id="shot" alt="Screenshot that will be sent">
    <label>Editable excerpt<textarea id="excerpt" rows="6" maxlength="12000" placeholder="Paste here or edit the extracted text"></textarea></label>
    <button type="button" id="redact">Redact selected text</button>
    <details><summary>Project notes</summary>
    <label>Load a saved project<select id="projects"></select></label>
    <label>Project name (local only)<input id="project-name" maxlength="60"></label>
    <label>Notes<textarea rows="3" id="brief" maxlength="2000"></textarea></label>
    <div class="quick-actions"><button type="button" id="save-project">Save locally</button><button type="button" id="delete-project">Delete project</button></div>
    <p>Saved in plain text on this device. Switching projects clears the review.</p></details>
    <label><span><input type="checkbox" id="include"> Include project notes this time</span></label>
    <label>Task<select id="task"><option>Explain code step by step</option><option>Diagnose error and suggest a fix and test</option><option>Summarize document with supporting excerpts</option><option>Describe screenshot and suggest the next step</option><option>Answer my question</option></select></label>
    <label>Question<input id="question" maxlength="500"></label>
    <label>Installed Ollama model<input id="review-model" required maxlength="100"></label>
    <output id="notice" role="status"></output>
    <button class="primary-button" id="analyze">Send reviewed material once</button>
    <button type="button" id="stop-review" hidden>Stop response</button>
    <pre id="answer" tabindex="0"></pre>
  </form>`
  const form=dialog.querySelector('form'), excerpt=get('excerpt'), shot=get('shot'), notice=get('notice'), answer=get('answer')
  const key='mochi.projects.v1'
  let projects=new Map(), session, controller, serial=0
  form.oninput=()=>{answer.textContent='';notice.textContent=''}
  function clear(){
    serial++
    controller?.abort()
    session?.reset()
    lock(false)
    shot.hidden=true
    shot.removeAttribute('src')
    excerpt.value=get('question').value=answer.textContent=notice.textContent=''
    get('include').checked=false
    get('source-file').value=''
  }
  function lock(active){
    for(const control of form.querySelectorAll('input,textarea,button,select'))
      if(!['discard','stop-review'].includes(control.id))control.disabled=active
    get('stop-review').hidden=!active
  }
  function list(name=''){
    get('projects').replaceChildren(new Option('No project',''),...[...projects.keys()].map(n=>new Option(n,n)))
    get('projects').value=name
  }
  document.querySelector('#review-open').onclick=()=>{
    prepare()
    form.reset()
    clear()
    try{projects=new Map(JSON.parse(storage?.getItem(key)||'[]'))}
    catch{notice.textContent='Project storage unreadable.';projects=new Map()}
    list()
    get('review-model').value=document.querySelector('#model').value
    if (!document.querySelector('#ai').checked) {
      notice.textContent='Local preview only. Enable local AI in Settings to send a review.'
    }
    dialog.showModal()
    dialog.scrollTop=0
  }
  get('discard').onclick=()=>dialog.close()
  dialog.onclose=()=>{clear();express('normal');form.reset();get('brief').value=get('project-name').value=''}
  get('remove').onclick=clear
  get('projects').onchange=()=>{
    clear()
    const name=get('projects').value
    get('project-name').value=name
    get('brief').value=projects.get(name)||''
  }
  function store(remove){
    const name=get('project-name').value.trim(), brief=get('brief').value.trim()
    if(name!==get('projects').value && projects.has(name)){
      notice.textContent='Load that project first to avoid mixing notes.'
      return
    }
    if(!name||(!remove&&!brief)){notice.textContent='Add a project name and notes.';return}
    const next=new Map(projects)
    if(remove){
      if(!projects.has(name)||!confirm('Delete notes for '+name+'?'))return
      next.delete(name)
    }else{
      if(projects.has(name)&&!confirm('Replace notes for '+name+'?'))return
      next.set(name,brief)
    }
    try{storage.setItem(key,JSON.stringify([...next]))}
    catch{notice.textContent='Could not save project.';return}
    projects=next
    list(remove?'':name)
    get('include').checked=false
    if(remove)get('projects').onchange()
    notice.textContent=remove?'Project deleted.':'Notes saved locally.'
  }
  get('save-project').onclick=()=>store(false)
  get('delete-project').onclick=()=>store(true)
  get('redact').onclick=()=>{
    if(excerpt.selectionStart!==excerpt.selectionEnd)excerpt.setRangeText('[redacted]',excerpt.selectionStart,excerpt.selectionEnd,'end')
  }
  async function load(file){
    clear()
    const id=serial
    controller=new AbortController()
    lock(true)
    notice.textContent='Preparing preview…'
    try{
      let image='', text=''
      if(!file)image=await capture(controller.signal)
      else if(/^image\/(png|jpeg|webp)$/.test(file.type)){
        if(file.size>5242880)throw Error('Image exceeds 5 MB.')
        const bitmap=await createImageBitmap(file)
        try{image=snapshot(bitmap,bitmap.width,bitmap.height)}finally{bitmap.close()}
      }else text=await extract(file)
      if(id!==serial)return
      if(image){shot.src=image;shot.hidden=false;get('task').selectedIndex=3}
      else{
        excerpt.value=text.slice(0,12000)
        get('task').selectedIndex=/\.(pdf|docx|txt|md)$/i.test(file.name)?2:0
      }
      notice.textContent=image?'Check the full image. Text redaction does not change image pixels.':'Review the first 12,000 characters at most. PDF extraction covers up to 20 pages.'
    }catch(e){if(id===serial)notice.textContent=file?'Cannot read this file. Try a smaller text excerpt or screenshot.':'Capture unavailable or cancelled. Paste a screenshot instead.'}
    finally{if(id===serial)lock(false)}
  }
  get('snap').onclick=()=>load()
  get('choose').onclick=()=>get('source-file').click()
  get('source-file').onchange=e=>{const file=e.target.files[0];if(file)load(file)}
  dialog.onpaste=e=>{
    const file=e.clipboardData?.files[0]
    if(file&&!get('analyze').disabled){e.preventDefault();load(file)}
  }
  get('stop-review').onclick=()=>{serial++;session?.reset();controller?.abort();lock(false);notice.textContent='Stopped.';express('normal')}
  form.onsubmit=async e=>{
    e.preventDefault()
    if(!document.querySelector('#ai').checked){notice.textContent='Enable local AI in Settings first.';return}
    const notes=get('include').checked?get('brief').value:''
    const image=shot.hidden?undefined:shot.src.split(',')[1]
    if(!image&&!excerpt.value.trim()&&!notes.trim()){notice.textContent='Add material to review.';return}
    const model=get('review-model').value.trim()
    if(!model||!confirm('Send the visible excerpt, question'+(image?', screenshot':'')+(notes?', project notes':'')+' to '+model+' on local Ollama now?'))return
    const id=++serial
    lock(true)
    session=conversation()
    answer.textContent=''
    notice.textContent='Reviewing…'
    express('thinking')
    get('stop-review').scrollIntoView({block:'nearest'})
    const prompt=JSON.stringify({task:get('task').value,question:get('question').value,notes,excerpt:excerpt.value})
    try{
      await session.ask(prompt,model,{image,review:true,style:document.querySelector('#tone').value,display:text=>{if(id===serial)answer.textContent=text}})
      if(id===serial){notice.textContent='Review complete. Verify suggestions before applying.';express('happy')}
    }catch{if(id===serial)notice.textContent='Review incomplete. Check Ollama and model capabilities.'}
    finally{if(id===serial){session.reset();lock(false);get('include').checked=false}}
  }
}
