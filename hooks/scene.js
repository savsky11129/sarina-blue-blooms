// The blue bloom scene: a sky-blue ground fading to white, still white petals,
// still cream daisies in the top corners, and blue flower shapes that drift
// slowly on and off the screen in random directions.
//
// buildScene(flowers, now) draws one SVG. Each flower is { seed, born }: its
// shape, color, size and path all come from its seed, and its place on that path
// from how long ago it was born, so a redraw picks up exactly where it left off.

const W = 1600
const H = 1000

// ---------------------------------------------------------------- helpers
function rng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const f1 = n => Math.round(n * 10) / 10
const i0 = n => Math.round(n)
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length]
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
const pt = (x, y, a) => {
  const [u, v] = rot(x, y, a)
  return `${f1(u)} ${f1(v)}`
}
const circle = (x, y, r) => `M${f1(x + r)} ${f1(y)}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0Z`

// ---------------------------------------------------------------- flower shapes, radius about 100, centered on 0 0
// Six round lobes with a hole in the middle, like the big cyan flowers.
function lobes(n, inner, hole) {
  let d = ''
  const step = (Math.PI * 2) / n
  for (let k = 0; k < n; k++) {
    const a0 = k * step - step / 2
    const a1 = a0 + step
    const am = k * step
    const p0 = rot(0, -inner, a0)
    if (k === 0) d += `M${f1(p0[0])} ${f1(p0[1])}`
    d += `C${pt(-66, -114, am)} ${pt(66, -114, am)} ${pt(0, -inner, a1)}`
  }
  if (hole) d += `Z${circle(0, 0, hole)}`
  else d += 'Z'
  return d
}
// Petals narrow at the middle and round at the tip: the asterisk flowers and
// the big soft ones.
function round(n, width, hole) {
  let d = ''
  for (let k = 0; k < n; k++) {
    const a = (k * Math.PI * 2) / n
    d += `M0 0C${pt(-width, -26, a)} ${pt(-width * 1.05, -100, a)} ${pt(0, -100, a)}C${pt(width * 1.05, -100, a)} ${pt(width, -26, a)} 0 0Z`
  }
  if (hole) d += circle(0, 0, hole)
  return d
}

// Tilted ellipse as path data, centered on x y.
function oval(x, y, rx, ry, deg) {
  const a = (deg * Math.PI) / 180
  const vx = rx * Math.cos(a)
  const vy = rx * Math.sin(a)
  return `M${f1(x - vx)} ${f1(y - vy)}a${f1(rx)} ${f1(ry)} ${i0(deg)} 1 0 ${f1(2 * vx)} ${f1(2 * vy)}a${f1(rx)} ${f1(ry)} ${i0(deg)} 1 0 ${f1(-2 * vx)} ${f1(-2 * vy)}Z`
}

const SHAPES = {
  lobe6: lobes(6, 46, 20),
  ast8: round(8, 17, 0),
  ast12: round(12, 10, 0),
  soft6: round(6, 40, 0),
  soft5: round(5, 46, 0),
}
const EVENODD = new Set(['lobe6'])

// Two flowers that carry their own colors, drawn once in the defs.
// A blue daisy in two layers with a yellow star at its heart.
function blueDaisy() {
  const back = round(10, 22, 0)
  const front = round(10, 20, 0)
  return (
    '<g id="bdaisy">' +
    `<path d="${back}" fill="#4a72b8" transform="rotate(18)"/>` +
    `<path d="${front}" fill="#6a98e0" transform="scale(.86)"/>` +
    `<path d="${round(12, 7, 0)}" fill="#ffd84a" transform="scale(.3)"/>` +
    '</g>'
  )
}
// A pale lobed flower with a darker blue shadow behind it, like the one at the
// right of the picture.
function shadowLobe() {
  return (
    '<g id="slobe">' +
    `<path d="${SHAPES.lobe6}" fill="#a9cdee" fill-rule="evenodd" transform="translate(-9 3)"/>` +
    `<path d="${SHAPES.lobe6}" fill="#c9e0f4" fill-rule="evenodd"/>` +
    '</g>'
  )
}

// Colors for each shape, from the picture.
const COLORS = {
  lobe6: ['#8fd3df', '#8eeafc', '#9ad8e6', '#84e2f4', '#a5e6f2'],
  ast8: ['#ffffff', '#0b98b4', '#4a72b0', '#86dfea', '#5a86c8'],
  ast12: ['#ffffff', '#0b98b4', '#86dfea', '#ffffff', '#4a72b0'],
  soft6: ['#6b97d4', '#5f8fd8', '#7aa7e0', '#86c6ee'],
  soft5: ['#6b97d4', '#7aa7e0', '#86c6ee'],
}

