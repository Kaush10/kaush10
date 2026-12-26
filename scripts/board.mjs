// Draws assets/board-light.svg and assets/board-dark.svg: the Halo65 on my desk, by day and by night.
// npm i --no-save opentype.js@2.0.2 @fontsource/eb-garamond@5 @fontsource/geist-sans@5 && node scripts/board.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

/* What it types. Each line leaves its own key lit while it is read. The first one is also the still frame. */

const LINES = [
  ['hey, its kaush.', 'Space'],
  ['i design and build vinskal.', 'Tab'],
  ['i made ridu station in swift.', 'Enter'],
  ['i build keyboards at thock&co.', 'Backspace'],
  ['i drive around chicago at night.', 'AltRight'],
]

/* The board. [code, stock legend, width in units, what is written in where the stock name is blacked out] */

const ROWS = [
  [['Escape', 'Esc', 1], ...[...'1234567890-='].map((c) => [c, c, 1]), ['Backspace', '', 2, 'thock&co.'], ['Delete', 'Del', 1]],
  [['Tab', '', 1.5, 'vinskal'], ...[...'qwertyuiop[]'].map((c) => [c, c, 1]), ['\\', '\\', 1.5], ['End', 'End', 1]],
  [['CapsLock', '', 1.75, 'yonsei hci'], ...[..."asdfghjkl;'"].map((c) => [c, c, 1]), ['Enter', '', 2.25, 'ridu station'], ['PageUp', 'PgUp', 1]],
  [['ShiftLeft', '', 2.25, 'brain & cog sci'], ...[...'zxcvbnm,./'].map((c) => [c, c, 1]), ['ShiftRight', '', 1.75, 'thorddd'], ['Up', '', 1], ['PageDown', 'PgDn', 1]],
  [['ControlLeft', '', 1.25, 'uiuc'], ['MetaLeft', '', 1.25, 'steam'], ['AltLeft', '', 1.25, 'climb'], ['Space', '', 6.25, 'kaushrajesh.com'],
    ['AltRight', '', 1.25, 'chicago'], ['Fn', 'Fn', 1.25], [null, '', 0.5], ['Left', '', 1], ['Down', '', 1], ['Right', '', 1]],
]
const SHIFTED = Object.fromEntries([...'1234567890-=[]\\;\',./'].map((c, i) => [c, '!@#$%^&*()_+{}|:"<>?'[i]]))
const UNSHIFTED = Object.fromEntries(Object.entries(SHIFTED).map(([k, v]) => [v, k]))

const U = 49
const W = 860, H = 430
const CASE = { x: 19, y: 96, w: 822, h: 308, r: 24 }
const WELL = { x: CASE.x + 19, y: CASE.y + 41 }

const themes = {
  light: {
    ink: '#1F2328', caret: '#2FA58E',
    case: ['#E9EAEE', '#D3D5DB', '#BFC2CA'], edge: '#A3A7B1', bevel: '#FFFFFF', bevelLow: '#9DA1AB', mark: '#8A8E99',
    floor: ['#77748F', '#5F5C7C', '#6E6699', '#5F5C7C', '#77748F'], catch: '#FFFFFF', catchOpacity: 0.35, halo: '#8F84E8', haloOpacity: 0.34, shadow: 0.22,
    wall: { top: '#F1F0EC', side: '#D5D4D0', low: '#BDBCB9' }, face: ['#EDECE8', '#FBFAF7', '#EFEEEA'], rim: '#FFFFFF',
    legend: '#3B3D42', marker: '#141416', label: '#17181B',
    lamp: '#6D5CFF', flash: '#7C6CFF', lit: '#3FD0B0',
  },
  dark: {
    ink: '#F0F6FC', caret: '#7BE0CB',
    case: ['#4A4C58', '#373944', '#292A34'], edge: '#1B1C24', bevel: '#7D8093', bevelLow: '#15161D', mark: '#8D90A3',
    floor: ['#3B49E8', '#4A2FD8', '#8C4DFF', '#5A35EE', '#3148D6'], catch: '#8F74FF', catchOpacity: 0.45, halo: '#6A4DFF', haloOpacity: 0.75, shadow: 0,
    wall: { top: '#8A8CA0', side: '#656482', low: '#4B4684' }, face: ['#A6A9B8', '#C3C5D1', '#A9ACBB'], rim: '#DDDFE8',
    legend: '#262833', marker: '#0C0C12', label: '#0B0C12',
    lamp: '#8A6CFF', flash: '#C4B8FF', lit: '#6FF5D8',
  },
}

