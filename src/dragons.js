// Merge rigid pieces so distant dragons and hatchlings need few draw calls.
const rigidMaterial = new T.MeshPhongMaterial({ vertexColors: true, shininess: 20 })
function mergeParts(parent, glow = false, scaled = false) {
  const position = [],
    normal = [],
    shade = []
  for (const m of [...parent.children]) {
    if (!m.isMesh || m.userData.moving) continue
    m.updateMatrix()
    const n = new T.Matrix3().getNormalMatrix(m.matrix)
    const { attributes: a, index } = m.geometry,
      c = m.material.color
    const v = V()
    for (let j = 0; j < (index?.count ?? a.position.count); j++) {
      const i = index ? index.getX(j) : j
      v.fromBufferAttribute(a.position, i).applyMatrix4(m.matrix)
      position.push(v.x, v.y, v.z)
      v.fromBufferAttribute(a.normal, i).applyMatrix3(n).normalize()
      normal.push(v.x, v.y, v.z)
      shade.push(c.r, c.g, c.b)
    }
    parent.remove(m)
  }
  const g = new T.BufferGeometry()
  for (const [name, data] of Object.entries({ position, normal, color: shade }))
    g.setAttribute(name, new T.Float32BufferAttribute(data, 3))
  const m = new T.Mesh(
    g,
    glow ? new T.MeshBasicMaterial({ vertexColors: true }) : scaled ? hideMaterial : rigidMaterial,
  )
  m.castShadow = true
  parent.add(m)
}
function disposeModel(root) {
  root.removeFromParent()
  root.traverse((m) => {
    if (m.isMesh && m.geometry !== sphere && m.geometry !== cone) m.geometry.dispose()
    if (
      m.material &&
      m.material !== rigidMaterial &&
      m.material !== hideMaterial &&
      !Object.values(materials).includes(m.material)
    )
      m.material.dispose()
  })
}
function dragon(d) {
  const kind = d.k,
    [body, hide, mem, tip] = species[kind][3][d.v],
    mini = kind === 4
  const root = group(scene),
    frame = group(root),
    wings = [],
    wingSurfaces = [],
    tail = [],
    skins = []
  if ([0, 1, 3, 5, 6, 8].includes(kind)) {
    for (let j = 0; j < 8; j++)
      spike(frame, tip, 0, 0.82 - j * 0.023, -1.46 + j * 0.44, 0.29, 1.1 - 0.05 * j, 0.52)
  }
  if (kind === 2) part(frame, hide, 0, 0.08, 0.28, 1.16, 0.96, 1.9)
  part(frame, body, 0, 0, 0.1, 0.86, 0.79, 2.34)
  part(frame, hide, 0, -0.32, -0.25, 0.72, 0.55, 1.97)
  part(frame, body, 0, 0.35, -1.78, 0.59, 0.54, 1.43).rotation.x = 0.38
  const head = group(frame, 0, 0.91, -2.91)
  const jaw = group(head, 0, -0.16, -0.37)
  const broad = kind === 2 || mini
  head.scale.setScalar(mini ? 1.46 : 1)
  part(head, body, 0, 0, 0, broad ? 1.04 : 0.79, 0.64, 0.91)
  part(head, hide, 0, -0.07, -0.68, broad ? 0.73 : 0.51, 0.28, 0.64)
  part(jaw, hide, 0, -0.14, -0.38, broad ? 0.71 : 0.5, 0.14, 0.58)
  part(jaw, 0x9b3137, 0, 0, -0.42, 0.44, 0.07, 0.48)
  if (kind === 0 || kind === 6) spike(head, tip, 0, 0.23, -1.01, 0.18, 0.75, -0.45)
  if (kind === 0 || kind === 3 || kind === 8) {
    for (let i = -5; i <= 5; i++) {
      let a = i * 0.28
      const horn = spike(head, tip, 1.02 * sin(a), 0.99 * cos(a), 0.58, 0.14, 1.54 - 0.08 * abs(i), 0.78)
      horn.rotation.order = 'ZXY'
      horn.rotation.z = -a
    }
  }
  if (mini)
    for (let i = 0; i < 14; i++)
      part(head, i % 2 ? mem : hide, 0.88 * cos(i * 0.45), 0.68 * sin(i * 0.45), 0.29, 0.34, 0.34, 0.39)
  const eyes = group(head)
  const legs = []
  for (let side of [-1, 1]) {
    const horn = kind === 5 ? 2.65 : broad ? 0.91 : 1.76
    spike(head, broad ? body : tip, side * 0.59, 0.55, 0.51, 0.21, horn, broad ? 1.2 : 0.95).rotation.z =
      -side * 0.38
    spike(head, hide, side * 0.76, 0.18, 0.4, 0.23, 1.2, 1.43).rotation.z = -side * 0.4
    const eye = broad ? 0.56 : 0.526
    const face = group(eyes, side * (broad ? 0.725 : 0.585), 0.12, -0.55)
    face.rotation.y = -side * 0.94
    part(face, 0x0b141b, 0, 0, 0.027, 0.247, 0.218, 0.129)
    part(face, kind === 2 ? 0xbcef55 : 0xffb02c, 0, 0, -0.011, 0.214, 0.189, 0.113)
    part(face, 0x05111b, 0, 0, -0.092, 0.083, 0.162, 0.047)
    part(face, 0xffffff, -0.038, 0.062, -0.135, 0.028, 0.03, 0.016)
    mergeParts(face)
    part(head, body, side * eye, 0.31, -0.55, 0.34, 0.096, 0.218).rotation.z = side * 0.32
    part(head, body, side * 0.24, 0.018, -1.21, 0.062, 0.055, 0.08)
    const leg = group(frame, side * 0.59, -0.2, 1.03)
    legs.push(leg)
    part(leg, body, 0, -0.08, 0.06, 0.37, 0.42, 0.66)
    part(leg, hide, side * 0.1, -0.38, 0.76, 0.19, 0.18, 0.73)
    for (let i = -1; i <= 1; i++) spike(leg, tip, side * 0.1 + i * 0.11, -0.38, 1.43, 0.063, 0.44, 1.67)
    mergeParts(leg, false, true)
    part(frame, hide, side * 0.64, -0.36, -0.69, 0.21, 0.22, 0.89)
    if (kind === 2 || kind === 4)
      for (let j = 0; j < 5; j++) {
        let m = part(
          frame,
          j % 2 ? hide : tip,
          side * (0.74 + j * 0.08),
          0.97 - j * 0.17,
          -2.61,
          0.19,
          0.25,
          0.96,
        )
        m.rotation.y = side * 0.86
      }
    for (let pair = 0; pair < (kind === 3 ? 2 : 1); pair++) {
      const wing = group(frame, side * 0.46, pair ? -0.18 : 0.18, pair ? 0.96 : -1.08),
        geo = new T.BufferGeometry(),
        positions = [],
        uvs = [],
        idx = []
      wing.scale.set(pair ? 0.83 : kind === 5 ? 1.19 : mini ? 0.74 : 1, pair ? 0.76 : 1, pair ? 0.87 : 1)
      if (pair) wing.rotation.z = -side * 0.31
      const segments = 60,
        M = 16
      for (let i = 0; i <= segments; i++) {
        for (let j = 0; j <= M; j++) {
          let f = i / segments,
            t = j / M
          positions.push(0, 0, 0)
          uvs.push(f, t)
          let k = i * (M + 1) + j
          if (i * j) idx.push(k - M - 2, k - M - 1, k, k, k - 1, k - M - 2)
        }
      }
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      geo.setIndex(idx)
      const skin = new T.Mesh(geo, wingMaterial(kind, body, hide, mem, tip))
      skin.castShadow = true
      wing.add(skin)
      wingSurfaces.push({ wing, side, pair, segments, M, position: geo.attributes.position })
      skin.frustumCulled = false
      const edgeTube = wingEdge(wing, body, hide, segments / 2)
      wings.push((phase, amp, bank, fold) => {
        phase += pair * 0.7
        for (let i = 0; i <= segments; i++) {
          let u = i / segments,
            F = pow(u, 1.34),
            x = side * (8.55 * u),
            bend = amp * sin(phase - u * 1.45),
            y = sin(u * PI) * 1.17 + u * (0.34 + 4.3 * bend + side * bank * 0.72) - 0.57 * pow(u, 5),
            z = -2.24 * sin(u * PI) + u * u * 2.12
          x += side * 0.84 * sin(u * PI)
          // Draw the wrist inward and sweep the long wing fingers aft.
          x = mix(x, side * (1.6 * sin(PI * u) + 0.98 * u), fold)
          z = mix(z, 7.6 * pow(u, 1.5), fold)
          y = mix(y, 0.76 * sin(PI * u) - 0.41 * u, fold)
          let edge = kind === 4 ? [3.05, 5.2, 3.8, 2.9, 2.12] : [3.05, 4.97, 4.63, 3.9, 2.12],
            n = min(3, Math.floor(u * 4)),
            v = u * 4 - n
          let back = mix(edge[n], edge[n + 1], v) - pow(sin(v * PI), 0.79) * (kind === 5 ? 1.53 : 0.93)
          back = mix(back, 3.05 + 4.55 * u, fold)
          for (let j = 0; j <= M; j++) {
            let t = j / M
            geo.attributes.position.setXYZ(
              i * (M + 1) + j,
              x - side * (1 - fold) * sin(u * PI) * 1.18 * t,
              y +
                t * (1 - u) * (-0.79 - amp * cos(phase - u) * 1.12) +
                sin(t * PI) * (0.16 + 0.31 * sin(v * PI)) * (1 - F) +
                t * 0.12 * sin(v * PI) * cos(phase - u),
              mix(z, back, t),
            )
          }
          if (i % 2 === 0) edgeTube.lines[i / 2].set(x, y, z)
        }
        edgeTube.update()
        geo.attributes.position.needsUpdate = true
        geo.computeVertexNormals()
      })
    }
  }
  mergeParts(head, kind === 7, true)
  mergeParts(jaw)
  for (let lane = kind === 1 ? -1 : 0; lane <= (kind === 1 ? 1 : 0); lane++) {
    let joint = group(frame, 0, 0, 1.28)
    const spine = []
    for (let i = 0; i < 13; i++) {
      let r = 0.55 * pow(1 - i / 14, 1.4) + 0.042
      joint = group(joint, 0, 0, i ? 0.465 : 0)
      tail.push({ joint, lane, i })
      spine.push(joint)
      spike(joint, i % 3 ? hide : tip, 0, r + 0.038, 0.27, r * 0.39, 0.14 + r * 0.84, 0.85)
      if (kind === 0)
        for (const s of [-1, 1]) {
          const thorn = spike(joint, tip, s * r, 0.055, 0.39, 0.087, 0.68 + 0.18 * sin(i), 1.02)
          thorn.rotation.order = 'ZXY'
          thorn.rotation.z = -s * 0.97
        }
      if (i >= 8 && i <= 12)
        for (const s of [-1, 1]) {
          const f = (i - 8) / 4
          const fin = part(
            joint,
            i === 12 ? tip : mem,
            s * (0.19 + 0.17 * sin(f * PI)),
            0,
            0.37,
            0.14,
            0.046,
            0.69 - 0.3 * f,
          )
          fin.rotation.y = s * (0.46 + 0.37 * f)
          fin.rotation.z = s * 0.29
        }
      mergeParts(joint, kind === 7, true)
    }
    skins.push(tailSkin(frame, spine, body, hide))
  }
  part(frame, 0x63372d, 0, 0.58, -0.23, 0.81, 0.34, 0.8)
  mergeParts(frame, kind === 7, true)
  root.scale.setScalar(species[kind][2])
  return {
    root,
    frame,
    wingSurfaces,
    head,
    d,
    animate(t, phase, amp, bank, fold = 0, onGround = false, firing = false) {
      frame.position.y = 0.18 * sin(phase - 1.5) * amp + 0.08 * sin(t * 1.65)
      head.rotation.x = 0.055 * sin(t * 2) + (firing ? -0.17 : 0)
      head.rotation.y = onGround ? 0.35 * sin(t * 1.35) : bank * 0.34
      const blink = max(0, cos(t * 1.41 + d.id)) ** 380
      eyes.scale.y = 1 - blink * 0.89
      eyes.position.y = blink * 0.092
      jaw.rotation.x = firing ? 0.68 : 0.05 + 0.05 * sin(t * 3)
      legs.forEach((leg, i) => (leg.rotation.x = onGround ? 1.25 + 0.16 * sin(t * 4 + i * PI) : 0.1))
      for (let w of wings) w(phase, amp, bank, fold)
      for (const { joint, lane, i } of tail) {
        joint.rotation.y =
          0.055 * sin(t * 1.7 - i * 0.36) -
          bank * 0.067 +
          lane * (firing ? 0.115 * cos(i * 1.3 + t * 6) : i === 0 ? 0.36 : 0)
        joint.rotation.x =
          0.033 * cos(t * 2 - i * 0.33) +
          0.02 * amp +
          (i === 0 ? (onGround ? 0.025 : 0.16) : -0.02) +
          (firing ? 0.09 * lane * sin(i * 1.3 + t * 6) : 0)
      }
      for (const skin of skins) skin()
    },
  }
}

