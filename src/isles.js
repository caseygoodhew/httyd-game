const plants = [],
  buildings = [],
  people = [],
  shoals = [],
  boars = [],
  targets = []
const islandPlans = [
  ['Hatchery', 0, 182, 107, 28, 'home'],
  ['Foxglove', 0, -462, 136, 51, 'gold'],
  ['Silverveil', 339, -248, 122, 117, 'falls'],
  ['Pinewatch', -353, -179, 157, 42, 'woods'],
  ['Rookhaven', -646, 270, 148, 81, 'village'],
  ['Cinder Tor', -306, 635, 136, 72, 'gold'],
  ['Windrest', 330, 651, 149, 48, 'woods'],
  ['Sunfall', 744, 128, 173, 94, 'village'],
  ['Mistspire', -547, -739, 181, 123, 'falls'],
]
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
const ground = (l, x, z) => l.h + 0.62 * sin(x * 0.072) * sin(z * 0.053)
function landAt(p, edge = 0.85) {
  return lands.find((l) => dist(p, l) < l.r * l.shape(atan2(p.z - l.z, p.x - l.x)) * edge)
}
function island([name, x, z, r, h, style], id) {
  const phase = rand() * 6,
    shape = (a) => 1 + 0.083 * sin(3 * a + phase) + 0.044 * cos(5 * a - phase) + 0.027 * sin(9 * a)
  const l = { id, name, x, z, r, h, shape, style }
  lands.push(l)
  const autumn = style === 'gold'
  islandRock(l)
  joinRocks()
  if (style === 'falls') waterfall(l)
  const houses = style === 'village' ? 10 : !id ? 4 : 1
  for (let i = 0; i < houses; i++) {
    const a = (i / houses) * tau + 0.51,
      X = x + 0.53 * r * cos(a),
      Z = z + 0.53 * r * sin(a)
    hall(X, ground(l, X, Z), Z, i ? 5 : 9, -PI / 2 - a, (i + id * 2) % 4)
  }
  for (let i = 0; i < (style === 'woods' ? 105 : 62); i++) {
    let a = i * 2.4,
      R = (0.29 + rand() * 0.53) * r,
      X = x + R * cos(a),
      Z = z + R * sin(a)
    if (abs(X - x) < 13 || buildings.some((b) => dist(b, { x: X, z: Z }) < b.r + 5)) continue
    tree(X, ground(l, X, Z), Z, (style === 'woods' ? 34 : 11) + rand() * 17, autumn)
  }
  bake()
  forest()
  // Separate patches of grass, stones and flowers can be culled from the air.
  for (let i = 0; i < 3500; i++) {
    const a = rand() * tau,
      R = sqrt(rand()) * 0.78 * r,
      X = x + R * cos(a),
      Z = z + R * sin(a),
      Y = ground(l, X, Z) - 0.06
    const s = 0.14 + rand() * 0.48
    for (let j = -1; j <= 1; j++)
      tri(
        [X + j * 0.17, Y, Z],
        [X + j * 0.39, Y + s, Z + 0.08],
        [X + j * 0.17 + 0.16, Y, Z + 0.05],
        j ? 0x72933b : 0xbed35a,
      )
    if (i % 6 === 0) {
      const petal = i % 4 ? 0xffcc44 : 0xfff3d7
      tower(X, Y + s * 0.72, Z, 0.028, 0.025, 0.32, 0x508442, 4)
      for (let j = 0; j < 5; j++)
        tri(
          [X, Y + s * 0.72 + 0.28, Z],
          [X + 0.18 * cos(j * 1.26), Y + s * 0.72 + 0.41, Z + 0.18 * sin(j * 1.26)],
          [X + 0.18 * cos(j * 1.26 + 1), Y + s * 0.72 + 0.4, Z + 0.18 * sin(j * 1.26 + 1)],
          petal,
        )
    }
    if (i % 11 === 0) tower(X, Y - 0.2, Z, s * 1.2, s * 0.68, s * 0.96, 0x736f62, 6)
  }
  l.detail = bake(detailMaterial)
}
islandPlans.forEach(island)
const home = lands[0]
arch(0, -168, 0, 1.24)
arch(-302, 239, 0.21, 1.42)
arch(429, 177, -0.34, 1.08)
arch(-92, 518, 0.18, 1.26)
joinRocks()
for (let j = 0; j < 4; j++) arch(455 + j * 3, -535 - j * 26, 0.1, 1.2 + 0.09 * sin(j))
for (let i = 0; i < 87; i++) {
  const x = rand() * 2310 - 1155,
    z = rand() * 2170 - 1085,
    r = 12 + rand() * 35
  if (
    abs(x) < 116 ||
    lands.some((l) => dist(l, { x, z }) < l.r * 1.32 + r + 55) ||
    arches.some((a) => dist(a, { x, z }) < 145)
  )
    continue
  stack(x, z, r, 48 + rand() * 204)
  if (i % 6 === 0) joinRocks()
}
joinRocks()
// Broken ridgelines and snowfields on the far side of the strait.
for (let band = 0; band < 2; band++) {
  // Fractal ridge silhouettes with wind-cut gullies and broken snow lines.
  formation(840, 13, (a, f) => {
    const theta = a + 0.37 * band
    const wave = (k, shift) => sin(theta * k + shift + f * 0.83)
    const ridge =
      pow(0.5 + 0.5 * wave(14, 1), 2) +
      0.39 * wave(27, 4) +
      0.16 * wave(61, 2) +
      0.08 * wave(124, 7) +
      0.043 * wave(207, 8) +
      0.031 * wave(342, 4)
    const y = f * (171 + band * 120 + 141 * ridge + 50 * cos(5 * theta)) - (1 - f) * 12
    const r = 1445 + 335 * band + f * 261 + 33 * wave(33, 1) + 68 * wave(12, 3) + 22 * wave(61, 2)
    const snow = y > 215 + band * 95 + 25 * wave(42, 3) + 30 * wave(120, 3)
    return [r * cos(a), y, r * sin(a), snow ? 0xfdfaf2 : 0x57596b]
  })
}
joinRocks()
for (const a of arches) {
  for (let i = 0; i < 33; i++) {
    const u = (rand() - 0.5) * 108,
      v = rand() * 9 - 4.5
    const x = a.x + (u * a.c - v * a.b) * a.s,
      z = a.z + (u * a.b + v * a.c) * a.s
    tree(x, 78 * a.s, z, 5 + rand() * 10, false, false)
  }
}
for (const s of stacks)
  for (let i = 0; i < 5; i++)
    tree(
      s.x + s.r * (0.16 + 0.24 * cos(i * 2)),
      s.h * 0.982,
      s.z + s.r * 0.24 * sin(i * 2),
      6 + rand() * 13,
      false,
      false,
    )
