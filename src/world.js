const T = THREE,
  $ = (id) => document.getElementById(id),
  { sin, cos, abs, sqrt, PI, atan2, hypot, min, max, pow } = Math,
  tau = 2 * PI,
  clamp = (x, a, b) => min(b, max(a, x)),
  mix = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, k) => mix(a, b, 1 - Math.exp(-k)),
  V = (...a) => new T.Vector3(...a)
let seed = 4219
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.16, 9500)
let renderer
try {
  renderer = new T.WebGLRenderer({ canvas: $('world'), antialias: true })
} catch (e) {
  document.body.innerHTML =
    '<h2>WebGL unavailable</h2>Enable graphics acceleration in Chrome settings and restart Chrome.'
  return
}
let high = true
function resize() {
  renderer.setPixelRatio(
    high ? min(1.5, devicePixelRatio, 1920 / innerWidth) : min(1, 1152 / innerWidth),
  )
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
onresize = resize
resize()
scene.fog = new T.FogExp2(0xffdbb4, 0.00109)
const hemi = new T.HemisphereLight(0xfff1ef, 0x99a3cc, 1.6)
scene.add(hemi)
let night = false,
  nightMix = { value: 0 },
  clock = { value: 0 }
const sun = new T.DirectionalLight(0xffdfa7, 2.35)
sun.position.set(0.65, 0.68, -0.46)
scene.add(sun)
// A local sun shadow follows the rider. Distant scenery stays inexpensive.
renderer.shadowMap.type = T.PCFShadowMap
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
Object.assign(sun.shadow.camera, { left: -62, right: 62, bottom: -62, top: 62, near: 2, far: 510 })
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias = -0.00028
sun.shadow.normalBias = 0.09
scene.add(sun.target)
const sky = new T.Mesh(
  new T.SphereGeometry(7500, 48, 32),
  new T.ShaderMaterial({
    uniforms: { t: clock, dusk: nightMix },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 v;uniform float t;uniform float dusk;
float random2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.54);}
float softNoise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
return mix(mix(random2(a),random2(a+vec2(1,0)),b.x),mix(random2(a+vec2(0,1)),random2(a+1.),b.x),b.y);}
float sparkle(vec2 q){
vec2 p=fract(q)-.5;
float seed=fract(sin(dot(floor(q),vec2(31.61,59.7)))*47337.7);
return step(.972,seed)*(1.-smoothstep(.018,.22,length(p)))*(.6+.35*sin(t*2.+seed*1240.));}
void main(){
vec3 d=normalize(v);float h=max(0.,d.y);
float s=length(d-normalize(vec3(.44,.149,-1.)));
vec3 c=mix(vec3(1.,.84,.68),vec3(.33,.72,.84),smoothstep(.015,.4,h));
c=mix(c,vec3(.045,.25,.52),smoothstep(.28,.95,h));
vec2 f=d.xz/(h+.05)*vec2(1.8,3.1)+vec2(.008*t,0.);
float clouds=softNoise(f)*.47+softNoise(f*2.1)*.25+softNoise(f*4.1)*.14+softNoise(f*8.3)*.08+softNoise(f*17.)*.04+softNoise(f*33.)*.02;
c=mix(vec3(1.,.81,.63),vec3(.22,.51,.70),smoothstep(.0,.44,h));
c=mix(c,vec3(.12,.27,.5),smoothstep(.31,1.,h));
vec3 cloudColor=mix(vec3(1.,.88,.74),vec3(.65,.65,.73),smoothstep(.54,.74,clouds));
c=mix(c,cloudColor,smoothstep(.47,.61,clouds)*smoothstep(.02,.17,h));
c+=vec3(.54,.28,.08)*exp(-s*4.)+vec3(.7,.43,.14)*exp(-s*14.);
c=mix(c,vec3(1.,1.,.93),1.-smoothstep(.032,.034,s));
if(dusk>.001){
vec3 midnight=mix(vec3(.29,.36,.55),vec3(.018,.05,.17),smoothstep(.0,.47,h));
float az=atan(d.z,d.x);
float band=.225+.056*sin(az*4.+t*.18)+.025*sin(az*9.-t*.14);
float rays=.52+.16*sin(az*29.+t*.48)+.14*cos(az*41.+t*.74)+.08*sin(az*130.+t);
float halo=exp(-abs(h-band)*5.)*smoothstep(band-.085,band+.022,h);
midnight+=mix(vec3(.04,.93,.69),vec3(.31,.18,.57),smoothstep(band,band+.23,h))*halo*rays;
midnight+=smoothstep(.03,.25,h)*sparkle(d.xz/(.4+h)*182.);
midnight+=vec3(.37,.6,.79)*exp(-s*9.);
midnight=mix(midnight,vec3(.89,.99,1.),1.-smoothstep(.049,.051,s));
c=mix(c,midnight,dusk);}
gl_FragColor=vec4(c,1.);}`,
  }),
)
scene.add(sky)
const wake = { value: V(0, 400, 0) }
let vertices = [],
  colors = []
const color = new T.Color()
function tri(a, b, c, tint, k = 1) {
  vertices.push(...a, ...b, ...c)
  color.set(tint).multiplyScalar(k)
  for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
}
function bake(material = landMaterial) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const m = new T.Mesh(g, material)
  m.castShadow = m.receiveShadow = true
  if (material === landMaterial) m.layers.enable(1)
  scene.add(m)
  vertices = []
  colors = []
  return m
}
function tower(x, y, z, r, top, h, col, n = 8, stretch = 1) {
  const point = (i, R, Y) => [x + R * cos((i * tau) / n), Y, z + R * sin((i * tau) / n) * stretch]
  for (let i = 0; i < n; i++) {
    const a = point(i, r, y),
      b = point(i + 1, r, y),
      c = point(i, top, y + h),
      d = point(i + 1, top, y + h)
    tri(a, c, b, col)
    if (top) {
      tri(c, d, b, col)
      tri(c, [x, y + h, z], d, col)
    }
  }
}
const lands = [],
  stacks = [],
  arches = [],
  spray = []
let ctx,
  master,
  wind,
  muted = false
function waterfall(l) {
  const { x, z, h, r, shape } = l
  let geo = new T.PlaneGeometry(1, 1, 24, 24),
    p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i) + 0.5,
      v = 0.5 - p.getY(i),
      a = 1.65 + u * 0.36,
      R = (0.88 + 0.33 * sqrt(v)) * r * shape(a)
    p.setXYZ(i, x + R * cos(a), h * (1.012 - v) + 0.55 * sin(40 * u), z + R * sin(a))
  }
  geo.computeBoundingSphere()
  const m = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { t: clock, dusk: nightMix },
      side: T.DoubleSide,
      vertexShader: `
varying vec2 v;varying float distanceToEye;void main(){v=uv;distanceToEye=length(cameraPosition-position);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float t;uniform float dusk;varying vec2 v;varying float distanceToEye;
void main(){
float u=v.x,y=v.y;
float flow=y*16.+t*5.2;
float streak=sin(125.*u+sin(flow)*.28)+sin(38.*u+cos(12.*u))+sin(flow+u*50.)*.58;
vec3 col=mix(vec3(.16,.63,.77),vec3(.91,1.,1.),.44+.15*streak);
col+=.21*smoothstep(.78,.99,y)+.26*(1.-smoothstep(.0,.22,y));
col=mix(col,vec3(1.,.86,.71),smoothstep(310.,1800.,distanceToEye));
gl_FragColor=vec4(col*mix(vec3(1.),vec3(.24,.54,.71),dusk),1.);}`,
    }),
  )
  scene.add(m)
  let particles = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xc9ffff, transparent: true, opacity: 0.55, depthWrite: false }),
    100,
  )
  particles.frustumCulled = false
  scene.add(particles)
  let o = new T.Object3D()
  spray.push((time) => {
    particles.visible = hypot(pos.x - x, pos.z - z) < 1250
    if (!particles.visible) return
    for (let j = 0; j < 100; j++) {
      let f = (time * 0.55 + j * 0.618) % 1,
        a = 1.835 + 0.19 * sin(j * 7.31),
        R = (1.147 + 0.16 * f) * r * shape(a)
      o.position.set(x + R * cos(a), 1 + sin(f * PI) * (6 + 4 * sin(j)), z + R * sin(a))
      o.scale.setScalar(0.6 + sin(f * PI) * 3.5)
      o.updateMatrix()
      particles.setMatrixAt(j, o.matrix)
    }
    particles.instanceMatrix.needsUpdate = true
  })
}

function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const sphere = new T.IcosahedronGeometry(1, 2),
  cone = new T.ConeGeometry(1, 1, 7),
  materials = {}
function part(parent, c, x, y, z, w, h, d, geo = sphere) {
  let mat = (materials[c] ??= new T.MeshPhongMaterial({ color: c, shininess: 14 }))
  const m = new T.Mesh(geo, mat)
  m.castShadow = true
  parent.add(m)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}
function spike(p, c, x, y, z, w, h, tilt) {
  let m = part(p, c, x, y, z, w, h, w, cone)
  m.rotation.x = tilt
  return m
}
function audio() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    master.gain.value = muted ? 0 : 0.6
    let b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      a = b.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    let noise = ctx.createBufferSource(),
      lp = ctx.createBiquadFilter()
    noise.buffer = b
    noise.loop = true
    lp.frequency.value = 550
    wind = ctx.createGain()
    wind.gain.value = 0.01
    noise.connect(lp).connect(wind).connect(master)
    noise.start()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
for (let key of ['keydown', 'pointerdown'])
  addEventListener(key, () => {
    if (ctx?.state === 'suspended') ctx.resume()
  })
function chirp(freq, delay = 0) {
  if (!ctx) return
  let s = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(freq, s)
  o.frequency.exponentialRampToValueAtTime(freq * 1.6, s + 0.18)
  o.frequency.exponentialRampToValueAtTime(freq * 1.23, s + 0.42)
  g.gain.setValueAtTime(0.001, s)
  g.gain.exponentialRampToValueAtTime(0.14, s + 0.07)
  g.gain.exponentialRampToValueAtTime(0.001, s + 0.49)
  o.connect(g).connect(master)
  o.start(s)
  o.stop(s + 0.51)
}

// Soft airborne pollen, salt spray and egg sparks.
function motes(count, size, color) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
  const m = new T.Points(
    geometry,
    new T.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  m.frustumCulled = false
  scene.add(m)
  return m
}
const pollen = motes(130, 0.049, 0xffd780),
  glints = motes(72, 0.109, 0xffbd36)
function animateDust() {
  const p = pollen.geometry.attributes.position
  pollen.visible = high && !!landAt(pos, 1.1)
  if (pollen.visible) {
    pollen.position.copy(pos)
    for (let i = 0; i < p.count; i++)
      p.setXYZ(
        i,
        ((i * 4.31 + t * 0.28) % 32) - 16,
        6 * sin(t * 0.37 + i * 9) + 4,
        ((i * 8.13 + t * 0.22) % 32) - 16,
      )
    p.needsUpdate = true
  }
  const g = glints.geometry.attributes.position
  glints.visible = wildEggs.some((e) => dist(e, pos) < 125)
  if (glints.visible) {
    for (let i = 0; i < g.count; i++) {
      const e = wildEggs[i % 3],
        a = i * 1.88 + t,
        b = (i * 0.382 + t * 0.41) % 1
      g.setXYZ(i, e.x + cos(a) * (1.7 - b), e.y + 4.2 * b, e.z + sin(a) * (1.7 - b))
    }
    g.needsUpdate = true
  }
}
