import {test,expect} from '@playwright/test'
test('desktop bridge preview, edit approval and revocation',async({page})=>{
  await page.addInitScript(()=>{
    HTMLCanvasElement.prototype.getContext=()=>null
    window.calls=[]
    window.isTauri=true
    window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},invoke:async(cmd,args)=>{
      if(cmd==='memories')return []
      if(cmd==='choose_folder'){window.revoked=args.revoke;return args.revoke?'':'Test folder'}
      if(cmd==='desktop_action'){
        window.calls.push(args)
        return args.op==='read'?'private text':'Saved'
      }
    }}
  })
  await page.goto('/companion.html')
  const click=id=>page.click('#'+id)
  await click('chat-toggle')
  await click('actions-open')
  await click('connect')
  await page.selectOption('#operation','read')
  await page.fill('#target','notes.txt')
  await click('add')
  await click('run')
  expect(await page.evaluate(()=>window.calls.length)).toBe(0)
  await click('allow')
  await expect(page.locator('#document')).toHaveValue('private text')
  await page.fill('#document','confidential replacement')
  await click('add')
  await page.selectOption('#operation','app')
  await click('add')
  await click('run')
  await expect(page.locator('#preview')).toContainText('private text')
  await expect(page.locator('#preview')).toContainText('confidential replacement')
  await click('allow')
  await expect(page.locator('#preview')).toContainText('Calculator')
  await click('deny')
  await expect(page.locator('#result')).toHaveText('Cancelled')
  expect(await page.evaluate(()=>window.calls.map(a=>a.op))).toEqual(['read','edit'])
  expect(await page.evaluate(()=>localStorage.getItem('mochi.actions.v1'))).not.toMatch(/private text|confidential replacement|notes.txt/)
  await click('leave')
  await expect.poll(()=>page.evaluate(()=>window.revoked)).toBe(true)
})
