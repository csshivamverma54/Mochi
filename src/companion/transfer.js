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
    const list=[...new Set([...x,...y])]
    if(!Array.isArray(y)||list.length>max||list.some(s=>typeof s!=='string'||!s.trim()||s.length>len))throw Error('Invalid entries or storage limit exceeded.')
    return list
  }
  const facts=strings(a.facts,b.facts,64,160),notes=strings(a.notes,b.notes,50,400)
  const tasks=[...a.tasks]
  if(!Array.isArray(b.tasks))throw Error('Invalid tasks.')
  for(const t of b.tasks){
    if(typeof t.title!=='string'||!t.title.trim()||t.title.length>180||!Number.isSafeInteger(t.due)||t.due<1||t.due>8640000000000000||!['once','daily','weekly'].includes(t.repeat))throw Error('Invalid task.')
    if(!tasks.some(x=>x.title===t.title&&x.due===t.due&&x.repeat===t.repeat))
      tasks.push({title:t.title,due:t.due,repeat:t.repeat,paused:true})
  }
  if(tasks.length>100)throw Error('Limit 100 tasks.')
  return {facts,notes,tasks}
}
