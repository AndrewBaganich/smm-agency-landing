import { type Browser, expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'

import { startBlobServer } from '../helpers/blobServer'
import { PASSWORD, seedCrm } from '../helpers/seedCrm'

const SITE = 'http://localhost:3000'

let shoot: number
let blob: Awaited<ReturnType<typeof startBlobServer>>

const tabs = (page: Page) => page.locator('.tabs a').allInnerTexts()

const enter = async (page: Page, name: string, password = PASSWORD) => {
  await page.getByLabel('Пошта').fill(`${name}@example.com`)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Увійти' }).click()
}

const loginAs = async (browser: Browser, name: string) => {
  const context = await browser.newContext({ baseURL: SITE })
  const page = await context.newPage()
  await page.goto('/app')
  await expect(page).toHaveURL(/\/app\/login$/)
  await enter(page, name)
  await expect(page).toHaveURL(`${SITE}/app`)
  return page
}

const status = async (page: Page, path: string) => (await page.request.get(path)).status()

test.describe.configure({ mode: 'serial' })

test.describe('CRM and team app', () => {
  test.beforeAll(async () => {
    blob = await startBlobServer()
    shoot = (await seedCrm()).shoot
  })

  test.afterAll(async () => {
    await blob?.stop()
  })

  test('strangers see nothing', async ({ page }) => {
    for (const path of ['/app/clients', '/app/requests', '/app/payments', `/app/shoots/${shoot}`]) {
      await page.goto(SITE + path)
      await expect(page).toHaveURL(/\/app\/login$/)
    }
    for (const slug of ['clients', 'inquiries', 'payments', 'expenses', 'shoots', 'references']) {
      expect(await status(page, `${SITE}/api/${slug}`), slug).toBe(403)
    }
  })

  test('Remember me is ticked, and keeps the login only when it stays ticked', async ({ page }) => {
    const expires = async () =>
      (await page.context().cookies()).find(({ name }) => name === 'payload-token')?.expires

    await page.goto(`${SITE}/app/login`)
    await expect(page.getByLabel('Запам’ятати мене')).toBeChecked()
    await enter(page, 'smm', 'wrong-password')
    await expect(page.getByText('не підходять')).toBeVisible()
    await enter(page, 'smm')
    await expect(page).toHaveURL(`${SITE}/app`)
    expect((await expires())! - Date.now() / 1000).toBeGreaterThan(29 * 24 * 60 * 60)

    await page.goto(`${SITE}/app/profile`)
    await page.getByRole('button', { name: 'Вийти' }).click()
    await expect(page).toHaveURL(/\/app\/login$/)
    await page.getByLabel('Запам’ятати мене').uncheck()
    await enter(page, 'smm')
    await expect(page).toHaveURL(`${SITE}/app`)
    expect(await expires()).toBe(-1)
  })

  test('an SMM specialist works only with their own tasks and clients', async ({ browser }) => {
    const page = await loginAs(browser, 'smm')
    expect(await tabs(page)).toEqual(['Задачі', 'Зйомки', 'Клієнти'])
    await expect(page.getByText('Сторіс про меню')).toBeVisible()
    await expect(page.getByText('Чужа задача')).toHaveCount(0)

    await page.goto('/app/clients')
    await expect(page.getByText('Кав’ярня')).toBeVisible()
    await expect(page.getByText('Чужий бар')).toHaveCount(0)

    for (const path of ['/app/requests', '/app/payments']) {
      await page.goto(path)
      await expect(page).toHaveURL(`${SITE}/app`)
    }
    for (const slug of ['inquiries', 'payments', 'expenses', 'clients', 'messages']) {
      expect(await status(page, `/api/${slug}`), slug).toBe(403)
    }
    await page.goto('/admin')
    await expect(page).toHaveURL(/unauthorized/)

    await page.goto('/app')
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Готово: Сторіс про меню' }).click()
    await expect(page.getByText('Відкритих задач немає')).toBeVisible()
  })

  test('a manager handles requests and payments, but not payroll', async ({ browser }) => {
    const page = await loginAs(browser, 'manager')
    expect(await tabs(page)).toEqual(['Заявки', 'Платежі', 'Задачі'])

    await page.goto('/app/requests')
    await page.getByRole('button', { name: 'Беру в роботу' }).click()
    await expect(page.getByRole('button', { name: 'Закрити заявку' })).toBeVisible()

    await page.goto('/app/payments')
    const share = page.getByText(/Ігор Е2Е: 3\s000 грн/)
    await expect(share).toBeVisible()
    await page.getByRole('button', { name: 'Позначити оплаченим' }).click()
    await expect(page.getByRole('button', { name: 'Повернути' })).toBeVisible()

    expect(await status(page, '/api/expenses')).toBe(403)
    await page.goto('/admin')
    await expect(page.getByText('Нові заявки')).toBeVisible()
    await expect(page.getByText('Прибуток цього місяця')).toHaveCount(0)
  })

  test('a manager uploads a reference to a shoot', async ({ browser }) => {
    const page = await loginAs(browser, 'manager')
    await page.goto(`/admin/collections/shoots/${shoot}`)
    const field = page.locator('#field-references')
    await field.getByRole('button', { name: 'Create New' }).click()

    const picture = {
      create: { width: 400, height: 500, channels: 3, background: '#d9b38c' },
    } as const
    const buffer = await sharp(picture).jpeg().toBuffer()
    await page
      .locator('input[type="file"]')
      .last()
      .setInputFiles({ name: 'Ідея кадру.jpg', mimeType: 'image/jpeg', buffer })
    const drawer = page.locator('dialog, .drawer').last()
    await drawer.getByRole('button', { name: /^Save/ }).first().click()
    await expect(field.getByText(/\.jpg/)).toBeVisible()
    await page.getByRole('button', { name: 'Save', exact: true }).first().click()
    await expect(page.getByText(/updated successfully/i).first()).toBeVisible()
  })

  test('a photographer sees the references and ticks the props', async ({ browser }) => {
    const page = await loginAs(browser, 'photographer')
    await page.goto('/app/shoots')
    await page.getByText('Зимове меню').click()
    const image = page.locator('.gallery img')
    await expect(image).toBeVisible()
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBe(400)

    await page.getByLabel('Чашки').check()
    await expect
      .poll(async () => {
        await page.reload()
        return page.getByLabel('Чашки').isChecked()
      })
      .toBe(true)
    await expect(page.getByLabel('Скатертина')).not.toBeChecked()

    const file = (await image.getAttribute('src'))!
    const stranger = await browser.newContext()
    expect((await stranger.request.get(SITE + file)).status()).toBe(403)
    const editor = await loginAs(browser, 'editor')
    expect(await status(editor, file)).toBe(200)
    expect(await status(editor, '/api/inquiries')).toBe(403)

    // The browser sends the file straight to the storage, under a name that can't be guessed
    if (process.env.STORAGE_VERCEL_BLOB_BASE_URL) {
      expect(blob.uploads).toHaveLength(1)
      expect(blob.uploads[0].fromBrowser).toBe(true)
      expect(blob.uploads[0].pathname).toMatch(
        /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\/.+\.jpg$/,
      )
    }
  })

  test('an admin sees the photographer’s share and adds travel costs', async ({ browser }) => {
    const page = await loginAs(browser, 'admin')
    expect(await tabs(page)).toEqual(['Задачі', 'Зйомки', 'Клієнти', 'Заявки', 'Платежі'])
    await page.goto('/admin')
    await expect(page.getByText('Прибуток цього місяця')).toBeVisible()

    await page.goto('/admin/collections/expenses')
    await expect(page.getByText('Частка: Додаткова зйомка')).toBeVisible()

    await page.goto('/admin/collections/expenses/create')
    await page.locator('#field-title').fill('Таксі на зйомку')
    await page.locator('#field-kind input').fill('Дорога')
    await page.keyboard.press('Enter')
    await page.locator('#field-amount').fill('350')
    await page.locator('#field-dueDate input').fill('28.12.2026')
    await page.keyboard.press('Tab')
    await page.getByRole('button', { name: 'Save', exact: true }).first().click()
    await expect(page).toHaveURL(/\/expenses\/\d+/)

    const { docs } = await (await page.request.get('/api/expenses?depth=0&sort=amount')).json()
    expect(docs).toMatchObject([
      { kind: 'travel', amount: 350, status: 'unpaid' },
      { kind: 'share', amount: 3000, status: 'unpaid' },
    ])
  })

  test('people change their own password', async ({ browser }) => {
    const page = await loginAs(browser, 'photographer')
    await page.goto('/app/profile')
    await page.getByLabel('Поточний пароль').fill(PASSWORD)
    await page.getByLabel(/Новий пароль/).fill('my-own-password')
    await page.getByRole('button', { name: 'Змінити пароль' }).click()
    await expect(page.getByText('Пароль змінено')).toBeVisible()
    await page.getByRole('button', { name: 'Вийти' }).click()
    await enter(page, 'photographer')
    await expect(page.getByText('не підходять')).toBeVisible()
    await enter(page, 'photographer', 'my-own-password')
    await expect(page).toHaveURL(`${SITE}/app`)
  })
})
