import { test, expect } from '@playwright/test'

const skipTour = page => page.getByRole('button', { name: 'Skip' }).click()

test('the tour is skipped once and never returns', async ({ page }) => {
  await page.goto('/')
  await skipTour(page)
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toHaveCount(0)
})

test('a page survives a reload', async ({ page }) => {
  await page.goto('/')
  await skipTour(page)
  await page.getByRole('tab', { name: 'Train' }).click()
  await page.reload()
  await expect(page).toHaveURL(/#train$/)
  await expect(page.getByRole('button', { name: 'Start Rush' })).toBeVisible()
})

test('a saved game can be watched and downloaded', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('knightfall:tour', 'true')
    localStorage.setItem('knightfall:archive', JSON.stringify([{ id: 'x1', date: '2026-12-01', mode: 'online', white: 'You', black: 'Opponent', result: '1-0', reason: 'resignation', plies: 2, pgn: '1. e4 e5 1-0' }]))
  })
  await page.goto('/#games')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Replay file' }).click()
  expect((await download).suggestedFilename()).toMatch(/\.svg$/)
  await page.getByRole('button', { name: 'Watch' }).click()
  await page.getByRole('button', { name: 'Watch' }).click()
  await expect(page.getByRole('img', { name: 'White pawn on e4' })).toBeVisible()
})

test('a backup from one browser restores in another', async ({ page, browser }) => {
  await page.addInitScript(() => {
    localStorage.setItem('knightfall:tour', 'true')
    localStorage.setItem('knightfall:rush', '17')
    localStorage.setItem('knightfall:archive', JSON.stringify([{ id: 'x1', date: '2026-12-01', mode: 'online', white: 'You', black: 'Opponent', result: '1-0', reason: 'resignation', plies: 2, pgn: '1. e4 e5 1-0' }]))
  })
  await page.goto('/#settings')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save backup' }).click()
  const file = await (await download).path()

  const other = await (await browser.newContext()).newPage()
  await other.goto('/#settings')
  await skipTour(other)
  await other.getByLabel('Restore backup').setInputFiles(file)
  await other.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(other.getByText('Your backup was restored.')).toBeVisible()
  await other.getByRole('tab', { name: 'Games' }).click()
  await expect(other.getByText('Online game')).toBeVisible()
  await other.getByRole('tab', { name: 'Train' }).click()
  await expect(other.getByText('best 17')).toBeVisible()
})
