import { expect, test } from '@playwright/test'

test('西部映画与素面质感可切换并在刷新后保留，且在断点两侧无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-zp-texture', 'cinema')
  await expect(page.locator('.zp-atmosphere')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280)

  await page.getByRole('button', { name: '切换为素面平涂质感' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-zp-texture', 'flat')
  await expect(page.locator('.zp-atmosphere')).toBeHidden()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-zp-texture', 'flat')

  await page.getByRole('button', { name: '切换为西部映画质感' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-zp-texture', 'cinema')
  await expect(page.locator('.zp-atmosphere')).toBeVisible()

  await page.setViewportSize({ width: 320, height: 740 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
