// Model-space coordinates keep the scales attached while a dragon banks.
const hideMaterial = new T.MeshPhongMaterial({ vertexColors: true, shininess: 28, specular: 0x393934 })
hideMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.scales = { value: scaleMap }
  shader.vertexShader =
    'varying vec3 localP,localN;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nlocalP=position;localN=normal;',
    )
  shader.fragmentShader =
    'uniform sampler2D scales;varying vec3 localP,localN;\n' +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec3 nSkin=normalize(localN);
    vec3 blend=pow(abs(nSkin),vec3(5.)); blend/=dot(blend,vec3(1.));
    vec3 pSkin=localP*.74;
    float s=texture2D(scales,vec2(pSkin.x,-pSkin.z)).r*blend.y
      +texture2D(scales,vec2(pSkin.y,-pSkin.z)).r*blend.x
      +texture2D(scales,pSkin.xy).r*blend.z;
    float edgeGlow=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
    diffuseColor.rgb*=.12+2.14*s*s;
    diffuseColor.rgb+=edgeGlow*vec3(.086,.077,.05);
  `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
    #include <normal_fragment_maps>
    normal=normalize(normal+vec3(-dFdx(s),-dFdy(s),.0)*.47);
  `,
      )
}

function wingMaterial(kind, body, hide, mem, tip) {
  const m = new T.MeshPhongMaterial({ side: T.DoubleSide, shininess: 12, specular: 0x282320 })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      leather: { value: membraneMap },
      baseInk: { value: new T.Color(body) },
      rim: { value: new T.Color(hide) },
      amber: { value: new T.Color(mem) },
      gold: { value: new T.Color(tip) },
      typeId: { value: kind },
      evening: nightMix,
    })
    shader.vertexShader =
      'varying vec2 wingUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwingUV=uv;')
    shader.fragmentShader =
      `varying vec2 wingUV;
   uniform sampler2D leather;
   uniform vec3 baseInk,rim,amber,gold;
   uniform float typeId,evening;
   float freckle(vec2 p){
    vec2 a=floor(p);
    float r=fract(sin(dot(a,vec2(34.72,12.56)))*21821.);
    return smoothstep(.48,.86,r)*(1.-smoothstep(.07,.25,length(fract(p)-.5)));
   }
   ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
    #include <color_fragment>
    vec2 p=wingUV;
    vec3 grain=texture2D(leather,p*vec2(1.65,1.)).rgb;
    float jitter=(grain.g-.55)*.085;
    float row=4.*p.x;
    float v=p.y+.013*sin(p.x*37.)+jitter;
    float rib=abs(fract(row)-.5);
    float dark=1.-smoothstep(.095,.39,v);
    float bone=smoothstep(.445,.497,rib);
    float web=smoothstep(.24,.5,rib);
    vec3 cloth=mix(amber,gold,.28+.38*v+.13*sin(p.x*4.));
    cloth*=1.-.46*web;
    if(typeId==.0||typeId==8.){
     // Eye markings follow the four wing fingers, varying across the span.
     float centre=.66-.19*p.x+.039*sin(floor(row)*4.2);
     vec2 q=vec2(fract(row)-.5+jitter,(v-centre)*1.18);
     q.x+=.075*sin(q.y*7.);
     float radius=length(q)*(1.+.09*sin(atan(q.y,q.x)*3.))+.03*(grain.r-.5);
     float ring=(.26+.042*cos(floor(row)*2.3));
     cloth=mix(cloth,gold*1.3,1.-smoothstep(ring,ring+.028,radius));
     cloth=mix(cloth,baseInk*.65,1.-smoothstep(.65*ring,.92*ring,radius));
     cloth=mix(cloth,rim,1.-smoothstep(.37*ring,.56*ring,radius));
     cloth=mix(cloth,baseInk*.26,1.-smoothstep(.18*ring,.32*ring,length(q+vec2(.01,.014))));
     cloth=mix(cloth,baseInk,.77*freckle(vec2(p.x*72.,v*23.))*smoothstep(.28,.35,radius));
     dark+=.84*smoothstep(.77+jitter,.98,v);
    }
    vec3 ink=mix(baseInk,rim,.15+.49*smoothstep(.04,.28,v));
    vec3 pigment=mix(cloth,ink,clamp(dark+bone*.95,0.,1.));
    pigment=mix(pigment,gold*.75,smoothstep(.979,.999,p.y));
    float thickness=(.22+grain.g*grain.g*2.17);
    diffuseColor.rgb=pigment*thickness;
    float translucence=(1.-web)*smoothstep(.05,.34,p.y)*(.23-.2*evening);
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   outgoingLight+=diffuseColor.rgb*(translucence+(typeId==7.?1.1:.025));
   #include <opaque_fragment>
  `,
        )
  }
  return m
}