/* Type. Everything is outlined, so nothing depends on a font at the other end. */

const require = createRequire(import.meta.url)
const font = (file) => opentype.parse(new Uint8Array(readFileSync(require.resolve(`@fontsource/${file}.woff`))).buffer)
const serif = font('eb-garamond/files/eb-garamond-latin-400-normal')
const sans = font('geist-sans/files/geist-sans-latin-500-normal')
// The path optimizer in opentype.js 2.0.2 drops the last corner of some glyphs, such as the lower bar of =.
const outline = (face, string, x, y, size, options) => face.getPath(string, x, y, size, options).toPathData({ decimalPlaces: 2, optimize: false, flipY: false })
const n = (v) => +v.toFixed(2)

/* The clock. One loop, shared by every letter and key, so a letter lands on the frame its key goes down. */

const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const jitter = random(65)
const HOLD = 1.9, GAP = 0.45
const presses = {}
const press = (code, at) => (presses[code] ??= []).push(at)
const lines = LINES.map(([text, key]) => ({ text, key, times: [] }))

// Line one is already on screen when the loop starts, and it is typed again at the very end.
let now = HOLD - 0.35
for (const line of [...lines.slice(1), lines[0]]) {
  press('Enter', now)
  line.before = now + 0.06
  now += GAP
  for (const [i, c] of [...line.text].entries()) {
    now += 0.062 + jitter() * 0.055 + (line.text[i - 1] === ' ' ? 0.045 : 0) + (UNSHIFTED[c] ? 0.12 : 0)
    if (UNSHIFTED[c]) press('ShiftLeft', now - 0.09)
    press(c === ' ' ? 'Space' : UNSHIFTED[c] ?? c, now)
    line.times.push(now)
  }
  line.typed = now
  now += line === lines[0] ? 0.35 : HOLD
}
const LOOP = now
const pct = (t) => `${n((t / LOOP) * 100)}%`
lines.forEach((line, i) => { line.gone = i ? (lines[i + 1] ?? lines[0]).before : lines[1].before })

const css = []
const animate = (id, frames) => {
  css.push(`@keyframes ${id}{${frames.join('')}}`)
  css.push(`#${id}{animation-name:${id}}`)
}

/* The line above the board. */

const SIZE = 50, BASE = 62, LEFT = CASE.x + 3
const written = lines.map((line, i) => {
  const glyphs = [...line.text].map((c, k) => {
    const x = LEFT + serif.getAdvanceWidth(line.text.slice(0, k), SIZE)
    line.stops = [...(line.stops ?? []), x + serif.getAdvanceWidth(c, SIZE)]
    if (c === ' ') return ''
    const id = `t${i}-${k}`
    animate(id, i
      ? [`0%,${pct(line.times[k] - 0.001)}{opacity:0}`, `${pct(line.times[k])},${pct(line.gone)}{opacity:1}`, `${pct(line.gone + 0.001)},to{opacity:0}`]
      : [`0%,${pct(line.gone)}{opacity:1}`, `${pct(line.gone + 0.001)},${pct(line.times[k] - 0.001)}{opacity:0}`, `${pct(line.times[k])},to{opacity:1}`])
    return `<use id="${id}" href="#g${c.charCodeAt(0)}" x="${n(x)}"/>`
  }).join('')
  return `<g class="${i ? 'later' : 'first'}">${glyphs}</g>`
}).join('\n')
const letters = [...new Set(lines.flatMap((line) => [...line.text]))].filter((c) => c !== ' ')
  .map((c) => `<path id="g${c.charCodeAt(0)}" d="${outline(serif, c, 0, BASE, SIZE)}"/>`).join('')

const caretAt = [[0, lines[0].stops.at(-1)]]
for (const line of [...lines.slice(1), lines[0]]) {
  caretAt.push([line.before, LEFT - 2])
  line.times.forEach((t, k) => caretAt.push([t, line.stops[k]]))
}
animate('caret', caretAt.map(([t, x]) => `${pct(t)}{transform:translateX(${n(x)}px)}`))

