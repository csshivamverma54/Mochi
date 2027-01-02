const utf=new TextEncoder()
const encode=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
async function key(pass,salt){
  if(pass.length<12)throw Error('Choose at least 12 characters.')
  const base=await crypto.subtle.importKey('raw',utf.encode(pass),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(data,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(pass,salt),utf.encode(JSON.stringify(data)))
  return ['MOCHI1',encode(salt),encode(iv),encode(new Uint8Array(cipher))].join('.')
}
export async function unseal(text,pass){
  if(text.length>1200000)throw Error('File too large.')
  const [tag,s,i,c,...rest]=text.trim().split('.')
  if(tag!=='MOCHI1'||rest.length||s?.length!==24||i?.length!==16)throw Error('Invalid backup.')
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(i)},await key(pass,decode(s)),decode(c))
  return JSON.parse(new TextDecoder().decode(plain))
}
export function merge(a,b){
  function strings(x,y,max,len){
    if(!Array.isArray(x)||!Array.isArray(y))throw Error('Invalid entries.')
    const seen=new Set(x),list=[...x]
    for(const item of y)if(!seen.has(item)){seen.add(item);list.push(item)}
    if(list.length>max||list.some(s=>typeof s!=='string'||!s.trim()||s.length>len))throw Error('Invalid entries or storage limit exceeded.')
    return list
  }
  const facts=strings(a.facts,b.facts,64,160),notes=strings(a.notes,b.notes,50,400)
  const tasks=[...a.tasks]
  if(!Array.isArray(b.tasks))throw Error('Invalid tasks.')
  for(const t of b.tasks){
    if(typeof t.title!=='string'||!t.title.trim()||t.title.length>180||!Number.isSafeInteger(t.due)||t.due<1||t.due>8640000000000000||!['once','daily','weekly'].includes(t.repeat))throw Error('Invalid task.')
    if(t.snooze!=null&&(!Number.isSafeInteger(t.snooze)||t.snooze<0||t.snooze>8640000000000000))throw Error('Invalid snooze.')
    if(!tasks.some(x=>x.title===t.title&&x.due===t.due&&x.repeat===t.repeat))
      tasks.push({title:t.title,due:t.due,repeat:t.repeat,paused:true,...(t.snooze>t.due?{snooze:t.snooze}:{})})
  }
  if(tasks.length>100)throw Error('Limit 100 tasks.')
  return {facts,notes,tasks}
}

// WebView storage has no multi-key transaction. Restore the original values
// if a later write fails (for example when the device quota is exhausted).
export function restoreLocal(storage,desk,next){
  const writes=[
    ['mochi.notes.v1',JSON.stringify(next.notes)],
    ['mochi.desk.v1',JSON.stringify({...desk,tasks:next.tasks})],
    ['mochi.facts.v1',JSON.stringify(next.facts)]
  ]
  const original=writes.map(([key])=>storage.getItem(key))
  const changed=[]
  try{
    for(const [i,[key,value]] of writes.entries()){
      if(original[i]===value)continue
      storage.setItem(key,value)
      changed.push(i)
    }
  }catch(error){
    for(const i of changed.reverse()){
      const key=writes[i][0]
      if(original[i]===null)storage.removeItem(key)
      else storage.setItem(key,original[i])
    }
    throw error
  }
}
