import { test, expect, Page } from '@playwright/test'

test.describe('Frontend', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    const context = await browser.newContext()
    page = await context.newPage()
  })

  test('can load homepage', async ({ page }) => {
    await page.goto('http://localhost:3000')
    await expect(page).toHaveTitle(/Kachkovska Agency/)
    const heading = page.locator('h1').first()
    await expect(heading).toHaveText('Kachkovska Agency')
  })

  test('is protected from other sites', async ({ request }) => {
    const headers = (await request.get('http://localhost:3000')).headers()
    expect(headers['content-security-policy']).toBe("frame-ancestors 'self'")
    expect(headers['x-content-type-options']).toBe('nosniff')

    const graphql = await request.post('http://localhost:3000/api/graphql', {
      data: { query: '{ __typename }' },
    })
    expect(graphql.ok()).toBe(false)
  })
})
