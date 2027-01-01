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
      PluginHeaders:[{name:'MochiPhone',methods:['listen','speak','stopSpeech','floating','status'].map(name=>({name,rtype:'promise'}))}],
      nativePromise:async(plugin,method,args)=>{
        window.calls.push([method,args])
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