/* The caps. One drawing per width, reused for every key of that width. */

const cap = (t, units) => {
  const w = units * U - 3, h = U - 3
  const [l, r, top, low] = [6, w - 6, 4, h - 9]
  return `<g id="cap-${units * 100}"><clipPath id="clip-${units * 100}"><rect width="${w}" height="${h}" rx="5.5"/></clipPath>
<g clip-path="url(#clip-${units * 100})"><rect width="${w}" height="${h}" fill="url(#wall)"/><path fill="${t.wall.top}" d="M0 0H${w}L${r - 3} ${top + 3}H${l + 3}Z"/><path fill="url(#front)" d="M0 ${h}H${w}L${r - 2} ${low - 2}H${l + 2}Z"/><rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="5" fill="none" stroke="${t.catch}" stroke-width="1.5" stroke-opacity="${t.catchOpacity}"/></g>
<rect x="${l}" y="${top}" width="${r - l}" height="${low - top}" rx="5" fill="url(#face)"/><path d="M${l + 5} ${top + 0.5}H${r - 5}" stroke="${t.rim}" stroke-linecap="round"/></g>`
}

/** Two passes of a chisel marker over the stock name. The ends are ragged where the pen lands and lifts. */
const stroke = (x, y, w, h) => {
  const torn = random(Math.round(w * 97 + x * 13 + y))
  const pass = (from, top, wide, high) => {
    const steps = 7, lean = -0.035 * wide
    const end = (edge, side) => Array.from({ length: steps + 1 }, (_, i) => {
      const bulge = Math.sin((Math.PI * i) / steps) * 1.6
      return `${n(edge + side * (bulge + torn() * 1.5))} ${n(top + (high * i) / steps + (side > 0 ? lean : 0))}`
    })
    const [left, right] = [end(from + 2, -1), end(from + wide - 2, 1).reverse()]
    const sag = n(torn() * 1.2 - 0.6)
    return `M${left.join('L')}Q${n(from + wide / 2)} ${n(top + high + lean / 2 + sag)} ${right.join('L')}Q${n(from + wide / 2)} ${n(top + lean / 2 + sag)} ${left[0]}Z`
  }
  return pass(x, y + 0.6, w - 2.5, h * 0.62) + pass(x + 1.6, y + h * 0.4, w - 1.6, h * 0.6)
}

const arrow = (x, y, turn, long = 11) =>
  `<path transform="translate(${n(x)} ${n(y)}) rotate(${turn})" d="M${long / 2} 0H${-long / 2}M${-long / 2 + 3.6} -3.4L${-long / 2} 0L${-long / 2 + 3.6} 3.4"/>`

const ARROWS = { Left: 0, Up: 90, Right: 180, Down: 270 }
const HINTS = { Backspace: 0, Enter: 0, ShiftLeft: 90, ShiftRight: 90, Tab: 180 }

const legend = (t, code, stock, units, label) => {
  const w = units * U - 3, ink = `fill="none" stroke="${t.legend}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"`
  if (code in ARROWS) return `<g ${ink}>${arrow(w / 2, 20, ARROWS[code], 13)}</g>`
  if (label && code === 'Space') {
    const size = 12.5
    return `<path fill="${t.label}" d="${outline(sans, label, (w - sans.getAdvanceWidth(label, size)) / 2, 24.5, size)}"/>`
  }
  if (label) {
    const hint = code in HINTS
    return (hint ? `<g ${ink}>${arrow(15.5, 13.2, HINTS[code], 9)}</g>` : '')
      + `<path fill="${t.marker}" d="${stroke(hint ? 24 : units < 1.5 ? 9.5 : 10.5, 9.2, Math.min(w - (hint ? 36 : 22), units < 1.5 ? 25 : 38), 8.5)}"/>`
      + `<path fill="${t.label}" d="${outline(sans, label, units < 1.5 ? 9 : 10, 31.5, units < 1.5 ? 10.2 : 10.6)}"/>`
  }
  if (SHIFTED[stock]) return `<path fill="${t.legend}" d="${outline(sans, SHIFTED[stock], 10.5, 18, 10.5)}${outline(sans, stock, 10.5, 32, 10.5)}"/>`
  return stock.length === 1
    ? `<path fill="${t.legend}" d="${outline(sans, stock.toUpperCase(), 10.5, 20, 13.5)}"/>`
    : `<path fill="${t.legend}" d="${outline(sans, stock, 10, 18, 10)}"/>`
}

