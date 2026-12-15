import {
  ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color,
  DirectionalLight, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  OrthographicCamera, PMREMGenerator, Points, PointsMaterial, RepeatWrapping, Scene, WebGLRenderer,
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
  const base = new Color('#5e9663')
  const patina = new Color('#3b6f52')
  const floor = new Color('#152c24')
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
      const radius = 1 - 0.038 * inset
      const radial = radius * Math.sin(theta)
      positions.push(radial * Math.cos(angle), radial * Math.sin(angle), radius * Math.cos(theta))
      uvs.push(angle / (Math.PI * 2), theta / Math.PI)
      // Subtle organic verdigris mottling blended into the recessed machined groove floor
      const mottle = 0.5 + 0.5 * Math.sin(angle * 5 + Math.cos(theta * 7) * 2.1) * Math.cos(theta * 6)
      shade.copy(base).lerp(patina, mottle * 0.42).lerp(floor, inset * 0.9)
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

// Procedural forged-steel patina roughness & micro-bump map (zero external assets).
function createPatinaTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#707070'
    ctx.fillRect(0, 0, size, size)
    // Brushed lathe micro-streaks
    for (let y = 0; y < size; y += 2) {
      const v = 94 + Math.round(Math.sin(y * 0.47) * 16 + Math.cos(y * 1.13) * 10)
      ctx.fillStyle = `rgba(${v},${v},${v},0.38)`
      ctx.fillRect(0, y, size, 1)
    }
    // Oxidized patina blotches
    for (let i = 0; i < 200; i++) {
      const x = ((i * 73) % size)
      const y = ((i * 139) % size)
      const r = 4 + (i % 16)
      const bright = i % 3 === 0 ? 175 : 58
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, `rgba(${bright},${bright},${bright},0.32)`)
      grad.addColorStop(1, `rgba(${bright},${bright},${bright},0)`)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(2, 1)
  return texture
}

// Pure white-to-transparent radial sprite for clean fringe-free additive glow on alpha canvas.
function createSparkSprite() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.28, 'rgba(255,255,255,0.85)')
    grad.addColorStop(0.65, 'rgba(255,255,255,0.22)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
  }
  return new CanvasTexture(canvas)
}

// Golden-spin trail: particles ride a golden-angle spiral around the ball,
// fading with additive blending while the spin is hot.
const PARTICLE_COUNT = 190
const AMBIENT_COUNT = 26
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