// ---------------------------------------------------------------- one flower from its seed
function flowerSpec(seed) {
  const r = rng(seed)
  const isGhost = r() < 0.18
  const shape = isGhost
    ? pick(r, ['soft6', 'soft6', 'lobe6'])
    : pick(r, ['lobe6', 'lobe6', 'ast8', 'ast8', 'ast12', 'soft6', 'soft5', 'bdaisy', 'slobe'])
  const scale = isGhost ? 1.9 + r() * 1.5 : 0.16 + Math.pow(r(), 1.6) * 1.45
  // white ghosts show as a soft light shape on the blue
  const color = isGhost ? '#ffffff' : COLORS[shape] ? pick(r, COLORS[shape]) : null
  const opacity = isGhost ? 0.13 + r() * 0.11 : 0.86 + r() * 0.14
  // units a second: slow, and slower still for the big pale ones
  const speed = isGhost ? 2.5 + r() * 3 : 4 + r() * 7
  const reach = 960 + 110 * scale
  const legs = []
  let spin = r() * 360
  for (let k = 0; k < 3; k++) {
    const angle = r() * Math.PI * 2
    const cx = 220 + r() * (W - 440)
    const cy = 160 + r() * (H - 320)
    const dx = Math.cos(angle) * reach
    const dy = Math.sin(angle) * reach
    const turn = (r() < 0.5 ? -1 : 1) * (25 + r() * 150)
    legs.push({
      from: [cx - dx, cy - dy, spin],
      to: [cx + dx, cy + dy, spin + turn],
      mid: [cx, cy],
      seconds: (2 * reach) / speed,
    })
    spin += turn
  }
  const cycle = legs.reduce((n, leg) => n + leg.seconds, 0)
  return { shape, scale, color, opacity, legs, cycle }
}

// ---------------------------------------------------------------- the still parts
// Small white petals, scattered and still: round on one side, a soft point on
// the other.
function whitePetals() {
  const r = rng(9137)
  let d = ''
  for (let k = 0; k < 28; k++) {
    const x = 30 + r() * (W - 60)
    const y = 30 + r() * (H - 60)
    const s = 12 + r() * 9
    const a = r() * Math.PI * 2
    const p = (u, v) => pt(u, v, a).split(' ').map((q, j) => f1(+q + (j ? y : x))).join(' ')
    d += `M${p(0, -s)}C${p(s * 0.9, -s * 0.5)} ${p(s * 0.8, s * 0.7)} ${p(0, s)}C${p(-s * 0.55, s * 0.35)} ${p(-s * 0.35, -s * 0.5)} ${p(0, -s)}Z`
  }
  return `<path fill="#ffffff" opacity=".95" d="${d}"/>`
}

// A cream daisy: five wide petals and a golden middle, radius about 100.
function daisyPetals() {
  let d = ''
  for (let k = 0; k < 5; k++) {
    const deg = k * 72 - 90
    const a = (deg * Math.PI) / 180
    d += oval(Math.cos(a) * 54, Math.sin(a) * 54, 50, 33, deg)
  }
  return d
}
const DAISY =
  '<g id="daisy">' +
  `<path d="${daisyPetals()}" fill="#f4ecda"/>` +
  `<path d="${circle(0, 0, 25)}" fill="#e3ad32"/>` +
  `<path d="${circle(-5, -5, 15)}" fill="#eebd45" opacity=".8"/>` +
  '</g>'
// A sage leaf with pale veins, base at 0 0, tip at 0 -110.
const LEAF =
  '<g id="leaf">' +
  '<path d="M0 0C34 -30 34 -80 0 -110C-34 -80 -34 -30 0 0Z" fill="#7ba696"/>' +
  '<path d="M0 -4L0 -96M0 -30L14 -46M0 -30L-14 -46M0 -56L13 -70M0 -56L-13 -70M0 -80L9 -90M0 -80L-9 -90" stroke="#eaf3ef" stroke-width="2" stroke-linecap="round" fill="none" opacity=".85"/>' +
  '</g>'

const use = (id, x, y, s, deg) => `<use href="#${id}" transform="translate(${x} ${y}) rotate(${deg}) scale(${s})"/>`

// Two daisies in the top left corner; drawn with the corner at 0 0.
function topLeft() {
  return use('daisy', 120, 150, 0.78, 12) + use('daisy', 300, 72, 0.6, -14)
}
// Three daisies and their leaves in the top right corner; corner at 0 0.
function topRight() {
  return (
    use('leaf', -345, 82, 0.62, -55) +
    use('leaf', -70, 105, 0.72, 35) +
    use('leaf', -200, 228, 0.42, 72) +
    use('daisy', -305, 118, 0.62, 8) +
    use('daisy', -105, 160, 0.82, -10) +
    use('daisy', -240, 240, 0.4, 20)
  )
}