const slug = (code) => `k${/^[a-z]+$/i.test(code) ? code : code.charCodeAt(0)}`

/** Key frames for a set of presses. A key that goes down again before it settles starts over from the top. */
const pulses = (times, down, up, held, fade) => {
  const at = [...times].sort((a, b) => a - b)
  const frames = [`0%,to{${up}}`]
  at.forEach((t, i) => {
    const next = at[i + 1] ?? Infinity
    if (t - 0.012 > (at[i - 1] ?? -1) + held + fade) frames.push(`${pct(t - 0.012)}{${up}}`)
    frames.push(`${pct(t)},${pct(t + held)}{${down}}`)
    if (t + held + fade < next - 0.012) frames.push(`${pct(t + held + fade)}{${up}}`)
  })
  return frames
}

const board = (t, motion) => {
  const glows = [], caps = []
  ROWS.forEach((row, r) => {
    let x = WELL.x
    for (const [code, stock, units, label] of row) {
      const left = x
      x += units * U
      if (!code) continue
      const id = slug(code), y = WELL.y + r * U, w = units * U
      const owner = lines.find((line) => line.key === code)
      if (owner) {
        glows.push(`<g id="${id}-lit" class="lit${owner === lines[0] ? ' first' : ''}" fill="${t.lit}">${[[10, 0.22], [6, 0.35], [2, 1]].map(([by, o]) => `<rect x="${n(left - by)}" y="${y - by}" width="${w + by * 2}" height="${U + by * 2}" rx="${by + 6}" opacity="${o}"/>`).join('')}</g>`)
        if (motion) animate(`${id}-lit`, owner === lines[0]
          ? [`0%,${pct(owner.gone - 0.1)}{opacity:1}`, `${pct(owner.gone + 0.15)},${pct(owner.typed)}{opacity:0}`, `${pct(owner.typed + 0.2)},to{opacity:1}`]
          : [`0%,${pct(owner.typed)}{opacity:0}`, `${pct(owner.typed + 0.2)},${pct(owner.gone - 0.1)}{opacity:1}`, `${pct(owner.gone + 0.15)},to{opacity:0}`])
      }
      if (presses[code]) {
        glows.push(`<rect id="${id}-glow" class="glow" x="${n(left - 1)}" y="${y - 1}" width="${w + 2}" height="${U + 2}" rx="8" fill="${t.flash}"/>`)
        if (motion) {
          animate(`${id}-glow`, pulses(presses[code], 'opacity:1', 'opacity:0', 0.05, 0.42))
          animate(id, pulses(presses[code], 'transform:translateY(2.5px)', 'transform:none', 0.05, 0.07))
        }
      }
      caps.push(`<g transform="translate(${n(left + 1.5)} ${y + 1.5})"><g${presses[code] ? ` id="${id}" class="key"` : ''}><use href="#cap-${units * 100}"/>${legend(t, code, stock, units, label)}</g></g>`)
    }
  })
  return { glows: glows.join('\n'), caps: caps.join('\n') }
}

const title = `A silver Halo65 keyboard typing: ${LINES.map(([text]) => text).join(' ')} The modifier names are blacked out, with new ones written in: ${ROWS.flat().map((k) => k[3]).filter(Boolean).join(', ')}.`.replaceAll('&', '&amp;')

