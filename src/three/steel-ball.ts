import {
  ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color,
  DirectionalLight, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, NormalBlending, OrthographicCamera, PMREMGenerator, Quaternion,
  RepeatWrapping, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// The front and rear hexagons are projected onto a sphere. Extra vertices along
// their edges and the six connecting channels form the bevel and recessed floor.
function createGroovedSphere() {
  const step = Math.PI / 3
  const corner = 0.68
  const halfWidth = 0.042
  const bevel = [0.012, 0.026, halfWidth]
  const evenly = (count: number, start: number, end: number) =>
    Array.from({ length: count }, (_, i) => start + (end - start) * i / (count - 1))
  const angles = Array.from({ length: 6 }, (_, sector) =>
    [0, ...bevel, ...evenly(13, 0.08, step - 0.08), ...bevel.map(a => step - a).reverse()]
      .map(angle => sector * step + angle)).flat()
  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const base = new Color('#588574')
  const patina = new Color('#294941')
  const soot = new Color('#142320')
  const floor = new Color('#091311')
  const shade = new Color()
  let ringCount = 0
  angles.forEach((angle, column) => {
    const local = angle - Math.floor(angle / step) * step
    const cap = Math.atan(Math.tan(corner) * Math.cos(step / 2) / Math.cos(local - step / 2))
    const front = [...evenly(10, 0.05, cap - 0.08), cap - halfWidth, cap - 0.026, cap - 0.012,
      cap, cap + 0.012, cap + 0.026, cap + halfWidth]
    const rings = [...front, ...evenly(27, cap + 0.08, Math.PI - cap - 0.08), ...front.map(a => Math.PI - a).reverse()]
    ringCount = rings.length
    rings.forEach((theta, row) => {
      const fromPole = Math.min(theta, Math.PI - theta)
      const edge = Math.abs(fromPole - cap)
      const side = Math.sin(theta) * Math.sin(Math.min(local, step - local))
      const distance = fromPole < cap ? edge : Math.min(edge, side)
      const t = Math.min(1, distance / halfWidth)
      const inset = 1 - t * t * (3 - 2 * t)
      const radius = 1 - 0.046 * inset
      const radial = radius * Math.sin(theta)
      positions.push(radial * Math.cos(angle), radial * Math.sin(angle), radius * Math.cos(theta))
      uvs.push(angle / (Math.PI * 2), theta / Math.PI)
      // Heavy forged verdigris oxidation: darker aged steel pockets around grooves + mottled bronze-green flats
      const mottle = 0.5 + 0.5 * Math.sin(angle * 5 + Math.cos(theta * 7) * 2.3) * Math.cos(theta * 6)
      const ageCloud = 0.5 + 0.5 * Math.cos(angle * 3 - Math.sin(theta * 5) * 1.9)
      const rimCrevice = Math.exp(-Math.pow(distance / 0.11, 2))
      shade.copy(base)
        .lerp(patina, mottle * 0.58)
        .lerp(soot, ageCloud * 0.34 + rimCrevice * 0.42)
        .lerp(floor, inset * 0.94)
      colors.push(shade.r, shade.g, shade.b)
      if (row + 1 < ringCount) {
        const a = column * ringCount + row
        const b = ((column + 1) % angles.length) * ringCount + row
        indices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    })
  })
  const north = positions.length / 3
  positions.push(0, 0, 1, 0, 0, -1)
  uvs.push(0.5, 0, 0.5, 1)
  colors.push(base.r, base.g, base.b, base.r, base.g, base.b)
  angles.forEach((_, i) => {
    const a = i * ringCount
    const b = ((i + 1) % angles.length) * ringCount
    indices.push(north, a, b, north + 1, b + ringCount - 1, a + ringCount - 1)
  })
  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

// High-detail procedural PBR maps (albedo modulation, forged hammer-peen bump, oxidized roughness)
// producing heavy hand-forged oxidized verdigris steel rather than smooth painted metal.
function createForgedSteelMaps() {
  const size = 512
  const makeCanvas = () => {
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    return c
  }
  const bumpCanvas = makeCanvas()
  const roughCanvas = makeCanvas()
  const colorCanvas = makeCanvas()
  const bCtx = bumpCanvas.getContext('2d')
  const rCtx = roughCanvas.getContext('2d')
  const cCtx = colorCanvas.getContext('2d')

  // Deterministic pseudo-random for rich, repeatable hand-forged surface character
  let seed = 189007
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0xffffffff
  }

  if (bCtx && rCtx && cCtx) {
    bCtx.fillStyle = '#848484'
    bCtx.fillRect(0, 0, size, size)
    rCtx.fillStyle = '#7e7e7e'
    rCtx.fillRect(0, 0, size, size)
    cCtx.fillStyle = '#cfd8d3'
    cCtx.fillRect(0, 0, size, size)

    // 1. Hand-forged hammer-peen micro-dimples (concave craters with subtly burnished rims)
    for (let i = 0; i < 340; i++) {
      const x = rand() * size
      const y = rand() * size
      const rad = 6 + rand() * 22
      const depth = 0.22 + rand() * 0.26
      for (const ox of [-size, 0, size]) {
        const bx = x + ox
        if (bx + rad < 0 || bx - rad > size) continue
        const bg = bCtx.createRadialGradient(bx, y, 0, bx, y, rad)
        bg.addColorStop(0, `rgba(28,28,28,${depth.toFixed(3)})`)
        bg.addColorStop(0.72, `rgba(110,110,110,${(depth * 0.35).toFixed(3)})`)
        bg.addColorStop(0.92, `rgba(218,218,218,${(depth * 0.45).toFixed(3)})`)
        bg.addColorStop(1, 'rgba(132,132,132,0)')
        bCtx.fillStyle = bg
        bCtx.beginPath()
        bCtx.arc(bx, y, rad, 0, Math.PI * 2)
        bCtx.fill()
      }
    }

    // 2. Oxidized verdigris patina blotches & smoked iron scale (matte rough patches vs polished steel)
    for (let i = 0; i < 260; i++) {
      const x = rand() * size
      const y = rand() * size
      const rad = 10 + rand() * 38
      const isVerdigris = i % 3 !== 0
      const isDarkScale = i % 4 === 0
      for (const ox of [-size, 0, size]) {
        const px = x + ox
        if (px + rad < 0 || px - rad > size) continue
        const rg = rCtx.createRadialGradient(px, y, 0, px, y, rad)
        const rVal = isDarkScale ? 228 : isVerdigris ? 196 : 62
        rg.addColorStop(0, `rgba(${rVal},${rVal},${rVal},0.36)`)
        rg.addColorStop(1, `rgba(${rVal},${rVal},${rVal},0)`)
        rCtx.fillStyle = rg
        rCtx.beginPath()
        rCtx.arc(px, y, rad, 0, Math.PI * 2)
        rCtx.fill()

        const cg = cCtx.createRadialGradient(px, y, 0, px, y, rad)
        if (isDarkScale) {
          cg.addColorStop(0, 'rgba(42,60,56,0.44)')
          cg.addColorStop(1, 'rgba(42,60,56,0)')
        } else if (isVerdigris) {
          cg.addColorStop(0, 'rgba(128,186,162,0.34)')
          cg.addColorStop(1, 'rgba(128,186,162,0)')
        } else {
          cg.addColorStop(0, 'rgba(226,236,228,0.28)')
          cg.addColorStop(1, 'rgba(226,236,228,0)')
        }
        cCtx.fillStyle = cg
        cCtx.beginPath()
        cCtx.arc(px, y, rad, 0, Math.PI * 2)
        cCtx.fill()
      }
    }

    // 3. Fine lathe-machining streaks & battle-worn steel micro-scratches
    for (let y = 0; y < size; y += 2) {
      const v = 102 + Math.round(Math.sin(y * 0.43) * 20 + Math.cos(y * 1.19) * 14)
      bCtx.fillStyle = `rgba(${v},${v},${v},0.28)`
      bCtx.fillRect(0, y, size, 1)
      rCtx.fillStyle = `rgba(${v},${v},${v},0.22)`
      rCtx.fillRect(0, y, size, 1)
    }
    bCtx.lineWidth = 1
    cCtx.lineWidth = 1
    for (let i = 0; i < 140; i++) {
      const x1 = rand() * size
      const y1 = rand() * size
      const len = 14 + rand() * 52
      const ang = (rand() - 0.5) * 0.85
      const x2 = x1 + Math.cos(ang) * len
      const y2 = y1 + Math.sin(ang) * len
      bCtx.strokeStyle = i % 2 === 0 ? 'rgba(46,46,46,0.35)' : 'rgba(225,225,225,0.26)'
      bCtx.beginPath()
      bCtx.moveTo(x1, y1)
      bCtx.lineTo(x2, y2)
      bCtx.stroke()
      cCtx.strokeStyle = 'rgba(220,236,226,0.22)'
      cCtx.beginPath()
      cCtx.moveTo(x1, y1)
      cCtx.lineTo(x2, y2)
      cCtx.stroke()
    }

    // 4. Fine forged-iron pitting specks
    for (let i = 0; i < 900; i++) {
      const x = rand() * size
      const y = rand() * size
      const s = 1 + rand() * 1.8
      bCtx.fillStyle = i % 3 === 0 ? 'rgba(20,20,20,0.42)' : 'rgba(210,210,210,0.22)'
      bCtx.fillRect(x, y, s, s)
    }
  }

  const wrap = (canvas: HTMLCanvasElement) => {
    const t = new CanvasTexture(canvas)
    t.wrapS = RepeatWrapping
    t.wrapT = RepeatWrapping
    t.repeat.set(2, 1)
    return t
  }
  const bumpMap = wrap(bumpCanvas)
  const roughnessMap = wrap(roughCanvas)
  const map = wrap(colorCanvas)
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose() {
      map.dispose()
      bumpMap.dispose()
      roughnessMap.dispose()
    },
  }
}

// Anime-style 3D airflow ribbons & speed lines for the Golden Spin.
// Streamlines smoothly align with the steel ball's real instantaneous spin axis,
// with subtle aerodynamic shear tilt, helical drift, and tangent peel-off so the
// flow reads as coherent yet organic rather than rigid rings or chaotic orbits.
const STREAM_COUNT = 14
const STREAM_SEGMENTS = 28
const STREAK_COUNT = 18
const STREAK_SEGMENTS = 22
const RING_SLOTS = 2
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const MAX_ORBIT_RADIUS = 1.255
const UP_AXIS = new Vector3(0, 1, 0)
const X_AXIS = new Vector3(1, 0, 0)
// Slightly tilted heroic spin axis (~16 deg) so front airflow sweeps upward-right
// in harmony with the golden spiral behind the steel ball.
const DEFAULT_SPIN_AXIS = new Vector3(-0.26, 0.945, -0.195).normalize()

const STREAM_VERTEX_SHADER = `
attribute vec2 aUv;
attribute vec3 aColor;
attribute float aAlpha;
attribute float aCore;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vCore;

void main() {
  vUv = aUv;
  vColor = aColor;
  vAlpha = aAlpha;
  vCore = aCore;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const STREAM_FRAGMENT_SHADER = `
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vCore;
uniform float uTime;

void main() {
  float dist = abs(vUv.y - 0.5) * 2.0;
  // Crisp anime cel-shaded ribbon edge + bright razor inner core
  float body = smoothstep(1.0, 0.34, dist);
  float spine = pow(max(0.0, 1.0 - dist), 2.1) * vCore;
  float tail = smoothstep(0.0, 0.34, vUv.x);
  float tip = smoothstep(1.0, 0.91, vUv.x);
  float windRipple = 0.88 + 0.12 * sin(vUv.x * 26.0 - uTime * 16.0);
  float alpha = body * tail * tip * windRipple * vAlpha;
  if (alpha < 0.004) discard;
  vec3 col = mix(vColor, vec3(1.0, 0.992, 0.945), clamp(spine * 0.72, 0.0, 0.82));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`

const STREAK_FRAGMENT_SHADER = `
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vCore;
uniform float uTime;

void main() {
  float dist = abs(vUv.y - 0.5) * 2.0;
  float edge = smoothstep(1.0, 0.24, dist);
  float spine = pow(max(0.0, 1.0 - dist), 2.8) * vCore;
  float tail = smoothstep(0.0, 0.30, vUv.x);
  float tip = smoothstep(1.0, 0.92, vUv.x);
  float shimmer = 0.90 + 0.10 * sin(vUv.x * 32.0 - uTime * 24.0);
  float alpha = (edge * 0.68 + spine * 0.72) * tail * tip * shimmer * vAlpha;
  if (alpha < 0.004) discard;
  vec3 col = mix(vColor, vec3(1.0, 0.988, 0.91), clamp(spine * 0.90, 0.0, 0.95));
  gl_FragColor = vec4(col * alpha, alpha);
}
`

const STREAM_PALETTE = [
  new Color('#4ec48e'), // vibrant verdigris wind
  new Color('#e4ad26'), // golden spin
  new Color('#e8f6ef'), // crisp air white
  new Color('#3ca879'), // deep emerald speed line (readable on parchment)
  new Color('#f5cf5e'), // sunlit brass streak
]

const STREAK_PALETTE = [
  new Color('#ffea96'), // blazing gold blade
  new Color('#72f0b4'), // luminous verdigris edge
  new Color('#ffffff'), // pure speed-line core
  new Color('#f2be32'), // rich golden spin
]

interface AmbientStream {
  angle: number
  speed: number
  radius: number
  baseY: number
  pitch: number
  tiltX: number
  tiltZ: number
  arc: number
  width: number
  tailFlare: number
  waveAmp: number
  wavePhase: number
  pulsePhase: number
  pulseFreq: number
  color: Color
}

interface BurstStreak {
  kind: 'blade' | 'whip' | 'ring'
  life: number
  maxLife: number
  angle: number
  spin: number
  radius: number
  radialSpeed: number
  baseY: number
  pitch: number
  tiltX: number
  tiltZ: number
  arc: number
  width: number
  tailFlare: number
  direction: number
  color: Color
}

interface RibbonWriteOptions {
  headAngle: number
  arc: number
  direction: number
  radius: number
  tailFlare: number
  headFlare: number
  midSwell: number
  baseY: number
  pitch: number
  waveAmp: number
  radialWave: number
  wavePhase: number
  tiltX: number
  tiltZ: number
  flowQuat: Quaternion
  width: number
  alpha: number
  core: number
  color: Color
}

function createRibbonBatch(count: number, segments: number, additive: boolean) {
  const vertsPerRibbon = (segments + 1) * 2
  const totalVerts = count * vertsPerRibbon
  const positions = new Float32Array(totalVerts * 3)
  const uvs = new Float32Array(totalVerts * 2)
  const colors = new Float32Array(totalVerts * 3)
  const alphas = new Float32Array(totalVerts)
  const cores = new Float32Array(totalVerts)
  const indices: number[] = []
  const centerScratch = new Float32Array((segments + 1) * 3)

  for (let r = 0; r < count; r++) {
    const baseVert = r * vertsPerRibbon
    for (let s = 0; s <= segments; s++) {
      const u = s / segments
      const v0 = baseVert + s * 2
      const v1 = v0 + 1
      uvs[v0 * 2] = u
      uvs[v0 * 2 + 1] = 0
      uvs[v1 * 2] = u
      uvs[v1 * 2 + 1] = 1
      if (s < segments) {
        const a = v0
        const b = v1
        const c = v0 + 2
        const d = v1 + 2
        indices.push(a, b, c, b, d, c)
      }
    }
  }

  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  const positionAttr = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage)
  const colorAttr = new BufferAttribute(colors, 3).setUsage(DynamicDrawUsage)
  const alphaAttr = new BufferAttribute(alphas, 1).setUsage(DynamicDrawUsage)
  const coreAttr = new BufferAttribute(cores, 1).setUsage(DynamicDrawUsage)
  geometry.setAttribute('position', positionAttr)
  geometry.setAttribute('aUv', new Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('aColor', colorAttr)
  geometry.setAttribute('aAlpha', alphaAttr)
  geometry.setAttribute('aCore', coreAttr)

  const material = new ShaderMaterial({
    vertexShader: STREAM_VERTEX_SHADER,
    fragmentShader: additive ? STREAK_FRAGMENT_SHADER : STREAM_FRAGMENT_SHADER,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    blending: additive ? AdditiveBlending : NormalBlending,
  })

  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = additive ? 3 : 2

  function hideRibbon(index: number) {
    const baseVert = index * vertsPerRibbon
    for (let i = 0; i < vertsPerRibbon; i++) {
      const v = baseVert + i
      positions[v * 3] = 0
      positions[v * 3 + 1] = 0
      positions[v * 3 + 2] = 0
      alphas[v] = 0
    }
  }

  function writeRibbon(index: number, opt: RibbonWriteOptions) {
    if (opt.alpha <= 0.002 || opt.width <= 0.0005 || opt.arc <= 0.01) {
      hideRibbon(index)
      return
    }
    const cz = Math.cos(opt.tiltZ)
    const sz = Math.sin(opt.tiltZ)
    const cx = Math.cos(opt.tiltX)
    const sx = Math.sin(opt.tiltX)
    const qx = opt.flowQuat.x
    const qy = opt.flowQuat.y
    const qz = opt.flowQuat.z
    const qw = opt.flowQuat.w

    for (let s = 0; s <= segments; s++) {
      const u = s / segments
      const theta = opt.headAngle - opt.direction * (1 - u) * opt.arc
      // Organic aerodynamic radius: hugs the ball through the slipstream, then peels
      // outward gently along the tail (or spirals out toward the leading whip tip).
      const tailEase = (1 - u) * (1 - u)
      const headEase = u * u
      const radialRipple = Math.sin(u * Math.PI * 2.0 - opt.wavePhase) * opt.radialWave
      const rawR = opt.radius + tailEase * opt.tailFlare + headEase * opt.headFlare
        + Math.sin(u * Math.PI) * opt.midSwell + radialRipple
      const shellR = Math.max(1.036, Math.min(MAX_ORBIT_RADIUS, rawR))
      const rawH = opt.baseY + (u - 0.5) * opt.pitch + Math.sin(u * Math.PI * 1.5 - opt.wavePhase) * opt.waveAmp
      const maxH = shellR * 0.74
      const ly = Math.max(-maxH, Math.min(maxH, rawH))
      // Wrap strictly along a spherical aerodynamic shell so ribbons hug the ball's curvature
      // and stay cleanly inside the orthographic viewport regardless of spin axis.
      const ringR = Math.sqrt(Math.max(0.04, shellR * shellR - ly * ly))
      // sin/cos matches right-handed +Y rotation: positive theta sweeps left-to-right across +Z
      const lx = ringR * Math.sin(theta)
      const lz = ringR * Math.cos(theta)
      // Apply subtle local shear tilt around the flow equator
      const x1 = lx * cz - ly * sz
      const y1 = lx * sz + ly * cz
      const y2 = y1 * cx - lz * sx
      const z2 = y1 * sx + lz * cx
      // Transform into the ball's live spin-axis frame (flowQuat) in view space
      const ix = qw * x1 + qy * z2 - qz * y2
      const iy = qw * y2 + qz * x1 - qx * z2
      const iz = qw * z2 + qx * y2 - qy * x1
      const iw = -qx * x1 - qy * y2 - qz * z2
      centerScratch[s * 3] = ix * qw + iw * -qx + iy * -qz - iz * -qy
      centerScratch[s * 3 + 1] = iy * qw + iw * -qy + iz * -qx - ix * -qz
      centerScratch[s * 3 + 2] = iz * qw + iw * -qz + ix * -qy - iy * -qx
    }

    const baseVert = index * vertsPerRibbon
    const cr = opt.color.r
    const cg = opt.color.g
    const cb = opt.color.b

    for (let s = 0; s <= segments; s++) {
      const u = s / segments
      const px = centerScratch[s * 3]
      const py = centerScratch[s * 3 + 1]
      const pz = centerScratch[s * 3 + 2]
      const prev = Math.max(0, s - 1) * 3
      const next = Math.min(segments, s + 1) * 3
      const tx = centerScratch[next] - centerScratch[prev]
      const ty = centerScratch[next + 1] - centerScratch[prev + 1]

      // Orthographic camera looks along -Z, so (-ty, tx, 0) is exact screen-aligned width
      let sxv = -ty
      let syv = tx
      let len = Math.hypot(sxv, syv)
      if (len < 1e-4) {
        sxv = px
        syv = py
        len = Math.hypot(sxv, syv) || 1
      }
      sxv /= len
      syv /= len

      // Asymmetric anime wind-blade taper: long delicate tail, sharp leading point
      const taper = Math.pow(u, 0.72) * Math.pow(1 - u, 0.52) * 2.42
      const halfW = opt.width * taper

      const v0 = baseVert + s * 2
      const v1 = v0 + 1
      positions[v0 * 3] = px + sxv * halfW
      positions[v0 * 3 + 1] = py + syv * halfW
      positions[v0 * 3 + 2] = pz
      positions[v1 * 3] = px - sxv * halfW
      positions[v1 * 3 + 1] = py - syv * halfW
      positions[v1 * 3 + 2] = pz

      colors[v0 * 3] = cr
      colors[v0 * 3 + 1] = cg
      colors[v0 * 3 + 2] = cb
      colors[v1 * 3] = cr
      colors[v1 * 3 + 1] = cg
      colors[v1 * 3 + 2] = cb

      alphas[v0] = opt.alpha
      alphas[v1] = opt.alpha
      cores[v0] = opt.core
      cores[v1] = opt.core
    }
  }

  function commit(time: number) {
    material.uniforms.uTime.value = time
    positionAttr.needsUpdate = true
    colorAttr.needsUpdate = true
    alphaAttr.needsUpdate = true
    coreAttr.needsUpdate = true
  }

  return {
    mesh,
    hideRibbon,
    writeRibbon,
    commit,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}

export function mountBall(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  const cleanup: (() => void)[] = [() => { renderer.dispose(); renderer.forceContextLoss() }]
  const dispose = () => { while (cleanup.length) cleanup.pop()!() }
  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.96
    const scene = new Scene()
    const studio = new RoomEnvironment()
    const generator = new PMREMGenerator(renderer)
    try {
      const environment = generator.fromScene(studio, 0.05)
      scene.environment = environment.texture
      cleanup.push(() => environment.dispose())
    } finally {
      studio.dispose()
      generator.dispose()
    }
    const geometry = createGroovedSphere()
    cleanup.push(() => geometry.dispose())
    const steelMaps = createForgedSteelMaps()
    cleanup.push(() => steelMaps.dispose())
    const material = new MeshStandardMaterial({
      vertexColors: true,
      map: steelMaps.map,
      metalness: 0.9,
      roughness: 0.64,
      roughnessMap: steelMaps.roughnessMap,
      bumpMap: steelMaps.bumpMap,
      bumpScale: 0.046,
      envMapIntensity: 0.85,
    })
    cleanup.push(() => material.dispose())
    const ball = new Mesh(geometry, material)
    ball.rotation.set(0.32, -0.33, 0.34, 'YXZ')
    const rig = new Group()
    rig.add(ball)
    scene.add(rig)

    // Sculpted cinematic chiaroscuro lighting: cool-warm key + antique brass rim + dark velvet bounce
    const key = new DirectionalLight(0xf6ead0, 2.2)
    key.position.set(-2.8, 3.6, 2.8)
    scene.add(key)
    const rim = new DirectionalLight(0xebb846, 1.35)
    rim.position.set(2.9, -1.2, -2.0)
    scene.add(rim)
    const bounce = new DirectionalLight(0x6e479c, 0.62)
    bounce.position.set(-2.4, -2.6, 1.2)
    scene.add(bounce)

    const streamBatch = createRibbonBatch(STREAM_COUNT, STREAM_SEGMENTS, false)
    cleanup.push(() => streamBatch.dispose())
    rig.add(streamBatch.mesh)

    const streakBatch = createRibbonBatch(STREAK_COUNT, STREAK_SEGMENTS, true)
    cleanup.push(() => streakBatch.dispose())
    rig.add(streakBatch.mesh)

    // Seed persistent wrapping airflow ribbons: concentrated along the equatorial vortex
    // with sparse upper/lower wing filaments, keeping local shear tilt subtle (±5°..13°).
    const streams: AmbientStream[] = Array.from({ length: STREAM_COUNT }, (_, i) => {
      const filament = i % 2 === 1
      const outerWing = i >= 10
      const sign = i % 2 === 0 ? 1 : -1
      const spread = ((i * 37) % 100) / 100
      const alt = ((i * 61) % 100) / 100
      const wingBand = outerWing ? sign * (0.38 + spread * 0.19) : (alt - 0.5) * 0.68
      return {
        angle: i * GOLDEN_ANGLE,
        speed: (filament ? 2.25 : 1.72) + (i % 4) * 0.32 + spread * 0.35,
        radius: 1.038 + spread * 0.088,
        baseY: wingBand,
        pitch: sign * (0.14 + (i % 3) * 0.065),
        tiltX: (spread - 0.5) * 0.24,
        tiltZ: sign * (0.07 + alt * 0.14),
        arc: (filament ? 1.55 : 1.25) + spread * 0.72,
        width: filament ? 0.008 + (i % 3) * 0.0018 : 0.0155 + (i % 3) * 0.004,
        tailFlare: 0.055 + alt * 0.055,
        waveAmp: 0.015 + (i % 3) * 0.008,
        wavePhase: i * 1.85,
        pulsePhase: i * 1.21,
        pulseFreq: 1.2 + (i % 5) * 0.22,
        color: STREAM_PALETTE[i % STREAM_PALETTE.length],
      }
    })

    // Pool of coherent high-velocity burst wind blades, tangent whips & equatorial shock rings
    const streaks: BurstStreak[] = Array.from({ length: STREAK_COUNT }, (_, i) => ({
      kind: i < RING_SLOTS ? 'ring' : i % 2 === 0 ? 'blade' : 'whip',
      life: 0,
      maxLife: 1,
      angle: 0,
      spin: 0,
      radius: 1.05,
      radialSpeed: 0,
      baseY: 0,
      pitch: 0,
      tiltX: 0,
      tiltZ: 0,
      arc: 1,
      width: 0.01,
      tailFlare: 0,
      direction: 1,
      color: STREAK_PALETTE[i % STREAK_PALETTE.length],
    }))

    // Safe margin around the unit sphere + max orbit radius + float amplitude so arcs never clip
    const camera = new OrthographicCamera(-1.36, 1.36, 1.36, -1.36, 0.1, 10)
    camera.position.z = 4
    const draw = () => renderer.render(scene, camera)

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const vel = new Vector3()
    const omega = new Vector3()
    const omegaDir = new Vector3()
    const targetAxis = new Vector3().copy(DEFAULT_SPIN_AXIS)
    const flowAxis = new Vector3().copy(DEFAULT_SPIN_AXIS)
    const prevFlowAxis = new Vector3().copy(DEFAULT_SPIN_AXIS)
    const flowQuat = new Quaternion().setFromUnitVectors(UP_AXIS, DEFAULT_SPIN_AXIS)
    const deltaQuat = new Quaternion()
    const dragQuatY = new Quaternion()
    const dragQuatX = new Quaternion()

    let spinDir = 1
    let flash = 0
    let time = 0
    let emitCooldown = 0
    let liveStreaks = 0
    let spawnSeq = 0

    function respawnStreak(index: number, power: number, direction: number) {
      const s = streaks[index]
      const seed = (++spawnSeq * 73 + index * 29) % 100
      const seed2 = (spawnSeq * 41 + index * 53) % 100
      const r1 = seed / 100
      const r2 = seed2 / 100
      const sign = index % 2 === 0 ? 1 : -1

      s.direction = direction
      s.angle = index * GOLDEN_ANGLE + time * 3.1 + r1 * 1.4
      if (s.kind === 'ring') {
        s.maxLife = 0.44 + r1 * 0.14
        s.life = s.maxLife
        s.spin = (7.2 + r2 * 2.8) * power
        s.radius = 1.04 + r1 * 0.03
        s.radialSpeed = 0.3 + r2 * 0.12
        s.baseY = (r2 - 0.5) * 0.14
        s.pitch = sign * (0.1 + r1 * 0.1)
        s.tiltX = (r1 - 0.5) * 0.16
        s.tiltZ = sign * (0.04 + r2 * 0.12)
        s.arc = 2.6 + r1 * 1.1
        s.width = 0.015 + r2 * 0.006
        s.tailFlare = 0.045
        s.color = index === 0 ? STREAK_PALETTE[0] : STREAK_PALETTE[2]
      } else if (s.kind === 'blade') {
        // High-speed equatorial shear blade hugging the spin direction
        s.maxLife = 0.52 + r1 * 0.38
        s.life = s.maxLife
        s.spin = (8.6 + r2 * 5.2) * power
        s.radius = 1.04 + r1 * 0.08
        s.radialSpeed = 0.05 + r2 * 0.07
        s.baseY = (r2 - 0.5) * 0.72
        s.pitch = sign * (0.14 + r1 * 0.18)
        s.tiltX = (r1 - 0.5) * 0.22
        s.tiltZ = (r2 - 0.5) * 0.3
        s.arc = 1.55 + r1 * 1.15
        s.width = 0.0085 + r2 * 0.0075
        s.tailFlare = 0.045 + r1 * 0.04
        s.color = STREAK_PALETTE[index % STREAK_PALETTE.length]
      } else {
        // Centrifugal slipstream whip peeling tangentially outward off the spin
        s.maxLife = 0.46 + r1 * 0.34
        s.life = s.maxLife
        s.spin = (7.4 + r2 * 4.4) * power
        s.radius = 1.05 + r1 * 0.055
        s.radialSpeed = 0.22 + r2 * 0.16
        s.baseY = (r2 - 0.5) * 0.58
        s.pitch = sign * (0.18 + r1 * 0.22)
        s.tiltX = (r1 - 0.5) * 0.28
        s.tiltZ = (r2 - 0.5) * 0.38
        s.arc = 1.35 + r1 * 1.05
        s.width = 0.007 + r2 * 0.0065
        s.tailFlare = 0.09 + r1 * 0.055
        s.color = STREAK_PALETTE[(index + 1) % STREAK_PALETTE.length]
      }
    }

    function burst(power: number) {
      const clamped = Math.min(1.65, Math.max(0.75, power))
      for (let i = 0; i < STREAK_COUNT; i++) respawnStreak(i, clamped, spinDir)
    }

    // Advances motion and returns true while something is still animating.
    function update(dt: number) {
      time += dt
      const drag = Math.exp(-2.05 * dt)
      vel.multiplyScalar(drag)

      const idleSpeed = reduced.matches ? 0 : 0.56
      omega.copy(DEFAULT_SPIN_AXIS).multiplyScalar(idleSpeed).add(vel)
      const omegaMag = omega.length()
      if (omegaMag > 1e-5) {
        omegaDir.copy(omega).divideScalar(omegaMag)
        deltaQuat.setFromAxisAngle(omegaDir, omegaMag * dt)
        ball.quaternion.premultiply(deltaQuat)

        // Keep flowAxis in the same hemisphere so reversing spin flips streamline direction
        // cleanly instead of somersaulting the whole vortex 180 degrees.
        if (omegaDir.dot(flowAxis) < 0) {
          targetAxis.copy(omegaDir).negate()
          spinDir = -1
        } else {
          targetAxis.copy(omegaDir)
          spinDir = 1
        }
        flowAxis.lerp(targetAxis, Math.min(1, dt * 11)).normalize()
        prevFlowAxis.copy(UP_AXIS).applyQuaternion(flowQuat)
        deltaQuat.setFromUnitVectors(prevFlowAxis, flowAxis)
        flowQuat.premultiply(deltaQuat).normalize()
      }

      const velMag = vel.length()
      const speed = Math.min(1, velMag / 11)
      const hotSpin = Math.min(1, speed * 1.15 + flash * 0.38)

      rig.position.y = reduced.matches ? 0 : Math.sin(time * 1.15) * 0.025
      rig.rotation.z = reduced.matches ? 0 : Math.sin(time * 0.9) * (0.014 + speed * 0.036)
      flash *= Math.exp(-3.8 * dt)
      key.intensity = 2.2 + flash * 1.25
      rim.intensity = 1.35 + flash * 1.05
      liveStreaks = 0

      // 1) Update persistent wrapping airflow ribbons aligned to flowQuat
      for (let i = 0; i < STREAM_COUNT; i++) {
        const st = streams[i]
        if (reduced.matches) {
          streamBatch.hideRibbon(i)
          continue
        }
        const angularVel = st.speed * (1 + speed * 4.2 + flash * 0.85)
        st.angle += spinDir * angularVel * dt

        // Staggered organic breathing during idle; tight vortex engagement during spin
        const wave = 0.5 + 0.5 * Math.sin(time * st.pulseFreq + st.pulsePhase)
        const idlePresence = Math.max(0, (wave - 0.18) / 0.82)
        const presence = Math.min(1, idlePresence * (1 - hotSpin * 0.72) + hotSpin * 0.96)
        const alpha = (0.54 + hotSpin * 0.38) * presence
        const arc = st.arc * (1 + speed * 0.95 + flash * 0.22)
        const radius = st.radius + speed * 0.038 + Math.sin(time * 1.5 + st.wavePhase) * 0.01
        const width = st.width * (0.94 + hotSpin * 0.32)

        streamBatch.writeRibbon(i, {
          headAngle: st.angle,
          arc,
          direction: spinDir,
          radius,
          tailFlare: st.tailFlare * (1 + hotSpin * 0.45),
          headFlare: 0.008 * hotSpin,
          midSwell: 0.01 + hotSpin * 0.014,
          baseY: st.baseY * (1 - hotSpin * 0.1),
          pitch: st.pitch * (1 + hotSpin * 0.25),
          waveAmp: st.waveAmp * (1 - hotSpin * 0.22),
          radialWave: 0.009 + hotSpin * 0.008,
          wavePhase: st.wavePhase + time * (2.2 + speed * 5.0),
          tiltX: st.tiltX,
          tiltZ: st.tiltZ,
          flowQuat,
          width,
          alpha,
          core: 0.56 + hotSpin * 0.42,
          color: st.color,
        })
      }

      // 2) Continuously spawn high-speed wind blades while dragging or coasting fast
      emitCooldown = Math.max(0, emitCooldown - dt)
      if (!reduced.matches && velMag > 2.2 && emitCooldown <= 0) {
        emitCooldown = 0.042
        let emitted = 0
        const maxEmit = velMag > 8 ? 2 : 1
        const power = Math.min(1.35, 0.75 + velMag / 16)
        for (let i = RING_SLOTS; i < STREAK_COUNT && emitted < maxEmit; i++) {
          if (streaks[i].life <= 0) {
            respawnStreak(i, power, spinDir)
            emitted++
          }
        }
      }

      // 3) Update burst speed lines, shear blades & equatorial shock rings
      for (let i = 0; i < STREAK_COUNT; i++) {
        const s = streaks[i]
        if (reduced.matches || s.life <= 0) {
          streakBatch.hideRibbon(i)
          continue
        }
        s.life -= dt
        if (s.life <= 0) {
          streakBatch.hideRibbon(i)
          continue
        }
        liveStreaks++
        const t = Math.max(0, s.life / s.maxLife) // 1 -> 0
        const elapsed = 1 - t
        s.angle += s.direction * s.spin * (0.45 + 0.55 * t) * dt
        s.radius += s.radialSpeed * (0.35 + 0.65 * t) * dt

        // Sharp attack on spawn, crisp high-speed decay
        const fadeIn = Math.min(1, elapsed / 0.11)
        const fadeOut = Math.pow(t, s.kind === 'ring' ? 1.55 : 1.28)
        const alpha = fadeIn * fadeOut * (s.kind === 'ring' ? 0.9 : 0.86)
        const arc = s.arc * (0.74 + 0.48 * Math.sin(elapsed * Math.PI * 0.85))
        const width = s.width * (0.65 + 0.52 * t)
        const whipHeadFlare = s.kind === 'whip' ? elapsed * 0.075 : 0

        streakBatch.writeRibbon(i, {
          headAngle: s.angle,
          arc,
          direction: s.direction,
          radius: s.radius,
          tailFlare: s.tailFlare * (0.72 + elapsed * 0.6),
          headFlare: whipHeadFlare,
          midSwell: s.kind === 'ring' ? 0.018 : 0.01,
          baseY: s.baseY,
          pitch: s.pitch,
          waveAmp: s.kind === 'ring' ? 0.008 : 0.014,
          radialWave: s.kind === 'whip' ? 0.012 : 0.006,
          wavePhase: time * 7.5 + i,
          tiltX: s.tiltX,
          tiltZ: s.tiltZ,
          flowQuat,
          width,
          alpha,
          core: 0.88,
          color: s.color,
        })
      }

      streamBatch.commit(time)
      streakBatch.commit(time)
      const moving = velMag > 0.01 || flash > 0.01 || liveStreaks > 0
      return moving || !reduced.matches
    }

    let raf = 0
    let last = 0
    let looping = false
    let inView = true
    let pageVisible = !document.hidden
    function frame(now: number) {
      raf = 0
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const active = update(dt)
      draw()
      if (active && inView && pageVisible) raf = requestAnimationFrame(frame)
      else looping = false
    }
    function start() {
      if (looping || !inView || !pageVisible) return
      looping = true
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    cleanup.push(() => cancelAnimationFrame(raf))

    const resize = () => {
      const size = Math.max(1, canvas.clientWidth)
      renderer.setSize(size, size, false)
      draw()
      start()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    cleanup.push(() => observer.disconnect())
    const viewport = new IntersectionObserver(entries => {
      inView = entries.some(entry => entry.isIntersecting)
      if (inView) start()
    }, { threshold: 0.05 })
    viewport.observe(canvas)
    cleanup.push(() => viewport.disconnect())
    const onVisibility = () => {
      pageVisible = !document.hidden
      if (pageVisible) start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    cleanup.push(() => document.removeEventListener('visibilitychange', onVisibility))
    const onMotionPreference = () => {
      draw()
      start()
    }
    reduced.addEventListener('change', onMotionPreference)
    cleanup.push(() => reduced.removeEventListener('change', onMotionPreference))
    start()

    return {
      rotate(dx: number, dy: number) {
        dragQuatY.setFromAxisAngle(UP_AXIS, dx)
        dragQuatX.setFromAxisAngle(X_AXIS, dy)
        ball.quaternion.premultiply(dragQuatY).premultiply(dragQuatX)
        vel.y = Math.max(-28, Math.min(28, vel.y + dx * 6))
        vel.x = Math.max(-28, Math.min(28, vel.x + dy * 6))
        vel.z *= 0.85
        start()
      },
      spin(power = 1) {
        // Inject spin along the iconic Golden Spin axis (or sustain reverse spin if already reversed)
        const dirSign = vel.dot(DEFAULT_SPIN_AXIS) < -2.5 ? -1 : 1
        vel.addScaledVector(DEFAULT_SPIN_AXIS, dirSign * 17.5 * power)
        if (vel.length() > 30) vel.setLength(30)
        // Update flow direction immediately so burst streaks launch in the exact spin sense
        spinDir = vel.dot(flowAxis) >= 0 ? 1 : -1
        flash = Math.min(3, flash + 2.4 * power)
        if (!reduced.matches) burst(power)
        start()
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
