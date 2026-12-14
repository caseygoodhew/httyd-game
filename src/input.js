const keys = new Set(),
  contacts = new Map(),
  stick = { x: 0, y: 0 }
let pad,
  previous = [],
  touch = false,
  drag = false,
  last = performance.now(),
  hudAt = 0
const down = (...codes) => (codes.some((k) => keys.has(k)) ? 1 : 0)
const axis = (i) => {
  const v = pad?.axes[i] || 0
  return (Math.sign(v) * max(0, abs(v) - 0.14)) / 0.86
}
const held = (i) => pad?.buttons[i]?.value || 0
const shooting = () => !walking && !jump && (held(5) || down('KeyF', 'fire'))
function touchLayout() {
  const pref = P?.settings.touch || 'Auto'
  touch =
    pref === 'On' ||
    (pref === 'Auto' && (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0))
  document.body.classList.toggle('touch', touch)
}
function clearInput() {
  keys.clear()
  stick.x = stick.y = 0
  contacts.clear()
  drag = false
  $('stick').firstElementChild.style.transform = ''
  for (const el of document.querySelectorAll('.pressed')) el.classList.remove('pressed')
}
function action(a) {
  if (a === 'menu') {
    if (screen === 'play') openMenu('Map')
    else if (screen === 'menu') closeMenu()
    return
  }
  if (screen !== 'play') return
  if (a === 'map') openMenu('Map')
  if (a === 'dragons') openMenu('Dragons')
  if (a === 'pack') openMenu('Pack')
  if (jump) return
  if (a === 'use') interaction()?.[1]()
  if (a === 'flap') {
    if (walking) mount()
    else {
      lift = 1
      guide = null
    }
  }
  if (a === 'roll' && !walking && t - trick > duration + 0.22) {
    trick = t
    duration = clamp(1.95 - speed * 0.019, 0.69, 1.8)
    direction = roll < 0 ? 1 : -1
    chirp(320)
  }
}
const commands = {
  Space: 'flap',
  KeyE: 'use',
  KeyR: 'roll',
  KeyM: 'map',
  KeyJ: 'dragons',
  KeyI: 'pack',
  KeyP: 'menu',
  Escape: 'menu',
}
onkeydown = (e) => {
  if (e.target.tagName === 'INPUT' && e.code !== 'Escape') return
  if (screen !== 'play') {
    if (
      e.code === 'Escape' ||
      (screen === 'menu' && ['KeyP', 'KeyM', 'KeyI', 'KeyJ'].includes(e.code))
    ) {
      if (!e.repeat) action('menu')
      return
    }
    if (
      (e.code === 'Space' || e.code === 'Enter') &&
      screen === 'title' &&
      document.activeElement.tagName !== 'BUTTON'
    ) {
      e.preventDefault()
      enter(slot)
    }
    return
  }
  if (e.code === 'Tab') {
    e.preventDefault()
    openMenu('Map')
    return
  }
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
  if (!e.repeat) action(commands[e.code])
  if (screen === 'play') keys.add(e.code)
}
onkeyup = (e) => keys.delete(e.code)
onblur = () => {
  if (screen === 'play') openMenu('Map')
}
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save()
    if (screen === 'play') openMenu('Map')
  }
})
function pollPad() {
  pad = Array.from(navigator.getGamepads?.() || []).find(Boolean)
  const now = pad ? pad.buttons.map((b) => b.pressed) : []
  const hit = (i) => now[i] && !previous[i]
  if (screen === 'play') {
    for (const [i, a] of [
      [0, 'flap'],
      [1, 'menu'],
      [2, 'use'],
      [3, 'map'],
      [4, 'roll'],
      [9, 'menu'],
      [12, 'dragons'],
      [15, 'pack'],
    ]) {
      if (hit(i)) {
        action(a)
        break
      }
    }
  } else {
    if (screen === 'menu' && pad) page.scrollTop += axis(3) * 12
    const buttons = Array.from(
      document.querySelectorAll((screen === 'title' ? '#title' : '#modal') + ' button:not(:disabled)'),
    ).filter((b) => b.offsetWidth)
    const delta = Number(hit(13) || hit(15)) - Number(hit(12) || hit(14))
    if (delta && buttons.length) {
      selection = (buttons.indexOf(document.activeElement) + delta + buttons.length) % buttons.length
      buttons[selection].focus()
    }
    if (hit(1) || hit(9)) action('menu')
    else if (hit(0)) {
      const focused = document.activeElement
      if (buttons.includes(focused)) focused.click()
      else if (screen === 'title') enter(slot)
      else buttons[0]?.focus()
    }
  }
  previous = now
}
function pointer(e) {
  const data = contacts.get(e.pointerId)
  if (!data) return
  if (data.el === $('stick')) {
    const b = data.el.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    const r = b.width * 0.31,
      l = max(r, hypot(x, y))
    stick.x = x / l
    stick.y = -y / l
    data.el.firstElementChild.style.transform = 'translate(' + stick.x * r + 'px,' + -stick.y * r + 'px)'
  } else if (data.el === $('game')) {
    orbit -= (e.clientX - data.x) * 0.006
    tilt = clamp(tilt + (e.clientY - data.y) * 0.005, -0.98, 0.97)
    data.x = e.clientX
    data.y = e.clientY
  }
}
$('game').onpointerdown = (e) => {
  const el = e.target.closest('#stick,button') || $('game')
  if (el.tagName === 'BUTTON' && !el.dataset.key) return
  if (e.pointerType === 'touch' && P.settings.touch === 'Auto') document.body.classList.add('touch')
  e.preventDefault()
  el.setPointerCapture(e.pointerId)
  contacts.set(e.pointerId, { el, x: e.clientX, y: e.clientY })
  if (el.dataset.key) {
    keys.add(el.dataset.key)
    el.classList.add('pressed')
    action(el.dataset.key)
  }
  if (el === $('game')) drag = true
  pointer(e)
}
$('game').onpointermove = pointer
function release(e) {
  const data = contacts.get(e.pointerId)
  if (!data) return
  const el = data.el
  contacts.delete(e.pointerId)
  if (el === $('stick')) {
    stick.x = stick.y = 0
    el.firstElementChild.style.transform = ''
  }
  if (el === $('game')) drag = false
  if (el.dataset.key) {
    keys.delete(el.dataset.key)
    el.classList.remove('pressed')
  }
}
$('game').onlostpointercapture = $('game').onpointerup = $('game').onpointercancel = release
$('start').onclick = () => enter(slot)
$('profiles').onclick = () => openMenu('Profiles')
$('help').onclick = () => openMenu('Controls')
function updateSoundIcon() {
  $('waves').setAttribute('d', muted ? 'M16 9L22 15M22 9L16 15' : 'M16 9q4 3 0 6m3-9q7 6 0 12')
  if (master) master.gain.value = muted ? 0 : 0.6
}
muted = profiles[slot]?.settings.sound === false
$('audio').onclick = () => {
  muted = !muted
  if (profiles[slot] && !blockedSlots.has(slot)) {
    profiles[slot].settings.sound = !muted
    try {
      localStorage.setItem(slotKey(slot), JSON.stringify(profiles[slot]))
    } catch {
      $('warning').hidden = false
    }
  }
  updateSoundIcon()
}
$('back').onclick = $('resume').onclick = closeMenu
$('openMenu').onclick = () => openMenu('Dragons')
$('openMap').onclick = () => openMenu('Map')
$('interact').onclick = () => action('use')
for (let i = 0; i < 40; i++) {
  const el = ui('i', $('sparks')),
    s = 1 + rand() * 2.5
  el.style.cssText =
    'left:' +
    rand() * 98 +
    '%;top:' +
    rand() * 100 +
    '%;width:' +
    s +
    'px;height:' +
    s +
    'px;animation-delay:-' +
    rand() * 12 +
    's'
}
// Text and proximity are inexpensive to refresh a few times per second.
// Position always uses this frame's camera and the actual moving subject.
const markerNodes = new Map(),
  projectedMarker = V()
