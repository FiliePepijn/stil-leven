import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PAINTING_LIST } from '../data'
import { colorMask, nearest, preparePainting } from '../lib/color'

const FULL_MS = 3500
const COLOR_MS = 1900
const OUTRO_MS = 1500
const SLIDE_MS = 900
const MAX_TOUR = 8
const COUNT = PAINTING_LIST.length

const startIndex = () => Math.max(0, PAINTING_LIST.findIndex((p) => window.location.hash === `#/${p.id}`))

/** One painting with two mask canvases, so switching colours crossfades instead of popping. */
function Slide({ painting, data, active, tolerance, mode, dir, onHover, onPick }) {
  const a = useRef(null)
  const b = useRef(null)
  const front = useRef(0)
  const [shown, setShown] = useState(null)

  useEffect(() => {
    if (!active || !data) return setShown(null)
    const key = `${active.hex}|${tolerance}`
    let mask = data.masks.get(key)
    if (!mask) {
      mask = document.createElement('canvas')
      colorMask(data.canvas, mask, active.rgb, tolerance)
      data.masks.set(key, mask)
    }
    const next = 1 - front.current
    const c = (next ? b : a).current
    c.width = mask.width
    c.height = mask.height
    c.getContext('2d').drawImage(mask, 0, 0)
    front.current = next
    setShown(next)
  }, [active, data, tolerance])

  const colorUnder = (e) => {
    if (!data) return null
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.floor(((e.clientX - r.left) / r.width) * data.canvas.width)
    const y = Math.floor(((e.clientY - r.top) / r.height) * data.canvas.height)
    const px = data.canvas.getContext('2d', { willReadFrequently: true }).getImageData(x, y, 1, 1).data
    return nearest(data.colors, px, tolerance * 1.3)
  }

  return (
    <div className={`slide ${mode} ${dir > 0 ? 'fwd' : 'back'}`} aria-hidden={mode === 'exit'}>
      <div
        className="art"
        style={{ '--ratio': painting.ratio }}
        onPointerMove={(e) => e.pointerType === 'mouse' && onHover?.(colorUnder(e))}
        onPointerLeave={() => onHover?.(null)}
        onClick={(e) => onPick?.(colorUnder(e))}
      >
        <div className="drift">
          <img src={painting.web} alt="" className="placeholder" />
          <img src={painting.hd} alt={`${painting.artist}, ${painting.title}`} draggable={false} />
          <canvas ref={a} className={shown === 0 ? 'on' : ''} />
          <canvas ref={b} className={shown === 1 ? 'on' : ''} />
        </div>
      </div>
    </div>
  )
}

