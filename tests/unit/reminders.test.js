import {test} from 'node:test'
import assert from 'node:assert/strict'
import {upcoming,syncReminders} from '../../src/companion/reminders.js'
const time=(day,hour)=>+new Date(2027,0,day,hour)
const data={phoneAlerts:true,from:'22:00',until:'08:00',tasks:[{due:time(2,23)}]}
test('reopening after midnight retains the delayed notification exactly until quiet hours end',()=>{
  assert.equal(+upcoming(data,time(3,2))[0].schedule.at,time(3,8))
  assert.equal(upcoming(data,time(3,8)).length,0)
  assert.equal(upcoming({...data,from:'08:00'},time(3,2)).length,0)
})
test('daytime quiet hours, completed, paused and snoozed reminders',()=>{
  const tasks=[{due:time(3,10),done:true},{due:time(3,11),paused:true},{due:time(2,9),snooze:time(3,11)}]
  const items=upcoming({...data,from:'10:00',until:'13:00',tasks},time(3,12))
  assert.deepEqual(items.map(n=>+n.schedule.at),[time(3,13)])
})
test('permission denial or a failed schedule does not clear pending reminders',async()=>{
  const calls=[]
  const plugin={getPending:async()=>({notifications:[{id:1},{id:2}]}),checkPermissions:async()=>({display:'denied'}),cancel:async n=>calls.push(n)}
  await assert.rejects(syncReminders(plugin,data,false,time(2,12)))
  plugin.checkPermissions=async()=>({display:'granted'})
  plugin.schedule=async()=>{throw Error('unavailable')}
  await assert.rejects(syncReminders(plugin,data,false,time(2,12)))
  assert.deepEqual(calls,[])
  plugin.schedule=async()=>calls.push('scheduled')
  await syncReminders(plugin,data,false,time(2,12))
  assert.deepEqual(calls,['scheduled',{notifications:[{id:2}]}])
  await syncReminders(plugin,{...data,phoneAlerts:false})
  assert.deepEqual(calls.at(-1),{notifications:[{id:1},{id:2}]})
})
