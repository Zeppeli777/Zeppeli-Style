// Zeppeli-Style golden-hour sunlit prairie dust & 137.5° golden-angle spin spark engine.
// Automatically pauses under prefers-reduced-motion, hidden tabs, or [data-zp-texture="flat"].

export interface ZpDustBurstOptions {
  count?: number
  palette?: readonly string[]
  spiral?: boolean
}

type DustListener = (x: number, y: number, options?: ZpDustBurstOptions) => void

const listeners = new Set<DustListener>()

export function emitZeppeliDust(x: number, y: number, options?: ZpDustBurstOptions) {
  for (const listener of listeners) listener(x, y, options)
}

interface DustMote {
  x: number
  y: number
  r: number
  vx: number
  vy: number
  phase: number
  depth: number
}

interface GoldenSpark {
  x: number
  y: number
  vx: number
  vy: number
  swirl: number
  life: number
  decay: number
  size: number
  color: string
}

const DEFAULT_PALETTE = ['#f4d06a', '#e3a81c', '#7fb8a2', '#fff5d1'] as const
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

export function mountZeppeliAtmosphere(
  canvas: HTMLCanvasElement,
  options: { dust?: boolean; density?: number } = {},
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { burst() {}, dispose() {} }

  const showDust = options.dust !== false
  const dustCount = Math.max(8, Math.min(60, Math.round(32 * (options.density ?? 1))))
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let width = 1
  let height = 1
  let dpr = Math.min(window.devicePixelRatio || 1, 2)
  let raf = 0
  let running = false
  let inView = true
  let pageVisible = !document.hidden

  const motes: DustMote[] = []
  const sparks: GoldenSpark[] = []

  function isFlat() {
    return Boolean(canvas.closest('[data-zp-texture="flat"]'))
  }

  function seedMotes() {
    motes.length = 0
    if (!showDust) return
    for (let i = 0; i < dustCount; i++) {
      motes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2.2,
        vx: 0.14 + Math.random() * 0.24,
        vy: (Math.random() - 0.5) * 0.2,
        phase: Math.random() * Math.PI * 2,
        depth: 0.35 + Math.random() * 0.65,
      })
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return
    width = rect.width
    height = rect.height
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (showDust && !motes.length) seedMotes()
    start()
  }

  function burst(clientX: number, clientY: number, burstOptions: ZpDustBurstOptions = {}) {
    if (reduced.matches || isFlat() || !inView || !pageVisible) return
    const rect = canvas.getBoundingClientRect()
    if (
      clientX < rect.left - 48 ||
      clientX > rect.right + 48 ||
      clientY < rect.top - 48 ||
      clientY > rect.bottom + 48
    ) {
      return
    }
    const ox = clientX - rect.left
    const oy = clientY - rect.top
    const count = Math.min(44, Math.max(4, burstOptions.count ?? 20))
    const palette = burstOptions.palette?.length ? burstOptions.palette : DEFAULT_PALETTE
    const spiral = burstOptions.spiral !== false
    for (let i = 0; i < count; i++) {
      const angle = spiral ? i * GOLDEN_ANGLE + Math.random() * 0.3 : Math.random() * Math.PI * 2
      const speed = 0.95 + Math.random() * 3.1
      sparks.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.24,
        swirl: spiral ? 0.062 : 0,
        life: 1,
        decay: 0.017 + Math.random() * 0.02,
        size: 1.4 + Math.random() * 2.4,
        color: palette[i % palette.length],
      })
    }
    start()
  }

  function frame(now: number) {
    raf = 0
    ctx!.clearRect(0, 0, width, height)
    if (reduced.matches || isFlat() || !inView || !pageVisible) {
      running = false
      return
    }

    if (showDust) {
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]
        m.x += m.vx * m.depth
        m.y += m.vy + Math.sin(now * 0.00095 + m.phase) * 0.14
        if (m.x > width + 14) m.x = -14
        if (m.x < -14) m.x = width + 14
        if (m.y > height + 14) m.y = -14
        if (m.y < -14) m.y = height + 14
        const shimmer = 0.26 + 0.5 * Math.sin(now * 0.002 + m.phase) ** 2
        ctx!.beginPath()
        ctx!.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx!.fillStyle = `rgba(202, 152, 46, ${(shimmer * m.depth * 0.48).toFixed(3)})`
        ctx!.fill()
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]
      s.life -= s.decay
      if (s.life <= 0) {
        sparks.splice(i, 1)
        continue
      }
      if (s.swirl) {
        const c = Math.cos(s.swirl)
        const sn = Math.sin(s.swirl)
        const nvx = s.vx * c - s.vy * sn
        const nvy = s.vx * sn + s.vy * c
        s.vx = nvx * 0.962
        s.vy = nvy * 0.962
      } else {
        s.vx *= 0.96
        s.vy = s.vy * 0.96 + 0.028
      }
      s.x += s.vx
      s.y += s.vy
      ctx!.save()
      ctx!.globalAlpha = Math.max(0, s.life)
      ctx!.fillStyle = s.color
      ctx!.shadowColor = s.color
      ctx!.shadowBlur = 7
      ctx!.beginPath()
      ctx!.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2)
      ctx!.fill()
      ctx!.restore()
    }

    if (showDust || sparks.length > 0) {
      raf = requestAnimationFrame(frame)
    } else {
      running = false
    }
  }

  function start() {
    if (running || reduced.matches || isFlat() || !inView || !pageVisible) return
    if (!showDust && !sparks.length) return
    running = true
    raf = requestAnimationFrame(frame)
  }

  listeners.add(burst)
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas)
  const intersectionObserver = new IntersectionObserver(
    entries => {
      inView = entries.some(entry => entry.isIntersecting)
      if (inView) start()
    },
    { threshold: 0.01 },
  )
  intersectionObserver.observe(canvas)
  const onVisibility = () => {
    pageVisible = !document.hidden
    if (pageVisible) start()
  }
  const onMotion = () => {
    if (reduced.matches) ctx!.clearRect(0, 0, width, height)
    else start()
  }
  const mutationObserver = new MutationObserver(() => {
    if (isFlat()) ctx!.clearRect(0, 0, width, height)
    else start()
  })
  mutationObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-zp-texture'],
  })
  document.addEventListener('visibilitychange', onVisibility)
  reduced.addEventListener('change', onMotion)
  resize()

  return {
    burst,
    dispose() {
      cancelAnimationFrame(raf)
      listeners.delete(burst)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      mutationObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      reduced.removeEventListener('change', onMotion)
    },
  }
}