let markerPass = 0
function mark(p, text, height = 4, glint = false, key = p) {
  let marker = markerNodes.get(key)
  if (!marker) {
    marker = { el: ui('span', $('markers'), '', 'label') }
    markerNodes.set(key, marker)
  }
  marker.pass = markerPass
  marker.p = p
  marker.height = height
  marker.glint = glint
  const el = marker.el
  if (el.textContent !== text) el.textContent = text
  el.classList.toggle('glimmer', glint)
}
function projectMarkers() {
  camera.updateMatrixWorld()
  for (const [key, marker] of markerNodes) {
    const { el, p, height, glint } = marker
    if (marker.pass !== markerPass) {
      el.remove()
      markerNodes.delete(key)
      continue
    }
    const v = projectedMarker.set(p.x, (p.y ?? p.h) + height, p.z).project(camera)
    const roomX = innerWidth * (1 - abs(v.x)) * 0.5 - (glint ? 16 : 62)
    const roomY = innerHeight * (1 - abs(v.y)) * 0.5 - 15
    const topCorner = abs(v.x) > 0.44 ? (1 - v.y) * innerHeight * 0.5 - 74 : 100
    const opacity = v.z < 0 || v.z > 1 ? 0 : clamp(min(roomX, roomY, topCorner) / 22, 0, 1)
    if (el.hidden !== (opacity === 0)) el.hidden = opacity === 0
    if (!opacity) continue
    el.style.opacity = String(opacity)
    el.style.transform =
      'translate3d(' +
      (1 + v.x) * innerWidth * 0.5 +
      'px,' +
      (1 - v.y) * innerHeight * 0.5 +
      'px,0) translate(-50%,-100%)'
  }
}
function hud() {
  markerPass++
  const l = walking || landAt(pos, 1.08)
  $('locationName').textContent = l?.name || 'Ember Sea'
  $('mountName').textContent = hero.d.name + '  ·  Lv ' + level(hero.d)
  for (const a of lands)
    if (a !== l && dist(pos, a) < (walking ? 150 : 675) && !trial)
      mark(a, a.name + '  ·  ' + Math.round(dist(pos, a)) + ' m', 32)
  for (const a of wildEggs)
    if (dist(a, pos) < 112) mark(a, dist(a, pos) < 19 ? 'Mystery egg' : '✦', 3.1, dist(a, pos) >= 19)
  for (const n of people) if (dist(n, pos) < 60) mark(n, n.name, 2.8)
  if (dist(home, pos) < 110) {
    for (const [i, n] of nests.entries()) {
      const item = P.nests[i]
      if (item) mark(n, item.ready <= Date.now() ? 'Hatch!' : timeLeft(item.ready - Date.now()), 2.7)
      else if (i === P.nests.length) mark(n, 'Nests', 2.3)
    }
    for (const m of babies.values()) mark(m.root.position, m.d.name + '  ·  ' + growth(m.d) + '%', 2.2)
  }
  if (!walking) {
    const q = nearest(shoals.filter((s) => s.ready <= t))
    if (q && dist(q, pos) < 140) mark(q, 'Fish  ·  ≤12 m', 5)
    for (const b of boars) if (b.ready <= t && dist(b, pos) < 150) mark(b, 'Boar', 3.5)
  }
  $('mission').textContent = ''
  if (trial) {
    const a =
      trial.k === 0
        ? route[trial.n]
        : trial.k === 1
          ? nearest(targets.filter((a) => !a.hit))
          : nearest(boars.filter((a) => t >= a.ready))
    let heading = ''
    if (a) {
      let angle = atan2(a.x - pos.x, pos.z - a.z) - yaw
      heading =
        (cos(angle) > 0.93 ? '↑' : sin(angle) < 0 ? '←' : '→') +
        ' ' +
        Math.round(dist(pos, a)) +
        ' m  ·  ' +
        Math.round(a.y) +
        ' m high'
      mark(a, '◆', 8, false, trial)
    }
    $('mission').textContent =
      activityNames[trial.k] +
      '  ' +
      (trial.k === 2 ? '' : trial.n + '/' + (trial.k === 0 ? 7 : 6) + '   ') +
      Math.ceil(trial.limit - t + trial.start) +
      's   ' +
      heading
  } else if (guide) $('mission').textContent = 'Guided flight  ·  ' + guide.name
  else if (P.egg)
    $('mission').textContent =
      walking === home
        ? P.nests.length === 6
          ? 'Nests full  ·  Hatch an egg first'
          : 'Walk to the nests'
        : 'Take your egg to the hatchery'
  else if (walking && P.eggs.some((e) => e.island === walking.id)) {
    const a = wildEggs.find((e) => e.island === walking.id),
      angle = atan2(a.x - pos.x, pos.z - a.z) - yaw
    $('mission').textContent =
      (cos(angle) > 0.92 ? '↑' : sin(angle) < 0 ? '←' : '→') +
      '  Golden glint  ·  ' +
      Math.round(dist(pos, a)) +
      ' m'
  } else if (P.nests.length)
    $('mission').textContent =
      P.nests[0].ready <= Date.now()
        ? 'Egg ready!'
        : 'Egg  ·  ' + timeLeft(P.nests[0].ready - Date.now())
  $('toast').textContent = t >= toastUntil ? '' : $('toast').textContent
  $('stats').innerHTML =
    '<span><b>' + Math.round(speed) + '</b> m/s</span><span><b>' + Math.round(pos.y) + '</b> m</span>'
  const use = interaction()
  $('interact').hidden = !use
  if (use) $('interact').textContent = (touch ? '' : pad ? 'X   ·   ' : 'E   ·   ') + use[0]
  $('aim').hidden = !!walking || !shooting()
  const btn = document.querySelector('[data-key=flap]')
  btn.textContent = walking ? 'Ride' : 'Flap'
  document.querySelector('[data-key=boost]').textContent = walking ? 'Run' : 'Boost'
  for (const k of ['roll', 'brake', 'fire'])
    document.querySelector('[data-key=' + k + ']').hidden = !!walking
  $('guideText').textContent = walking
    ? touch
      ? 'Move with the stick  ·  Ride to fly'
      : pad
        ? 'Left stick to walk   ·   A to ride'
        : 'WASD to walk   ·   Space to ride'
    : tutorial && t < 18
      ? touch
        ? 'Stick to steer   ·   Map to fly anywhere'
        : pad
          ? 'Left stick to steer   ·   RT boost   ·   Y map'
          : 'WASD to fly   ·   Shift boost   ·   M map   ·   F fire'
      : touch
        ? ''
        : pad
          ? 'Menu  ·  Options'
          : 'M  Map     ·     J  Dragons     ·     I  Pack     ·     Esc  Menu'
}
function lighting(dt) {
  const skyMode = P.settings.light
  P.day = (P.day + dt) % 720
  const f = (nightMix.value = smooth(
    nightMix.value,
    skyMode === 'Cycle'
      ? clamp(0.5 - 1.6 * cos((tau * P.day) / 720), 0, 1)
      : Number(skyMode === 'Night'),
    dt * 2,
  ))
  scene.fog.color.copy(dayFog).lerp(nightFog, f)
  sun.color.copy(sunColor).lerp(moonColor, f)
  hemi.color.copy(daySky).lerp(nightSky, f)
  sun.intensity = mix(2.25, 0.78, f)
  hemi.intensity = mix(1.6, 1.05, f)
  clock.value = t
  wake.value.copy(pos)
  leaves.color.setRGB(1 - f * 0.79, 1 - f * 0.68, 1 - f * 0.47)
  const shadows = high && !!landAt(pos, 1.4) && pos.y < 180
  if (shadows !== renderer.shadowMap.enabled) {
    renderer.shadowMap.enabled = shadows
    terrainMaterial.needsUpdate = landMaterial.needsUpdate = rigidMaterial.needsUpdate = true
  }
  sun.target.position.set(
    Math.round(pos.x / 2) * 2,
    walking ? pos.y : max(0, pos.y - 14),
    Math.round(pos.z / 2) * 2,
  )
  sun.position.copy(sun.target.position).add(V(112, 164, -83))
  for (const l of lands) l.detail.visible = high && dist(l, pos) < l.r + 120
  for (const splash of spray) splash(t)
}
function update(dt) {
  t += dt
  const turn = clamp(stick.x + axis(0) + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), -1, 1)
  const forward = clamp(stick.y - axis(1) + down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'), -1, 1)
  const boost = max(held(7), down('ShiftLeft', 'ShiftRight', 'boost')),
    brake = max(held(6), down('ControlLeft', 'ControlRight', 'brake'))
  if (!drag) {
    orbit = smooth(orbit, axis(2) * PI, dt * 5)
    tilt = smooth(tilt, -axis(3) * 0.9, dt * 5)
  }
  if (walking) walk(dt, turn, forward, boost)
  else fly(dt, turn, forward, boost, brake)
  if (jump) switchMount()
  chase(dt)
  airflow.update()
  lighting(dt)
  rider.scarf(t, walking ? 0 : clamp(0.44 + speed / 69, 0, 1))
  animateDust()
  wildlife()
  companions(dt)
  nursery()
  updateTrial()
  projectiles(dt)
  if (wind)
    wind.gain.setTargetAtTime(walking ? 0.027 : 0.08 + speed * 0.005 + amp * 0.16, ctx.currentTime, 0.1)
  if (t - saved > 12) {
    save()
    saved = t
  }
}
function loop(now) {
  requestAnimationFrame(loop)
  const dt = clamp((now - last) / 1000, 0, 0.1)
  last = now
  pollPad()
  if (screen !== 'play') return
  update(dt)
  if (now >= hudAt) {
    hud()
    hudAt = now + 90
  }
  renderWorld()
}
title()
requestAnimationFrame(loop)
