// Draws assets/board-light.svg and assets/board-dark.svg: the Halo65 on my desk, by day and by night.
// npm i --no-save opentype.js@2.0.2 @fontsource/eb-garamond@5 @fontsource/geist-sans@5 && node scripts/board.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'
import { SHIFTED, perform, random, written } from './typing.mjs'

/* What it types. Each line leaves its own key lit while it is read. The first one is also the still frame. */

const LINES = [
  { script: 'hey im kaush', key: 'Space', hold: 0.9, tempo: 2.8 },
  { script: 'im a product desigm⌫ner.', key: 'CapsLock', hold: 0.8 },
  { script: 'ive built vinskal, sot⌫⌫ites for businesses,\nand many tools', key: 'Tab', hold: 1.1 },
  { script: 'right now im working on unreleased\nios projects and other experimebts⌫⌫⌫nts but,', key: 'Enter', hold: 1.3 },
  { script: 'im open to work after⌫⌫⌫⌫⌫once I graduate\nin may (2027)', key: 'ControlLeft', hold: 1.6 },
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

const WORN = {
  w: [28, 22, -22, 1], a: [26, 24, -15, 0.95], s: [28, 25, -19, 0.9], d: [26, 22, -26, 1],
  e: [27, 23, -17, 0.35], r: [26, 24, -24, 0.3], t: [27, 25, -14, 0.2], i: [26, 23, -25, 0.25], o: [28, 24, -19, 0.3], n: [26, 23, -16, 0.3], l: [27, 24, -23, 0.2], h: [27, 25, -18, 0.2],
  Space: [68, 21, -4, 0.8],
}

const U = 49
const W = 860, H = 478
const CASE = { x: 19, y: 144, w: 822, h: 308, r: 24 }
const RESTART = { x: 823, y: 89, r: 18 }
const WELL = { x: CASE.x + 19, y: CASE.y + 41 }

// https://github.com/Kaush10/kaush10.github.io/blob/4f0ffd0/src/components/horizon/horizon-optics.ts
const DRIFT = ['#dd5a33', '#e66c35', '#ee7b3c', '#f48942', '#fb9a49', '#fdbc78', '#fce8c7', '#fdbc78', '#fb9a49', '#f48942', '#ee7b3c', '#e66c35']
const BONE = '#eeeeea', MIDNIGHT = '#090810'
const DRIFTS = 10.8
const shade = (k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(BONE.slice(i, i + 2), 16) * (1 - k) + parseInt(MIDNIGHT.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

const themes = {
  light: {
    ink: '#141413', caret: '#e66c35',
    case: [shade(0), shade(0.07), shade(0.17)], edge: shade(0.32), bevel: '#fff', bevelLow: shade(0.36), mark: '#7f7e79',
    floor: '#4a3f3a', catch: '#fff', catchOpacity: 0.35, sheen: 0.95, dusk: 0.06, shadow: 0.2,
    wall: { top: shade(0), side: shade(0.12), low: shade(0.24) }, face: [shade(0.01), '#fbfaf7', shade(0)], rim: '#fff',
    legend: '#33302c', marker: '#141413', label: '#141413',
    lamp: '#e66c35', ring: { track: '#fb9a49', trail: '#dd5a33', amber: '#f48942', tip: '#fb9a49', full: '#f48942', dim: 0.32 },
  },
  dark: {
    ink: '#f4f3ef', caret: '#fb9a49',
    case: [shade(0.76), shade(0.85), shade(0.93)], edge: MIDNIGHT, bevel: '#8e8d89', bevelLow: MIDNIGHT, mark: '#8e8d89',
    floor: '#140c09', catch: '#fff', catchOpacity: 0.12, sheen: 0.42, dusk: 0.05, shadow: 0,
    wall: { top: shade(0.3), side: shade(0.46), low: shade(0.58) }, face: [shade(0.18), shade(0.08), shade(0.17)], rim: shade(0.02),
    legend: '#33302c', marker: MIDNIGHT, label: MIDNIGHT,
    lamp: '#fb9a49', ring: { track: '#dd5a33', trail: '#ee7b3c', amber: '#fdbc78', tip: '#fce8c7', full: '#fdbc78', dim: 0.38 },
  },
}

/* Type. Everything is outlined, so nothing depends on a font at the other end. */

const require = createRequire(import.meta.url)
const font = (file) => opentype.parse(new Uint8Array(readFileSync(require.resolve(`@fontsource/${file}.woff`))).buffer)
const serif = font('eb-garamond/files/eb-garamond-latin-400-normal')
const sans = font('geist-sans/files/geist-sans-latin-500-normal')
const n = (v, places = 2) => +v.toFixed(places)
const outline = (face, string, x, y, size, options) => {
  const round = (v) => n(v, size > 20 ? 1 : 2)
  let at = [0, 0]
  return face.getPath(string, x, y, size, options).commands.map(({ type, ...p }) => {
    if (type === 'Z') return 'z'
    const points = [[p.x1, p.y1], [p.x2, p.y2], [p.x, p.y]].filter(([a]) => a !== undefined).map((point) => point.map(round))
    const from = type === 'M' ? [0, 0] : at
    const moves = points.flatMap(([a, b]) => [round(a - from[0]), round(b - from[1])])
    at = points.at(-1)
    if (type === 'L' && !moves.some(Boolean)) return ''
    return (type === 'M' ? type : type.toLowerCase()) + moves.join(' ').replace(/(^|[ -])0\./g, '$1.').replaceAll(' -', '-')
  }).join('')
}

/* The clock. One loop, shared by every letter and key, so a letter lands on the frame its key goes down. */

const { loop: LOOP, strokes, cells, carets, beats } = perform(LINES)
const presses = Object.groupBy(strokes, ({ key }) => key)
const pct = (t) => `${n((t / LOOP) * 100)}%`

const css = []
const animate = (id, frames, targets = `#${id}`) => {
  css.push(`@keyframes ${id}{${frames.join('')}}`)
  css.push(`${targets}{animation-name:${id}}`)
}

/* The line above the board. */

const SIZE = 50, LEAD = 48, BASE = 62 + LEAD, LEFT = CASE.x + 3
const place = (text) => {
  const rows = text.split('\n')
  return { x: n(LEFT + serif.getAdvanceWidth(rows.at(-1), SIZE), 1), y: (rows.length - 1) * LEAD }
}
const text = [false, true].map((later) => `<g class="${later ? 'later' : 'first'}">${cells.map(({ c, text, at, gone }, i) => {
  if (/\s/.test(c) || later !== at > beats[0].gone) return ''
  const { x, y } = place(text)
  animate(`t${i}`, [`0%,${pct(gone)}{opacity:0}`, `${pct(at)}{opacity:1}`])
  return `<use id="t${i}" href="#g${c.codePointAt(0)}" x="${n(x - serif.getAdvanceWidth(c, SIZE), 1)}"${y ? ` y="${y}"` : ''}/>`
}).join('')}</g>`).join('\n')
const letters = [...new Set(cells.map(({ c }) => c))].filter((c) => !/\s/.test(c))
  .map((c) => `<path id="g${c.codePointAt(0)}" d="${outline(serif, c, 0, BASE, SIZE)}"/>`).join('')
animate('caret', carets.map(({ at, text }) => `${pct(at)}{transform:translateX(${n(place(text).x + 2)}px)}`))
const turns = carets.map(({ at, text }) => ({ at, y: -place(text).y })).filter(({ y }, i, all) => i && y !== all[i - 1].y)
animate('page', ['0%,to{transform:none}', ...turns.map(({ at, y }) => `${pct(at)}{transform:translateY(${-LEAD - y}px)}${pct(at + 0.08)}{transform:translateY(${y}px)}`)])

const RING = { x: CASE.x - 1.5, y: CASE.y - 1.5, w: CASE.w + 3, h: CASE.h + 3, r: CASE.r + 1.5 }
const TOP = RING.x + RING.w / 2
const LAP = Math.ceil(2 * (RING.w + RING.h) - (8 - 2 * Math.PI) * RING.r)
const ringed = `M${TOP} ${RING.y}h${RING.w / 2 - RING.r}a${RING.r} ${RING.r} 0 0 1 ${RING.r} ${RING.r}v${RING.h - 2 * RING.r}a${RING.r} ${RING.r} 0 0 1 ${-RING.r} ${RING.r}h${2 * RING.r - RING.w}a${RING.r} ${RING.r} 0 0 1 ${-RING.r} ${-RING.r}v${2 * RING.r - RING.h}a${RING.r} ${RING.r} 0 0 1 ${RING.r} ${-RING.r}z`
const marks = beats.flatMap(({ typed }, i) => [cells.find(({ at }) => at > (beats[i - 1]?.gone ?? 0)).at, typed])
const [SET_OUT, HOME, LEAVE] = [marks[0], marks.at(-1), beats.at(-1).gone]
const covered = (at) => (at > SET_OUT ? 0.6 * cells.filter((cell) => cell.at <= at).length / cells.length + 0.4 * (at - SET_OUT) / (HOME - SET_OUT) : 0)
const paces = marks.slice(1).map((at, i) => (covered(at) - covered(marks[i])) / (at - marks[i]))
const speeds = marks.map((_, i) => (paces[i - 1] && paces[i] ? 2 / (1 / paces[i - 1] + 1 / paces[i]) : 0))
animate('lap', [`0%,to{stroke-dashoffset:${LAP}}`, ...marks.map((at, i) => {
  const ease = paces[i] ? `;animation-timing-function:cubic-bezier(.333,${n(speeds[i] / paces[i] / 3, 3)},.667,${n(1 - speeds[i + 1] / paces[i] / 3, 3)})` : ''
  return `${pct(at)}{stroke-dashoffset:${n(LAP * (1 - covered(at)), 1)}${ease}}`
}), `${pct(LEAVE + 0.7)}{stroke-dashoffset:0}`], '.lap')
animate('full', [`0%,${pct(HOME - 0.5)},to{opacity:0}`, `${pct(HOME)},${pct(LEAVE + 0.7)}{opacity:1}`], '.full')
animate('run', [`0%,${pct(LEAVE)}{opacity:1}`, `${pct(LEAVE + 0.7)},to{opacity:0}`], '.run')

/* The caps. One drawing per width, reused for every key of that width. */

const cap = (t, units) => {
  const w = units * U - 3, h = U - 3
  const [l, r, top, low] = [6, w - 6, 4, h - 9]
  return `<g id="cap-${units * 100}"><clipPath id="clip-${units * 100}"><rect width="${w}" height="${h}" rx="5.5"/></clipPath>
<g clip-path="url(#clip-${units * 100})"><rect width="${w}" height="${h}" fill="url(#wall)"/><path fill="${t.wall.top}" d="M0 0H${w}L${r - 3} ${top + 3}H${l + 3}Z"/><path fill="url(#front)" d="M0 ${h}H${w}L${r - 2} ${low - 2}H${l + 2}Z"/><rect x=".75" y=".75" width="${w - 1.5}" height="${h - 1.5}" rx="5" fill="none" stroke="${t.catch}" stroke-width="1.5" stroke-opacity="${t.catchOpacity}"/></g>
<rect x="${l}" y="${top}" width="${r - l}" height="${low - top}" rx="5" fill="url(#face)"/><path d="M${l + 5} ${top + 0.5}H${r - 5}" stroke="${t.rim}" stroke-linecap="round"/></g><path id="skirt-${units * 100}" fill-rule="evenodd" d="M5.5 1.5H${w - 5.5}Q${w - 1.5} 1.5 ${w - 1.5} 5.5V${h - 5.5}Q${w - 1.5} ${h - 1.5} ${w - 5.5} ${h - 1.5}H5.5Q1.5 ${h - 1.5} 1.5 ${h - 5.5}V5.5Q1.5 1.5 5.5 1.5ZM${l + 5} ${top}Q${l} ${top} ${l} ${top + 5}V${low - 5}Q${l} ${low} ${l + 5} ${low}H${r - 5}Q${r} ${low} ${r} ${low - 5}V${top + 5}Q${r} ${top} ${r - 5} ${top}Z"/>`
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

const restart = (t) => {
  const { x, y, r } = RESTART, arc = 7.5
  const [from, to] = [200, 128].map((deg) => [n(x + arc * Math.cos((deg * Math.PI) / 180)), n(y - arc * Math.sin((deg * Math.PI) / 180))])
  return `<g id="restart" fill="none" stroke="${t.ink}" stroke-linecap="round" stroke-linejoin="round"><circle cx="${x}" cy="${y}" r="${r - 0.5}" stroke-opacity=".28"/><path stroke-width="1.75" stroke-opacity=".78" d="M${from.join(' ')}A${arc} ${arc} 0 1 0 ${to.join(' ')}M${to[0]} ${n(to[1] - 4.4)}V${to[1]}h4.4"/></g>`
}

const slug = (code) => `k${/^[a-z]+$/i.test(code) ? code : code.charCodeAt(0)}`

/** Key frames for a set of presses. A key that goes down again before it settles starts over from the top. */
const pulses = (list, style, fade, rise = 0.025) => {
  const levels = { 0: ['0%', 'to'], 1: [] }
  list.forEach(({ at, up }, i) => {
    const next = (list[i + 1]?.at ?? Infinity) - rise
    const lift = Math.min(up, next - 0.035)
    const rest = Math.min(lift + fade, next)
    if (!i || at - rise > list[i - 1].up + fade) levels[0].push(pct(at - rise))
    levels[1].push(pct(at), pct(lift))
    ;(levels[n(1 - (rest - lift) / fade)] ??= []).push(pct(rest))
  })
  return Object.entries(levels).map(([level, at]) => `${at}{${style(+level)}}`)
}

const board = (t, motion) => {
  const pools = DRIFT.map(() => []), glows = [], caps = []
  ROWS.forEach((row, r) => {
    let x = WELL.x
    for (const [code, stock, units, label] of row) {
      const left = x
      x += units * U
      if (!code) continue
      const id = slug(code), y = WELL.y + r * U, size = units * 100
      const leds = Array.from({ length: Math.round(units) }, (_, i) => left + (units * U * (i + 0.5)) / Math.round(units))
      const phase = (at) => (DRIFT.length * 4 - Math.round((at - WELL.x) / U + r * 1.4)) % DRIFT.length
      const swell = leds.map((at) => `<use href="#swell" x="${n(at)}" y="${y + U / 2}"/>`).join('')
      const bounce = `href="#skirt-${size}" fill="url(#b${phase(left + (units * U) / 2)})"`, bounces = [`<use ${bounce}/>`]
      const light = (name, kind, frames) => {
        glows.push(`<g id="${name}" class="${kind}">${swell}</g>`)
        bounces.push(`<use id="${name}-cap" class="${kind}" ${bounce}/>`)
        if (motion) animate(name, frames, `#${name},#${name}-cap`)
      }
      for (const at of leds) pools[phase(at)].push(`<use href="#pool" x="${n(at)}" y="${y + U / 2}"/>`)
      const line = LINES.findIndex((line) => line.key === code)
      if (line >= 0) {
        const { typed, gone } = beats[line]
        light(`${id}-lit`, line ? 'lit' : 'lit first', [`0%,${pct(typed)}{opacity:0}`, `${pct(typed + 0.3)},${pct(gone)}{opacity:1}`, `${pct(gone + 0.3)},to{opacity:0}`])
      }
      if (presses[code]) {
        light(`${id}-glow`, 'glow', pulses(presses[code], (down) => `opacity:${down}`, 0.3))
        if (motion) animate(id, pulses(presses[code], (down) => `transform:${down ? `translateY(${n(down * 2.5)}px)` : 'none'}`, 0.045))
      }
      const [across, down, turn, worn] = WORN[code] ?? []
      const polish = worn ? `<use href="#glint${code === 'Space' ? '-thumb' : ''}" transform="translate(${across} ${down}) rotate(${turn})" opacity="${worn}"/>` : ''
      caps.push(`<g transform="translate(${n(left + 1.5)} ${y + 1.5})"><g${presses[code] ? ` id="${id}" class="key"` : ''}><use href="#cap-${size}"/>${polish}${bounces.join('')}${legend(t, code, stock, units, label)}</g></g>`)
    }
  })
  return { pools: pools.map((uses, i) => `<g fill="url(#p${i})">${uses.join('')}</g>`).join('\n'), glows: glows.join('\n'), caps: caps.join('\n') }
}

const title = `A silver Halo65 keyboard typing: ${LINES.map(({ script }) => written(script).replace('\n', ' ')).join(' / ')}. The modifier names are blacked out, with new ones written in: ${ROWS.flat().map((k) => k[3]).filter(Boolean).join(', ')}.`.replaceAll('&', '&amp;')

const stops = (list) => list.map(([at, solid, color]) => `<stop offset="${at}"${color ? ` stop-color="${color}"` : ''}${solid < 1 ? ` stop-opacity="${solid}"` : ''}/>`).join('')
const SPILL = [[0.58, 1], [0.72, 0.62], [0.86, 0.15], [1, 0]]

const draw = (t, motion) => {
  const { pools, glows, caps } = board(t, motion)
  const widths = [...new Set(ROWS.flat().filter(([code]) => code).map((k) => k[2]))]
  const { x, y, w, h, r } = CASE
  const tail = (paint, count, longest, solid) => `<g stroke="url(#${paint})" stroke-opacity="${n(solid)}">${Array.from({ length: count }, (_, i) => {
    const k = (i + 1) / count, start = n(LAP - 8 - (longest - 8) * k ** 1.7, 0)
    return `<use href="#ring" stroke-dasharray="0 ${start} ${n(LAP - 7 * k, 0) - start} 9999"/>`
  }).join('')}</g>`
  const trail = (id, amber, tip) => `<g id="${id}"><use href="#ring" stroke="url(#trail-ink)" stroke-dasharray="${LAP - 7} 9999"/>${tail('amber-ink', amber, 340, 1.5 / amber)}${tail('tip-ink', tip, 110, 1.8 / tip)}</g>`
  const ring = (wide, id) => `<g fill="none" stroke-width="${wide}"><use href="#ring" stroke="${t.ring.track}" opacity="${t.ring.dim}"/><g class="run"><use href="#${id}" class="lap"/><use href="#ring" class="full" stroke="${t.ring.full}"/></g></g>`
  // The frame reaches up between Fn and the arrows, so the well has a notch there.
  const a = WELL.x - 2, b = WELL.x + 16 * U + 2, c = WELL.y - 2, d = WELL.y + 5 * U + 2, gap = WELL.x + 12.5 * U
  const well = `M${a + 6} ${c}H${b - 6}Q${b} ${c} ${b} ${c + 6}V${d - 6}Q${b} ${d} ${b - 6} ${d}H${gap + U / 2 + 3}Q${gap + U / 2 - 1} ${d} ${gap + U / 2 - 1} ${d - 4}V${d - U + 3}Q${gap + U / 2 - 1} ${d - U - 1} ${gap + U / 2 - 5} ${d - U - 1}H${gap + 5}Q${gap + 1} ${d - U - 1} ${gap + 1} ${d - U + 3}V${d - 4}Q${gap + 1} ${d} ${gap - 3} ${d}H${a + 6}Q${a} ${d} ${a} ${d - 6}V${c + 6}Q${a} ${c} ${a + 6} ${c}Z`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"><title>${title}</title>
<style>
stop:not([stop-color]){stop-color:currentColor}[href^="#skirt"]{fill-opacity:.26}
.later,.glow,.lit{opacity:0}.lit.first{opacity:1}g.glow,g.lit{mix-blend-mode:soft-light}
@media (prefers-reduced-motion:reduce){#restart{display:none}}
${DRIFT.map((color, i) => `.p${i}{color:${color};animation-delay:${n(-i * DRIFTS / DRIFT.length)}s}`).join('')}
@media (prefers-reduced-motion:no-preference){
.later{opacity:1}
.first use,.later use,.glow,.lit,.key,.lap,.full,.run,#caret,#page{animation-duration:${n(LOOP)}s;animation-iteration-count:infinite;animation-timing-function:ease-out}
.first use,.later use,#caret{animation-timing-function:step-end}
.led{animation-duration:${DRIFTS}s;animation-iteration-count:infinite;animation-timing-function:linear}
.run,.full{animation-timing-function:ease-in-out}
CSS
}
</style>
<defs>
<linearGradient id="case" x2=".25" y2="1"><stop stop-color="${t.case[0]}"/><stop offset=".45" stop-color="${t.case[1]}"/><stop offset="1" stop-color="${t.case[2]}"/></linearGradient>
<linearGradient id="bevel" x2="0" y2="1"><stop stop-color="${t.bevel}"/><stop offset=".5" stop-color="${t.bevel}" stop-opacity=".25"/><stop offset="1" stop-color="${t.bevelLow}"/></linearGradient>
${DRIFT.map((_, i) => `<radialGradient id="p${i}" class="led p${i}">${stops(SPILL)}</radialGradient><radialGradient id="b${i}" href="#p${i}" cy=".9" r=".62"/>`).join('\n')}
${[['sheen', '#fff', t.sheen], ['dusk', MIDNIGHT, t.dusk]].map(([id, color, k]) => `<radialGradient id="${id}" fx=".28" fy=".44">${stops([[0, k, color], [0.3, k * 0.7, color], [0.62, k * 0.25, color], [1, 0, color]])}</radialGradient>`).join('')}
${[['glint', 14, 7], ['glint-thumb', 40, 6.5]].map(([id, rx, ry]) => `<g id="${id}"><ellipse cx="2" cy="5" rx="${rx}" ry="${ry + 2}" fill="url(#dusk)"/><ellipse rx="${rx}" ry="${ry}" fill="url(#sheen)"/></g>`).join('')}
${['trail', 'amber', 'tip'].map((part) => `<radialGradient id="${part}-ink" color="${t.ring[part]}" gradientUnits="userSpaceOnUse" cx="${TOP}" cy="${RING.y}" r="48">${stops([[0, 0], [0.5, 0.5], [1, 1]])}</radialGradient>`).join('')}
<path id="ring" d="${ringed}"/>${trail('trail', 9, 8)}${trail('haze', 3, 4)}
<rect id="pool" x="-38" y="-38" width="76" height="76"/><radialGradient id="more" color="#ffb8b3">${stops(SPILL)}</radialGradient><rect id="swell" x="-50" y="-50" width="100" height="100" fill="url(#more)"/>
<linearGradient id="face"><stop stop-color="${t.face[0]}"/><stop offset=".5" stop-color="${t.face[1]}"/><stop offset="1" stop-color="${t.face[2]}"/></linearGradient>
<linearGradient id="wall" x2="0" y2="1"><stop stop-color="${t.wall.top}"/><stop offset="1" stop-color="${t.wall.side}"/></linearGradient>
<linearGradient id="front" x2="0" y2="1"><stop stop-color="${t.wall.side}"/><stop offset="1" stop-color="${t.wall.low}"/></linearGradient>
<filter id="soft" x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
${letters}
<clipPath id="well"><path d="${well}"/></clipPath>
${widths.map((units) => cap(t, units)).join('\n')}
</defs>
<g id="page" fill="${t.ink}">
${text}
</g>
<rect id="caret" y="${BASE - 35}" width="2.5" height="46" rx="1" fill="${t.caret}" transform="translate(${place(written(LINES[0].script)).x + 2} 0)"/>
<g filter="url(#soft)">${t.shadow ? `<rect x="${x + 6}" y="${y + 16}" width="${w - 12}" height="${h - 6}" rx="${r}" fill="${MIDNIGHT}" opacity="${t.shadow}"/>` : ''}<g opacity=".8">${ring(7, 'haze')}</g></g>
${ring(1.75, 'trail')}
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#case)" stroke="${t.edge}"/>
<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="${r - 2}" fill="none" stroke="url(#bevel)" stroke-width="1.5"/>
<rect x="${x + 28}" y="${y + 18}" width="34" height="5" rx="2.5" fill="${t.lamp}"/>
<path fill="${t.mark}" d="${outline(sans, 'HALO65-HE', x + w - 28 - sans.getAdvanceWidth('HALO65-HE', 10, { letterSpacing: 0.12 }), y + 24, 10, { letterSpacing: 0.12 })}"/>
${restart(t)}
<path d="${well}" fill="${t.floor}" stroke="${t.edge}"/>
<g clip-path="url(#well)"><rect width="${W}" height="${H}" fill="${t.floor}"/>
${pools}
${glows}
</g>
${caps}
</svg>
`
}

animate('drift', [...DRIFT, DRIFT[0]].map((color, i) => `${n((i / DRIFT.length) * 100)}%{color:${color}}`), '.led')

// The first pass collects the key frames; both themes share them.
for (const [i, [name, theme]] of Object.entries(themes).entries()) {
  const art = draw(theme, i === 0)
  const file = fileURLToPath(new URL(`../assets/board-${name}.svg`, import.meta.url))
  writeFileSync(file, art.replace('CSS', css.join('\n')).replaceAll('"0.', '".'))
}
console.log(`${n(LOOP)}s loop, ${beats.map((beat) => n(beat.typed)).join(' ')}`)
