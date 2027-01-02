import {test,expect} from '@playwright/test'
test('phone launch, offline commands and transfer controls',async({page})=>{
  await page.setViewportSize({width:360,height:780})
  await page.addInitScript(()=>{
    window.Capacitor={getPlatform:()=> 'android',Plugins:{},isNativePlatform:()=>true}
    window.androidBridge={postMessage:()=>{}}
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await expect(page.locator('body')).toHaveClass(/phone/)
  await page.click('#chat-toggle')
  await expect(page.locator('#actions-open')).toBeHidden()
  await page.fill('#chat-input','note mobile test')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#messages')).toContainText('Saved your note')
  await page.click('#chat-hide')
  await page.click('#settings-toggle')
  await page.click('#transfer summary')
  await expect(page.locator('#merge-data')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
})

test('Android mic reads a command reply and Float starts after permission',async({page})=>{
  await page.setViewportSize({width:390,height:820})
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.calls=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['takeCommand','listen','speak','stopSpeech','floating','status'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        window.calls.push([method,args])
        if(method==='takeCommand')return {text:window.pending||''}
        if(method==='listen')return {text:'Note buy milk.'}
        if(method==='status')return {allowed:true,active:false}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  page.on('dialog',d=>d.accept())
  await page.goto('/companion.html')
  await page.click('#listen')
  await expect.poll(()=>page.evaluate(()=>window.calls.find(([m])=>m==='speak')?.[1].text)).toContain('Saved your note')
  await page.click('#float-open')
  await expect(page.locator('#float-status')).toHaveText('Permission granted')
  await page.click('#floating')
  expect(await page.evaluate(()=>window.calls.find(([m])=>m==='floating')[1].on)).toBe(true)
})

test('floating command opens chat and saves once',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    let pending='Note call home'
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:[{name:'takeCommand',rtype:'promise'}]}],
      nativePromise:async()=>{
        const text=pending
        pending=''
        return {text}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await expect(page.locator('#messages')).toContainText('Saved your note')
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await expect(page.getByText('Note call home',{exact:true})).toHaveCount(1)
})

test('Groq uses explicit controls for text and voice without sending a key through JS',async({page})=>{
  await page.setViewportSize({width:360,height:806})
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.requests=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','groqAsk','listen','speak','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(method==='groqSettings')return {saved:true,memory:false}
        if(method==='takeCommand')return {text:''}
        if(method==='listen')return {text:'How are you?'}
        if(method==='groqAsk'){
          window.requests.push(args)
          return {text:'Hello from the test provider'}
        }
        if(method==='speak')window.spoken=args.text
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  page.on('dialog',d=>d.accept())
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','note keep private')
  await page.press('#chat-input','Enter')
  await page.fill('#chat-input','Explain ML')
  await page.click('#groq-send')
  await expect(page.locator('#messages')).toContainText('Hello from the test provider')
  await page.click('#groq-talk')
  await expect.poll(()=>page.evaluate(()=>window.spoken)).toBe('Hello from the test provider')
  const requests=await page.evaluate(()=>window.requests)
  expect(requests.map(r=>r.text)).toEqual(['Explain ML','How are you?'])
  expect(Object.keys(requests[0]).sort()).toEqual(['id','text','tone'])
})

test('Enter and send arrow route questions to Groq with consent, even with Ollama on',async({page})=>{
  await page.setViewportSize({width:360,height:806})
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.sent=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','groqAsk','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(method==='groqSettings')return {saved:true,memory:false}
        if(method==='groqAsk'){window.sent.push(args.text);return {text:'Test answer'}}
        return {text:''}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#settings-toggle')
  await page.check('#ai')
  await page.click('#settings-hide')
  await page.click('#chat-toggle')
  const input=page.locator('#chat-input')
  await input.fill('Who was Ashoka')
  page.once('dialog',d=>d.dismiss())
  await input.press('Enter')
  await expect(input).toHaveValue('Who was Ashoka')
  expect(await page.evaluate(()=>window.sent)).toEqual([])
  await page.check('#use-groq')
  page.once('dialog',d=>d.accept())
  await page.click('#chat-form button')
  await expect(page.locator('#messages')).toContainText('Test answer')
  await input.fill('note private')
  await input.press('Enter')
  await expect(page.locator('#messages')).toContainText('Saved your note')
  await input.fill('When did he rule?')
  await input.press('Enter')
  expect(await page.evaluate(()=>window.sent)).toEqual(['Who was Ashoka','When did he rule?'])
})

test('Phantom native device commands take precedence over cloud routing',async({page})=>{
  await page.setViewportSize({width:360,height:806})
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.deviceRequests=[]
    window.cloudRequests=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','groqAsk','takeCommand','deviceCommand','listen','speak'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(method==='groqSettings')return {saved:true,memory:false}
        if(method==='takeCommand')return {text:''}
        if(method==='deviceCommand'){window.deviceRequests.push(args.text);return {text:'Native action response'}}
        if(method==='groqAsk'){window.cloudRequests.push(args.text);return {text:'Test answer'}}
        if(method==='listen')return {text:'Battery level'}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  page.on('dialog',d=>d.accept())
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','open YouTube')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#messages')).toContainText('Native action response')
  await page.click('#chat-hide')
  await page.click('#listen')
  await expect.poll(()=>page.evaluate(()=>window.deviceRequests)).toEqual(['open YouTube','Battery level'])
  expect(await page.evaluate(()=>window.cloudRequests)).toEqual([])
})

