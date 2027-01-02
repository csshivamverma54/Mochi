import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planStep,runPlan} from '../../src/companion/actions.js'
test('restrict web targets, apps and document snapshots',()=>{
  for(const url of ['file:///a','javascript:alert(1)','https://user:x@example.org'])assert.throws(()=>planStep('web',url))
  assert.throws(()=>planStep('app','cmd'))
  assert.throws(()=>planStep('edit','a.txt','hello',{target:'b.txt',text:''}))
  assert.throws(()=>planStep('create','a.txt','🙂'.repeat(20000)))
  assert.throws(()=>planStep('shell','x'))
  assert.equal(planStep('search','a & b').target,'https://duckduckgo.com/?q=a%20%26%20b')
})
test('denial prevents current and remaining actions',async()=>{
  const actions=[],events=[]
  const result=await runPlan([1,2,3],{signal:new AbortController().signal,approve:v=>v===1,execute:v=>actions.push(v),record:(v,s)=>events.push(s)})
  assert.deepEqual(actions,[1])
  assert.deepEqual(events,['Completed','Cancelled'])
  assert.equal(result,'Cancelled')
})
test('abort during execution finishes only current step',async()=>{
  const c=new AbortController(), actions=[]
  await runPlan([1,2],{signal:c.signal,approve:()=>true,execute:v=>{actions.push(v);c.abort()},record:()=>{}})
  assert.deepEqual(actions,[1])
})
test('errors halt the queue',async()=>{
  const events=[]
  await assert.rejects(runPlan([1,2],{signal:new AbortController().signal,approve:()=>true,execute:()=>{throw Error()},record:(v,s)=>events.push(s)}))
  assert.deepEqual(events,['Failed'])
})
