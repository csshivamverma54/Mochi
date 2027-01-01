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
  await page.click('#settings-toggle')
  await page.click('#transfer summary')
  await expect(page.locator('#merge-data')).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
})
