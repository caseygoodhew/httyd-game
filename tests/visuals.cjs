// Verify the same bundled shaders and DOM as play, with a deterministic clock.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const file = path.resolve('tmp/visuals.html')
fs.mkdirSync('tmp', { recursive: true })
const original = fs.readFileSync('Skyrift II.html', 'utf8')
const testBuild = original.replace(
  /title\(\);?\s*requestAnimationFrame\(loop\);?\s*\n(?=\s*\}\)\(\))/,
  `
title()
window.test=fn=>eval('('+fn+')()')
`,
)
assert.notEqual(testBuild, original)
fs.writeFileSync(file, testBuild)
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
      await run(() => {
        hud()
        renderWorld()
      })
      await page.screenshot({ path: 'tmp/' + name + '.png' })
    }
    await run(() => {
      enter(0)
      tutorial = false
      toastUntil = 0
      for (let i = 0; i < 30; i++) update(1 / 60)
    })
    await shot('glide')
    const stats = () =>
      run(() => ({
        speed,
        fold,
        indices: airflow.mesh.geometry.drawRange.count,
        active: airflow.mesh.visible,
      }))
    const glide = await stats()
    await run(() => {
      keys.add('ShiftLeft')
      for (let i = 0; i < 114; i++) update(1 / 60)
    })
    await shot('boost')
    const boosted = await stats()
    assert.ok(boosted.speed > glide.speed && boosted.indices > glide.indices)
    await run(() => {
      keys.clear()
      resetFlight()
      pos.y = 295
      keys.add('KeyW')
      for (let i = 0; i < 120; i++) update(1 / 60)
    })
    await shot('dive')
    const dive = await stats()
    console.log({ glide, boosted, dive })
    await run(() => {
      P.settings.detail = false
      applySettings()
      for (let i = 0; i < 88; i++) update(1 / 240)
    })
    assert.ok(
      await run(() => {
        const attr = airflow.mesh.geometry.attributes.position
        return (
          airflow.mesh.visible &&
          V().fromBufferAttribute(attr, 16).distanceTo(V().fromBufferAttribute(attr, 64)) > 5
        )
      }),
    )
    await run(() => {
      P.settings.detail = true
      applySettings()
    })
    assert.ok(dive.fold > 0.8 && dive.active)
    await run(() => {
      keys.clear()
      keys.add('ControlLeft')
      for (let i = 0; i < 100; i++) update(1 / 60)
    })
    assert.ok(!(await stats()).active)
    await run(() => {
      keys.clear()
      land(home)
      pos.set(0, home.h, home.z + 9)
      yaw = camYaw = 0
      update(0.016)
      hud()
      projectMarkers()
    })
    const tracking = await run(() => {
      const marker = markerNodes.get(nests[0]).el
      const placements = new Set()
      for (let i = 0; i < 14; i++) {
        yaw += 0.015
        update(1 / 120)
        if (i === 8) hud()
        projectMarkers()
        if (markerNodes.get(nests[0]).el !== marker || marker.hidden) return 0
        placements.add(marker.style.transform)
      }
      return placements.size
    })
    assert.equal(tracking, 14)
    console.log('Hatchery label maintained a stable node and tracked every camera frame')
    assert.ok(
      await run(() => buildings.length === 30 && lodgeTiles.every((tex) => tex.image?.width === 512)),
    )
    await run(() => {
      const b = buildings[0]
      pos.set(b.x, b.y, b.z)
      lighting(0.016)
      hero.root.visible = rider.torso.visible = false
      $('game').hidden = true
      camera.position.copy(b.house.localToWorld(V(10, 5, 19)))
      camera.lookAt(b.x, b.y + 8, b.z)
    })
    await shot('timber')
    await run(() => {
      P.settings.light = 'Night'
      lighting(5)
    })
    await shot('timber-night')
    await run(() => {
      P.settings.light = 'Day'
      lighting(5)
      const b = buildings.find((b) => dist(b, lands[4]) < 120)
      pos.set(b.x, b.y, b.z)
      lighting(1)
      camera.position.copy(b.house.localToWorld(V(-11, 17, 24)))
      camera.lookAt(b.x, b.y + 6, b.z)
    })
    await shot('village')
    assert.equal(errors.length, 0)
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
