// Thin condensation streamers ride over the moving membrane. Behind the
// trailing edge, samples remain in world space as the rider banks away.
function makeAirflow() {
  const lanes = [1, 0.92, 0.75, 0.61, 0.5]
  const over = 8,
    behind = 24,
    N = over + behind + 1,
    capacity = 4 * lanes.length
  const geometry = new T.BufferGeometry()
  function attribute(key, size) {
    const attr = new T.BufferAttribute(new Float32Array(capacity * N * 2 * size), size)
    attr.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(key, attr)
    return attr
  }
  const vertices = attribute('position', 3),
    params = attribute('flow', 3)
  const index = []
  for (let i = 0; i < capacity; i++)
    for (let j = 0; j < N - 1; j++) {
      const k = (i * N + j) * 2
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  geometry.setIndex(index)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: clock, night: nightMix },
    vertexShader: `
   attribute vec3 flow;
   varying vec3 mist;
   void main(){
    mist=flow;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `
   uniform float time,night;
   varying vec3 mist;
   void main(){
    float s=mist.x,d=mist.y;
    float spin=d*12.-time*5.;
    float swirl=s+.19*sin(spin)*d+.09*sin(2.7*spin);
    float veil=exp(-swirl*swirl*4.);
    float thread=exp(-swirl*swirl*85.);
    float wisp=exp(-120.*pow(abs(swirl-.36*cos(spin)),2.));
    float ripple=.85+.15*sin(28.*d-12.*time);
    float a=mist.z*(.34*veil+.67*thread+.28*wisp)*ripple*(1.-smoothstep(.73,1.,abs(s)));
    gl_FragColor=vec4(mix(vec3(.92,.99,1.),vec3(.57,.83,1.),night),a);
   }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 3
  scene.add(mesh)
  // Keep timed histories so length is independent of frame rate.
  const paths = Array.from({ length: capacity }, () => ({
    history: Array.from({ length: 44 }, () => ({ at: -Infinity, p: V() })),
    head: 0,
  }))
  const points = Array.from({ length: N }, () => V())
  const sideVector = V(),
    eye = V(),
    normal = V(),
    tangent = V(),
    offset = V(),
    lastOffset = V()
  let owner,
    started = 0
  function clear() {
    owner = null
    mesh.visible = false
    geometry.setDrawRange(0, 0)
  }
  function update() {
    if (walking || speed < 12 || jump) {
      clear()
      return
    }
    const fresh = hero !== owner
    if (fresh) {
      owner = hero
      started = t
    }
    const strength = clamp((speed - 12) / 60, 0, 1)
    const length = 0.062 + 0.166 * strength
    const count = speed < 30 ? 1 : speed < 44 ? 2 : speed < 55 ? 3 : high ? 5 : 3
    const fade = clamp((t - started) / 0.15, 0, 1)
    hero.frame.updateWorldMatrix(true, false)
    let strip = 0
    for (const [i, surface] of hero.wingSurfaces.entries()) {
      const { wing, position, segments, M, side, pair } = surface
      wing.updateWorldMatrix(false, false)
      normal.set(0, 1, 0).transformDirection(wing.matrixWorld)
      sideVector.set(side, 0, 0).transformDirection(wing.matrixWorld)
      for (let lane = 0; lane < lanes.length; lane++) {
        const span = Math.round(lanes[lane] * segments)
        const base = span * (M + 1)
        const path = paths[i * lanes.length + lane],
          history = path.history
        if (fresh) {
          path.recorded = -Infinity
          for (const sample of history) sample.at = -Infinity
        }
        if (t - path.recorded >= 1 / 170) {
          path.head = (path.head + 1) % history.length
          path.recorded = t
        }
        const tip = history[path.head]
        tip.p.fromBufferAttribute(position, base + M).applyMatrix4(wing.matrixWorld)
        tip.at = t
        if (lane >= count) continue
        const intensity =
          lane === 0
            ? clamp((speed - 12) / 46, 0, 1)
            : clamp((speed - [0, 30, 44, 55, 55][lane]) / 15, 0, 1)
        const opacity =
          fade * intensity * (lane === 0 ? 0.85 : lane === 1 ? 0.51 : 0.42) * (pair ? 0.73 : 1)
        const width = (0.105 + 0.29 * strength) * (lane === 0 ? 1 : 0.73)
        // The tip has zero chord. Follow the last full section into it.
        for (let j = 0; j <= over; j++) {
          const u = j / over
          const start = lane === 0 ? Math.round((1 - u) * 5) : 0
          points[j]
            .fromBufferAttribute(position, base - start * (M + 1) + Math.round(u * M))
            .applyMatrix4(wing.matrixWorld)
            .addScaledVector(normal, (0.08 + 0.16 * sin(u * PI)) * (1 - u))
        }
        let sample = path.head
        for (let j = 1; j <= behind; j++) {
          const u = j / behind,
            when = t - u * length * (lane === 0 ? 1 : 0.78)
          let next = (sample + history.length - 1) % history.length
          while (history[next].at > when && next !== path.head) {
            sample = next
            next = (sample + history.length - 1) % history.length
          }
          const a = history[sample],
            b = history[next]
          const k = b.at === -Infinity || b.at >= a.at ? 0 : clamp((a.at - when) / (a.at - b.at), 0, 1)
          const swirl = u * 6.1 - t * 4.7 + lane * 2 + side * 0.31
          points[over + j]
            .copy(a.p)
            .lerp(b.p, k)
            .addScaledVector(sideVector, u * (0.28 + 0.42 * strength + 0.28 * cos(swirl)))
            .addScaledVector(normal, u * (0.28 * sin(swirl) - 0.38))
        }
        for (let j = 0; j < N; j++) {
          const p = points[j],
            u = (j - over) / behind
          tangent.subVectors(points[min(N - 1, j + 1)], points[max(0, j - 1)])
          eye.subVectors(camera.position, p)
          offset.crossVectors(tangent, eye)
          if (offset.lengthSq() < 0.00001) offset.copy(sideVector)
          offset.normalize()
          if (offset.dot(j ? lastOffset : sideVector) < 0) offset.negate()
          lastOffset.copy(offset)
          const w = width * (j < over ? 0.4 + (0.6 * j) / over : 1 + u * 1.7)
          const a = opacity * (j < over ? sin((j / over) * PI * 0.5) : pow(1 - u, 1.7))
          for (let s = 0; s < 2; s++) {
            const k = (strip * N + j) * 2 + s,
              sign = 2 * s - 1
            vertices.setXYZ(
              k,
              p.x + offset.x * w * sign,
              p.y + offset.y * w * sign,
              p.z + offset.z * w * sign,
            )
            params.setXYZ(k, sign, u, a)
          }
        }
        strip++
      }
    }
    geometry.setDrawRange(0, strip * (N - 1) * 6)
    mesh.visible = strip > 0
    vertices.needsUpdate = params.needsUpdate = true
  }
  return { update, clear, mesh }
}
const airflow = makeAirflow()
