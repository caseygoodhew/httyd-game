const activityNames = ['Arch race', 'Target flight', 'Boar chase']
const newTime = () => Date.now()
function startTrial(k) {
  if (jump) return
  if (k === 2 && P.pigs >= 4) {
    note('Your pack already holds four pigs.')
    return
  }
  resetFlight()
  resume()
  tutorial = false
  trial = { k, start: t, n: 0, limit: [75, 90, 100][k] }
  for (const a of targets) a.hit = false
  if (k === 2) {
    pos.set(0, 84, -307)
    boars[0].ready = 0
  }
  for (const s of shots) s.active = false
  say(
    ['Fly through seven gold rings', 'Hit all six red targets', 'Follow the boar and use your breath'][
      k
    ],
    4,
  )
}
function finishTrial() {
  const { k, start } = trial,
    elapsed = +(t - start).toFixed(1)
  trial = null
  P.best[k] = min(P.best[k] ?? Infinity, elapsed)
  bond([150, 125, 80][k], activityNames[k] + '  ·  ' + elapsed + 's')
}
function updateTrial() {
  for (const a of route) {
    a.root.visible = trial?.k === 0 && trial.n === a.i
    if (a.root.visible) a.root.lookAt(pos)
  }
  for (const a of targets) {
    a.root.visible = trial?.k === 1 && !a.hit
    if (a.root.visible) a.root.lookAt(pos)
  }
  if (!trial) return
  if (t - trial.start > trial.limit) {
    say('Time’s up  ·  Try again from the map')
    trial = null
    return
  }
  if (trial.k === 0 && !walking && pos.distanceTo(route[trial.n].root.position) < 21) {
    chirp(650)
    if (++trial.n === route.length) finishTrial()
  }
}
function speak(npc) {
  const id = npc.id,
    done = P.gifts.includes(id)
  if (done) {
    say(npc.name + '  ·  Safe travels, rider!')
    return
  }
  if (id === 0 && P.fish >= 3 && !P.egg) {
    P.egg = surprise(P)
    P.fish -= 3
    say('Freya gave you a mystery egg!')
  } else if (id === 1 && hero.d.k === 2) bond(150, 'Orri  ·  Beautiful wings!')
  else if (id === 4 && P.pigs && P.fish <= 12) {
    P.pigs--
    P.fish += 8
    say('Edda gave you eight fish')
  } else if (id === 7 && P.best[0]) bond(200, 'Rune  ·  A natural flier!')
  else {
    say(
      npc.name +
        '  ·  ' +
        npc.task +
        (id === 0 && P.egg
          ? '  ·  Store your egg first'
          : id === 4 && P.fish > 12
            ? '  ·  Make room for 8 fish'
            : ''),
      6,
    )
    return
  }
  P.gifts.push(id)
  save()
  chirp(670)
}
function interaction() {
  if (jump) return
  if (!walking) {
    const l = landAt(pos, 0.99)
    if (l) return ['Land on ' + l.name, () => land(l)]
    return
  }
  const choices = []
  const add = (a, text, fn, r = 5) => {
    if (dist(a, pos) < r) choices.push({ ...a, text, fn })
  }
  for (const a of wildEggs)
    add(
      a,
      P.egg ? 'Egg slot full' : 'Collect egg',
      () => {
        if (P.egg) {
          say('Take your egg to the hatchery first')
          return
        }
        P.egg = surprise(P)
        relocate(P, a.island)
        placeEggs()
        bond(50, 'Egg found!  ·  Fly home to incubate')
      },
      6,
    )
  for (const n of people) add(n, 'Talk to ' + n.name, () => speak(n))
  if (walking === home) {
    for (const [i, n] of nests.entries()) {
      const item = P.nests[i]
      if (item)
        add(
          n,
          item.ready <= newTime() ? 'Hatch egg' : 'Incubating  ·  ' + timeLeft(item.ready - newTime()),
          () => {
            const d = hatch(P, i)
            if (!d) {
              say('Almost there  ·  ' + timeLeft(item.ready - newTime()))
              return
            }
            save()
            chirp(440)
            chirp(660, 0.2)
            chirp(880, 0.45)
            const baby = addBaby(d)
            baby.born = t
            baby.origin = n.root.position.clone()
            say('Welcome, ' + species[d.k][0] + '!', 5)
          },
        )
      else if (P.egg && i === P.nests.length)
        add(n, 'Place egg', () => {
          if (incubate(P)) {
            save()
            chirp(620)
            say('Egg warming  ·  Ready in 5 minutes')
          }
        })
    }
    for (const a of babies.values())
      add(
        a.root.position,
        'Feed ' + a.d.name,
        () => {
          care = a.d
          openMenu('Pack')
        },
        5,
      )
  }
  const a = nearest(choices)
  if (a) return [a.text, a.fn]
}
function addBaby(d) {
  const model = dragon(d)
  model.root.position.set(0, home.h, home.z + 9)
  babies.set(d.id, model)
  return model
}
function nursery() {
  const near = dist(pos, home) < 330
  for (const [i, n] of nests.entries()) {
    n.root.visible = near
    n.egg.visible = !!P.nests[i]
    n.egg.rotation.z = P.nests[i]?.ready <= newTime() ? 0.15 * sin(t * 5) : 0
  }
  for (const e of wildEggs) e.egg.position.y = 0.37 + 0.26 * sin(t * 2)
  if (t >= nextMature) {
    nextMature = t + 1
    for (const [id, m] of babies)
      if (adult(m.d) || !near) {
        if (adult(m.d)) say(m.d.name + ' has grown up!')
        disposeModel(m.root)
        babies.delete(id)
      }
    if (near)
      for (const d of P.dragons) if (!adult(d) && !babies.has(d.id) && babies.size < 10) addBaby(d)
  }
  for (const m of babies.values()) {
    const a = m.d.id * 2.4 + t * 0.31
    const size = (0.22 + growth(m.d) * 0.003) * max(0.58, species[m.d.k][2])
    const h = clamp((t - (m.born ?? -10)) / 2.2, 0, 1),
      eat = t < (m.eating ?? 0)
    const x = 14 * cos(a),
      z = home.z + 13 + 7 * sin(2 * a)
    const p = V(x, ground(home, x, z) + 1.4 * size + max(0, sin(t * 3 + a)) ** 8 * 0.42, z)
    if (h < 1) {
      p.lerp(m.origin, 1 - h)
      p.y += sin(h * PI) * 2.2
    }
    if (!eat) m.root.position.copy(p)
    m.root.scale.setScalar(size * min(1, 0.08 + h * 3))
    m.root.rotation.set(
      eat ? -0.44 + 0.23 * sin(t * 12) : 0,
      atan2(-sin(a), -cos(2 * a)),
      0.14 * sin(t * 3 + a),
    )
    m.animate(t, t * 6, 0.24, 0, 0.72, true, eat)
  }
}
function companions(dt) {
  if (mini) {
    const p = V((walking ? -1.7 : -6) * cos(yaw), walking ? 2 : 3.8 + sin(t * 2), -2 - 5 * cos(yaw))
    p.x += sin(yaw) * 5
    p.z -= (walking ? 1 : 6) * sin(yaw)
    mini.root.position.lerp(p.add(pos), 1 - Math.exp(-dt * 5))
    mini.root.rotation.set(pitch, -yaw, -roll, 'YXZ')
    mini.animate(t, t * 8, 0.72, roll)
  }
  if (Math.floor(t) !== Math.floor(t - dt) || roam.size > 4) {
    const others = P.dragons.filter(
      (d) => adult(d) && d !== hero.d && d !== jump?.model.d && d !== mini?.d,
    )
    const desired = Array.from(
      { length: min(4, others.length) },
      (_, i) => others[(i + Math.floor(t / 55)) % others.length],
    )
    for (const [id, m] of roam)
      if (!desired.includes(m.d)) {
        disposeModel(m.root)
        roam.delete(id)
      }
    for (const d of desired) if (!roam.has(d.id)) roam.set(d.id, dragon(d))
  }
  for (const m of roam.values()) {
    const i = m.d.id,
      a = i * 2.4 + t * 0.21
    const l = lands[(i + Math.floor(t / 110)) % lands.length]
    const target = V(l.x + 156 * sin(a), l.h + 74 + 32 * cos(a * 2), l.z + 156 * cos(a))
    if (m.root.position.lengthSq() === 0) m.root.position.copy(target)
    const v = target.sub(m.root.position)
    m.root.position.addScaledVector(v, clamp((42 * dt) / (v.length() || 1), 0, 1))
    m.root.rotation.set(0, atan2(-v.x, -v.z), -0.26)
    m.root.visible = dist(m.root.position, pos) < 680
    if (m.root.visible) m.animate(t, t * 3 + i, 0.35, 0.3)
  }
}
function wildlife() {
  for (const q of shoals) {
    q.root.visible = q.ready <= t && dist(q, pos) < 390
    if (!q.root.visible) continue
    q.ripple.scale.setScalar(1 + 0.055 * sin(t * 2))
    q.fish.forEach((f, i) => {
      let a = t * 0.94 + i * 2.4,
        r = 5 + i * 1.1
      f.position.set(r * sin(a), 0.25 + max(-1, sin(t * 3.6 + 8 * i)) * 2.4, r * cos(a))
      f.rotation.set(0.54 * cos(t * 3.6 + 8 * i), a - PI / 2, 0, 'YXZ')
    })
    if (!walking && dist(q, pos) < 17 && pos.y <= 12) catchFish(q)
  }
  for (const b of boars) {
    const l = b.l,
      a = b.angle + t * (0.32 + 0.13 * sin(t * 0.44))
    b.x = l.x + cos(a) * l.r * 0.173
    b.z = l.z + sin(a) * l.r * 0.173
    b.y = ground(l, b.x, b.z)
    put(b, b.root)
    b.root.rotation.y = PI - a
    b.root.visible = t >= b.ready && dist(pos, b) < 510
  }
}
function catchFish(q) {
  if (P.fish >= 20) {
    say('Fish basket full')
    return
  }
  q.ready = t + 24
  P.fish++
  bond(2, 'Fish caught  ·  ' + P.fish + '/20')
}
const shots = Array.from({ length: 32 }, () => {
  const root = group(scene),
    core = new T.Mesh(sphere, new T.MeshBasicMaterial())
  root.add(core)
  let halo = new T.Mesh(
    sphere,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.42,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  halo.scale.setScalar(1.64)
  root.add(halo)
  return { root, core, halo, active: false }
})
const embers = Array.from({ length: 56 }, () => {
  const m = new T.Mesh(
    cone,
    new T.MeshBasicMaterial({ color: 0xff922d, transparent: true, opacity: 0.74 }),
  )
  scene.add(m)
  return m
})
function breath() {
  const burn = []
  for (const p of plants) if (p.until > t) burn.push(p)
  const fire = shooting(),
    k = hero.d.k
  if (fire && k === 5) burn.unshift(hero.root.position)
  embers.forEach((m, i) => {
    const p = burn[Math.floor(i / 8)]
    m.visible = !!p
    if (!p) return
    const a = i * 2.4 + sin(t * 8 + i),
      s = p.h ? p.h * 0.11 : 0.92
    m.position.set(p.x + s * cos(a), p.y + s * (0.6 + sin(t * 6 + i)), p.z + s * sin(a))
    m.scale.set(s, s * (3 + sin(t * 8 + i)), s)
  })
  if (!fire || nextShot > t) return
  const burst = k === 2 || k === 8
  nextShot = t + (burst ? 0.36 : 0.058)
  const s = shots.find((s) => !s.active)
  if (!s) return
  const range = 104 + level(hero.d) * 6
  const start = hero.head.localToWorld(V(0, -0.16, -1.19)),
    dir = camera.getWorldDirection(V())
  const options = [
    ...targets.filter((a) => a.root.visible && !a.hit),
    ...boars.filter((b) => b.ready <= t),
    ...shoals.filter((q) => q.ready <= t),
  ]
  let aim,
    closest = range
  for (const p of options) {
    const v = V(p.x, p.y + 1, p.z).sub(start)
    if (v.length() < closest && v.clone().normalize().dot(dir) > 0.22) {
      aim = p
      closest = v.length()
    }
  }
  if (aim) dir.copy(V(aim.x, aim.y + 1, aim.z).sub(start)).normalize()
  s.root.position.copy(start)
  s.root.quaternion.setFromUnitVectors(V(0, 0, 1), dir)
  s.root.scale.set(burst ? 1.54 : 0.94, burst ? 1.54 : 0.94, burst ? 1.54 : 4.8)
  s.core.material.color.set({ 2: 0xe09cff, 6: 0xb3ffee, 7: 0x50dfff, 8: 0xffab22 }[k] ?? 0xffb328)
  s.halo.material.color.set({ 2: 0x841dff, 6: 0x94ddcf, 7: 0x116aff, 8: 0xff6808 }[k] ?? 0xff320a)
  Object.assign(s, { active: true, dir, aim, remaining: range, k, range })
}
function projectiles(dt) {
  breath()
  for (const s of shots) {
    s.root.visible = s.active
    if (!s.active) continue
    const p = s.root.position,
      a = s.aim,
      len = dt * 138
    if (a) s.dir.copy(V(a.x, a.y + 1, a.z).sub(p)).normalize()
    p.addScaledVector(s.dir, len)
    s.remaining -= len
    if (s.k !== 2 && s.k !== 8) {
      s.root.quaternion.setFromUnitVectors(V(0, 0, 1), s.dir)
      const f = 1 - s.remaining / s.range
      s.root.scale.x = s.root.scale.y = 0.67 + 1.4 * f + 0.22 * sin(t * 30 + f * 42)
      s.halo.material.opacity = 0.52 - 0.38 * f
      s.core.material.color.lerp(
        new T.Color(s.k === 7 ? 0x1065ff : s.k === 6 ? 0xe2f9ff : 0xff4218),
        min(1, dt * 2.3),
      )
    } else s.halo.material.opacity = 0.58
    if (a && p.distanceTo(V(a.x, a.y + 1, a.z)) < len + 1.1) {
      if (a.hit === false && trial?.k === 1) {
        a.hit = true
        chirp(740)
        if (++trial.n === 6) finishTrial()
      }
      if (a.l && a.ready <= t) {
        if (P.pigs < 4) {
          P.pigs++
          a.ready = t + 35
          if (trial?.k === 2) finishTrial()
          else {
            say('Pig collected  ·  ' + P.pigs + '/4')
            save()
          }
        } else say('Pig slot full')
      }
      if (a.fish && a.ready <= t) catchFish(a)
      s.active = false
    }
    if (!a && ![2, 6, 8].includes(s.k)) {
      const plant = plants.find((q) => dist(q, p) < q.h * 0.19 + 1 && abs(q.y - p.y) < q.h * 0.55)
      if (plant) {
        plant.until = t + 5
        s.active = false
      }
    }
    if (s.remaining <= 0 || p.y < 0) s.active = false
  }
}
