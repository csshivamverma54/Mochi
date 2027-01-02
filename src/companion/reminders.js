import {quiet} from './planner.js'

export function upcoming(data, now=Date.now()){
  const notifications=[]
  for(const task of data.tasks){
    if(task.paused||task.done)continue
    const at=new Date(task.snooze||task.due)
    if(!Number.isFinite(+at))throw Error('Invalid reminder time.')
    // Defer first. Reopening during quiet hours must retain a pending alert.
    if(quiet(at,data.from,data.until)){
      const [hour,minute]=data.until.split(':').map(Number)
      if(at.getHours()*60+at.getMinutes()>=hour*60+minute)at.setDate(at.getDate()+1)
      at.setHours(hour,minute,0,0)
    }
    if(+at<=now)continue
    notifications.push({id:notifications.length+1,title:'Mochi',body:'A reminder is due. Open Tasks to review.',schedule:{at}})
  }
  return notifications
}

export async function syncReminders(plugin,data,request=false,now=Date.now()){
  const notifications=data.phoneAlerts?upcoming(data,now):[]
  const existing=await plugin.getPending()
  if(data.phoneAlerts){
    const permission=request?await plugin.requestPermissions():await plugin.checkPermissions()
    if(permission.display!=='granted')throw Error('Permission unavailable.')
    // Android replaces timers with the same ID. Avoid clearing all timers before scheduling.
    if(notifications.length)await plugin.schedule({notifications})
  }
  const ids=new Set(notifications.map(n=>n.id))
  const stale=existing.notifications.filter(n=>!ids.has(n.id))
  if(stale.length)await plugin.cancel({notifications:stale})
}
