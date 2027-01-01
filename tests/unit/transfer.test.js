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
