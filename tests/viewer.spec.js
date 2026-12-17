import { test, expect } from '@playwright/test'
for (const [width, height] of [
  [1280, 820],
  [390, 844],
]) {
  test('Animated viewer at ' + width, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-mood', 'normal')
    await page.screenshot({ path: 'test-results/mochi-' + width + '.png' })
    await page.locator('#motion').click()
    await expect(page.locator('#motion')).toHaveText('Play motion')
    const before = await canvas.screenshot()
    await canvas.press('ArrowRight')
    expect(before.equals(await canvas.screenshot())).toBe(false)
    await page.locator('#reset').click()
    for (const outfit of ['Reader', 'Researcher', 'Engineer', 'Racer']) {
      await page.selectOption('#outfit', outfit)
      await expect(canvas).toHaveAttribute('data-outfit', outfit)
    }
    for (const mood of await page
      .locator('#expression option')
      .evaluateAll((els) => els.map((e) => e.value).slice(1))) {
      await page.selectOption('#expression', mood)
      await expect(canvas).toHaveAttribute('data-mood', mood)
    }
    await page.locator('#wave').click()
    await expect(canvas).toHaveAttribute('data-mood', 'wave')
    await page.screenshot({ path: 'test-results/race-' + width + '.png' })
    await page.locator('#motion').click()
    await canvas.click()
    await expect(canvas).toHaveAttribute('data-mood', 'wave')
    await expect(canvas).toHaveAttribute('data-mood', 'normal')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width)
    expect(errors).toEqual([])
  })
}
