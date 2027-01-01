import {planStep} from './actions.js'
export function parseReminder(line,now=Date.now()){
  const s=line.trim().replace(/^remind me (?:to )?/i,'')
  const rel=s.match(/^(.+?) in (\d{1,4}) (minutes?|mins?|hours?|days?)$/i)
  if(rel && +rel[2]){
    const due=new Date(now)
    const unit=rel[3][0].toLowerCase()
    if(unit==='d')due.setDate(due.getDate()+Number(rel[2]))
    else due.setTime(now+Number(rel[2])*(unit==='h'?3600000:60000))
    return {title:rel[1],due:+due,repeat:'once'}
  }
  const abs=s.match(/^(.+?) (tomorrow |daily |weekly )?at (\d{1,2}):(\d{2})$/i)
  if(!abs||+abs[3]>23||+abs[4]>59)throw Error('Try “Study SQL in 20 minutes” or “Review notes daily at 18:30”.')
  const due=new Date(now),when=abs[2]?.trim().toLowerCase()
  due.setHours(+abs[3],+abs[4],0,0)
  if(when==='tomorrow'||+due<=now)due.setDate(due.getDate()+1)
  return {title:abs[1],due:+due,repeat:['daily','weekly'].includes(when)?when:'once'}
}
export function quiet(now,start,end){
  const h=now.getHours()*60+now.getMinutes()
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
  const a=minutes(start),b=minutes(end)
  return a>b?h>=a||h<b:h>=a&&h<b
}
export function complete(task,now){
  if(task.repeat==='once')return {...task,done:true}
  const date=new Date(task.due)
  do date.setDate(date.getDate()+(task.repeat==='weekly'?7:1))
  while(+date<=now)
  return {...task,due:+date,notified:false,snooze:0}
}
export function steps(items){
  if(!Array.isArray(items)||!items.length||items.length>12)throw Error('Expect 1–12 actions.')
  return items.map(item=>{
    if(!item||!['list','read','folder','create','app','web','search'].includes(item.op)||
      typeof item.target!=='string'||item.target.length>2048||typeof (item.body??'')!=='string'||
      Object.keys(item).some(k=>!['op','target','body'].includes(k)))throw Error('Unsupported action.')
    return planStep(item.op,item.target,item.body??'')
  })
}
export function instructions(text){
  return steps(text.split(/\s+then\s+|\n/i).map(line=>{
    const m=line.trim().match(/^(open|launch|search for|create folder|read|list|create file)\s+(.+)$/i)
    if(!m)throw Error('Try “open Calculator then search for Python” or use AI draft.')
    let target=m[2],body=''
    const verb=m[1].toLowerCase()
    let op=({'search for':'search','create folder':'folder','create file':'create',read:'read',list:'list'})[verb]||(/^https:/i.test(target)?'web':'app')
    if(op==='app')target=target[0].toUpperCase()+target.slice(1).toLowerCase()
    if(op==='create')[target,body='']=target.split(/ with text /i,2)
    return {op,target,body}
  }))
}
export function validatePack(p){
  if(!p||p.version!==1||typeof p.name!=='string'||!p.name.trim()||p.name.length>48||
    Object.keys(p).some(k=>!['version','name','steps','theme','outfit'].includes(k))||
    (p.theme&&!['Lagoon','Plum','Contrast'].includes(p.theme))||
    (p.outfit&&!['Classic','Engineer','Researcher','Reader','Racer'].includes(p.outfit)))throw Error('Invalid v1 pack')
  if(p.steps)steps(p.steps)
  if(!p.steps&&!p.theme&&!p.outfit)throw Error('Empty pack')
  return p
}