function human(parent, colour = 0xc43729) {
  const torso = group(parent),
    feet = [],
    arms = []
  part(torso, 0x222637, 0, 0.45, 0, 0.3, 0.48, 0.212)
  part(torso, 0x69412c, 0, 0.26, 0, 0.312, 0.085, 0.24)
  part(torso, 0xce9653, 0, 0.27, 0.211, 0.072, 0.055, 0.035)
  part(torso, 0xd28f63, 0, 1.065, 0, 0.217, 0.286, 0.23)
  part(torso, 0x482117, 0, 1.162, 0.034, 0.247, 0.26, 0.25)
  for (let i = -6; i <= 6; i++) {
    const a = i * 0.247
    const hair = part(
      torso,
      i % 2 ? 0x682b19 : 0x542314,
      0.168 * sin(a),
      1.17,
      0.041 + 0.181 * cos(a),
      0.062,
      0.241,
      0.068,
    )
    hair.rotation.x = -0.27 * cos(a)
    hair.rotation.z = 0.26 * sin(a)
  }
  for (let i = 0; i < 3; i++) {
    const braid = []
    for (let j = 0; j <= 28; j++) {
      const f = j / 28,
        a = 4.7 * PI * f + (i * tau) / 3
      braid.push(
        V(
          0.043 * sin(a) + 0.12 * f,
          1.09 - 0.67 * f,
          0.255 + 0.067 * sin(f * PI) + 0.049 * f + 0.029 * cos(a),
        ),
      )
    }
    const strand = new T.TubeGeometry(new T.CatmullRomCurve3(braid), 30, 0.045, 7, false)
    part(torso, [0x78301a, 0x9a4323, 0x592715][i], 0, 0, 0, 1, 1, 1, strand)
  }
  part(torso, 0xd59549, 0.111, 0.44, 0.308, 0.093, 0.027, 0.091)
  part(torso, colour, 0, 0.825, 0, 0.354, 0.109, 0.292)
  for (let side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      part(
        torso,
        j === 1 ? 0xa77a44 : 0x42393c,
        side * (0.31 + 0.013 * j),
        0.725 - j * 0.069,
        0,
        0.14,
        0.1,
        0.19,
      )
    }
    part(torso, 0x754026, 0.113 * side, 0.535, 0.179, 0.041, 0.29, 0.064).rotation.z = side * 0.48
    part(torso, 0x1a1318, side * 0.089, 1.068, -0.226, 0.028, 0.036, 0.018)
    let collar = part(torso, 0x39242b, side * 0.204, 0.81, -0.03, 0.084, 0.071, 0.205)
    collar.rotation.z = -side * 0.32
    let arm = group(torso, side * 0.345, 0.68, 0),
      leg = group(torso, side * 0.18, 0.12, 0)
    arms.push(arm)
    feet.push(leg)
    part(arm, 0x362234, 0, -0.27, 0, 0.115, 0.355, 0.104)
    part(arm, 0x90482a, 0, -0.5, 0, 0.117, 0.148, 0.125)
    part(leg, 0x241e29, 0, -0.2, 0, 0.149, 0.34, 0.155)
    part(leg, 0x633b29, 0, -0.56, 0, 0.124, 0.28, 0.135)
    part(leg, 0xb17b42, 0, -0.43, 0, 0.132, 0.039, 0.155)
    part(leg, 0x352632, 0, -0.681, 0, 0.132, 0.042, 0.15)
    part(leg, 0x322134, 0, -0.789, -0.053, 0.14, 0.089, 0.224)
  }
  mergeParts(torso)
  const scarf = silk(torso, colour)
  return {
    scarf,
    torso,
    pose(ride, stride = 0) {
      torso.rotation.x = ride ? -0.23 : 0
      feet.forEach((leg, i) => {
        leg.rotation.z = ride ? (i ? 1 : -1) * 0.94 : 0
        leg.rotation.x = ride ? 0.41 : stride * (i ? 1 : -1)
        arms[i].rotation.x = ride ? 1.25 : -leg.rotation.x
      })
    },
  }
}
const rider = human(scene)
