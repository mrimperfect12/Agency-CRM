import { test, expect, type Page } from '@playwright/test'

const ROUTES = [
  '/app/dashboard',
  '/app/sales/dashboard',
  '/app/sales/leads',
  '/app/sales/pipeline',
  '/app/sales/follow-ups',
  '/app/sales/meetings',
  '/app/sales/proposals',
  '/app/clients/all',
  '/app/clients/active',
  '/app/clients/inactive',
  '/app/clients/feedback',
  '/app/operations/projects',
  '/app/operations/tasks',
  '/app/operations/calendar',
  '/app/operations/documents',
  '/app/services/catalog',
  '/app/services/packages',
  '/app/services/subscriptions',
  '/app/marketing/seo',
  '/app/marketing/social',
  '/app/marketing/advertising',
  '/app/marketing/content',
  '/app/finance/dashboard',
  '/app/finance/invoices',
  '/app/finance/transactions',
  '/app/finance/expenses',
  '/app/finance/reports',
  '/app/team/employees',
  '/app/team/departments',
  '/app/team/workload',
  '/app/system/notifications',
  '/app/system/settings',
]

function trackConsole(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`)
  })
  page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`))
  return errors
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
}

test.describe('Phase 2 checkpoint', () => {
  test('all 32 routes render with an h1, no console errors, no desktop overflow', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 1440, height: 900 })
    const errors = trackConsole(page)
    const failures: string[] = []

    for (const route of ROUTES) {
      await page.goto(route)
      const heading = page.locator('main h1').first()
      try {
        await heading.waitFor({ state: 'visible', timeout: 8000 })
      } catch {
        failures.push(`${route}: no visible h1`)
      }
      const title = (await heading.textContent().catch(() => ''))?.trim() ?? ''
      if (!title) failures.push(`${route}: empty h1`)
      await page.waitForTimeout(420)
      const diff = await overflow(page)
      if (diff > 1) failures.push(`${route}: desktop overflow by ${diff}px`)
      await page.screenshot({ path: `test-results/pages${route.replace(/\//g, '-')}.png`, fullPage: false }).catch(() => {})
    }

    expect(failures, failures.join('\n')).toEqual([])
    expect(errors, errors.join('\n')).toEqual([])
  })

  test('no route overflows horizontally on a 375px mobile viewport', async ({ page }) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width: 375, height: 812 })
    const errors = trackConsole(page)
    const failures: string[] = []

    for (const route of ROUTES) {
      await page.goto(route)
      await page.locator('main h1').first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => failures.push(`${route}: no h1`))
      await page.waitForTimeout(420)
      const diff = await overflow(page)
      if (diff > 1) failures.push(`${route}: mobile overflow by ${diff}px`)
    }

    expect(failures, failures.join('\n')).toEqual([])
    expect(errors, errors.join('\n')).toEqual([])
  })

  test('sidebar collapse persists and mobile navigation sheet works', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/app/dashboard')
    await page.getByRole('button', { name: 'Collapse sidebar' }).click()
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
    await page.getByRole('button', { name: 'Expand sidebar' }).click()
    await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible()

    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/app/dashboard')
    await page.getByRole('button', { name: 'Open navigation' }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    await sheet.getByRole('link', { name: 'Leads' }).click()
    await expect(page).toHaveURL(/\/app\/sales\/leads/)
  })

  test('header search opens with keyboard shortcut and finds pages', async ({ page }) => {
    await page.goto('/app/dashboard')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('combobox').fill('invoices')
    await expect(dialog.getByText('Invoices').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('quick action opens the new lead dialog, validates, and creates a lead', async ({ page }) => {
    await page.goto('/app/dashboard')
    await page.getByRole('button', { name: 'Quick actions' }).click()
    await page.getByRole('menuitem', { name: 'New lead' }).click()
    await expect(page).toHaveURL(/\/app\/sales\/leads/)

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'Add a new lead' })).toBeVisible()

    await dialog.getByRole('button', { name: /save|add lead/i }).last().click()
    await expect(dialog.getByText('First name is required.')).toBeVisible()
    await expect(dialog.getByText('Email is required.')).toBeVisible()

    await dialog.locator('#lead-firstName').fill('Playwright')
    await dialog.locator('#lead-lastName').fill('Prospect')
    await dialog.locator('#lead-company').fill('Testing Co')
    await dialog.locator('#lead-email').fill('prospect@testing.co')
    await dialog.locator('#lead-value').fill('4500')

    await dialog.locator('#lead-source').click()
    await page.getByRole('option', { name: 'Website' }).click()
    await dialog.locator('#lead-rating').click()
    await page.getByRole('option', { name: /hot/i }).click()

    await dialog.getByRole('button', { name: /save|add lead/i }).last().click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText('Playwright Prospect').first()).toBeVisible()
  })

  test('client drawer opens and closes with the keyboard', async ({ page }) => {
    await page.goto('/app/clients/all')
    await expect(page.getByRole('heading', { name: 'All Clients' })).toBeVisible()
    await page.getByRole('button', { name: /^View / }).first().click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
  })

  test('theme toggle switches dark mode and persists', async ({ page }) => {
    await page.goto('/app/dashboard')
    await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.reload()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Switch to light mode' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  })

  test('pipeline deal can move to another stage from the card menu', async ({ page }) => {
    await page.goto('/app/sales/pipeline')
    const menuButton = page.getByRole('button', { name: /^Move .* to another stage$/ }).first()
    await menuButton.waitFor({ state: 'visible' })
    await menuButton.click()
    await page.getByRole('menuitem', { name: 'Won' }).click()
    await expect(page.getByText(/^Moved “/)).toBeVisible()
  })

  test('calendar month navigation and leads filters/pagination work', async ({ page }) => {
    await page.goto('/app/operations/calendar')
    const monthHeading = page.locator('main h2').first()
    await monthHeading.waitFor({ state: 'visible' })
    const before = await monthHeading.textContent()
    await page.getByRole('button', { name: 'Next month' }).click()
    await expect(monthHeading).not.toHaveText(before ?? '')

    await page.goto('/app/sales/leads')
    await expect(page.getByText('Page 1 of 2')).toBeVisible()
    await page.getByRole('button', { name: 'Next page' }).click()
    await expect(page.getByText('Page 2 of 2')).toBeVisible()
    await page.getByPlaceholder('Search leads, companies, emails…').fill('zzzz-no-match')
    await expect(page.getByText('No leads match your filters')).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.getByRole('button', { name: 'Next page' })).toBeVisible()
  })

  test('settings appearance tab controls accent, dark mode, and reset', async ({ page }) => {
    await page.goto('/app/system/settings?tab=appearance')
    await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible()
    await page.getByRole('button', { name: 'Dark', exact: true }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Teal accent' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'teal')
    await page.getByRole('button', { name: 'Reset appearance' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'indigo')
  })

  test('unimplemented features use disabled buttons with a phase label', async ({ page }) => {
    await page.goto('/app/sales/proposals')
    await expect(page.getByRole('button', { name: /New proposal/i })).toBeDisabled()
    await page.goto('/app/operations/documents')
    await expect(page.getByRole('button', { name: /Upload document/i })).toBeDisabled()
    await page.goto('/app/services/subscriptions')
    await expect(page.getByRole('button', { name: /New subscription/i })).toBeDisabled()
  })
})
