const dayFog = new T.Color(0xffdbb4),
  nightFog = new T.Color(0x485983),
  sunColor = new T.Color(0xffdd98),
  moonColor = new T.Color(0x98c6ff),
  daySky = new T.Color(0xfff1ef),
  nightSky = new T.Color(0x819bed),
  white = new T.Color(0xffffff),
  purple = new T.Color(0x5f6890)
const pos = V(),
  seat = V(0, 0.77, -0.23),
  roam = new Map(),
  babies = new Map()
let hero,
  mini,
  walking = null,
  guide = null,
  jump = null,
  trial = null,
  care = null
let t = 0,
  phase = 0,
  amp = 0,
  fold = 0,
  speed = 0,
  yaw = 0,
  pitch = 0,
  roll = 0,
  orbit = 0,
  tilt = 0,
  camYaw = 0,
  camPitch = 0
let spin = 0,
  trick = -10,
  duration = 1,
  direction = 1,
  lift = 0,
  nextShot = 0,
  toastUntil = 0,
  saved = 0,
  stepPhase = 0
let screen = 'title',
  tutorial = false,
  nextMature = 0
const getDragon = (id) => P.dragons.find((d) => d.id === id)
const nearest = (list, p = pos) =>
  list.reduce((best, a) => (!best || dist(a, p) < dist(best, p) ? a : best), null)