// One deforming skin across all tail joints avoids visible ball-and-socket seams.
function tailSkin(frame, joints, body, hide) {
  const count = joints.length * 2,
    sides = 14
  const geo = new T.BufferGeometry(),
    index = [],
    rgb = []
  const xyz = new T.BufferAttribute(new Float32Array((count + 1) * sides * 3), 3)
  xyz.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i <= count; i++)
    for (let j = 0; j < sides; j++) {
      const a = (tau * j) / sides
      const tint = new T.Color(body).lerp(new T.Color(hide), max(0, -sin(a)) * 0.86)
      rgb.push(tint.r, tint.g, tint.b)
      if (i === count) continue
      const k = i * sides + j,
        n = i * sides + ((j + 1) % sides)
      index.push(k, n, k + sides, n, n + sides, k + sides)
    }
  geo.setIndex(index)
  geo.setAttribute('position', xyz)
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const mesh = new T.Mesh(geo, hideMaterial)
  mesh.userData.moving = true
  mesh.frustumCulled = false
  mesh.castShadow = true
  frame.add(mesh)
  const chain = new T.Matrix4(),
    p = V()
  return () => {
    chain.makeTranslation(0, 0, 1.28)
    for (let i = 0; i <= count; i++) {
      const joint = joints[min(joints.length - 1, i >> 1)]
      if (i < count && !(i % 2)) {
        joint.updateMatrix()
        chain.multiply(joint.matrix)
      }
      const r = 0.575 * pow(1 - i / count, 1.12) + 0.022
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides
        p.set(r * cos(a), r * sin(a), i === count ? 0.49 : (i % 2) * 0.2325).applyMatrix4(chain)
        xyz.setXYZ(i * sides + j, p.x, p.y, p.z)
      }
    }
    xyz.needsUpdate = true
    geo.computeVertexNormals()
  }
}

// The scarf hangs under gravity on foot and streams aft with the slipstream.
function silk(parent, colour) {
  const geom = new T.PlaneGeometry(1, 1, 6, 22)
  const cloth = new T.Mesh(
    geom,
    new T.MeshPhongMaterial({ color: colour, side: T.DoubleSide, shininess: 9 }),
  )
  cloth.frustumCulled = false
  cloth.castShadow = true
  parent.add(cloth)
  function wave(time, air) {
    const { position, uv } = geom.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i) - 0.5,
        v = 1 - uv.getY(i),
        p = time * 5 - 8 * v
      const len = v * (1 - 0.136 * (1 - abs(2 * u)) * v * v)
      position.setXYZ(
        i,
        -0.18 + u * (0.18 + 0.097 * v) - 0.29 * len + sin(p) * v * (0.044 + 0.118 * air),
        0.84 - len * (1.04 - 0.88 * air) + 0.037 * sin(u * 8 + v * 4) + 0.126 * air * sin(p + u * 2) * v,
        0.23 + len * (0.18 + 1.32 * air) + 0.034 * sin(u * 8 + p),
      )
    }
    position.needsUpdate = true
    geom.computeVertexNormals()
  }
  wave(0, 0)
  return wave
}

// Sweep an elliptical spar along the animated leading edge. The cross-section
// narrows from shoulder to wrist to wingtip and rotates as the wing folds.
function wingEdge(wing, body, hide, steps) {
  const sides = 10,
    geo = new T.BufferGeometry(),
    index = [],
    rgb = []
  const points = new T.BufferAttribute(new Float32Array((steps + 1) * sides * 3), 3)
  points.setUsage(T.DynamicDrawUsage)
  const lines = Array.from({ length: steps + 1 }, () => V())
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j < sides; j++) {
      const c = new T.Color(body).lerp(new T.Color(hide), max(0, 0.38 * cos((j * tau) / sides)))
      rgb.push(c.r, c.g, c.b)
      if (i === steps) continue
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      index.push(a, b, a + sides, b, b + sides, a + sides)
    }
  }
  geo.setIndex(index)
  geo.setAttribute('position', points)
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const skin = new T.Mesh(geo, hideMaterial)
  skin.frustumCulled = false
  skin.castShadow = true
  wing.add(skin)
  const forward = V(),
    right = V(),
    up = V(),
    p = V()
  return {
    lines,
    update() {
      for (let i = 0; i <= steps; i++) {
        const u = i / steps
        forward.subVectors(lines[min(i + 1, steps)], lines[max(i - 1, 0)]).normalize()
        right.set(-forward.z, 0, forward.x).normalize()
        up.crossVectors(forward, right)
        const r = 0.012 + (0.205 + 0.053 * Math.exp(-((u - 0.36) ** 2) * 128)) * (1 - u)
        for (let j = 0; j < sides; j++) {
          const a = (tau * j) / sides
          p.copy(lines[i])
            .addScaledVector(right, cos(a) * r * 1.18)
            .addScaledVector(up, sin(a) * r)
          points.setXYZ(i * sides + j, p.x, p.y, p.z)
        }
      }
      points.needsUpdate = true
      geo.computeVertexNormals()
    },
  }
}
