// Isolated automated smoke test. Does not read or modify existing browser profiles.
const { chromium } = require('playwright')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const pageFile = path.resolve('Skyrift II.html')
async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 720 } })
    const errors = []
    page.on('pageerror', (e) => {
      if (errors.length < 3) console.log(e)
      errors.push(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text())
        errors.push(m.text())
      }
    })
    page.setDefaultTimeout(12000)
    fs.mkdirSync('tmp', { recursive: true })
    await page.goto(pathToFileURL(path.resolve('src/shell.html')).href, { waitUntil: 'commit' })
    await page.waitForURL(pathToFileURL(pageFile).href)
    await page.click('#start')
    await page.locator('#mountName').filter({ hasText: 'Deadly Nadder' }).waitFor()
    console.log('Source shortcut reached the game and took flight')
    await page.goto(pathToFileURL(pageFile).href)
    const shot = async (name) => page.screenshot({ path: 'tmp/' + name + '.png', timeout: 18000 })
    console.log('loaded')
    await shot('title')
    await page.click('#start')
    await page.waitForTimeout(800)
    console.log('flight', await page.locator('#hud').innerText())
    await shot('fly')
    await page.keyboard.press('m')
    await shot('map')
    await page.getByRole('button', { name: 'Dragons', exact: true }).click()
    await shot('journal')
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
