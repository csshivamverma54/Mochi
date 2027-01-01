import { test, expect } from '@playwright/test'

test('companion renders existing model and local tools; preferences persist', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({width:1280,height:900})
  await page.goto('/companion.html')
  await expect(page.locator('#mochi-canvas')).toHaveAttribute('data-mood','normal')
  await expect(page.locator('#mode-label')).toHaveText('Local companion')
  await expect(page.locator('#pin')).toBeHidden()
  await page.screenshot({path:'test-results/companion-compact.png'})
  await page.locator('#wave').click()
  await expect(page.locator('#mochi-canvas')).toHaveAttribute('data-mood','wave')
  await page.locator('#chat-toggle').click()
  await expect(page.locator('#chat-panel')).toBeVisible()
  const input = page.locator('#chat-input')
  await input.fill('note Finish ML experiments')
  await input.press('Enter')
  await expect(page.locator('#messages')).toContainText('Saved your note on this device.')
  await input.fill('note <img id=unsafe>')
  await input.press('Enter')
  await expect(page.locator('#messages #unsafe')).toHaveCount(0)
  await page.getByRole('button',{name:'Notes',exact:true}).click()
  await expect(page.locator('#messages')).toContainText('Finish ML experiments')
  await input.fill('Tell me a long story')
  await input.press('Enter')
  await expect(page.locator('#messages')).toContainText('Enter runs local commands')
  await page.screenshot({path:'test-results/companion-chat.png'})
  await page.locator('#focus-start').click()
  await expect(page.locator('#focus-box')).toBeVisible()
  await expect(page.locator('#focus-start')).toBeDisabled()
  await expect(page.locator('#state-text')).toHaveText('Focusing')
  await page.locator('#stop-focus').click()
  await expect(page.locator('#focus-box')).toBeHidden()
  await page.locator('#settings-toggle').click()
  await expect(page.locator('#chat-panel')).toBeHidden()
  await page.locator('#outfit').selectOption('Researcher')
  await page.locator('#quality').selectOption('0')
  await page.locator('#motion').uncheck()
  await expect(page.locator('#mochi-canvas')).toHaveAttribute('data-outfit','Researcher')
  await page.screenshot({path:'test-results/companion-settings.png'})
  await page.reload()
  await expect(page.locator('#mochi-canvas')).toHaveAttribute('data-outfit','Researcher')
  await page.locator('#settings-toggle').click()
  await expect(page.locator('#quality')).toHaveValue('0')
  await expect(page.locator('#motion')).not.toBeChecked()
  await page.locator('#chat-toggle').click()
  await page.getByRole('button',{name:'Notes',exact:true}).click()
  await expect(page.locator('#messages')).toContainText('Finish ML experiments')
  expect(errors).toEqual([])
})

test('companion stays accessible on a phone and uses reduced-motion by default', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/companion.html')
  await expect(page.locator('#mochi-canvas')).toHaveAttribute('data-mood','normal')
  await page.locator('#settings-toggle').click()
  await expect(page.locator('#motion')).not.toBeChecked()
  await page.locator('#chat-toggle').click()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  await page.locator('#chat-input').fill('hi')
  await page.locator('#chat-input').press('Enter')
  await expect(page.locator('#messages')).toContainText('Ready when you are.')
  await page.screenshot({path:'test-results/companion-phone.png'})
})

test('WebGL failure retains the local conversation', async ({page}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null
      return original.apply(this,[type,...args])
    }
  })
  await page.goto('/companion.html')
  await expect(page.locator('#fallback')).toBeVisible()
  await page.locator('#chat-toggle').click()
  await page.locator('#chat-input').fill('help')
  await page.locator('#chat-input').press('Enter')
  await expect(page.locator('#messages')).toContainText('Try: hi, time, date')
})