const draw = (t, motion) => {
  const { glows, caps } = board(t, motion)
  const widths = [...new Set(ROWS.flat().filter(([code]) => code).map((k) => k[2]))]
  const { x, y, w, h, r } = CASE
  // The frame reaches up between Fn and the arrows, so the well has a notch there.
  const a = WELL.x - 2, b = WELL.x + 16 * U + 2, c = WELL.y - 2, d = WELL.y + 5 * U + 2, gap = WELL.x + 12.5 * U
  const well = `M${a + 6} ${c}H${b - 6}Q${b} ${c} ${b} ${c + 6}V${d - 6}Q${b} ${d} ${b - 6} ${d}H${gap + U / 2 + 3}Q${gap + U / 2 - 1} ${d} ${gap + U / 2 - 1} ${d - 4}V${d - U + 3}Q${gap + U / 2 - 1} ${d - U - 1} ${gap + U / 2 - 5} ${d - U - 1}H${gap + 5}Q${gap + 1} ${d - U - 1} ${gap + 1} ${d - U + 3}V${d - 4}Q${gap + 1} ${d} ${gap - 3} ${d}H${a + 6}Q${a} ${d} ${a} ${d - 6}V${c + 6}Q${a} ${c} ${a + 6} ${c}Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"><title>${title}</title>
<style>
.later,.glow,.lit{opacity:0}.lit.first{opacity:1}
@media (prefers-reduced-motion:no-preference){
.later{opacity:1}
.first use,.later use,.glow,.lit,.key,#caret{animation-duration:${n(LOOP)}s;animation-iteration-count:infinite;animation-timing-function:linear}
.first use,.later use,#caret{animation-timing-function:step-end}
CSS
}
</style>
<defs>
<linearGradient id="case" x2=".25" y2="1"><stop stop-color="${t.case[0]}"/><stop offset=".45" stop-color="${t.case[1]}"/><stop offset="1" stop-color="${t.case[2]}"/></linearGradient>
<linearGradient id="bevel" x2="0" y2="1"><stop stop-color="${t.bevel}"/><stop offset=".5" stop-color="${t.bevel}" stop-opacity=".25"/><stop offset="1" stop-color="${t.bevelLow}"/></linearGradient>
<linearGradient id="floor" x2="1" y2=".35">${t.floor.map((c, i) => `<stop offset="${i / 4}" stop-color="${c}"/>`).join('')}</linearGradient>
<linearGradient id="face"><stop stop-color="${t.face[0]}"/><stop offset=".5" stop-color="${t.face[1]}"/><stop offset="1" stop-color="${t.face[2]}"/></linearGradient>
<linearGradient id="wall" x2="0" y2="1"><stop stop-color="${t.wall.top}"/><stop offset="1" stop-color="${t.wall.side}"/></linearGradient>
<linearGradient id="front" x2="0" y2="1"><stop stop-color="${t.wall.side}"/><stop offset="1" stop-color="${t.wall.low}"/></linearGradient>
<filter id="soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
${letters}
<clipPath id="well"><path d="${well}"/></clipPath>
${widths.map((units) => cap(t, units)).join('\n')}
</defs>
<g fill="${t.ink}">
${written}
</g>
<rect id="caret" y="${BASE - 35}" width="2.5" height="46" rx="1" fill="${t.caret}" transform="translate(${n(lines[0].stops.at(-1))} 0)"/>
<g filter="url(#soft)">${t.shadow ? `<rect x="${x + 6}" y="${y + 16}" width="${w - 12}" height="${h - 6}" rx="${r}" fill="#20222B" opacity="${t.shadow}"/>` : ''}<rect x="${x}" y="${y + 3}" width="${w}" height="${h}" rx="${r}" fill="${t.halo}" opacity="${t.haloOpacity}"/></g>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#case)" stroke="${t.edge}"/>
<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${r - 2}" fill="none" stroke="url(#bevel)" stroke-width="1.5"/>
<rect x="${x + 28}" y="${y + 18}" width="34" height="5" rx="2.5" fill="${t.lamp}"/>
<path fill="${t.mark}" d="${outline(sans, 'HALO65-HE', x + w - 28 - sans.getAdvanceWidth('HALO65-HE', 10, { letterSpacing: 0.12 }), y + 24, 10, { letterSpacing: 0.12 })}"/>
<path d="${well}" fill="url(#floor)" stroke="${t.edge}"/>
<g clip-path="url(#well)">
${glows}
</g>
${caps}
</svg>
`
}

// The first pass collects the key frames; both themes share them.
for (const [i, [name, theme]] of Object.entries(themes).entries()) {
  const art = draw(theme, i === 0)
  const file = fileURLToPath(new URL(`../assets/board-${name}.svg`, import.meta.url))
  writeFileSync(file, art.replace('CSS', css.join('\n')))
}
console.log(`${n(LOOP)}s loop, ${lines.map((line) => n(line.typed)).join(' ')}`)