// Where the corners go for each window shape, so they stay in their corners as the
// scene is cropped to fill a window wider or narrower than 16 by 10.
function cornerRules() {
  const at = a => {
    let cx = 0
    let cy = 0
    if (a < 1.6) cx = (W - H * a) / 2
    else cy = (H - W / a) / 2
    const visible = Math.min(a < 1.6 ? H * a : W, a < 1.6 ? H : W / a)
    const k = Math.max(0.42, Math.min(1, visible / 950))
    return { cx: i0(cx), cy: i0(cy), k: f1(k * 100) / 100 }
  }
  const rule = ({ cx, cy, k }) =>
    `.tl{transform:translate(${cx}px,${cy}px) scale(${k})}` +
    `.tr{transform:translate(${W - cx}px,${cy}px) scale(${k})}`
  let css = rule(at(1.6))
  // coarse bands for phones and very wide windows, fine ones for desktop windows
  const edges = [30, 45, 60, 80, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 215, 230, 250, 280, 320, 350]
  for (let j = 0; j + 1 < edges.length; j++) {
    const lo = edges[j]
    const hi = edges[j + 1]
    // inside a band, place for the edge that crops the most, so nothing is cut off
    const worst = lo / 100 < 1.6 ? lo / 100 : hi / 100
    css += `@media (min-aspect-ratio:${lo}/100) and (max-aspect-ratio:${hi}/100){${rule(at(worst))}}`
  }
  css += `@media (max-aspect-ratio:30/100){${rule(at(0.3))}}`
  css += `@media (min-aspect-ratio:350/100){${rule(at(3.5))}}`
  return css
}

const DEFS =
  '<defs>' +
  '<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="#5b96fe"/><stop offset=".3" stop-color="#8dbcfb"/>' +
  '<stop offset=".5" stop-color="#b3e3f8"/><stop offset=".75" stop-color="#d0f2f9"/>' +
  '<stop offset="1" stop-color="#f4fbfd"/></linearGradient>' +
  Object.entries(SHAPES)
    .map(([id, d]) => `<path id="${id}" d="${d}"${EVENODD.has(id) ? ' fill-rule="evenodd"' : ''}/>`)
    .join('') +
  blueDaisy() +
  shadowLobe() +
  DAISY +
  LEAF +
  '</defs>'

const BASE_CSS = '.tl,.tr,.fl{transform-box:view-box;transform-origin:0 0}' + cornerRules()

const GROUND = `<rect x="-400" y="-400" width="${W + 800}" height="${H + 800}" fill="url(#bg)"/>` + whitePetals()

const CORNERS =
  `<g class="tl" transform="translate(0 0)">${topLeft()}</g>` +
  `<g class="tr" transform="translate(${W} 0)">${topRight()}</g>`

// ---------------------------------------------------------------- the whole scene
export function buildScene(flowers, now) {
  let css = BASE_CSS
  let marks = ''
  // big pale ones first, so they sit behind the bright ones
  const specs = flowers.map((fl, n) => ({ n, fl, spec: flowerSpec(fl.seed) }))
  specs.sort((a, b) => b.spec.scale - a.spec.scale)
  for (const { n, fl, spec } of specs) {
    const { legs, cycle } = spec
    let frames = ''
    let elapsed = 0
    legs.forEach((leg, k) => {
      const start = (elapsed / cycle) * 100
      elapsed += leg.seconds
      const end = (elapsed / cycle) * 100
      const at = p => `transform:translate(${i0(p[0])}px,${i0(p[1])}px) rotate(${i0(p[2])}deg)`
      frames += `${k === 0 ? 0 : f1(start + 0.01)}%{${at(leg.from)}}${k === legs.length - 1 ? 100 : f1(end)}%{${at(leg.to)}}`
    })
    // where on its path it is now: negative delay is time already travelled;
    // a flower born in the future waits off screen until then
    const age = (now - fl.born) / 1000
    const delay = age >= 0 ? -(age % cycle) : -age
    css += `@keyframes k${n}{${frames}}.f${n}{animation:k${n} ${i0(cycle)}s linear ${f1(delay)}s infinite backwards}`
    const rest = legs[0].mid
    const fill = spec.color ? ` fill="${spec.color}"` : ''
    marks +=
      `<g class="fl f${n}" transform="translate(${i0(rest[0])} ${i0(rest[1])})">` +
      `<use href="#${spec.shape}"${fill} opacity="${f1(spec.opacity * 100) / 100}" transform="scale(${f1(spec.scale * 100) / 100})"/></g>`
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<style>${css}</style>${DEFS}${GROUND}${marks}${CORNERS}</svg>`
  )
}

// How many flowers for a context window this full (0 to 100).
export function flowerCount(percent) {
  const p = Math.max(0, Math.min(100, percent || 0))
  return 6 + Math.round(p * 0.34)
}