test('Android controls preserve drafts and show native results',async({page})=>{
  await page.setViewportSize({width:360,height:806})
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['deviceCommand','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>({text:method==='deviceCommand'?args.text+' done':''})
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','private draft')
  await page.click('#chat-hide')
  await page.click('#settings-toggle')
  await page.getByRole('button',{name:'Free storage',exact:true}).click()
  await expect(page.locator('#device-result')).toHaveText('Free storage done')
  await expect(page.locator('#chat-input')).toHaveValue('private draft')
})

test('screen commands stay local and practice launches through the native bridge',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.calls=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','groqAsk','takeCommand','practice'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method)=>{window.calls.push(method);return {saved:true,text:''}}
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','type Python')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#messages')).toContainText('floating Mochi panel')
  await page.click('#chat-hide')
  await page.click('#settings-toggle')
  await page.click('#practice')
  expect(await page.evaluate(()=>window.calls.includes('practice')&&!window.calls.includes('groqAsk'))).toBe(true)
})

test('browser accepts an explicit task and avoids ordinary Groq chat',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.jobs=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','groqAsk','takeCommand','browse'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(['browse','groqAsk'].includes(method))window.jobs.push([method,args.query])
        return {saved:true,text:''}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','search the web for Android tutorials')
  await page.press('#chat-input','Enter')
  await page.fill('#chat-input','https://example.org then find Example')
  await page.click('#mochi-web')
  expect(await page.evaluate(()=>window.jobs)).toEqual([['browse','Android tutorials'],['browse','https://example.org then find Example']])
})

test('bare installed name launches locally while clicks stay out of Groq',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.launched=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['groqSettings','appMatch','deviceCommand','groqAsk','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(method==='appMatch')return {found:args.name==='YouTube'}
        if(['groqAsk','deviceCommand'].includes(method))window.launched.push([method,args.text])
        return {saved:true,text:method==='deviceCommand'?'Launch requested':''}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','YouTube')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#messages')).toContainText('Launch requested')
  await page.fill('#chat-input','click Search')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#messages')).toContainText('floating Mochi panel')
  expect(await page.evaluate(()=>window.launched)).toEqual([['deviceCommand','open YouTube']])
})

test('a slow launcher lookup cannot submit a changed or closed draft',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.effects=[]
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['appMatch','deviceCommand','groqSettings','groqAsk','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        if(method==='appMatch')return new Promise(resolve=>window.release=()=>resolve({found:true}))
        if(['deviceCommand','groqAsk'].includes(method))window.effects.push(method)
        return {saved:true,text:''}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','YouTube')
  await page.press('#chat-input','Enter')
  await page.click('#chat-hide')
  await page.evaluate(()=>window.release())
  expect(await page.evaluate(()=>window.effects)).toEqual([])
  await expect(page.locator('#chat-input')).toHaveValue('YouTube')
})

test('device errors keep the failed command available for retry',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    window.Capacitor={
      PluginHeaders:[{name:'MochiPhone',methods:['deviceCommand','takeCommand'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method)=>{
        if(method==='deviceCommand')throw Error('App no longer available')
        return {text:''}
      }
    }
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  await page.goto('/companion.html')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','open Camera')
  await page.press('#chat-input','Enter')
  await expect(page.locator('#feedback')).toContainText('App no longer available')
  await expect(page.locator('#chat-input')).toHaveValue('open Camera',{timeout:1000})
})

test('Android encrypted restore preserves local notes, memory, preferences and snooze across reload',async({page})=>{
  await page.addInitScript(()=>{
    window.androidBridge={postMessage:()=>{}}
    HTMLCanvasElement.prototype.getContext=()=>null
  })
  const {unseal}=await import('../src/companion/transfer.js')
  const pass='mochi transfer test only'
  const due=Date.now()+3600000
  await page.goto('/companion.html')
  await page.evaluate(due=>{
    localStorage.setItem('mochi.notes.v1',JSON.stringify(['old','incoming']))
    localStorage.setItem('mochi.facts.v1',JSON.stringify(['new memory']))
    localStorage.setItem('mochi.desk.v1',JSON.stringify({packs:[],tasks:[{title:'Read',repeat:'once',due,snooze:due+600000}]}))
  },due)
  await page.reload()
  await page.click('#settings-toggle')
  await page.click('#transfer summary')
  await page.fill('#passphrase',pass)
  await page.click('#export-data')
  await expect(page.locator('#payload')).toHaveValue(/^MOCHI1[.]/)
  const copy=await page.inputValue('#payload')
  expect((await unseal(copy,pass)).notes).toEqual(['old','incoming'])
  await page.goto('/companion.html')
  await page.evaluate(()=>{
    localStorage.setItem('mochi.notes.v1',JSON.stringify(['old','old']))
    localStorage.setItem('mochi.facts.v1',JSON.stringify(['original']))
    localStorage.setItem('mochi.desk.v1',JSON.stringify({theme:'Plum',packs:[],tasks:[]}))
  })
  await page.reload()
  await page.click('#settings-toggle')
  await page.click('#transfer summary')
  await page.fill('#payload',copy)
  await page.fill('#passphrase',pass)
  page.once('dialog',d=>d.accept())
  await Promise.all([page.waitForEvent('load'),page.click('#merge-data')])
  const saved=await page.evaluate(()=>['notes','facts','desk'].map(k=>JSON.parse(localStorage.getItem('mochi.'+k+'.v1'))))
  expect(saved[0]).toEqual(['old','old','incoming'])
  expect(saved[1]).toEqual(['original','new memory'])
  expect(saved[2].theme).toBe('Plum')
  expect(saved[2].tasks[0]).toMatchObject({title:'Read',paused:true,snooze:due+600000})
})
