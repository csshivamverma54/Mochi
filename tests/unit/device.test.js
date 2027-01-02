import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isDeviceCommand} from '../../src/companion/device.js'
test('explicit local Android command recognition',()=>{
  for(const command of ['Open YouTube','launch Camera.','what is my battery level?','battery status'])assert.equal(isDeviceCommand(command),true)
  for(const text of ['Who was Ashoka?','note open YouTube','how to open a file','open','', 'launch '+ 'x'.repeat(81)])assert.equal(isDeviceCommand(text),false)
})
