import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seal,unseal,merge} from '../../src/companion/transfer.js'
const data={notes:['study'],facts:['I like SQL'],tasks:[{title:'read',due:1770000000000,repeat:'once'}]}
test('encrypted transfer round trip and wrong password',async()=>{
 const s=await seal(data,'sample phrase for testing')
 assert.ok(!s.includes('study'))
 assert.deepEqual(await unseal(s,'sample phrase for testing'),data)
 await assert.rejects(unseal(s,'wrong sample phrase'))
})
test('import deduplicates, pauses new reminders and rejects invalid tasks',()=>{
 const next=merge({notes:[],facts:[],tasks:[]},data)
 assert.ok(next.tasks[0].paused)
 assert.deepEqual(merge(next,data),next)
 assert.throws(()=>merge(data,{...data,tasks:[{}]}))
})
test('merging a backup never removes existing duplicate notes or skips new facts',()=>{
 const prior={notes:['study','study'],facts:['a','a'],tasks:[]}
 const incoming={notes:['study','new','new'],facts:['a','b'],tasks:[]}
 const next=merge(prior,incoming)
 assert.deepEqual(next.notes,['study','study','new'])
 assert.deepEqual(next.facts.slice(prior.facts.length),['b'])
})
test('restoring a snoozed reminder preserves its pending time',()=>{
 const incoming={...data,tasks:[{...data.tasks[0],snooze:data.tasks[0].due+600000}]}
 const merged=merge({notes:[],facts:[],tasks:[]},incoming)
 assert.equal(merged.tasks[0].snooze,incoming.tasks[0].snooze)
})
import {restoreLocal} from '../../src/companion/transfer.js'
test('Android import rolls back partial writes when storage runs out',()=>{
  const initial=[['mochi.notes.v1','["old"]'],['mochi.desk.v1','{"tasks":[],"packs":[]}']]
  for(const failure of ['mochi.notes.v1','mochi.desk.v1','mochi.facts.v1']){
    const map=new Map(initial)
    const storage={getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k),setItem(k,v){
      if(k===failure)throw Error('quota')
      map.set(k,v)
    }}
    assert.throws(()=>restoreLocal(storage,{packs:[]},data),/quota/)
    assert.deepEqual([...map],initial)
  }
})
test('invalid snooze timestamps are rejected before import',()=>{
  assert.throws(()=>merge(data,{...data,tasks:[{...data.tasks[0],snooze:'tomorrow'}]}))
})
