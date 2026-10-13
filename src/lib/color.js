export const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

/** Draws an image into a canvas of the given width and returns the canvas. */
export function rasterize(img, width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round((width * img.naturalHeight) / img.naturalWidth)
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}

export const toHex = ([r, g, b]) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2

export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s, l]
}

// Reds first, through yellow, green and blue; near-neutrals (whites) last.
const hueKey = ([h, s]) => (s < 0.15 ? 400 : (h + 30) % 360)

/**
 * Dominant colours of the flowers: k-means over painted colour (saturated pixels and bright whites),
 * skipping the brown-black ground. Deterministic, sorted by hue.
 */
export function palette(canvas, k = 9) {
  const { data } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height)
  const step = Math.max(1, Math.round((canvas.width * canvas.height) / 60000)) * 4
  const px = []
  for (let i = 0; i < data.length; i += step) {
    const p = [data[i], data[i + 1], data[i + 2]]
    const [, sat, light] = rgbToHsl(...p)
    if ((sat > 0.28 && light > 0.2) || light > 0.68) px.push(p)
  }
  if (!px.length) return []

  const sorted = [...px].sort((a, b) => hueKey(rgbToHsl(...a)) - hueKey(rgbToHsl(...b)))
  let centres = Array.from({ length: k }, (_, i) => [...sorted[Math.floor(((i + 0.5) / k) * sorted.length)]])
  const assign = new Uint8Array(px.length)
  for (let iter = 0; iter < 14; iter++) {
    const sums = centres.map(() => [0, 0, 0, 0])
    for (let i = 0; i < px.length; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < k; c++) {
        const d = dist2(px[i], centres[c])
        if (d < bestD) { bestD = d; best = c }
      }
      assign[i] = best
      const s = sums[best]
      s[0] += px[i][0]; s[1] += px[i][1]; s[2] += px[i][2]; s[3]++
    }
    centres = sums.map((s, c) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : centres[c]))
  }
  const counts = new Array(k).fill(0)
  for (const a of assign) counts[a]++
  return centres
    .map((rgb, i) => ({ rgb, hex: toHex(rgb), share: counts[i] / px.length, hsl: rgbToHsl(...rgb) }))
    .filter((c) => c.share > 0.008)
    .sort((a, b) => hueKey(a.hsl) - hueKey(b.hsl))
}

/** The palette colour nearest to `rgb`, or null when nothing is within `tolerance`. */
export function nearest(colors, rgb, tolerance) {
  let best = null
  let bestD = tolerance * tolerance
  for (const c of colors) {
    const d = dist2(c.rgb, rgb)
    if (d < bestD) { bestD = d; best = c }
  }
  return best
}

/**
 * Paints a dimming mask: a dark, desaturated copy of the painting that turns transparent wherever a pixel is
 * close to `rgb`. Laid over the sharp image, only that colour shows through. Edges are feathered.
 */
export function colorMask(source, target, rgb, tolerance) {
  const w = source.width
  const h = source.height
  target.width = w
  target.height = h
  const src = source.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data
  const out = target.getContext('2d').createImageData(w, h)
  const o = out.data
  const inner = tolerance * tolerance
  const outer = (tolerance * 1.35) ** 2
  for (let i = 0; i < src.length; i += 4) {
    const r = src[i], g = src[i + 1], b = src[i + 2]
    const d = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2
    const grey = (r * 0.3 + g * 0.59 + b * 0.11) * 0.2
    o[i] = o[i + 1] = o[i + 2] = grey
    o[i + 3] = d <= inner ? 0 : d >= outer ? 255 : (255 * (d - inner)) / (outer - inner)
  }
  target.getContext('2d').putImageData(out, 0, 0)
}

const prepared = new Map()

/**
 * Loads a painting's HD scan, rasterises it for masking and extracts its palette. Cached per painting,
 * so the next slide can be prepared in the background.
 */
export function preparePainting(painting, width = 1000, k = 12) {
  if (!prepared.has(painting.id)) {
    prepared.set(
      painting.id,
      loadImage(painting.hd).then((img) => {
        const canvas = rasterize(img, width)
        return { canvas, colors: palette(canvas, k), masks: new Map() }
      }),
    )
  }
  return prepared.get(painting.id)
}