test('review dictation, ask explicitly, reset context and read locally', async ({page}) => {
  const requests = []
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
    window.SpeechRecognition = class {
      start(){this.onresult({results:[[{transcript:'Explain regression'}]]})}
      abort(){}
    }
    window.SpeechSynthesisUtterance = class {constructor(text){this.text=text}}
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{lang:'en-IN',localService:true}],cancel(){},speak(u){window.spoken=u.text}
    }})
  })
  await page.route('http://127.0.0.1:11434/api/chat',route=>{
    requests.push(route.request().postDataJSON())
    return route.fulfill({json:{message:{content:'Predict a number.'},done:true}})
  })
  page.on('dialog',d=>d.accept())
  await page.goto('/companion.html')
  await page.click('#settings-toggle')
  await page.check('#ai')
  await page.click('#chat-toggle')
  await page.click('#dictate')
  await expect(page.locator('#chat-input')).toHaveValue('Explain regression')
  expect(requests).toHaveLength(0)
  for (const count of [2,4,2]) {
    await page.click('#ask')
    await expect(page.locator('#ask')).toHaveText('Ask AI')
    expect(requests.at(-1).messages).toHaveLength(count)
    if(count===4) await page.click('#forget')
    await page.fill('#chat-input','Example?')
  }
  await page.click('#read')
  expect(await page.evaluate(()=>window.spoken)).toBe('Predict a number.')
  await page.click('#read')
})

test('saved facts require fresh consent and deletion persists',async({page})=>{
  await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
  const calls=[]
  await page.route('http://127.0.0.1:11434/api/chat',route=>{
    calls.push(route.request().postDataJSON())
    return route.fulfill({json:{done:true,message:{content:'OK'}}})
  })
  await page.goto('/companion.html')
  const settings=async()=>{
    await page.click('#settings-toggle')
    await page.check('#ai')
    await page.click('summary')
  }
  const send=async()=>{
    await page.click('#chat-toggle')
    await page.fill('#chat-input','hi')
    await page.click('#ask')
    await expect(page.locator('#ask')).toHaveText('Ask AI')
  }
  await settings()
  await page.selectOption('#tone','Mentor')
  await page.fill('#fact','Learn Python')
  await page.click('#remember button')
  await page.check('#facts input')
  await send()
  expect(calls[0].stream).toBe(true)
  expect(calls[0].messages[0].content).toContain('Learn Python')
  await page.reload()
  await settings()
  await expect(page.locator('#tone')).toHaveValue('Mentor')
  await expect(page.locator('#facts input')).not.toBeChecked()
  await send()
  expect(JSON.stringify(calls[1])).not.toContain('Learn Python')
  await page.click('#settings-toggle')
  await page.click('#facts button')
  await page.reload()
  await settings()
  await expect(page.locator('#facts label')).toHaveCount(0)
})

test('approval, semantic sharing and interruptible voice turn',async({page})=>{
  await page.addInitScript(()=>{
    HTMLCanvasElement.prototype.getContext=()=>null
    window.SpeechRecognition=class {
      start(){this.onresult({results:[[{transcript:'Explain SQL'}]]})}
      abort(){}
    }
    window.SpeechSynthesisUtterance=class {constructor(t){this.text=t}}
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices:()=>[{lang:'en-IN',localService:true}],
      speak(u){window.playing=u.text},cancel(){window.playing=null}
    }})
  })
  const calls=[]
  await page.route('**/api/chat',r=>{
    calls.push(r.request().postDataJSON())
    return r.fulfill({json:{done:true,message:{content:'A query.'}}})
  })
  await page.route('**/api/embed',r=>r.fulfill({json:{embeddings:[[1],[1]]}}))
  page.on('dialog',d=>d.accept())
  await page.goto('/companion.html')
  await page.click('#settings-toggle')
  await page.check('#ai')
  await page.click('#chat-toggle')
  await page.fill('#chat-input','I prefer simple examples')
  await page.click('#ask')
  await expect(page.locator('#ask')).toHaveText('Ask AI')
  expect(await page.evaluate(()=>localStorage.getItem('mochi.facts.v1'))).toBeNull()
  await page.click('#approve')
  await page.click('#settings-toggle')
  await page.click('summary')
  await page.check('#facts input')
  await page.check('#semantic')
  await page.click('#chat-toggle')
  await page.click('#talk')
  await expect.poll(()=>page.evaluate(()=>window.playing)).toBe('A query.')
  expect(calls.at(-1).messages[0].content).toContain('I prefer simple examples')
  await page.click('#interrupt')
  expect(await page.evaluate(()=>window.playing)).toBeNull()
})
