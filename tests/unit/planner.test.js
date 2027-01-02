import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseReminder,quiet,complete,instructions,steps,validatePack} from '../../src/companion/planner.js'
const now=+new Date(2027,0,1,20)
test('relative and recurring reminders use local time',()=>{
  assert.equal(parseReminder('Remind me to study in 5 minutes',now).due,now+300000)
  const task=parseReminder('Study daily at 19:30',now)
  assert.equal(task.due,+new Date(2027,0,2,19,30))
  assert.equal(complete(task,+new Date(2027,0,7,22)).due,+new Date(2027,0,8,19,30))
  assert.throws(()=>parseReminder('Task at 25:60',now))
})
test('quiet hours wrap midnight with exclusive end',()=>{
  for(const h of [22,23,0,7])assert.ok(quiet(new Date(2027,0,1,h),'22:00','08:00'))
  assert.equal(quiet(new Date(2027,0,1,8),'22:00','08:00'),false)
  assert.equal(quiet(new Date(now),'11:00','11:00'),false)
})
test('planner excludes arbitrary and destructive steps',()=>{
  assert.deepEqual(instructions('open notepad then search for ML').map(x=>x.op),['app','web'])
  for(const op of ['delete','edit','shell'])assert.throws(()=>steps([{op,target:'a'}]))
  assert.throws(()=>steps([{op:'web',target:'file:///secret'}]))
})
test('pack validation rejects executable fields and unknown versions',()=>{
  assert.throws(()=>validatePack({version:1,name:'Unsafe',theme:'Plum',script:'run'}))
  assert.throws(()=>validatePack({version:2,name:'Future',theme:'Plum'}))
  assert.throws(()=>validatePack({version:1,name:'Unsafe',steps:[{op:'app',target:'cmd.exe'}]}))
})
