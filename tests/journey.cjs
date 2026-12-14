// Run with Playwright available on NODE_PATH. A temporary build exposes game state
// to deterministic tests without putting test hooks or time skips in the real game.
const { chromium } = require('playwright')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const file = path.resolve('tmp/journey.html')
fs.mkdirSync('tmp', { recursive: true })
const original = fs.readFileSync('Skyrift II.html', 'utf8')
const instrumented = original.replace(
  /title\(\);?\s*requestAnimationFrame\(loop\);?\s*\n(?=\s*\}\)\(\))/,
  `
title()
window.test=fn=>eval('('+fn+')()')
window.draw=()=>{update(.016);hud();renderWorld()}
`,
)
assert.notEqual(instrumented, original)
fs.writeFileSync(file, instrumented)
async function main() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 600 }, hasTouch: true })
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        console.error(m.text())
        errors.push(m.text())
      }
    })
    await page.goto(pathToFileURL(file).href)
    const run = (fn) => page.evaluate((s) => window.test(s), fn.toString())
    const shot = async (name) => {
      await page.waitForTimeout(120)
      await page.evaluate(() => window.draw())
      await page.screenshot({ path: 'tmp/' + name + '.png' })
    }
    console.log(
      'Storage bytes per 1000 dragons',
      await run(() => {
        const data = newRider('Test')
        data.dragons = Array.from({ length: 1000 }, (_, i) => dragonData(i + 1, i % 9, 0))
        const json = JSON.stringify(data)
        for (let i = 0; i < 4; i++) localStorage.setItem('large' + i, json)
        localStorage.clear()
        return json.length * 2
      }),
    )
    await run(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
      navigator.getGamepads = () => [{ buttons, axes: [0, 0, 0, 0] }]
      buttons[0].pressed = true
      pollPad()
      buttons[0].pressed = false
      buttons[7].value = 1
      pollPad()
      for (let i = 0; i < 20; i++) update(0.05)
    })
    assert.ok(await run(() => screen === 'play' && speed > 40))
    await run(() => {
      navigator.getGamepads = () => []
      pollPad()
      resetFlight()
      keys.add('KeyW')
    })
    assert.ok(
      await run(() => {
        for (let i = 0; i < 205; i++) update(0.05)
        keys.clear()
        return P.fish > 0 && pos.z < -168 && pos.y < 15
      }),
    )
    console.log('Gamepad, dive, fishing and arch passed')
    const visited = await run(() => {
      const list = []
      for (const l of lands) {
        navigate(l)
        for (let i = 0; i < 1400 && !walking; i++) update(0.05)
        list.push(walking?.id)
      }
      return list
    })
    console.log('Guided landings', visited)
    assert.deepEqual(visited, [0, 1, 2, 3, 4, 5, 6, 7, 8])
    await run(() => {
      land(lands[1])
      pos.set(0, 51, -450)
      yaw = camYaw = 0
    })
    await shot('walk')
    assert.ok(
      await run(
        () =>
          grainMaps.every((tex) => tex.image?.width === 512) &&
          !!foliageMap.image &&
          quality.value === 1,
      ),
    )
    await run(() => {
      P.settings.detail = false
      applySettings()
    })
    await shot('low-detail')
    assert.ok(await run(() => !renderer.shadowMap.enabled && quality.value === 0))
    await run(() => {
      P.settings.detail = true
      applySettings()
    })
    console.log('Embedded textures, high and low detail passed')
    await run(() => {
      const e = wildEggs[0]
      pos.set(e.x, e.y, e.z)
      action('use')
      land(home)
      pos.copy(nests[0].root.position)
      action('use')
    })
    assert.ok(await run(() => P.nests.length === 1 && P.nests[0].ready > Date.now() && !P.egg))
    await run(() => {
      pos.set(0, 28, home.z + 4)
      yaw = camYaw = 0
      P.nests[0].ready = Date.now() - 1
    })
    await shot('hatchery')
    assert.ok(
      await run(() => {
        pos.copy(nests[0].root.position)
        action('use')
        const d = P.dragons[1]
        if (!d || d.bond !== 50 || adult(d)) return false
        P.pigs = 3
        for (let i = 0; i < 3; i++) feedDragon(P, d, true)
        return adult(d) && d.bond === 110
      }),
    )
    await run(() => {
      P.dragons.push(...species.map((_, k) => dragonData(P.next++, k, 0, false)))
      summon(P.dragons.find((d) => d.k === 4))
      mount()
      pos.y += 35
      summon(P.dragons.find((d) => d.k === 3))
      for (let i = 0; i < 51; i++) update(0.05)
    })
    assert.ok(await run(() => mini.d.k === 4 && hero.d.k === 3 && hero.d.id === P.mount))
    console.log('Egg collection, incubation, hatching, growth, Mini and swapping passed')
    await run(() => {
      resetFlight()
      P.settings.light = 'Night'
      for (let i = 0; i < 42; i++) update(0.05)
    })
    await shot('night')
    await run(() => {
      P.settings.light = 'Day'
      startTrial(1)
      keys.add('KeyF')
      for (let i = 0; i < 82; i++) update(0.05)
    })
    assert.ok(await run(() => trial.n > 0))
    await shot('targets')
    assert.ok(
      await run(() => {
        for (const a of targets) {
          if (a.hit) continue
          pos.set(a.x, a.y, a.z + 56)
          yaw = camYaw = pitch = 0
          for (let i = 0; i < 23; i++) update(0.05)
        }
        return P.best[1] > 0 && !trial
      }),
    )
    assert.ok(
      await run(() => {
        P.pigs = 0
        startTrial(2)
        keys.add('KeyF')
        for (let i = 0; i < 150 && trial; i++) update(0.05)
        return P.best[2] > 0 && P.pigs > 0 && !trial
      }),
    )
    assert.ok(
      await run(() => {
        keys.clear()
        startTrial(0)
        for (const a of route) {
          pos.set(a.x, a.y, a.z)
          update(0.05)
        }
        return P.best[0] > 0 && !trial
      }),
    )
    assert.ok(
      await run(() => {
        land(home)
        P.fish = 3
        speak(people[0])
        if (!P.egg || P.fish || !P.gifts.includes(0)) return false
        pos.set(0, 28, home.z + 120)
        update(0.05)
        return !walking && rider.torso.parent === hero.frame
      }),
    )
    console.log('All challenge rewards, a villager request and water rescue passed')
    console.log('Render workload', await run(() => renderer.info.render))
    await run(() => {
      keys.clear()
      trial = null
      resetFlight()
      t = 0
      toastUntil = 4
      tutorial = true
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await shot('phone')
    await run(() => openMenu('Map'))
    await page.screenshot({ path: 'tmp/touchmap.png' })
    await run(() => resume())
    await page.setViewportSize({ width: 844, height: 390 })
    await shot('landscape')
    const session = await page.context().newCDPSession(page)
    const coords = await page.evaluate(() =>
      ['#stick', '[data-key=boost]'].map((s, i) => {
        let r = document.querySelector(s).getBoundingClientRect()
        return { x: r.x + r.width * (i ? 0.5 : 0.75), y: r.y + r.height / 2, id: i }
      }),
    )
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: coords })
    assert.ok(await run(() => stick.x > 0.3 && keys.has('boost')))
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    assert.ok(await run(() => stick.x === 0 && !keys.has('boost')))
    console.log('Multi-touch passed')
    await run(() => {
      save()
      enter(1)
    })
    assert.ok(await run(() => P.dragons.length === 1 && P.fish === 0 && P.name === 'Rider 2'))
    await page.reload()
    assert.ok(await run(() => profiles[0].dragons.length === 11 && profiles[1].dragons.length === 1))
    await run(() => {
      Storage.prototype.setItem = () => {
        throw Error('quota')
      }
      enter(1)
    })
    assert.ok(await run(() => !$('warning').hidden))
    console.log('Profile reload, isolation and quota warning passed')
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