bake()
forest()

function ring(parent, r, width, col, flat = false) {
  let m = new T.Mesh(
    new T.RingGeometry(r - width, r, 64),
    new T.MeshBasicMaterial({ side: T.DoubleSide, color: col, transparent: true, opacity: 0.89 }),
  )
  parent.add(m)
  if (flat) m.rotation.x = -PI / 2
  return m
}
function put(p, root) {
  root.position.set(p.x, p.y, p.z)
  return root
}
function shoal(x, z) {
  const root = group(scene, x, 0.46, z),
    fish = [],
    ripple = ring(root, 17, 0.45, 0x91ffff, true)
  for (let i = 0; i < 6; i++) {
    const f = group(root)
    part(f, 0xffb038, 0, 0, 0, 0.43, 0.63, 1.42)
    spike(f, 0xff782b, 0, 0, 1.39, 0.62, 1, -PI / 2)
    fish.push(f)
  }
  shoals.push({ root, fish, ripple, x, y: 0.5, z, ready: 0 })
}
shoal(0, 12)
shoal(0, -241)
for (let j = 0; j < 180 && shoals.length < 30; j++) {
  let x = rand() * 1730 - 865,
    z = rand() * 1710 - 855
  if (
    !landAt({ x, z }, 1.44) &&
    [...stacks, ...shoals].every((q) => dist(q, { x, z }) > (q.r ? q.r + 44 : 188))
  )
    shoal(x, z)
}
function eggModel(root) {
  const e = group(root)
  part(e, 0xffeed0, 0, 1, 0, 0.74, 1, 0.74)
  for (let i = 0; i < 18; i++) {
    let a = i * 2.4,
      y = sin(i * 6.7) * 0.69,
      r = 0.72 * sqrt(1 - y * y)
    part(e, 0xd79f47, r * cos(a), y + 1, r * sin(a), 0.078, 0.11, 0.078)
  }
  mergeParts(e)
  return e
}
const nests = Array.from({ length: 6 }, (_, i) => {
  const x = ((i % 3) - 1) * 6,
    z = home.z - 10 + Math.floor(i / 3) * 6,
    y = ground(home, x, z)
  const root = group(scene, x, y, z)
  for (let j = 0; j < 18; j++) {
    const a = j * 2.4
    part(
      root,
      j % 2 ? 0x80512b : 0xda9743,
      1.36 * cos(a),
      0.19 + rand() * 0.21,
      1.36 * sin(a),
      0.33,
      0.33,
      1.05,
    ).rotation.y = -a
  }
  mergeParts(root)
  return { x, y, z, root, egg: eggModel(root) }
})
const wildEggs = Array.from({ length: 3 }, () => {
  const root = group(scene),
    egg = eggModel(root)
  ring(root, 2.1, 0.095, 0xffd27c, true).position.y = 0.22
  return { root, egg }
})
function placeEggs() {
  P.eggs.forEach(({ island, angle }, i) => {
    const l = lands[island],
      e = wildEggs[i]
    let x, z
    do {
      x = l.x + cos(angle) * l.r * 0.43
      z = l.z + sin(angle) * l.r * 0.43
      angle += 0.16
    } while (
      buildings.some((b) => dist(b, { x, z }) < b.r + 2) ||
      plants.some((b) => dist(b, { x, z }) < 2)
    )
    Object.assign(e, { x, z, y: ground(l, x, z), island })
    put(e, e.root)
  })
}
for (const [id, name, task, colour] of [
  [0, 'Freya', 'Bring 3 fish for a mystery egg', 0x0e94ad],
  [1, 'Orri', 'Show me a Night Fury for 150 bond', 0xd33b21],
  [4, 'Edda', 'Bring a pig for 8 fish', 0x658c72],
  [7, 'Rune', 'Beat the arch race for 200 bond', 0xc97e24],
]) {
  const l = lands[id],
    x = l.x + 10,
    z = l.z + 2,
    y = ground(l, x, z)
  const root = group(scene, x, y, z),
    npc = human(root, colour)
  npc.torso.position.y = 0.76
  npc.torso.rotation.y = PI
  people.push({ x, y, z, name, task, root, id })
}
for (const l of lands.slice(1)) {
  const root = group(scene)
  part(root, 0x93452a, 0, 0.86, 0, 0.76, 0.68, 1.24)
  part(root, 0xaf5d3c, 0, 1, -1, 0.58, 0.54, 0.54)
  part(root, 0xe6936d, 0, 0.92, -1.48, 0.37, 0.22, 0.16)
  for (let side of [-1, 1]) {
    spike(root, 0x7d3329, 0.39 * side, 1.51, -1, 0.18, 0.42, -0.41)
    part(root, 0x191922, 0.29 * side, 1.18, -1.4, 0.09, 0.09, 0.08)
    for (let z of [-0.7, 0.7]) part(root, 0x532920, 0.37 * side, 0.34, z, 0.22, 0.39, 0.2)
  }
  mergeParts(root)
  boars.push({ l, x: l.x, y: l.h, z: l.z, root, angle: l.id, ready: 0 })
}
const route = [
  [0, 44, -166],
  [0, 58, -299],
  [0, 87, -465],
  [137, 95, -587],
  [324, 71, -705],
  [462, 41, -639],
  [455, 40, -535],
].map(([x, y, z], i) => {
  const root = group(scene, x, y, z)
  ring(root, 21, 1.1, 0xffd775)
  ring(root, 22, 0.22, 0xffffcc)
  return { root, x, y, z, i }
})
for (const [x, y, z] of [
  [-44, 64, -91],
  [46, 63, -213],
  [-32, 82, -328],
  [63, 100, -458],
  [126, 79, -555],
  [262, 120, -591],
]) {
  const root = group(scene, x, y, z)
  for (let i = 0; i < 5; i++) {
    const circle = new T.Mesh(
      new T.CircleGeometry(6.5 - i * 1.25, 32),
      new T.MeshBasicMaterial({ color: i % 2 ? 0xffecd0 : 0xcb3d26, side: T.DoubleSide }),
    )
    circle.position.z = 0.02 * i
    root.add(circle)
  }
  targets.push({ x, y, z, root, hit: false })
}
