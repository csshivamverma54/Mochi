import {test} from 'node:test'
import assert from 'node:assert/strict'
import {suggest,reaction,retrieve} from '../../src/companion/context.js'
test('suggests preferences but skips questions and likely secrets',()=>{
  assert.equal(suggest('I prefer short examples.'),'I prefer short examples')
  assert.equal(suggest('My goal is password recovery'),'')
  assert.equal(suggest('What do I like?'),'')
})
test('expressions respond to frustration, success and thanks',()=>{
  assert.deepEqual(['I am stuck','I passed','Thanks'].map(t=>reaction(t)[0]),['curious','excited','shy'])
})
test('normalized semantic ranking skips unrelated facts and rejects invalid vectors',async()=>{
  const signal = new AbortController().signal
  const mock = embeddings=>async()=>Response.json({embeddings})
  assert.deepEqual(await retrieve('cats',['music','pets','animals'],signal,mock([[1,0],[0,3],[9,3],[1,0]])),['animals','pets'])
  await assert.rejects(retrieve('a',['b'],signal,mock([[1],[0]])))
})
