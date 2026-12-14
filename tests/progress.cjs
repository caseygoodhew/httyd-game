const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const path = require('node:path')

let now = 2000000000
const src = readFileSync(path.resolve(__dirname, '../src/progress.js'), 'utf8')
const f = runInNewContext(src + '\n;({newRider, level, adult, growth, reward, feedDragon, incubate, hatch, relocate})', {
  Date: { now: () => now },
  localStorage: { getItem: () => null },
})
const p = f.newRider('Rider 1')
const d = p.dragons[0]
assert.equal(d.bond, 50)
assert.equal(f.level(d), 0)
f.reward(d, 450)
assert.equal(f.level(d), 1)
f.reward(d, 10000)
assert.equal(f.level(d), 20)
assert.equal(d.bond, 10500)
f.relocate(p)
assert.equal(p.eggs[0].island, 1)
f.relocate(p, 1)
assert.ok(!p.eggs.some(e => e.island === 1))
for (let i = 0; i < 6; i++) {
  p.egg = { k: 0, v: i % 3 }
  assert.ok(f.incubate(p))
}
p.egg = { k: 4, v: 0 }
assert.ok(!f.incubate(p))
now += 299999
assert.equal(f.hatch(p, 0), undefined)
now++
const first = f.hatch(p, 0)
const second = f.hatch(p, 0)
assert.notEqual(first.id, second.id)
assert.notEqual(first.v, second.v)
assert.equal(f.growth(first), 0)
assert.equal(f.feedDragon(p, first, true), false)
p.pigs = 1
p.fish = 1
assert.ok(f.feedDragon(p, first, true))
assert.ok(f.feedDragon(p, first, false))
assert.equal(first.bond, 75)
now += 16 * 60000
assert.ok(f.adult(first))
assert.ok(!f.adult(second))
now += 14 * 60000
assert.ok(f.adult(second))
console.log('Progression, inventory, egg relocation, duplicates and timers passed')
