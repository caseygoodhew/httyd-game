const tabs = ['Map', 'Dragons', 'Pack', 'Controls', 'Settings']
let tab = '',
  fromTitle = false,
  selection = 0
function ui(tag, parent, text = '', cls = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  parent.appendChild(el)
  return el
}
const page = $('pages')
const row = () => ui('div', page, '', 'row')
const button = (parent, text, fn, cls = '') => {
  const el = ui('button', parent, text, cls)
  el.onclick = fn
  return el
}
function info(line, name, detail) {
  const a = ui('div', line, '', 'grow')
  ui('h3', a, name)
  ui('p', a, detail)
}
function note(text) {
  $('note').textContent = text
}
function resume() {
  screen = 'play'
  $('modal').hidden = $('title').hidden = true
  $('game').hidden = false
  document.activeElement?.blur()
  clearInput()
  care = null
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {})
}
function title() {
  if (P) save()
  screen = 'title'
  fromTitle = true
  $('modal').hidden = $('game').hidden = true
  $('title').hidden = false
  $('profileName').textContent = profiles[slot]?.name || 'Rider profiles'
  $('start').textContent = profiles[slot] ? 'Continue' : 'Take flight'
  if (blockedSlots.has(slot)) $('warning').hidden = false
  updateSoundIcon()
  document.activeElement?.blur()
  selection = 0
}
function closeMenu() {
  if (fromTitle) title()
  else resume()
}
function openMenu(name) {
  if (screen !== 'menu') fromTitle = screen === 'title'
  screen = 'menu'
  tab = name
  clearInput()
  if (wind) wind.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
  if (P) save()
  $('modal').hidden = false
  $('resume').textContent = fromTitle ? 'Back' : 'Resume'
  $('chapter').textContent = fromTitle ? 'Skyrift II   /   ' + name : P.name + '   /   The Ember Isles'
  $('tabs').replaceChildren()
  page.replaceChildren()
  note('')
  $('tabs').hidden = fromTitle || name === 'Profiles'
  if (!$('tabs').hidden)
    for (const a of tabs)
      button(
        $('tabs'),
        a,
        () => {
          care = null
          openMenu(a)
        },
        tab === a ? 'selected' : '',
      )
  const pages = {
    Map: atlas,
    Pack: inventory,
    Dragons: collection,
    Controls: controls,
    Settings: settings,
    Profiles: profilePage,
  }
  pages[tab]()
  page.scrollTop = 0
  selection = 0
  document.activeElement?.blur()
}
function editor(a, key, returnTab) {
  page.replaceChildren()
  ui('h2', page, key)
  const line = row(),
    input = ui('input', line)
  input.value = a.name
  input.maxLength = 24
  const done = button(
    line,
    'Save',
    () => {
      if (input.value.trim()) a.name = input.value.trim()
      if (a === P || P?.dragons.includes(a)) save()
      else
        try {
          localStorage.setItem(slotKey(profiles.indexOf(a)), JSON.stringify(a))
        } catch {
          $('warning').hidden = false
        }
      openMenu(returnTab)
    },
    'gold',
  )
  input.onkeydown = (e) => {
    if (e.key === 'Enter') done.click()
  }
  input.focus()
  input.select()
}
function profilePage() {
  for (const [i, p] of profiles.entries()) {
    const line = row()
    info(
      line,
      p?.name || 'Rider ' + (i + 1),
      p
        ? p.dragons.length +
            (p.dragons.length === 1 ? ' dragon' : ' dragons') +
            '   ·   ' +
            p.visited.length +
            ' islands'
        : blockedSlots.has(i)
          ? 'Session only. Saving unavailable.'
          : 'Empty save slot',
    )
    if (p) button(line, 'Rename', () => editor(p, 'Rider name', 'Profiles'))
    button(line, p ? 'Continue' : 'Start flying', () => enter(i), slot === i ? 'gold' : '')
  }
  note('Each rider saves in this browser on this device.')
}
function controls() {
  const list = [
    ['Steer', 'A / D or ← / →', 'Left stick', 'Left circle'],
    ['Dive / climb', 'W / S or ↑ / ↓', 'Stick up / down', 'Slide up / down'],
    ['Look around', 'Drag the sky', 'Right stick', 'Drag the sky'],
    ['Boost / hover', 'Shift / Ctrl', 'RT / LT', 'Boost / Hover'],
    ['Roll / flap', 'R / Space', 'LB / A', 'Roll / Flap'],
    ['Breath', 'Hold F', 'Hold RB', 'Hold Fire'],
    ['Land / interact', 'E', 'X', 'Gold prompt'],
    ['Walk / turn', 'W S / A D', 'Left stick', 'Left circle'],
    ['Remount', 'Space', 'A', 'Ride'],
    ['Map / menu', 'M / Esc', 'Y / Menu', 'Map / ☰'],
    ['Collection / pack', 'J / I', 'D-pad up / right', 'Menu tabs'],
    ['Menu navigation', 'Tab / Enter / Esc', 'D-pad / A / B', 'Tap'],
  ]
  ui(
    'p',
    page,
    'Start near the hatchery. Follow the arch to Foxglove, land and look for a glint. Bring an egg back to a nest. Fish in turquoise circles below 12 m.',
  )
  ui(
    'p',
    page,
    'Flying uses inverted pitch by default. Swap dive and climb in Settings. Steering cancels guided flight.',
  )
  for (const [a, b, c, d] of list) {
    const r = row()
    ui('strong', r, a, 'grow')
    ui('span', r, b, 'grow')
    ui('span', r, c, 'grow')
    ui('span', r, d, 'grow')
  }
  note('Keyboard   /   Gamepad   /   Touch')
}
function applySettings() {
  const s = P.settings
  high = s.detail
  resize()
  muted = !s.sound
  if (master) master.gain.value = muted ? 0 : 0.6
  touchLayout()
}
function settings() {
  const data = [
    ['light', 'Sky', ['Cycle', 'Day', 'Night']],
    ['inverted', 'Inverted flight'],
    ['spin', 'Camera rolls with dragon'],
    ['sound', 'Sound'],
    ['detail', 'High detail'],
    ['touch', 'Touch controls', ['Auto', 'On', 'Off']],
  ]
  for (const [key, name, options] of data) {
    const line = row(),
      s = P.settings
    ui('div', line, name)
    const show = () => (options ? s[key] : s[key] ? 'On' : 'Off')
    const b = button(line, show(), () => {
      s[key] = options ? options[(options.indexOf(s[key]) + 1) % options.length] : !s[key]
      applySettings()
      save()
      b.textContent = show()
    })
  }
  const actions = ui('div', page, '', 'wrap')
  button(actions, 'Rider profiles', () => openMenu('Profiles'))
  button(actions, 'Title screen', title)
  button(actions, 'Fullscreen', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      note('Fullscreen unavailable here. Try F11.')
    }
  })
  button(actions, 'Return to hatchery', () => navigate(home)).disabled = !!jump
}
function inventory() {
  if (care && adult(care)) care = null
  const d = care || hero.d
  ui('h2', page, 'Feed ' + d.name)
  ui(
    'p',
    page,
    care
      ? 'Food helps hatchlings grow.'
      : 'Feed your mount for bond, or visit the hatchery to feed a baby.',
  )
  for (const meat of [false, true]) {
    const line = row(),
      n = meat ? P.pigs : P.fish
    info(
      line,
      meat ? 'Pigs   ' + n + ' / 4' : 'Fish   ' + n + ' / 20',
      meat ? '+20 bond   ·   10 min growth' : '+5 bond   ·   4 min growth',
    )
    button(line, 'Feed', () => {
      if (!feedDragon(P, d, meat)) return
      if (care && babies.has(d.id)) babies.get(d.id).eating = t + 2
      save()
      resume()
      chirp(620)
      say(
        d.name +
          '   ·   +' +
          (meat ? 20 : 5) +
          ' bond' +
          (adult(d) ? '' : '   ·   ' + growth(d) + '% grown'),
      )
    }).disabled = !n
  }
  const line = row()
  info(
    line,
    P.egg ? 'Mystery egg   1 / 1' : 'Egg   0 / 1',
    P.egg ? 'Walk to the nests to start incubation.' : 'Search the islands for a golden glint.',
  )
  if (walking !== home) button(line, 'Fly home', () => navigate(home)).disabled = !!jump
  ui('h3', page, 'Hatchery   ·   ' + P.nests.length + ' / 6 nests')
  for (const n of P.nests)
    ui(
      'p',
      page,
      n.ready <= Date.now() ? 'Ready to hatch!' : 'Incubating   ·   ' + timeLeft(n.ready - Date.now()),
    )
  if (walking === home)
    for (const a of P.dragons.filter((a) => !adult(a))) {
      const line = row()
      info(line, a.name, growth(a) + '% grown')
      button(line, 'Choose', () => {
        care = a
        openMenu('Pack')
      })
    }
}
const portraits = new Map()
function portrait(d) {
  const key = d.k + '-' + d.v
  if (!portraits.has(key)) {
    const studio = new T.Scene(),
      cam = new T.PerspectiveCamera(35, 4 / 3, 0.1, 60),
      m = dragon(d)
    studio.add(m.root, new T.HemisphereLight(0xffffff, 0xffdedb, 2.5))
    const light = new T.DirectionalLight(0xffedcd, 2.4)
    light.position.set(3, 8, -3)
    studio.add(light)
    m.root.scale.setScalar(1)
    m.animate(0, 1.24, 0.37, 0, 0.49)
    cam.position.set(5.9, 3, -8)
    cam.lookAt(0, 0.66, -2)
    const out = document.createElement('canvas')
    out.width = 240
    out.height = 180
    renderer.setSize(240, 180, false)
    renderer.setClearColor(0x102e3e)
    renderer.render(studio, cam)
    out.getContext('2d').drawImage(renderer.domElement, 0, 0, 240, 180)
    portraits.set(key, out.toDataURL())
    disposeModel(m.root)
    resize()
  }
  return portraits.get(key)
}
function collection() {
  ui('h2', page, 'Dragon journal')
  ui(
    'p',
    page,
    new Set(P.dragons.map((d) => d.k)).size +
      ' of 9 species discovered   ·   ' +
      P.dragons.length +
      (P.dragons.length === 1 ? ' dragon' : ' dragons'),
  )
  for (const d of P.dragons) {
    const r = row(),
      img = ui('img', r)
    img.src = portrait(d)
    img.alt = species[d.k][0]
    info(
      r,
      d.name,
      species[d.k][0] +
        '   ·   ' +
        species[d.k][1] +
        '   ·   Level ' +
        level(d) +
        '   ·   ' +
        d.bond +
        ' bond' +
        (adult(d) ? '' : '   ·   ' + growth(d) + '% grown'),
    )
    button(r, 'Rename', () => editor(d, 'Dragon name', 'Dragons'))
    if (!adult(d)) continue
    button(
      r,
      d === hero.d ? 'Riding' : d.id === P.mini ? 'Release' : d.k === 4 ? 'Call beside' : 'Summon',
      () => {
        const l = landAt(pos, 1.08)
        if (!walking && d.k !== 4 && l && pos.y < l.h + 18) {
          note('Climb higher, fly over water or land first.')
          return
        }
        summon(d)
      },
    ).disabled = d === hero.d || !!jump
  }
  note('Every 500 bond gives a level up to 20. Bond keeps growing.')
}
function atlas() {
  const map = ui('canvas', page)
  map.id = 'atlas'
  map.width = 1100
  map.height = 510
  const c = map.getContext('2d'),
    X = (x) => 550 + x * 0.48,
    Y = (z) => 260 + z * 0.286
  c.fillStyle = '#0c3447'
  c.fillRect(0, 0, 1100, 510)
  c.strokeStyle = '#c2e1d51a'
  for (let r = 40; r < 700; r += 62) {
    c.beginPath()
    c.arc(550, 245, r, 0, tau)
    c.stroke()
  }
  c.textAlign = 'center'
  c.fillStyle = '#ffda85'
  c.font = 'bold 24px Georgia'
  c.fillText('N', 44, 42)
  for (const a of shoals) {
    c.fillStyle = '#69ece3'
    c.fillRect(X(a.x), Y(a.z), 5, 5)
  }
  for (const a of arches) {
    c.fillStyle = '#edcca2'
    c.fillText('∩', X(a.x), Y(a.z))
  }
  for (const a of lands) {
    c.beginPath()
    for (let j = 0; j <= 80; j++) {
      let theta = (tau * j) / 80,
        r = a.shape(theta) * a.r
      c.lineTo(X(a.x + r * cos(theta)), Y(a.z + r * sin(theta)))
    }
    c.fillStyle = P.visited.includes(a.id) ? '#49877b' : '#285c63'
    c.fill()
    c.strokeStyle = '#cfcb92'
    c.lineWidth = 2
    c.stroke()
    c.font = 'bold 23px Georgia'
    c.fillStyle = a === home ? '#ffe09b' : '#fff7dc'
    c.shadowColor = '#061421'
    c.shadowBlur = 6
    c.fillText(a.name, X(a.x), Y(a.z) + 7)
    c.shadowBlur = 0
    if (a.style === 'village' || a === home) c.fillText('⌂', X(a.x), Y(a.z) - 15)
  }
  c.fillStyle = '#ffdb7c'
  c.font = '22px Georgia'
  for (const [i, txt] of ['◇ Race', '◎ Targets', '◇ Hunt'].entries())
    c.fillText(txt, [604, 420, 670][i], [230, 148, 105][i])
  c.save()
  c.translate(clamp(X(pos.x), 14, 1086), clamp(Y(pos.z), 16, 495))
  c.rotate(yaw)
  c.fillStyle = '#ff713a'
  c.strokeStyle = '#fff'
  c.beginPath()
  c.moveTo(0, -16)
  c.lineTo(10, 12)
  c.lineTo(0, 8)
  c.lineTo(-10, 12)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
  map.onclick = (e) => {
    const bounds = map.getBoundingClientRect()
    const px = ((e.clientX - bounds.left) / bounds.width) * 1100
    const py = ((e.clientY - bounds.top) / bounds.height) * 510
    const activity = [604, 420, 670].findIndex((x, i) => abs(px - x) < 53 && abs(py - [230, 148, 105][i]) < 17)
    if (activity >= 0) {
      page.querySelectorAll('[data-trial]')[activity].focus()
      return
    }
    const b = bounds,
      a = nearest(lands, {
        x: (((e.clientX - b.left) / b.width) * 1100 - 550) / 0.48,
        z: (((e.clientY - b.top) / b.height) * 510 - 260) / 0.286,
      })
    if (hypot((px - X(a.x)) / 0.48, (py - Y(a.z)) / 0.286) < a.r + 52) navigate(a)
  }
  ui(
    'p',
    page,
    'Select an island for a guided landing. Turquoise dots mark fish. Arches mark fly-throughs.',
  )
  const buttons = ui('div', page, '', 'wrap')
  for (const a of lands) button(buttons, a.name, () => navigate(a)).disabled = !!jump
  ui('h2', page, 'Flight challenges').style.marginTop = '22px'
  for (const [i, name] of activityNames.entries()) {
    const line = row()
    info(
      line,
      name,
      ['Seven rings in 75s', 'Six targets in 90s', 'Catch a pig in 100s'][i] +
        (P.best[i] ? '   ·   Best ' + P.best[i] + 's' : ''),
    )
    const start = button(line, 'Start', () => startTrial(i))
    start.dataset.trial = i
    start.disabled = !!jump
  }
  if (trial)
    button(page, 'End current challenge', () => {
      trial = null
      resume()
    })
  ui('h2', page, 'Island requests')
  for (const n of people)
    ui(
      'p',
      page,
      n.name + ' at ' + lands[n.id].name + '   ·   ' + (P.gifts.includes(n.id) ? 'Complete' : n.task),
    )
  note(P.visited.length + ' / 9 islands visited')
}
