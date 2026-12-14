// Saves contain gameplay data only. All geometry is reconstructed from the seed.
const minute = 60000,
  incubation = 5 * minute,
  maturity = 30 * minute
const species = [
  [
    'Deadly Nadder',
    'Flame',
    1,
    [
      [0x1264a1, 0x40c4cf, 0xe37c23, 0xffda59],
      [0x128060, 0x89dc63, 0xb21f49, 0xff6341],
      [0x573490, 0x9861d0, 0xea9528, 0xffdf60],
    ],
  ],
  [
    'Triple Stryke',
    'Flame',
    1,
    [
      [0x443134, 0x965734, 0x473039, 0xffcc3e],
      [0x643d32, 0xc9ad87, 0x995333, 0xfff5d7],
    ],
  ],
  ['Night Fury', 'Plasma', 1, [[0x131b33, 0x2c3b55, 0x161932, 0x494887]]],
  [
    'Stormcutter',
    'Flame',
    1.26,
    [
      [0x673531, 0xd28b57, 0xb33a23, 0xffc073],
      [0x554646, 0xb9aa98, 0x766152, 0xffefcf],
    ],
  ],
  [
    'Mini',
    'Companion',
    0.28,
    [
      [0x8bd4fc, 0xfdf8fa, 0xffbadd, 0xfff4fc],
      [0xf7a9ce, 0xfff4ff, 0x99dcec, 0xffffff],
      [0xfff6ef, 0xbee6fc, 0xfecddd, 0xffffff],
    ],
  ],
  ['Monstrous Nightmare', 'Wildfire', 1, [[0x832128, 0xd55d29, 0x791827, 0xff9a28]]],
  ['Sentinel', 'Gust', 1.18, [[0x414b50, 0x7e8b79, 0x566058, 0x9aad4e]]],
  ['Flightmare', 'Blue flame', 1, [[0x215abb, 0x39ccff, 0x087cdf, 0x9afcff]]],
  ['Deathsong', 'Amber', 1, [[0xc34c1e, 0xff9e24, 0x7a2d8e, 0xffc440]]],
]
const level = (d) => Math.min(20, Math.floor(d.bond / 500))
const adult = (d) => !d.grownAt || Date.now() >= d.grownAt
const growth = (d) =>
  adult(d) ? 100 : Math.max(0, Math.floor(100 * (1 - (d.grownAt - Date.now()) / maturity)))
function dragonData(id, k, v, baby = true) {
  return {
    id,
    k,
    v,
    name: species[k][0],
    bond: 50,
    grownAt: baby ? Date.now() + maturity : 0,
    riding: 0,
  }
}
function newRider(name) {
  return {
    name,
    dragons: [dragonData(1, 0, 0, false)],
    mount: 1,
    mini: 0,
    next: 2,
    fish: 0,
    pigs: 0,
    egg: null,
    nests: [],
    eggs: [],
    visited: [0],
    best: {},
    gifts: [],
    day: 0,
    settings: { light: 'Cycle', inverted: true, spin: true, sound: true, detail: true, touch: 'Auto' },
  }
}
function reward(d, points) {
  const previous = level(d)
  d.bond += points
  return previous < level(d)
}
function feedDragon(p, d, meat) {
  const key = meat ? 'pigs' : 'fish'
  if (!p[key]) return false
  p[key]--
  if (!adult(d)) d.grownAt -= minute * (meat ? 10 : 4)
  reward(d, meat ? 20 : 5)
  return true
}
function incubate(p) {
  if (!p.egg || p.nests.length >= 6) return false
  p.nests.push({ ...p.egg, ready: Date.now() + incubation })
  p.egg = null
  return true
}
function hatch(p, i) {
  const egg = p.nests[i]
  if (!egg || egg.ready > Date.now()) return
  p.nests.splice(i, 1)
  const d = dragonData(p.next++, egg.k, egg.v)
  p.dragons.push(d)
  return d
}
function surprise(p) {
  // Favour unseen species, while keeping repeats and rare colours possible.
  const unseen = species
    .map((_, i) => i)
    .filter((i) => !p.dragons.some((d) => d.k === i) && !p.nests.some((n) => n.k === i))
  const pick = (n) => Math.floor(Math.random() * n)
  const k = unseen.length && Math.random() < 0.8 ? unseen[pick(unseen.length)] : pick(species.length)
  return { k, v: pick(species[k][3].length) }
}
function relocate(p, avoid = -1) {
  const choices = Array.from({ length: 8 }, (_, i) => i + 1).filter((i) => i !== avoid)
  p.eggs = Array.from({ length: 3 }, (_, i) => ({
    island: choices.splice(!p.eggs.length && !i ? 0 : Math.floor(Math.random() * choices.length), 1)[0],
    angle: Math.random() * Math.PI * 2,
  }))
}
const slotKey = (i) => 'skyrift2.rider.' + i
let P,
  slot = 0
const blockedSlots = new Set()
const profiles = Array.from({ length: 4 }, (_, i) => {
  try {
    const p = JSON.parse(localStorage.getItem(slotKey(i)) || 'null')
    if (p && (!p.settings || !p.dragons?.some((d) => d.id === p.mount) || !Array.isArray(p.nests)))
      throw Error()
    return p
  } catch {
    blockedSlots.add(i)
    return null
  }
})
try {
  const lastSlot = Number(localStorage.getItem('skyrift2.last'))
  if (profiles[lastSlot]) slot = lastSlot
} catch {}
function save() {
  if (!P) return
  profiles[slot] = P
  try {
    if (blockedSlots.has(slot)) throw Error()
    localStorage.setItem(slotKey(slot), JSON.stringify(P))
    localStorage.setItem('skyrift2.last', String(slot))
    document.getElementById('warning').hidden = true
  } catch {
    document.getElementById('warning').hidden = false
  }
}