export function Carousel() {
  const [index, setIndex] = useState(startIndex)
  const [dir, setDir] = useState(1)
  const [leaving, setLeaving] = useState(null)
  const [data, setData] = useState(null)
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(true)
  const [hovered, setHovered] = useState(null)
  const [locked, setLocked] = useState(null)
  const [tolerance, setTolerance] = useState(46)
  const painting = PAINTING_LIST[index]

  useEffect(() => {
    let alive = true
    setData(null)
    setStep(-1)
    setHovered(null)
    setLocked(null)
    history.replaceState(null, '', `#/${painting.id}`)
    preparePainting(painting).then((d) => {
      if (!alive) return
      setData(d)
      preparePainting(PAINTING_LIST[(index + 1) % COUNT])
    })
    return () => {
      alive = false
    }
  }, [index, painting])

  // The tour visits the most prominent colours, in palette (hue) order.
  const tour = useMemo(() => {
    if (!data) return []
    const top = new Set([...data.colors].sort((x, y) => y.share - x.share).slice(0, MAX_TOUR).map((c) => c.hex))
    return data.colors.filter((c) => top.has(c.hex))
  }, [data])

  const jump = useCallback(
    (to, d) => {
      if (to === index) return
      setLeaving({ painting: PAINTING_LIST[index], dir: d })
      setDir(d)
      setIndex(to)
    },
    [index],
  )
  const go = useCallback((d) => jump((index + d + COUNT) % COUNT, d), [index, jump])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setLeaving(null), SLIDE_MS)
    return () => clearTimeout(t)
  }, [leaving])

  // A link like #/ruysch-stadel jumps straight to that painting.
  useEffect(() => {
    const onHash = () => {
      const to = PAINTING_LIST.findIndex((p) => window.location.hash === `#/${p.id}`)
      if (to >= 0) jump(to, to > index ? 1 : -1)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [index, jump])

  // Don't keep touring while the tab is in the background.
  const [hidden, setHidden] = useState(document.hidden)
  useEffect(() => {
    const onVis = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // Full painting → each colour in turn → full painting → next slide. Pauses while the viewer explores.
  const paused = !playing || hidden || !!hovered || !!locked
  const stepMs = step < 0 ? FULL_MS : step < tour.length ? COLOR_MS : OUTRO_MS
  useEffect(() => {
    if (paused || !data) return
    const t = setTimeout(() => (step < tour.length ? setStep(step + 1) : go(1)), stepMs)
    return () => clearTimeout(t)
  }, [step, stepMs, paused, data, tour, go])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === ' ') {
        e.preventDefault()
        setPlaying((p) => !p)
      }
      if (e.key === 'Escape') setLocked(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const touring = step >= 0 && step < tour.length
  const active = hovered ?? locked ?? (touring ? tour[step] : null)
  const lock = (c) => setLocked((cur) => (!c || cur?.hex === c.hex ? null : c))

  // Progress through this painting's steps: full, each colour, full again.
  const total = tour.length + 2
  const done = step + 1
  const progress = data ? (paused ? done : done + 1) / total : 0

  return (
    <div className="carousel">
      <div className="stage">
        {leaving && <Slide key={`out-${leaving.painting.id}`} painting={leaving.painting} mode="exit" dir={leaving.dir} />}
        <Slide
          key={painting.id}
          painting={painting}
          data={data}
          active={active}
          tolerance={tolerance}
          mode="enter"
          dir={dir}
          onHover={(c) => setHovered((cur) => (cur?.hex === c?.hex ? cur : c))}
          onPick={lock}
        />
      </div>

      <aside className="panel">
        <div className="progress" aria-hidden="true">
          {PAINTING_LIST.map((p, i) => (
            <span key={p.id}>
              <i
                style={
                  i === index
                    ? { width: `${progress * 100}%`, transitionDuration: paused || !data ? '0.3s' : `${stepMs}ms` }
                    : { width: i < index ? '100%' : '0%' }
                }
              />
            </span>
          ))}
        </div>

        <header key={painting.id} className="info">
          <p className="eyebrow">{painting.artist}</p>
          <h1>{painting.title}</h1>
          <p className="meta">{painting.date} · {painting.museum}</p>
        </header>

        <p className="phase">
          {!data
            ? 'Kleuren worden gemeten…'
            : active
              ? <>
                  <span className="dot" style={{ background: active.hex }} />
                  {touring && !hovered && !locked ? `Kleur ${step + 1} van ${tour.length}` : locked ? 'Vastgezet' : 'Jouw keuze'}
                  <code>{active.hex}</code>
                  <span>{Math.round(active.share * 100)}%</span>
                </>
              : 'Het hele schilderij'}
        </p>

        <ul className="swatches" onMouseLeave={() => setHovered(null)}>
          {(data?.colors ?? []).map((c) => (
            <li key={c.hex}>
              <button
                className={`${active?.hex === c.hex ? 'on' : ''} ${locked?.hex === c.hex ? 'locked' : ''}`}
                style={{ background: c.hex }}
                onMouseEnter={() => setHovered(c)}
                onClick={() => lock(c)}
                aria-pressed={locked?.hex === c.hex}
                aria-label={`Toon ${c.hex}`}
                title={`${c.hex} · ${Math.round(c.share * 100)}%`}
              />
            </li>
          ))}
        </ul>

        <label className="range">
          <span>Bereik van de kleur</span>
          <input type="range" min="18" max="90" value={tolerance} onChange={(e) => setTolerance(+e.target.value)} />
        </label>

        <div className="controls">
          <button className="icon" onClick={() => go(-1)} aria-label="Vorig schilderij">←</button>
          <button className="icon play" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pauzeer' : 'Afspelen'}>
            {playing ? '❚❚' : '▶'}
          </button>
          <button className="icon" onClick={() => go(1)} aria-label="Volgend schilderij">→</button>
        </div>

        <nav className="thumbs" aria-label="Schilderijen">
          {PAINTING_LIST.map((p, i) => (
            <button
              key={p.id}
              className={i === index ? 'on' : ''}
              onClick={() => jump(i, i > index ? 1 : -1)}
              aria-label={`${p.artist}, ${p.title}`}
              aria-current={i === index}
            >
              <img src={p.web} alt="" loading="lazy" />
            </button>
          ))}
        </nav>

        <a className="source" href={painting.commons} target="_blank" rel="noreferrer">
          Bron: Wikimedia Commons, publiek domein ↗
        </a>
      </aside>
    </div>
  )
}
