import test from 'node:test'
import assert from 'node:assert/strict'
import {conversation} from '../../src/companion/dialogue.js'
const frame = (content,done=false)=>JSON.stringify({message:{content},done})
test('split UTF-8 and final frame without newline', async()=>{
  const bytes = new TextEncoder().encode(frame('Hi 🌸')+'\n'+frame('!',true))
  const seen=[]
  const chat=conversation(async()=>new Response(new ReadableStream({start(c){
    for(const b of bytes)c.enqueue(Uint8Array.of(b))
    c.close()
  }})))
  assert.equal(await chat.ask('hi','model',{display:v=>seen.push(v)}),'Hi 🌸!')
  assert.deepEqual(seen,['Hi 🌸','Hi 🌸!'])
})
test('interruption and cancellation exclude incomplete turns',async()=>{
  const requests=[]
  const chat=conversation(async(_,options)=>{
    requests.push(JSON.parse(options.body))
    return new Response(frame('partial')+'\n'+(requests.length===1?'':frame(' end',true)))
  })
  await assert.rejects(chat.ask('first','model'))
  await assert.rejects(chat.ask('second','model',{display:()=>chat.cancel()}))
  await chat.ask('third','model')
  assert.equal(requests[2].messages.length,2)
})