function timeLeft(ms) {
  const seconds = Math.ceil(max(0, ms) / 1000)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
function say(text, seconds = 3) {
  $('toast').textContent = text
  toastUntil = t + seconds
}
function bond(points, text, d = hero.d) {
  const up = reward(d, points)
  say(text + '  ·  +' + points + ' bond' + (up ? '  ·  Level ' + level(d) : ''))
  chirp(up ? 820 : 510)
  save()
}
function seatRider() {
  hero.frame.add(rider.torso)
  rider.torso.position.copy(seat)
  rider.torso.rotation.set(0, 0, 0)
  rider.torso.scale.setScalar(1 / species[hero.d.k][2])
  rider.pose(true)
}
function releaseModels() {
  scene.add(rider.torso)
  for (const m of [hero, mini, jump?.model, ...roam.values(), ...babies.values()])
    if (m) disposeModel(m.root)
  roam.clear()
  babies.clear()
  jump = mini = null
}
function enter(i) {
  slot = i
  P = profiles[i] ?? newRider('Rider ' + (i + 1))
  tutorial = !profiles[i]
  if (tutorial && fromTitle) P.settings.sound = !muted
  releaseModels()
  hero = dragon(getDragon(P.mount))
  seatRider()
  if (P.mini) mini = dragon(getDragon(P.mini))
  if (!P.eggs.length) relocate(P)
  placeEggs()
  t = saved = nextMature = nextShot = phase = 0
  trick = -10
  trial = walking = guide = care = null
  for (const q of [...shoals, ...boars]) q.ready = 0
  for (const b of targets) b.hit = false
  for (const s of shots) s.active = false
  for (const plant of plants) plant.until = 0
  resetFlight()
  applySettings()
  audio()
  save()
  resume()
  say(tutorial ? 'First flight  ·  Search Foxglove for an egg' : 'Welcome back, ' + P.name, 5)
}
function resetFlight() {
  airflow.clear()
  pos.set(0, 54, 65)
  speed = 23
  yaw = roll = pitch = camYaw = camPitch = orbit = tilt = lift = fold = 0
  hero.root.position.copy(pos)
  if (mini) mini.root.position.copy(pos)
  walking = guide = null
  spin = hero.frame.rotation.z = 0
  trick = -10
  seatRider()
}
function land(l) {
  if (!l || jump) return
  hero.frame.rotation.z = spin = 0
  walking = l
  guide = null
  speed = roll = lift = pitch = tilt = orbit = 0
  trick = -10
  if (dist(pos, l) > l.r * 0.69 || landAt(pos, 0.79) !== l) {
    pos.set(l.x, l.h, l.z + 11)
    yaw = camYaw = 0
  }
  pos.y = ground(l, pos.x, pos.z)
  scene.add(rider.torso)
  rider.torso.scale.setScalar(1)
  hero.root.position.set(pos.x + 4, pos.y + 1.4, pos.z + 3)
  if (!P.visited.includes(l.id)) P.visited.push(l.id)
  say(
    l.name +
      (P.eggs.some((e) => e.island === l.id) ? '  ·  Look for golden sparks' : '  ·  Explore on foot'),
  )
  save()
}
function mount(rescue = false) {
  walking = null
  seatRider()
  pos.y += 6
  speed = 15
  lift = 1.1
  if (rescue) say(hero.d.name + ' swooped in to catch you!')
}
function navigate(l) {
  if (jump) return
  resume()
  if (walking) mount()
  guide = l
  orbit = tilt = 0
  tutorial = false
  say('Flying to ' + l.name + '  ·  Steer to take over')
}
function summon(d) {
  if (!adult(d) || jump) return
  if (d.k === 4) {
    if (mini) disposeModel(mini.root)
    P.mini = P.mini === d.id ? 0 : d.id
    mini = P.mini ? dragon(d) : null
    if (mini) mini.root.position.copy(pos)
    save()
    resume()
    say(mini ? d.name + ' joined you' : 'Companion released')
    return
  }
  if (d === hero.d || (!walking && landAt(pos, 1.08) && pos.y < landAt(pos, 1.08).h + 18)) return
  const model = roam.get(d.id) || dragon(d)
  roam.delete(d.id)
  model.root.visible = true
  model.root.position.copy(pos).add(V(34, 14, 17))
  jump = { model, start: t }
  guide = null
  trick = -10
  resume()
  say(d.name + ' is coming alongside')
}
function switchMount() {
  const m = jump.model,
    f = clamp((t - jump.start) / 2, 0, 1)
  const dest = V(
    pos.x + cos(yaw) * (walking ? 3 : 12),
    pos.y + (walking ? 1.35 : 1),
    pos.z + sin(yaw) * (walking ? 3 : 12),
  )
  m.root.position.copy(dest).addScaledVector(V(14, 12, 19), max(0, 1 - f * 2))
  m.root.rotation.set(pitch, -yaw, -roll * 0.55, 'YXZ')
  m.animate(t, phase, 0.42, roll, walking ? 0.88 : 0, !!walking)
  if (f > 0.45 && !walking) {
    const k = (f - 0.45) / 0.55
    const from = hero.frame.localToWorld(seat.clone()),
      to = m.frame.localToWorld(seat.clone())
    scene.add(rider.torso)
    rider.torso.scale.setScalar(1)
    rider.torso.position.copy(from.lerp(to, k))
    rider.torso.position.y += sin(k * PI) * 3
    rider.torso.rotation.set(0, -yaw, 0)
  }
  if (f >= 1) {
    roam.set(hero.d.id, hero)
    hero = m
    P.mount = m.d.id
    jump = null
    if (!walking) {
      pos.copy(m.root.position)
      seatRider()
    }
    say('Now riding ' + m.d.name)
    save()
  }
}
function walk(dt, turn, forward, run) {
  yaw += turn * dt * 2.7
  speed = abs(forward) * (run ? 12 : 6.3)
  pos.x += sin(yaw) * Math.sign(forward) * speed * dt
  pos.z -= cos(yaw) * Math.sign(forward) * speed * dt
  for (const b of buildings) {
    const d = dist(b, pos),
      r = b.r * 0.8
    if (d < r) {
      pos.x = b.x + ((pos.x - b.x) * r) / (d || 1)
      pos.z = b.z + ((pos.z - b.z) * r) / (d || 1)
    }
  }
  for (const tree of plants) {
    if (abs(tree.x - pos.x) > 3 || abs(tree.z - pos.z) > 3) continue
    const d = dist(tree, pos),
      r = tree.h * 0.034 + 0.32
    if (d < r) {
      pos.x = tree.x + ((pos.x - tree.x) * r) / (d || 1)
      pos.z = tree.z + ((pos.z - tree.z) * r) / (d || 1)
    }
  }
  pos.y = ground(walking, pos.x, pos.z)
  stepPhase += speed * dt * 1.7
  rider.torso.position.copy(pos)
  rider.torso.position.y += 0.76 + abs(sin(stepPhase)) * 0.063
  rider.torso.rotation.set(0, -yaw, 0)
  rider.pose(false, speed ? 0.62 * sin(stepPhase) : 0)
  const p = hero.root.position
  const ox = pos.x + 4 * cos(yaw) - 3 * sin(yaw),
    oz = pos.z + 4 * sin(yaw) + 3 * cos(yaw)
  p.lerp(V(ox, ground(walking, ox, oz) + 1.46, oz), 1 - Math.exp(-dt * 2.6))
  hero.root.rotation.set(0, -yaw + 0.51, 0)
  hero.animate(t, t * 2, 0.09, 0, 0.92, true)
  if (landAt(pos, 0.875) !== walking && !jump) mount(true)
}
function clearance(x, z, y) {
  let base = 4
  for (const l of lands) {
    const d = hypot(x - l.x, z - l.z)
    if (d > l.r * 1.48 + 35) continue
    const r = l.r * l.shape(atan2(z - l.z, x - l.x))
    const edge = clamp((1.16 * r + 20 - d) / (0.22 * r + 20), 0, 1)
    base = max(base, (l.h + 6) * edge)
  }
  for (const b of buildings)
    if (hypot(x - b.x, z - b.z) < b.r + 4) base = max(base, b.y + 1.55 * b.r + 4)
  for (const s of stacks) if (hypot(x - s.x, z - s.z) < s.r * 1.07 + 5) base = max(base, s.h + 7)
  for (const a of arches) {
    let dx = (x - a.x) / a.s,
      dz = (z - a.z) / a.s,
      u = abs(dx * a.c + dz * a.b),
      v = abs(dz * a.c - dx * a.b)
    if (u < 59 && v < 18 && y > (63 - 0.009 * u * u) * a.s) base = max(base, 90 * a.s)
  }
  return base
}
function fly(dt, turn, vertical, boost, brake) {
  let climb = vertical * (P.settings.inverted ? -1 : 1)
  if (guide && (abs(turn) + abs(climb) > 0.13 || brake)) guide = null
  if (guide) {
    const dx = guide.x - pos.x,
      dz = guide.z - pos.z,
      d = hypot(dx, dz)
    if (d < 32) {
      land(guide)
      return
    }
    const a = atan2(dx, -dz) - yaw
    yaw += clamp(atan2(sin(a), cos(a)), -dt * 2, dt * 2)
    climb = clamp((guide.h + min(113, d * 0.42) - pos.y) / 56, -0.7, 0.81)
    boost = d > 180 ? 0.77 : 0
  }
  if (jump) turn = climb = 0
  const radius = hypot(pos.x, pos.z)
  if (radius > 1280) {
    const a = atan2(-pos.x, pos.z) - yaw
    turn = mix(turn, clamp(atan2(sin(a), cos(a)) * 3, -1, 1), clamp((radius - 1280) / 60, 0, 1))
  }
  roll = smooth(roll, turn, 4 * dt)
  yaw += roll * dt * (1.54 - 0.29 * boost)
  const space = max(0, pos.y - clearance(pos.x, pos.z, pos.y))
  pitch = smooth(
    pitch,
    clamp(climb * (climb < 0 ? clamp(space / 18, 0, 1) : 1) * 1.04 + 0.38 * lift, -1.04, 0.94),
    dt * (space < 14 ? 8 : 3.7),
  )
  const dive = clamp((-pitch - 0.07) / 0.8, 0, 1) * clamp(space / 12, 0, 1)
  fold = smooth(fold, jump ? 0.53 : dive, dt * 6)
  speed = smooth(
    speed,
    (24 + boost * 34 - 10 * sin(pitch) + lift * 9 + 41 * dive * dive) * (1 - brake),
    dt * (brake ? 6 : dive > 0.3 ? 2.2 : speed > 35 ? 0.82 : 1.45),
  )
  let step = speed * cos(pitch) * dt
  pos.x += sin(yaw) * step
  pos.z -= cos(yaw) * step
  let rise = 0
  for (let k = 1; k <= 4; k++) {
    let ahead = k * speed * 0.28
    rise = max(
      rise,
      (clearance(pos.x + sin(yaw) * ahead, pos.z - cos(yaw) * ahead, pos.y) - pos.y) / (k * 0.28),
    )
  }
  pos.y = clamp(
    pos.y + dt * (max(sin(pitch) * max(10, speed), rise > 3 && speed > 6 ? rise : -100) + lift * 7),
    clearance(pos.x, pos.z, pos.y),
    530,
  )
  for (const a of arches) {
    const x = (pos.x - a.x) / a.s,
      z = (pos.z - a.z) / a.s,
      u = x * a.c + z * a.b,
      v = z * a.c - x * a.b
    if (abs(u) < 41 && abs(v) < 19 && pos.y < (63 - 0.009 * u * u) * a.s)
      pos.y = min(pos.y, (56 - 0.009 * u * u) * a.s)
  }
  lift = max(0, lift - dt * 1.45)
  amp = smooth(
    amp,
    clamp(
      0.085 +
        0.68 * boost +
        0.49 * max(0, climb) +
        lift +
        0.38 * brake +
        0.28 * pow(max(0, sin(t * 1.25)), 6),
      0.09,
      1,
    ) *
      (1 - fold),
    dt * 5,
  )
  phase += dt * (2.1 + amp * 4.5)
  const f = clamp((t - trick) / duration, 0, 1)
  spin = direction * tau * f * f * (3 - 2 * f)
  hero.root.position.copy(pos)
  hero.root.rotation.set(pitch, -yaw, -roll * 0.9, 'YXZ')
  hero.animate(t, phase, amp, roll, fold, false, shooting())
  hero.frame.rotation.z = spin
  hero.frame.position.y += 1.7 * sin(f * PI)
  if (speed > 4) {
    hero.d.riding += dt
    if (hero.d.riding >= 420) {
      hero.d.riding -= 420
      bond(15, 'Seven minutes together')
    }
  }
  const l = landAt(pos, 1.14)
  if (l && !P.visited.includes(l.id)) {
    P.visited.push(l.id)
    say('Discovered ' + l.name)
    save()
  }
}
function chase(dt) {
  camYaw = smooth(camYaw, yaw, dt * (walking ? 10 : 6))
  camPitch = smooth(camPitch, pitch, dt * 5)
  const off = jump && !walking ? 5 : 0,
    x = pos.x + off * cos(yaw),
    z = pos.z + off * sin(yaw)
  const a = camYaw + orbit,
    range = walking
      ? 6.4
      : (jump ? 25 : 18.6) * max(1, 1.18 / camera.aspect) * max(1, species[hero.d.k][2] * 0.9)
  const elev = clamp((walking ? 0.18 : 0.32) - camPitch * 0.82 + tilt, -1.15, 1.37)
  camera.position.set(
    x - range * sin(a) * cos(elev),
    max(1.6, pos.y + range * sin(elev) + (walking ? 1.2 : 0)),
    z + range * cos(a) * cos(elev),
  )
  if (walking) {
    const eye = V(x, pos.y + 1.53, z),
      ray = camera.position.clone().sub(eye)
    for (const b of [...buildings, ...plants]) {
      if (abs(b.x - x) > 21 || abs(b.z - z) > 21) continue
      const r = b.r ?? b.h * 0.041
      const f = clamp(((b.x - x) * ray.x + (b.z - z) * ray.z) / (ray.x ** 2 + ray.z ** 2), 0, 1)
      if (hypot(x + ray.x * f - b.x, z + ray.z * f - b.z) < r + 0.3)
        ray.multiplyScalar(max(0.31, f - r / ray.length()))
    }
    camera.position.copy(eye.add(ray))
  }
  const l = landAt(camera.position, 0.96)
  if (l) camera.position.y = max(camera.position.y, l.h + 2)
  camera.lookAt(x, pos.y + (walking ? 1.1 : range * 0.128), z)
  camera.rotateZ(-roll * 0.105 + (P.settings.spin ? spin : 0))
  camera.fov = 58 + max(0, speed - 26) * 0.31
  camera.updateProjectionMatrix()
  sky.position.copy(camera.position)
}