interface Particle {
  life: number
  decay: number
  angle: number
  spin: number
  radius: number
  grow: number
  y: number
  vy: number
  verdigris: boolean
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
    renderer.toneMappingExposure = 1.04
    const scene = new Scene()
    const studio = new RoomEnvironment()
    const generator = new PMREMGenerator(renderer)
    try {
      const environment = generator.fromScene(studio, 0.04)
      scene.environment = environment.texture
      cleanup.push(() => environment.dispose())
    } finally {
      studio.dispose()
      generator.dispose()
    }
    const geometry = createGroovedSphere()
    cleanup.push(() => geometry.dispose())
    const patinaTexture = createPatinaTexture()
    cleanup.push(() => patinaTexture.dispose())
    const material = new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.86,
      roughness: 0.54,
      roughnessMap: patinaTexture,
      bumpMap: patinaTexture,
      bumpScale: 0.022,
    })
    cleanup.push(() => material.dispose())
    const ball = new Mesh(geometry, material)
    ball.rotation.set(0.32, -0.33, 0.34, 'YXZ')
    const rig = new Group()
    rig.add(ball)
    scene.add(rig)

    // Warm Midwest golden-hour key light + amber rim + subtle Naples velvet bounce
    const key = new DirectionalLight(0xffe09c, 1.9)
    key.position.set(-3, 4, 3)
    scene.add(key)
    const rim = new DirectionalLight(0xf6ca54, 1.1)
    rim.position.set(2.6, -1.4, -2.2)
    scene.add(rim)
    const bounce = new DirectionalLight(0x8862bd, 0.5)
    bounce.position.set(-2.2, -2.5, 1.4)
    scene.add(bounce)

    const sparkSprite = createSparkSprite()
    cleanup.push(() => sparkSprite.dispose())

    const particlePositions = new Float32Array(PARTICLE_COUNT * 3)
    for (let i = 0; i < PARTICLE_COUNT; i++) particlePositions[i * 3 + 2] = 999
    const particleColors = new Float32Array(PARTICLE_COUNT * 3)
    const particleGeometry = new BufferGeometry()
    // BufferAttribute keeps the array by reference so per-frame writes reach the GPU;
    // Float32BufferAttribute would defensively copy it and freeze the trail at zeros.
    const positionAttribute = new BufferAttribute(particlePositions, 3).setUsage(DynamicDrawUsage)
    const colorAttribute = new BufferAttribute(particleColors, 3).setUsage(DynamicDrawUsage)
    particleGeometry.setAttribute('position', positionAttribute)
    particleGeometry.setAttribute('color', colorAttribute)
    cleanup.push(() => particleGeometry.dispose())
    const particleMaterial = new PointsMaterial({
      size: 10,
      sizeAttenuation: false,
      vertexColors: true,
      map: sparkSprite,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })
    cleanup.push(() => particleMaterial.dispose())
    const trail = new Points(particleGeometry, particleMaterial)
    trail.frustumCulled = false
    rig.add(trail)
    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () =>
      ({ life: 0, decay: 1, angle: 0, spin: 0, radius: 1, grow: 0, y: 0, vy: 0, verdigris: false }))

    const camera = new OrthographicCamera(-1.14, 1.14, 1.14, -1.14, 0.1, 10)
    camera.position.z = 4
    const draw = () => renderer.render(scene, camera)

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let velocityX = 0
    let velocityY = 0
    let flash = 0
    let time = 0
    let liveParticles = 0

    function respawn(index: number, boost: number) {
      const p = particles[index]
      p.life = 1
      p.decay = 0.62 + (index % 7) * 0.11
      p.angle = index * GOLDEN_ANGLE + time
      p.spin = (5.2 + (index % 5) * 1.35) * boost
      p.radius = 1.03 + ((index * 37) % 100) / 100 * 0.3
      p.grow = 0.24 + ((index * 13) % 10) * 0.032
      p.y = (((index * 53) % 100) / 100 - 0.5) * 1.12
      p.vy = (((index * 29) % 100) / 100 - 0.5) * 0.48
      p.verdigris = index % 5 === 0
    }

    function burst(power: number) {
      for (let i = AMBIENT_COUNT; i < PARTICLE_COUNT * 0.72; i++) respawn(i, Math.min(1.65, power))
    }

    // Advances motion and returns true while something is still animating.
    function update(dt: number) {
      time += dt
      const drag = Math.exp(-2.1 * dt)
      velocityX *= drag
      velocityY *= drag
      const idle = reduced.matches ? 0 : 0.48
      ball.rotation.y += (idle + velocityY) * dt
      ball.rotation.x += velocityX * dt
      const speed = Math.min(1, Math.hypot(velocityX, velocityY) / 12)
      rig.position.y = reduced.matches ? 0 : Math.sin(time * 1.15) * 0.032
      rig.rotation.z = reduced.matches ? 0 : Math.sin(time * 0.9) * (0.02 + speed * 0.065)
      flash *= Math.exp(-4.2 * dt)
      key.intensity = 1.9 + flash * 1.0
      rim.intensity = 1.1 + flash * 0.8
      liveParticles = 0

      // Gentle orbiting sunlit golden dust during idle (strictly off when reduced-motion is set)
      for (let i = 0; i < AMBIENT_COUNT; i++) {
        if (reduced.matches) {
          particlePositions[i * 3 + 2] = 999
          particleColors[i * 3] = particleColors[i * 3 + 1] = particleColors[i * 3 + 2] = 0
          continue
        }
        const phase = i * GOLDEN_ANGLE
        const angle = phase + time * (0.45 + (i % 5) * 0.12)
        const radius = 1.06 + (i % 6) * 0.055 + Math.sin(time * 1.2 + phase) * 0.04
        const y = Math.sin(phase * 1.7 + time * 0.65) * 0.62
        const twinkle = 0.22 + 0.34 * Math.sin(time * 2.1 + phase) ** 2
        particlePositions[i * 3] = radius * Math.cos(angle)
        particlePositions[i * 3 + 1] = y
        particlePositions[i * 3 + 2] = radius * Math.sin(angle)
        particleColors[i * 3] = 0.98 * twinkle
        particleColors[i * 3 + 1] = 0.8 * twinkle
        particleColors[i * 3 + 2] = 0.32 * twinkle
      }

      if (!reduced.matches && Math.abs(velocityY) > 3.2) {
        let emitted = 0
        for (let i = AMBIENT_COUNT; i < PARTICLE_COUNT && emitted < 4; i++) {
          if (particles[i].life <= 0) {
            respawn(i, 1.05)
            emitted++
          }
        }
      }
      for (let i = AMBIENT_COUNT; i < PARTICLE_COUNT; i++) {
        const p = particles[i]
        if (p.life <= 0) {
          particlePositions[i * 3 + 2] = 999
          continue
        }
        p.life -= p.decay * dt
        if (p.life <= 0) {
          particlePositions[i * 3 + 2] = 999
          particleColors[i * 3] = particleColors[i * 3 + 1] = particleColors[i * 3 + 2] = 0
          continue
        }
        liveParticles++
        p.angle += p.spin * dt
        p.radius += p.grow * dt
        p.y += p.vy * dt
        const glow = Math.min(1, p.life) ** 1.85
        particlePositions[i * 3] = p.radius * Math.cos(p.angle)
        particlePositions[i * 3 + 1] = p.y
        particlePositions[i * 3 + 2] = p.radius * Math.sin(p.angle)
        if (p.verdigris) {
          particleColors[i * 3] = 0.45 * glow
          particleColors[i * 3 + 1] = 0.92 * glow
          particleColors[i * 3 + 2] = 0.68 * glow
        } else {
          particleColors[i * 3] = glow
          particleColors[i * 3 + 1] = 0.8 * glow
          particleColors[i * 3 + 2] = 0.3 * glow
        }
      }
      positionAttribute.needsUpdate = true
      colorAttribute.needsUpdate = true
      const moving = Math.abs(velocityX) > 0.01 || Math.abs(velocityY) > 0.01 || flash > 0.01 || liveParticles > 0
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
      particleMaterial.size = Math.max(7, size * 0.042)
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
        ball.rotation.y += dx
        ball.rotation.x += dy
        velocityY = Math.min(30, velocityY + dx * 6)
        velocityX = Math.min(30, velocityX + dy * 6)
        start()
      },
      spin(power = 1) {
        velocityY = Math.min(30, velocityY + 16 * power)
        velocityX = Math.min(30, velocityX + 3.2 * power)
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
