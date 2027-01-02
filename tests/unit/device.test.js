import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isDeviceCommand} from '../../src/companion/device.js'
test('explicit local Android command recognition',()=>{
  for(const command of ['Open YouTube','launch Camera.','what is my battery level?','battery status'])assert.equal(isDeviceCommand(command),true)
  for(const text of ['Who was Ashoka?','note open YouTube','how to open a file','open','', 'launch '+ 'x'.repeat(81)])assert.equal(isDeviceCommand(text),false)
})
import {deviceKind} from '../../src/companion/device.js'
test('specific commands precede app launch and private notes stay outside automation',()=>{
  for(const [text,kind] of Object.entries({'Open Wi-Fi settings':'settings','Open Camera':'launch','Free storage':'storage','Set volume to 50%':'audio','Undo volume':'audio','Go home':'home','Next track':'media','Alarm at 12:00 pm':'alarm','Set a timer for 5 minutes':'timer','Search YouTube for ML':'youtube','Search Maps for Mumbai':'maps','note pause music':'','How do I change volume?':''}))assert.equal(deviceKind(text),kind)
})
