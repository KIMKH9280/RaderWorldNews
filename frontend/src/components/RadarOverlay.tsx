import { useEffect, useRef } from 'react'
import { Application, Graphics } from 'pixi.js'

const ACCENT = 0x00ff9c
const GLOW = 0x00ffaa
const RING_ALPHA = 0.12
const GRID_ALPHA = 0.032
const BEAM_ALPHA = 0.1
const RING_COUNT = 3
const BEAM_LENGTH = 1.02
const BEAM_ROTATION_SPEED = 0.00004
const SWEEP_DURATION_MS = 700
const RING_STROKE = 0.32
const GRID_STROKE = 0.2
const BEAM_STROKE = 0.5
const SWEEP_STROKE = 0.45
const PULSE_ALPHA_MAX = 0.2
const SWEEP_ALPHA_MAX = 0.12
const PULSE_DURATION_MS = 800

type Props = {
  width: number
  height: number
  pulseTrigger?: number
}

export function RadarOverlay({ width, height, pulseTrigger = 0 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const appRef = useRef<Application | null>(null)
  const beamRef = useRef<Graphics | null>(null)
  const sweepRef = useRef<Graphics | null>(null)
  const pulseRef = useRef<Graphics | null>(null)
  const pulseStartRef = useRef(0)
  const sweepStartRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    const el = containerRef.current
    if (!el || width < 10 || height < 10) return

    const init = async () => {
      const app = new Application()
      await app.init({
        width,
        height,
        backgroundAlpha: 0,
        antialias: true,
      })
      if (cancelled) {
        app.destroy(true)
        return
      }
      el.appendChild(app.canvas)
      app.canvas.style.display = 'block'
      app.canvas.style.width = '100%'
      app.canvas.style.height = '100%'
      appRef.current = app

      const cx = width / 2
      const cy = height / 2
      const maxR = Math.min(width, height) / 2

      const rings = new Graphics()
      for (let i = 1; i <= RING_COUNT; i++) {
        const r = (maxR * i) / RING_COUNT
        const alpha = RING_ALPHA * (1 - (i / (RING_COUNT + 1)) * 0.3)
        rings.circle(cx, cy, r).stroke({ width: RING_STROKE, color: ACCENT, alpha })
      }
      app.stage.addChild(rings)

      const grid = new Graphics()
      const step = maxR / 5
      for (let i = -5; i <= 5; i++) {
        grid.moveTo(cx + i * step, cy - maxR)
        grid.lineTo(cx + i * step, cy + maxR)
        grid.moveTo(cx - maxR, cy + i * step)
        grid.lineTo(cx + maxR, cy + i * step)
      }
      grid.stroke({ width: GRID_STROKE, color: ACCENT, alpha: GRID_ALPHA })
      app.stage.addChild(grid)

      const beam = new Graphics()
      beam.moveTo(0, 0)
      beam.lineTo(maxR * BEAM_LENGTH, 0)
      beam.stroke({ width: BEAM_STROKE, color: GLOW, alpha: BEAM_ALPHA })
      beam.position.set(cx, cy)
      beam.rotation = 0
      app.stage.addChild(beam)
      beamRef.current = beam

      const sweep = new Graphics()
      sweep.moveTo(0, 0)
      sweep.lineTo(maxR * BEAM_LENGTH, 0)
      sweep.stroke({ width: SWEEP_STROKE, color: GLOW, alpha: SWEEP_ALPHA_MAX })
      sweep.position.set(cx, cy)
      sweep.visible = false
      app.stage.addChild(sweep)
      sweepRef.current = sweep

      const pulse = new Graphics()
      pulse.circle(0, 0, 26).stroke({ width: 1.2, color: GLOW, alpha: PULSE_ALPHA_MAX })
      pulse.position.set(cx, cy)
      pulse.visible = false
      app.stage.addChild(pulse)
      pulseRef.current = pulse

      app.ticker.add((ticker) => {
        const dt = ticker.deltaMS
        if (beamRef.current) {
          beamRef.current.rotation += dt * BEAM_ROTATION_SPEED
        }
        if (sweepRef.current && sweepStartRef.current > 0) {
          const elapsed = performance.now() - sweepStartRef.current
          if (elapsed >= SWEEP_DURATION_MS) {
            sweepStartRef.current = 0
            sweepRef.current.visible = false
          } else {
            const t = elapsed / SWEEP_DURATION_MS
            sweepRef.current.rotation = Math.PI * 2 * t
            sweepRef.current.alpha = (1 - t) * SWEEP_ALPHA_MAX
            sweepRef.current.visible = true
          }
        }
        if (pulseRef.current && pulseStartRef.current > 0) {
          const elapsed = performance.now() - pulseStartRef.current
          if (elapsed >= PULSE_DURATION_MS) {
            pulseStartRef.current = 0
            pulseRef.current.visible = false
          } else {
            const t = elapsed / PULSE_DURATION_MS
            const scale = 1 + t * 1.8
            const alpha = (1 - t) * PULSE_ALPHA_MAX
            pulseRef.current.scale.set(scale)
            pulseRef.current.alpha = alpha
            pulseRef.current.visible = true
          }
        }
      })
    }

    init()
    return () => {
      cancelled = true
      if (appRef.current) {
        appRef.current.destroy(true)
        appRef.current = null
      }
      beamRef.current = null
      sweepRef.current = null
      pulseRef.current = null
    }
  }, [width, height])

  useEffect(() => {
    if (pulseTrigger > 0) {
      pulseStartRef.current = performance.now()
      sweepStartRef.current = performance.now()
    }
  }, [pulseTrigger])

  if (width < 10 || height < 10) return null

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-20"
      style={{ width, height }}
      aria-hidden
    />
  )
}
