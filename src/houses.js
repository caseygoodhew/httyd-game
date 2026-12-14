// Four shared longhouse designs. Each combines the wall panels, beams, roof
// and windows in one mesh so an entire village stays inexpensive to draw.
const lodgeTiles = textureTiles('data:image/png;base64,__ASSET_lodge__')
lodgeTiles[1].wrapT = T.RepeatWrapping
const houseMaterial = new T.MeshPhongMaterial({
  side: T.DoubleSide,
  vertexColors: true,
  shininess: 6,
  specular: 0x121314,
})
houseMaterial.onBeforeCompile = (shader) => {
  for (const [i, key] of ['oak', 'shingles', 'masonry', 'knotwork'].entries())
    shader.uniforms[key] = { value: lodgeTiles[i] }
  shader.uniforms.evening = nightMix
  shader.vertexShader =
    'attribute float finish; varying vec3 panel,localPoint;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\npanel=vec3(uv,finish);localPoint=position;',
    )
  shader.fragmentShader =
    `
  uniform sampler2D oak,shingles,masonry,knotwork;
  uniform float evening;
  varying vec3 panel,localPoint;
 ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
  #include <color_fragment>
  vec2 st=panel.xy;
  vec3 raw=vec3(1.);
  if(panel.z<.5) raw=texture2D(oak,st).rgb;
  else if(panel.z<1.5){
    raw=texture2D(shingles,st).rgb;
    raw=mix(raw,vec3(dot(raw,vec3(.42,.4,.18))),.56);
  }
  else if(panel.z<2.5)raw=texture2D(masonry,st).rgb;
  else if(panel.z<3.5)raw=texture2D(knotwork,st).rgb;
  diffuseColor.rgb*=pow(raw,vec3(1.83));
  float relief=dot(raw,vec3(.25,.64,.11));
 `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
  #include <normal_fragment_maps>
  normal=normalize(normal-vec3(dFdx(relief),dFdy(relief),0.)*.63);
 `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
  // Warm spill on the boards and shutters around each window at dusk.
  vec3 p=abs(localPoint);
  float sideZ=abs(mod(p.z,2.29)-1.145);
  float side=length(vec3(p.x-3.7,p.y-2.,sideZ));
  float gable=min(length(vec3(p.x-2.42,p.y-2.,p.z-4.64)),length(vec3(p.x,p.y-5.17,p.z-4.64)));
  float r=min(side,gable);
  float light=exp(-1.25*r*r);
  outgoingLight+=vec3(.63,.21,.038)*light*evening;
  if(panel.z>4.5)outgoingLight=diffuseColor.rgb*(.63+1.11*evening)*(.73+.53*light);
  #include <opaque_fragment>
 `,
      )
}
const houseModels = new Map()
function hallModel(variant) {
  if (houseModels.has(variant)) return houseModels.get(variant)
  const points = [],
    tints = [],
    surfaces = [],
    uv = [],
    index = []
  const rgb = new T.Color()
  const wood = 0,
    roof = 1,
    stone = 2,
    carving = 3,
    plain = 4,
    glass = 5
  const dark = 0x875c43,
    beam = 0xb38a65,
    oak = 0xe4c4a2,
    brass = 0xd69843
  const roofTint = [0xe88251, 0x789a9b, 0x993d29, 0x888460][variant]
  const half = 3.7,
    depth = 4.64,
    eave = 3.47,
    peak = variant === 3 ? 7.7 : 8.56
  const outer = 4.56,
    end = depth + 1.1
  function vertex(p, c, tex, u, v) {
    points.push(...p)
    rgb.set(c)
    tints.push(rgb.r, rgb.g, rgb.b)
    surfaces.push(tex)
    uv.push(u, v)
  }
  function surface(nx, ny, map, c, tex, repeatX = 1, repeatY = 1, offset = 0) {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const a = i / nx,
          b = j / ny,
          k = surfaces.length
        vertex(map(a, b), c, tex, a * repeatX, offset + b * repeatY)
        if (i && j) index.push(k - nx - 2, k - nx - 1, k, k, k - 1, k - nx - 2)
      }
  }
  // Build a timber between arbitrary points, with its grain along the beam.
  function post(from, to, width, thickness, c = beam, tex = wood) {
    const origin = V(...from),
      axis = V(...to).sub(origin),
      len = axis.length()
    const along = axis.clone().normalize()
    const side = V()
      .crossVectors(along, abs(along.z) > 0.94 ? V(0, 1, 0) : V(0, 0, 1))
      .normalize()
    const front = V().crossVectors(side, along).normalize()
    side.multiplyScalar(width)
    front.multiplyScalar(thickness)
    const at = (a, b, h) =>
      origin
        .clone()
        .addScaledVector(side, a - 0.5)
        .addScaledVector(front, b - 0.5)
        .addScaledVector(axis, h)
        .toArray()
    const sy = max(0.05, len / 3.6),
      sx = width / 3.6
    for (const s of [0, 1]) {
      surface(1, 1, (u, v) => at(s, u, v), c, tex, thickness / 3.6, sy)
      surface(1, 1, (u, v) => at(u, s, v), c, tex, sx, sy)
      surface(1, 1, (u, v) => at(u, v, s), c, tex, sx, thickness / 3.6)
    }
  }
  function box(x, y, z, w, h, d, c = beam, tex = wood) {
    post([x, y - h / 2, z], [x, y + h / 2, z], w, d, c, tex)
  }
  function curve(path, r, c, taper = 0) {
    const spline = new T.CatmullRomCurve3(path.map((p) => V(...p)))
    const n = 18,
      frames = spline.computeFrenetFrames(n, false)
    surface(
      10,
      n,
      (u, v) => {
        const k = Math.round(v * n),
          radius = r * (1 - taper * v)
        return spline
          .getPointAt(v)
          .addScaledVector(frames.normals[k], radius * cos(tau * u))
          .addScaledVector(frames.binormals[k], radius * sin(tau * u))
          .toArray()
      },
      c,
      wood,
      0.36,
      1,
    )
  }
  function light(x, y, z, side = false) {
    const width = 1.16,
      h = 1.39
    function frame(a, b, d, w, height, thick, c, tex) {
      if (side) box(x + Math.sign(x) * d, y + b, z + a, thick, height, w, c, tex)
      else box(x + a, y + b, z + Math.sign(z) * d, w, height, thick, c, tex)
    }
    frame(0, 0, 0, width + 0.24, h + 0.23, 0.14, 0x342016, plain)
    frame(0, 0, 0.086, width, h, 0.08, 0xff9d44, glass)
    for (let k = -1; k <= 1; k++) {
      frame(k * width * 0.5, 0, 0.16, k ? 0.112 : 0.059, h + 0.18, 0.105, dark, wood)
      frame(0, k * h * 0.5, 0.16, width + 0.18, k ? 0.114 : 0.058, 0.11, dark, wood)
    }
    frame(0, -0.83, 0.11, width + 0.42, 0.14, 0.43, oak, wood)
  }
  box(0, -0.42, 0, 7.76, 2.34, 9.62, 0xd9d5cc, stone)
  box(0, 2.23, 0, half * 2, 3.07, depth * 2, oak)
  const roofY = (u, z) =>
    peak - (peak - eave) * u - 1.08 * sin(u * PI) + (0.54 - 0.29 * u) * pow(abs(z / end), 3)
  for (const s of [-1, 1]) {
    // Swept shingle courses, projecting eaves and a shaded underside.
    const top = (a, b) => [s * outer * (1 - b), roofY(1 - b, (a * 2 - 1) * end), (a * 2 - 1) * end]
    surface(16, 18, top, roofTint, roof, 2.6, 1.88)
    surface(
      16,
      18,
      (a, b) => {
        const p = top(a, b)
        p[1] -= 0.23
        return p
      },
      dark,
      wood,
      3,
      2,
    )
    surface(
      18,
      1,
      (a, b) => {
        const p = top(a, 0)
        p[1] -= 0.25 * (1 - b)
        return p
      },
      0xffcb88,
      carving,
      7,
      0.2,
      0.022,
    )
    for (const face of [-1, 1]) {
      const z = face * end
      surface(
        16,
        1,
        (u, v) => [s * u * outer, roofY(u, z) - 0.31 * (1 - v), z],
        0xffdb9c,
        carving,
        4,
        0.2,
        0.022,
      )
      const path = Array.from({ length: 8 }, (_, j) => [(s * j * outer) / 7, roofY(j / 7, z), z])
      curve(path, 0.119, oak)
    }
    for (let j = -2; j <= 2; j++) {
      const z = j * 2.29
      box(s * half, 2.13, z, 0.31, 3.04, 0.29, dark)
      post([s * 3.7, 2.52, z], [s * 4.43, 3.43, z], 0.2, 0.18, beam)
      if (j < 2) light(s * half, 2.01, z + 1.15, true)
    }
    const z = s * depth
    surface(
      24,
      1,
      (u, v) => {
        const x = (u * 2 - 1) * half
        return [x, 3.67 + v * (roofY(abs(x) / outer, z) - 3.83), z]
      },
      oak,
      wood,
      2,
      1.23,
    )
    for (const side of [-1, 1]) {
      box(side * 3.49, 2.34, z, 0.31, 3.66, 0.4, dark)
      light(side * 2.42, 2.04, z)
      post([side * 3.14, 3.87, z + s * 0.12], [side * 0.74, 5.9, z + s * 0.12], 0.23, 0.17, dark)
      box(side * 1.32, 2.03, z + s * 0.13, 0.28, 3.27, 0.37, beam)
    }
    box(0, 3.69, z, 7.67, 0.38, 0.48, dark)
    surface(
      1,
      1,
      (a, b) => [(a - 0.5) * 7.4, 3.54 + b * 0.32, z + s * 0.25],
      0xffdb9b,
      carving,
      4,
      0.2,
      0.023,
    )
    box(0, 6.05, z, 0.32, 4.81, 0.31, dark)
    // Circular loft window with radial mullions.
    const ringY = 5.17
    for (const [r, c, tex, offset] of [
      [0.92, dark, wood],
      [0.737, 0xffbf61, glass],
    ]) {
      surface(
        32,
        1,
        (a, b) => [
          r * b * cos(tau * a),
          ringY + r * b * sin(tau * a),
          z + s * (tex === glass ? 0.248 : 0.228),
        ],
        c,
        tex,
      )
    }
    for (let i = 0; i < 4; i++) {
      const dx = 0.78 * cos((i * PI) / 4),
        dy = 0.78 * sin((i * PI) / 4)
      post([-dx, ringY - dy, z + s * 0.27], [dx, ringY + dy, z + s * 0.27], 0.074, 0.07, dark)
    }
    // Carved dragon prows at either end of the ridge.
    curve(
      [
        [0, peak + 0.28, s * 4.6],
        [0, peak + 0.5, s * 5.55],
        [0, peak + 1.05, s * 6.12],
        [0, peak + 1.47, s * 6.22],
        [0, peak + 1.31, s * 6.78],
      ],
      0.25,
      beam,
      0.55,
    )
    curve(
      [
        [0, peak + 1.29, s * 6.2],
        [0, peak + 1.64, s * 6.05],
        [0, peak + 1.91, s * 5.73],
      ],
      0.15,
      0xeeb75d,
      0.95,
    )
    box(0, peak + 1.47, s * 6.36, 0.32, 0.16, 0.17, brass, plain)
    // Iron-strapped doors, steps and a small timber canopy.
    box(0, 1.83, z + s * 0.058, 2.19, 2.83, 0.19, dark)
    for (const dx of [-1, 1]) {
      box(dx * 0.508, 1.84, z + s * 0.17, 0.98, 2.6, 0.115, 0xad825d)
      for (const y of [1, 2.59]) box(dx * 0.66, y, z + s * 0.246, 0.75, 0.097, 0.055, 0x302a25, plain)
      box(dx * 0.178, 1.78, z + s * 0.29, 0.083, 0.32, 0.103, brass, plain)
    }
    for (let j = 0; j < 3; j++)
      box(0, 0.13 + j * 0.16, z + s * (1.31 - 0.46 * j), 2.81, 0.28 + j * 0.16, 0.5, 0xc4b8a7, stone)
    for (let k of [-1, 1]) {
      post([1.28 * k, 2.31, z + s * 0.25], [1.28 * k, 3.24, z + s * 1.42], 0.14, 0.14)
      surface(
        6,
        6,
        (a, b) => [k * 1.57 * (1 - b), 3.1 + 1.04 * b - 0.13 * sin(PI * b), z + s * a * 1.63],
        roofTint,
        roof,
        0.48,
        0.48,
      )
      post([0, 4.12, z + s * 1.65], [k * 1.6, 3.06, z + s * 1.65], 0.18, 0.17, oak)
    }
  }
  curve(
    [
      [0, peak + 0.51, -end],
      [0, peak + 0.13, -3],
      [0, peak, 0],
      [0, peak + 0.13, 3],
      [0, peak + 0.51, end],
    ],
    0.23,
    dark,
  )
  box(1.61, peak - 0.92, -2.27, 0.98, 3.56, 1.12, 0xe4d9c1, stone)
  box(1.61, peak + 0.81, -2.27, 1.23, 0.27, 1.37, 0x9c8e84, stone)
  box(1.61, peak + 0.95, -2.27, 0.75, 0.02, 0.86, 0x171318, plain)
  const g = new T.BufferGeometry()
  for (const [key, data, size] of [
    ['position', points, 3],
    ['color', tints, 3],
    ['uv', uv, 2],
    ['finish', surfaces, 1],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, size))
  g.setIndex(index)
  g.computeVertexNormals()
  houseModels.set(variant, g)
  return g
}
function hall(x, y, z, w, angle, variant) {
  const house = new T.Mesh(hallModel(variant), houseMaterial)
  house.position.set(x, y, z)
  house.rotation.y = angle
  house.scale.setScalar(w / 5)
  house.castShadow = house.receiveShadow = true
  house.layers.enable(1)
  scene.add(house)
  buildings.push({ x, z, y, r: w * 1.45, house })
}
