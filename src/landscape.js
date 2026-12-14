// Each tile has its own mip chain so the edges never bleed across materials.
function textureTiles(url) {
  const tiles = Array.from({ length: 4 }, () => {
    const tex = new T.Texture()
    tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
    return tex
  })
  const atlasImage = new Image()
  atlasImage.onload = () => {
    const side = atlasImage.width / 2
    tiles.forEach((tex, i) => {
      const tile = document.createElement('canvas')
      tile.width = tile.height = 512
      tile
        .getContext('2d')
        .drawImage(
          atlasImage,
          (i % 2) * side + 4,
          Math.floor(i / 2) * side + 4,
          side - 8,
          side - 8,
          0,
          0,
          512,
          512,
        )
      tex.image = tile
      tex.needsUpdate = true
    })
  }
  atlasImage.src = url
  return tiles
}
const grainMaps = textureTiles('data:image/png;base64,__ASSET_surfaces__')
const [stoneMap, turfMap, scaleMap, membraneMap] = grainMaps
const landMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const detailMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const terrainMaterial = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const quality = { value: 1 }
// Project the cliff face along each axis, blending by surface orientation.
// Texture luminance also supplies the small-scale relief for the sunlight.
terrainMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.darkness = nightMix
  shader.uniforms.rock = { value: stoneMap }
  shader.uniforms.meadow = { value: turfMap }
  shader.uniforms.rich = quality
  shader.vertexShader =
    'varying vec3 wp, wn;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nwp=position; wn=normal;',
    )
  shader.fragmentShader =
    `
   varying vec3 wp,wn;
   uniform sampler2D rock,meadow;
   uniform float rich, darkness;
   vec3 stoneAt(vec3 q,vec3 w){
     return texture2D(rock,q.zy).rgb*w.x+texture2D(rock,q.xz).rgb*w.y+texture2D(rock,q.xy).rgb*w.z;
   }
   ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec3 norm=normalize(wn);
    vec3 w=pow(abs(norm),vec3(4.));w/=max(.0001,w.x+w.y+w.z);
    float eyeDist=length(wp-cameraPosition);
    vec3 q=wp*.029;
    q+=.058*sin(q.zxy*3.8)+.028*sin(q.yzx*7.6);
    vec3 stone=stoneAt(q,w);
    if(rich>.5){
      vec3 grit=stoneAt(wp*.129+q.zxy*.041,w);
      stone*=mix(vec3(1.),.22+grit*1.94,1.-smoothstep(70.,320.,eyeDist));
    }
    vec3 meadowColor=texture2D(meadow,wp.xz*.158).rgb;
    float moss=smoothstep(.49,.92,norm.y+.37*(stone.g-.38))*smoothstep(2.,8.,wp.y);
    float field=smoothstep(.035,.177,vColor.g-vColor.b+.087*(stone.g-.38));
    float runOff=smoothstep(.21,.43,texture2D(meadow,wp.xz*.19+wp.y*.008).g);
    moss=max(moss,.62*runOff*smoothstep(.32,.8,stone.g)*smoothstep(-.25,.21,norm.y));
    float wet=smoothstep(.0,7.,wp.y+2.*stone.r);
    vec3 rockColor=pow(stone,vec3(1.9))*vec3(1.12,1.04,.98)*mix(.32,1.,wet);
    vec3 grassColor=pow(meadowColor,vec3(1.68))*mix(vec3(.71,1.28,1.05),vec3(1.38,1.13,.83),step(.46,vColor.r));
    grassColor*=.84+.32*texture2D(meadow,wp.xz*.023).g;
    vec3 albedo=mix(rockColor,grassColor,max(moss,field));
    if(length(wp.xz)>1310.)albedo=mix(vec3(.08,.125,.19),vec3(.72,.74,.81),smoothstep(.31,.93,vColor.g));
    diffuseColor.rgb=albedo*(.42+.88*vColor.r+.15*vColor.b);
    float relief=dot(albedo,vec3(.34,.51,.15));
   `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    vec3 u=dFdx(-vViewPosition), v=dFdy(-vViewPosition);
    vec3 a=cross(v,normal),b=cross(normal,u);
    float denom=dot(u,a);
    vec3 slope=a*dFdx(relief)+b*dFdy(relief);
    normal=normalize(normal-.18*rich*slope*sign(denom)/max(.000001,abs(denom)));
   `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
    float ao=mix(.42,1.,smoothstep(-.88,.4,norm.y));
    outgoingLight*=ao;
    outgoingLight+=vec3(.086,.079,.066)*albedo*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    vec3 ray=normalize(wp-cameraPosition);
    float haze=pow(max(0.,dot(ray,normalize(vec3(.44,.149,-1.)))),13.);
    outgoingLight+=vec3(.25,.133,.052)*haze*smoothstep(30.,570.,eyeDist)*(1.-.94*darkness);
    #include <opaque_fragment>
   `,
      )
}
landMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.grain = { value: stoneMap }
  shader.vertexShader =
    'varying vec3 pObject;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npObject=position;')
  shader.fragmentShader =
    'uniform sampler2D grain; varying vec3 pObject;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float g=texture2D(grain,vec2(pObject.x+pObject.z,pObject.y+.21*pObject.z)*vec2(.31,.12)).r;
    diffuseColor.rgb*=.43+1.45*g;
  `,
    )
}

// Joined rings share normals, including at the seam. Keep the actual
// walking surface tied to ground() and the arch clearance to clearance().
function formation(count, rows, point, close = true) {
  const xyz = [],
    tint = [],
    index = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i < count; i++) {
      const [x, y, z, c] = point((i * tau) / count, j / rows, i, j)
      xyz.push(x, y, z)
      color.set(c)
      tint.push(color.r, color.g, color.b)
      if (j > 0 && (close || i < count - 1)) {
        const a = (j - 1) * count + i,
          b = a + (i === count - 1 ? 1 - count : 1)
        index.push(a, a + count, b, b, a + count, b + count)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const mesh = new T.Mesh(g, terrainMaterial)
  mesh.receiveShadow = mesh.castShadow = true
  mesh.layers.enable(1)
  scene.add(mesh)
  return mesh
}
function crag(x, z, r, h, phase, steps = 14) {
  const layers = min(14, max(4, Math.ceil(h / 10)))
  formation(steps, layers + 2, (a, f, i, j) => {
    const b = sin(3 * a + phase) * 0.091 + cos(5 * a + phase) * 0.084 + sin(7 * a + phase) * 0.052
    const ledge = 0.063 * sin(j * 2.4 + sin(a * 4)) + 0.036 * cos(j * 4.8 + a * 5)
    const y = min(1, j / layers)
    const base = h > 50 ? 1.17 - y * 0.73 : 1.14 - y * 0.42
    const R = j === layers + 2 ? 0 : r * (base + b + ledge) * (j > layers ? 0.7 : 1)
    const Y =
      h * y * (0.96 + 0.032 * sin(2 * a + phase) + 0.013 * cos(8 * a + j)) +
      (j > layers ? 0.026 * h : 0) -
      2 * (1 - y)
    return [x + R * cos(a) + y * r * 0.12, Y, z + R * sin(a), j > layers ? 0x839357 : 0xa29c9d]
  })
}
function stack(x, z, r, h) {
  stacks.push({ x, z, r, h })
  crag(x, z, r, h, rand() * tau, 26)
  for (let i = 0; i < 9; i++) {
    let a = i * 2.4,
      R = r * (0.58 + 0.28 * rand())
    crag(x + R * cos(a), z + R * sin(a), r * (0.14 + 0.22 * rand()), h * (0.12 + 0.49 * rand()), a, 9)
  }
}
function arch(x, z, a, s) {
  const c = cos(a),
    b = sin(a)
  arches.push({ x, z, c, b, s })
  for (const sign of [-1, 1])
    stack(x + sign * 60 * s * c, z + sign * 60 * s * b, 22 * s, (86 + sign * 7) * s)
  // Rounded, eroded cross-sections. The opening is wider at sea level.
  formation(28, 74, (angle, f) => {
    const u = (f - 0.5) * 122,
      inside = 61 - 0.009 * u * u,
      top = 81 + 2 * sin(u * 0.13) + 1.3 * cos(u * 0.42)
    const ridge =
      1.35 * sin(u * 0.67 + 0.6 * sin(angle * 4)) +
      sin(u * 1.41 + angle * 2) +
      0.52 * cos(u * 3.7 + angle * 5)
    const profile = (p) => Math.sign(p) * pow(abs(p), 0.65)
    const v = profile(cos(angle)) * (12 + 2.3 * sin(u * 0.23) + ridge + 0.044 * abs(u))
    const y = (top + inside) / 2 + profile(sin(angle)) * ((top - inside) / 2 + ridge * 0.67)
    return [
      x + s * (u * c - v * b),
      s * y,
      z + s * (u * b + v * c),
      y > top - 3.5 + 2 * sin(u * 0.64) ? 0x7c904c : 0xaaa4a2,
    ]
  })
}
function islandRock(l) {
  const { x, z, h, r, shape, style } = l
  const grass = style === 'gold' ? 0xc5b25a : 0x91a955
  formation(128, 40, (a, f, i, j) => {
    const u = min(1, j / 17)
    let R =
      (1.086 -
        u * 0.18 +
        0.016 * sin(18 * a + u * 5) +
        0.011 * cos(31 * a - u * 4) +
        0.009 * sin(j * 2.3 + a * 7)) *
      r *
      shape(a)
    if (j >= 17) R = (r * shape(a) * 0.89 * (40 - j)) / 23
    const X = x + R * cos(a),
      Z = z + R * sin(a)
    let y = ground(l, X, Z)
    if (j < 17) y = (h - 1) * u - 2 * (1 - u) + 0.65 * sin(13 * a + j) + sin(a * 24) * 1.1
    return [X, y, Z, j >= 17 ? grass : 0xaaa5a1]
  })
  for (let i = 0; i < 74; i++) {
    let a = i * 2.4,
      R = r * shape(a) * (0.964 + rand() * 0.059)
    if (style === 'falls' && a % tau > 1.6 && a % tau < 2.15) continue
    crag(x + R * cos(a), z + R * sin(a), r * (0.031 + 0.062 * rand()), h * (0.09 + 0.89 * rand()), a, 10)
  }
}

// Consolidate the individual outcrops into one indexed mesh per island or arch.
function joinRocks() {
  const pieces = scene.children.filter((m) => m.material === terrainMaterial && !m.userData.joined)
  if (!pieces.length) return
  const g = new T.BufferGeometry()
  let n = 0,
    k = 0
  for (const m of pieces) {
    n += m.geometry.attributes.position.count
    k += m.geometry.index.count
  }
  for (const key of ['position', 'color', 'normal']) {
    const data = new Float32Array(n * 3)
    let offset = 0
    for (const m of pieces) {
      const values = m.geometry.attributes[key].array
      data.set(values, offset)
      offset += values.length
    }
    g.setAttribute(key, new T.BufferAttribute(data, 3))
  }
  const index = n > 65535 ? new Uint32Array(k) : new Uint16Array(k)
  let offset = 0,
    base = 0
  for (const m of pieces) {
    for (const i of m.geometry.index.array) index[offset++] = base + i
    base += m.geometry.attributes.position.count
    scene.remove(m)
    m.geometry.dispose()
  }
  g.setIndex(new T.BufferAttribute(index, 1))
  const root = new T.Mesh(g, terrainMaterial)
  root.userData.joined = true
  root.castShadow = root.receiveShadow = true
  root.layers.enable(1)
  scene.add(root)
}

const foliageMap = new T.TextureLoader().load('data:image/png;base64,__ASSET_trees__')
foliageMap.colorSpace = T.SRGBColorSpace
const leaves = new T.MeshBasicMaterial({
  map: foliageMap,
  side: T.DoubleSide,
  vertexColors: true,
  alphaTest: 0.32,
})
const trees = []
function tree(x, y, z, h, gold, register = true) {
  if (register) plants.push({ x, y: y + h * 0.48, z, h })
  trees.push({ x, y, z, h, gold, angle: rand() * tau })
  tower(x, y - 0.45, z, h * 0.021, h * 0.008, h * 0.69, 0x533925, 7)
}
function forest() {
  const g = new T.BufferGeometry(),
    xyz = [],
    rgb = [],
    uv = [],
    indices = []
  for (const { x, y, z, h, gold, angle } of trees) {
    const col = gold
      ? new T.Color(1, 0.74 + 0.25 * cos(angle), 0.62)
      : new T.Color(0.43 + 0.16 * cos(angle), 0.91, 1.09)
    const w = h * (0.222 + 0.045 * sin(angle))
    // Bent radial sprays maintain crown volume when viewed from above.
    for (let side = 0; side < 6; side++) {
      const a = angle + (side * PI) / 3
      const first = xyz.length / 3
      for (let j = 0; j < 4; j++) {
        const f = j / 3
        for (let k = 0; k < 2; k++) {
          const skew = k * (0.13 * sin(j * 1.4 + side) + 0.22)
          xyz.push(
            x + w * k * cos(a + skew),
            y + h * (f - 0.028 - k * (0.04 + 0.11 * f)),
            z + w * k * sin(a + skew),
          )
          const lum = (0.46 + 0.64 * f) * (0.86 + 0.24 * cos(a + 1))
          rgb.push(col.r * lum, col.g * lum, col.b * lum)
          uv.push((gold ? 0.739 : 0.26) + (side % 2 ? 1 : -1) * k * 0.223, f)
          const p = first + 2 * j + k
          if (j && k) indices.push(p - 3, p - 1, p, p - 3, p, p - 2)
        }
      }
    }
  }
  for (const [key, values, size] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['color', rgb, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, size))
  g.setIndex(indices)
  const m = new T.Mesh(g, leaves)
  m.layers.enable(1)
  m.castShadow = true
  scene.add(m)
  trees.length = 0
}

// Bake a coastal depth field from the same outlines used by the flight model.
function shoreMap() {
  const size = 1536,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.translate(size / 2, size / 2)
  ctx.scale(0.5, 0.5)
  ctx.fillStyle = '#000'
  ctx.fillRect(-size, -size, 2 * size, 2 * size)
  ctx.globalCompositeOperation = 'lighten'
  for (const l of [...lands, ...stacks]) {
    for (let i = 0; i <= 32; i++) {
      const k = i / 32,
        R = (l.shape ? 1.071 : 1.14) * l.r + (1 - k) * 37
      ctx.beginPath()
      for (let j = 0; j < 96; j++) {
        const a = (j * tau) / 96,
          r = R * (l.shape ? l.shape(a) : 1 + 0.06 * sin(3 * a))
        ctx.lineTo(l.x + r * cos(a), l.z + r * sin(a))
      }
      ctx.closePath()
      ctx.fillStyle = 'rgb(' + Math.floor(k * 255) + ',0,0)'
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  return tex
}
const seaMirror = new T.WebGLRenderTarget(512, 320, { depthBuffer: true })
seaMirror.texture.colorSpace = T.SRGBColorSpace
const reflected = new T.PerspectiveCamera()
reflected.layers.set(1)
for (const m of [sky, sun, hemi]) m.layers.enable(1)
const coastalDepth = { value: null }
const ocean = new T.Mesh(
  new T.PlaneGeometry(14000, 14000),
  new T.ShaderMaterial({
    uniforms: {
      t: clock,
      dusk: nightMix,
      wake,
      depthField: coastalDepth,
      reflection: { value: seaMirror.texture },
      rich: quality,
    },
    vertexShader: `
 varying vec3 p;varying vec4 projected;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  projected=projectionMatrix*viewMatrix*vec4(p,1.);
  gl_Position=projected;
 }`,
    fragmentShader: `
 varying vec3 p;varying vec4 projected;
 uniform vec3 wake;
 uniform float t,dusk,rich;
 uniform sampler2D reflection,depthField;
 float hash(vec2 q){vec3 a=fract(q.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise2(vec2 q){
  vec2 a=floor(q),b=fract(q);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
 }
 void main(){
  vec3 view=cameraPosition-p;
  float d=length(view);
  view/=d;
  vec2 u=p.xz;
  float big=noise2(u*.021+t*.034);
  vec2 q=u*vec2(.19,.48)+big*1.53;
  float r=length(u-wake.xz);
  float trail=(1.-smoothstep(3.,24.,wake.y))*(1.-smoothstep(2.,26.,r));
  float height=noise2(q+vec2(.31,.48)*t)+.47*noise2(q*1.95-vec2(.41,.56)*t)+.34*noise2(q*4.3+t*.37);
  height+=.27*trail*sin(r*1.93-5.*t)+.41*sin(q.y*.42+t+big*3.);
  vec2 ripple=(vec2(noise2(q*.66+t*.23),noise2(q*.85-t*.33))-.5)*.19
       + clamp(vec2(dFdx(height),dFdy(height)),-.42,.42)*min(.67,10./max(d,1.)+.073);
  vec3 N=normalize(vec3(ripple.x*1.7,1.,ripple.y*.95));
  float fresnel=pow(1.-max(dot(view,N),0.),3.);
  float coast=texture2D(depthField,u/3072.+.5).r;
  vec3 sea=mix(vec3(.016,.185,.27),vec3(.025,.5,.53),big*.69+view.y*.31);
  sea=mix(sea,vec3(.073,.71,.67),coast*.87);
  vec3 skyLight=mix(vec3(.53,.71,.79),vec3(1.,.86,.68),big);
  vec2 uv=projected.xy/projected.w*vec2(.5,-.5)+.5;
  vec3 reflectedColor=skyLight;
  if(rich>.5){
   vec2 wobble=ripple*vec2(.058,.19)+vec2(.002,.007)*(height-.9);
   reflectedColor=pow(texture2D(reflection,clamp(uv+wobble,.002,.998)).rgb,vec3(.4545));
  }
  vec3 col=mix(sea,reflectedColor,clamp(.15+.69*fresnel,0.,.89));
  float light=exp(-6.*length(normalize(-view.xz)-normalize(vec2(.44,-1.))))*exp(-abs(view.y-.145)*4.);
  float glitter=smoothstep(1.32-.66*light,1.64-.67*light,height);
  col+=vec3(1.,.74,.43)*light*(.24+1.11*glitter);
  col+=vec3(.28,.6,.61)*(.09*(height-.82)+.22*trail*glitter);
  float edge=coast+.056*(height-1.)+.05*sin(coast*33.-t*1.8+big*4.);
  float foam=smoothstep(.83,1.04,edge)*smoothstep(.43,1.15,height)+.37*smoothstep(.945,1.,edge);
  col=mix(col,vec3(.82,.98,.98),clamp(foam,0.,.94));
  col=mix(col,vec3(.95,.82,.72),smoothstep(330.,2150.,d));
  col=mix(col,col*vec3(.17,.31,.47)+vec3(.11,.18,.24)*light*glitter,dusk);
  gl_FragColor=vec4(col,1.);
 }`,
  }),
)
ocean.rotation.x = -PI / 2
scene.add(ocean)
function renderWorld() {
  projectMarkers()
  if (!coastalDepth.value) coastalDepth.value = shoreMap()
  quality.value = high ? 1 : 0
  if (high) {
    // Mirror both the eye and camera basis about the water plane, including roll.
    reflected.position.copy(camera.position)
    reflected.position.y *= -1
    const q = camera.quaternion
    reflected.quaternion.set(-q.x, q.y, -q.z, q.w)
    reflected.projectionMatrix.copy(camera.projectionMatrix)
    const refresh = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(seaMirror)
    renderer.render(scene, reflected)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = refresh
  }
  renderer.render(scene, camera)
}
