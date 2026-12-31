import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SHIFTED, perform } from './typing.mjs'

const LINES = [
  'hey im kaush',
  'im a product designer.',
  'ive built vinskal, sites for businesses,\nand many tools',
  'right now im working on unreleased\nios projects and other experiments but,',
  'im open to work once I graduate\nin may (2027)',
]

const read = (theme) => {
  const svg = readFileSync(new URL(`../assets/board-${theme}.svg`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  const tracks = Object.fromEntries([...svg.matchAll(/@keyframes ([\w-]+)\{((?:[^{}]+\{[^{}]*\})+)\}/g)].map(([, name, body]) => [
    name,
    [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .flatMap(([, at, value]) => at.split(',').map((p) => ({ at: p === 'to' ? 100 : parseFloat(p), value })))
      .sort((a, b) => a.at - b.at),
  ]))
  const letters = [...svg.matchAll(/<use id="(t\d+)" href="#g(\d+)" x="([\d.]+)"(?: y="(\d+)")?\/>/g)]
    .map(([, id, code, x, y = 0]) => ({ track: tracks[id], c: String.fromCodePoint(code), x: +x, y: +y }))
  const strokes = Object.entries(tracks).filter(([name]) => /^k\w+$/.test(name)).flatMap(([name, track]) => {
    const down = track.filter(({ value }) => value === 'transform:translateY(2.5px)')
    const key = /^k\d+$/.test(name) ? String.fromCodePoint(name.slice(1)) : name.slice(1)
    return down.flatMap(({ at }, i) => (i % 2 ? [] : [{ key, at, up: down[i + 1].at }]))
  }).sort((a, b) => a.at - b.at)
  for (const name of Object.keys(tracks)) {
    const target = { drift: '.led', lap: '.lap', full: '.full', run: '.run' }[name] ?? (/-(glow|lit)$/.test(name) ? `#${name},#${name}-cap` : `#${name}`)
    assert.ok(svg.includes(`\n${target}{animation-name:${name}}\n`), `${name} runs on ${target}`)
  }
  return { svg, tracks, letters, strokes, loop: parseFloat(svg.match(/animation-duration:([\d.]+)s/)[1]) }
}

const value = (track, at) => track.findLast((frame) => frame.at <= at).value
const seen = ({ letters }, at) => letters.filter(({ track }) => value(track, at) === 'opacity:1')
  .sort((a, b) => a.y - b.y || a.x - b.x).map(({ c }) => c).join('')
const offset = (track, at) => Number(value(track, at).match(/-?[\d.]+(?=px)/)?.[0] ?? 0)
const dashed = ({ value }) => Number(value.match(/stroke-dashoffset:([\d.]+)/)[1])
const bare = (text) => text.replace(/\s/g, '')

const replay = (board) => {
  const { strokes, tracks } = board
  const shift = strokes.filter(({ key }) => key === 'ShiftLeft')
  const typed = [], beats = [], explained = new Set()
  const start = Math.min(...tracks.caret.map(({ at }) => offset(tracks.caret, at)))
  let text = ''
  for (const [i, { key, at, up }] of strokes.entries()) {
    if (key === 'ShiftLeft') continue
    const next = strokes[i + 1]?.at ?? 100
    const from = offset(tracks.caret, at - 0.005)
    const edits = key === 'Backspace' ? tracks.caret.filter((frame) => frame.at >= at && frame.at <= up && frame.at < next).map((frame) => frame.at) : [at]
    assert.equal(edits[0], at, `${key} moves the caret as it goes down`)
    for (const edit of edits) {
      assert.equal(seen(board, edit - 0.005), bare(text), `before ${key} at ${edit}%`)
      if (key === 'Backspace') {
        if (typed.at(-1)?.key !== 'Backspace') beats.push({ text, at, last: typed.at(-1) })
        text = text.slice(0, -1)
      } else {
        const held = shift.some((s) => s.at < at && s.up > at)
        text += { Space: ' ', Enter: '\n' }[key] ?? (held ? SHIFTED[key] ?? key.toUpperCase() : key)
      }
      assert.equal(seen(board, edit), bare(text), `after ${key} at ${edit}%`)
      assert.doesNotMatch(text, /['’]/)
      explained.add(edit)
      typed.push({ key, at: edit, text })
    }
    if (key === 'Space') assert.ok(offset(tracks.caret, at) > from + 5, 'Space moves the caret on')
    if (key === 'Enter') assert.equal(offset(tracks.caret, at), start, 'Enter takes the caret back to the margin')
  }
  return { typed, beats, explained, text }
}

const boards = { light: read('light'), dark: read('dark') }

for (const [theme, board] of Object.entries(boards)) {
  test(`${theme}: every change on screen is a key going down, or Backspace held`, () => {
    const { explained, text } = replay(board)
    assert.equal(text, '')
    const changes = [...board.tracks.caret, ...board.letters.flatMap(({ track }) => track)].map(({ at }) => at).filter((at) => at > 0 && at < 100)
    assert.deepEqual(changes.filter((at) => !explained.has(at)), [])
  })

  test(`${theme}: a key and its glow go down together`, () => {
    for (const [name, track] of Object.entries(board.tracks).filter(([name]) => name.endsWith('-glow'))) {
      const at = (frames, value) => frames.filter((frame) => frame.value === value).map((frame) => frame.at)
      assert.deepEqual(at(track, 'opacity:1'), at(board.tracks[name.slice(0, -5)], 'transform:translateY(2.5px)'))
    }
  })

  test(`${theme}: a press turns up the light already under its key, and leaves the cap alone`, () => {
    const places = (uses) => [...uses.matchAll(/ x="([\d.]+)" y="([\d.]+)"/g)].map(([, x, y]) => `${x} ${y}`)
    const pools = [...board.svg.matchAll(/<g fill="url\(#p\d+\)">(.*)<\/g>/g)].flatMap(([, uses]) => places(uses))
    const caps = [...board.svg.matchAll(/<use href="#cap-\d+"\/>(.*)<\/g><\/g>/g)].map(([, over]) => over)
    assert.match(board.svg, /g\.glow,g\.lit\{mix-blend-mode:soft-light\}/)
    assert.equal(caps.length, 67)
    const glows = [...board.svg.matchAll(/<g id="(k\w+-(?:glow|lit))" class="[\w ]+">(.*)<\/g>/g)]
    assert.equal(glows.length, Object.keys(board.tracks).filter((name) => /-(glow|lit)$/.test(name)).length)
    for (const [, name, uses] of glows) {
      assert.doesNotMatch(uses, /fill|color/, name)
      assert.ok(places(uses).length && places(uses).every((led) => pools.includes(led)), name)
      assert.equal(caps.filter((over) => over.includes(`id="${name}-cap"`)).length, 1, name)
    }
    for (const over of caps) {
      const lights = [...over.matchAll(/<use (?:id="[^"]+" class="[^"]+" )?(href="#skirt-\d+" fill="url\(#b\d+\)")\/>/g)]
      assert.equal(new Set(lights.map(([, bounce]) => bounce)).size, 1)
      assert.equal(over.match(/class="(?:glow|lit)/g)?.length ?? 0, lights.length - 1)
    }
    for (const [name, track] of Object.entries(board.tracks).filter(([name]) => name.endsWith('-glow'))) {
      const last = track.findLast(({ value }) => value === 'opacity:1').at
      const settled = track.find(({ at, value }) => at > last && value === 'opacity:0').at
      assert.ok(((settled - last) / 100) * board.loop <= 0.35, name)
    }
  })

  test(`${theme}: the loop ends as it starts`, () => {
    for (const [name, track] of Object.entries(board.tracks)) {
      assert.ok(track.every(({ at }) => at >= 0 && at <= 100), name)
      assert.equal(track[0].at, 0, name)
      if (name !== 'run') assert.equal(track.at(-1).value, track[0].value, name)
    }
  })

  test(`${theme}: the lights keep their own time, and hold still for reduced motion`, () => {
    const [still, moving] = board.svg.match(/<style>[^]*<\/style>/)[0].split('@media (prefers-reduced-motion:no-preference){')
    assert.doesNotMatch(still, /animation-name/)
    assert.match(still, /\.later,[^{]*\{opacity:0\}/)
    const greeting = board.svg.match(/<g class="first">(.*)<\/g>/)[1]
    assert.equal([...greeting.matchAll(/href="#g(\d+)"/g)].map(([, code]) => String.fromCodePoint(code)).join(''), bare(LINES[0]))
    const end = board.tracks.caret.findLast(({ at }) => at <= board.tracks['kSpace-lit'].find(({ value }) => value === 'opacity:1').at)
    assert.equal(Number(board.svg.match(/<rect id="caret"[^>]*translate\(([\d.]+) 0\)/)[1]), offset([end], end.at))
    const clocks = ['#page', '\\.led'].map((target) => Number(moving.match(new RegExp(`${target}\\{animation-duration:([\\d.]+)s`))?.[1]))
    assert.ok(clocks.every((seconds) => seconds > 0), clocks.join())
    assert.equal(new Set(clocks).size, 2)
    assert.ok(new Set(board.tracks.drift.map(({ value }) => value)).size > 5)
  })

  test(`${theme}: the ring runs clockwise around the case, soft at both ends`, () => {
    const [, x, y, ...turns] = board.svg.match(/<path id="ring" d="M([\d.]+) ([\d.]+)h([\d.]+)a([\d.]+) [\d.]+ 0 0 1 [\d.]+ [\d.]+v([\d.]+)a.*?h-([\d.]+)a.*?v-([\d.]+)a.*?z"\/>/).map(Number)
    const [half, radius, side, base, back] = turns
    assert.deepEqual([x, y, 2 * (half + radius), side + 2 * radius, base, back], [430, 142.5, 825, 311, 2 * half, side])
    const round = 2 * (base + side) + 2 * Math.PI * radius
    const empty = dashed(board.tracks.lap[0])
    assert.ok(empty >= round && empty < round + 1)
    const [crisp, haze] = ['trail', 'haze'].map((id) => {
      const trail = board.svg.match(new RegExp(`<g id="${id}">(.*?)</g></g>`))[1]
      const parts = [...trail.matchAll(/stroke-dasharray="(?:0 (\d+) )?(\d+) 9999"/g)].map(([, from = 0, long]) => [+from, +from + +long])
      assert.equal(parts[0][0], 0, `${id} stays lit back to the start`)
      assert.ok(parts.every(([from, to]) => from < to && to <= empty), id)
      assert.doesNotMatch(trail, /linecap/)
      return [0, 1].map((end) => new Set(parts.map((part) => part[end])).size)
    })
    assert.ok(crisp[0] > 12 && crisp[1] > 5, 'the line thins out behind and is feathered in front')
    assert.ok(haze[0] > 5 && haze[0] < crisp[0], 'the blurred glow needs fewer steps')
    for (const part of ['trail', 'amber', 'tip']) assert.match(board.svg, new RegExp(`id="${part}-ink"[^>]*cx="430" cy="142.5"[^>]*><stop offset="0" stop-opacity="0"/>`))
    const track = [...board.svg.matchAll(/<use href="#ring" stroke="#\w+" opacity="([\d.]+)"\/><g class="run"><use href="#(\w+)" class="lap"\/><use href="#ring" class="full" stroke="#\w+"\/><\/g>/g)]
    assert.deepEqual(track.map(([, , id]) => id), ['haze', 'trail'])
    assert.ok(track.every(([, dim]) => dim > 0.2 && dim < 0.5))
  })

  test(`${theme}: the ring follows the writing, dwells, and leaves without a trace`, () => {
    const { typed } = replay(board)
    const { lap, full, run } = board.tracks
    const last = typed.findIndex(({ text }) => text === LINES.at(-1))
    const [first, home, erase] = [typed[0].at, typed[last].at, typed[last + 1].at]
    const running = lap.filter(({ at }) => at >= first && at <= home).map((frame) => ({ at: frame.at, left: dashed(frame) }))
    assert.equal(running[0].at, first)
    assert.equal(running[0].left, dashed(lap[0]))
    assert.deepEqual(running.at(-1), { at: home, left: 0 })
    const speeds = running.slice(1).map(({ at, left }, i) => (running[i].left - left) / (at - running[i].at))
    assert.ok(speeds.every((speed) => speed > 0), 'never stalls or turns back')
    const [writing, resting] = [0, 1].map((odd) => speeds.filter((_, i) => i % 2 === odd))
    assert.ok(Math.min(...writing) > Math.max(...resting), 'moves faster while he types')
    const [lit, dark] = ['opacity:1', 'opacity:0'].map((level) => (track) => track.filter((frame) => frame.value === level).map(({ at }) => at))
    assert.equal(lit(full)[0], home)
    assert.ok(home - dark(full)[1] < 3)
    assert.equal(lit(run).at(-1), erase)
    const [out, end] = dark(run)
    assert.equal(end, 100)
    assert.ok(out > erase + 2 && lit(full).at(-1) >= out && lap.at(-2).at >= out && dashed(lap.at(-2)) === 0, 'rewinds only in the dark')
    assert.deepEqual([run[0].value, full[0].value], ['opacity:1', 'opacity:0'])
  })

  test(`${theme}: the restart arrow turns counterclockwise in clear air, and goes when motion does`, () => {
    const mark = board.svg.match(/<g id="restart"[^>]*>(.*?)<\/g>/)[1]
    assert.match(mark, /<circle cx="823" cy="89" r="17.5"/)
    const [, x0, y0, sweep, x1, y1] = mark.match(/M([\d.]+) ([\d.]+)A7.5 7.5 0 1 (\d) ([\d.]+) ([\d.]+)M/).map(Number)
    assert.equal(sweep, 0)
    for (const [x, y] of [[x0, y0], [x1, y1]]) assert.ok(Math.abs(Math.hypot(x - 823, y - 89) - 7.5) < 0.02)
    assert.ok(x0 < 823 && y0 > 89 && x1 < 823 && y1 < 89)
    const caret = Number(board.svg.match(/<rect id="caret"[^>]*width="([\d.]+)"/)[1])
    assert.ok(Math.max(...board.tracks.caret.map(({ at }) => offset(board.tracks.caret, at))) + caret <= 823 - 24 - 10)
    assert.match(board.svg, /@media \(prefers-reduced-motion:reduce\)\{#restart\{display:none\}\}/)
    assert.equal(board.svg.match(/#restart/g).length, 1)
    assert.match(board.svg, /^<svg [^>]*width="860" height="478" viewBox="0 0 860 478"/)
  })

  test(`${theme}: one small file with nothing to fetch or run`, () => {
    assert.doesNotMatch(board.svg, /<script|<image|<foreignObject|@import|@font-face|(?:href="|url\()(?!#)/)
    assert.ok(board.svg.length < 160_000)
  })
}

test('both themes move alike', () => {
  const moves = ({ svg }) => [svg.match(/<style>[^]*<\/style>/)[0], svg.match(/<use id="t.*/g)]
  assert.deepEqual(moves(boards.light), moves(boards.dark))
})

test('types his lines in order and rests on each one', () => {
  const { typed, beats } = replay(boards.dark)
  const seconds = (from, to) => ((to - from) / 100) * boards.dark.loop
  const rests = beats.filter(({ at, last }) => last && seconds(last.at, at) > 0.6)
  assert.deepEqual(rests.map(({ text }) => text), LINES)
  for (const { at, last } of rests) assert.ok(seconds(last.at, at) > 0.75 && seconds(last.at, at) < 1.7)
  for (const { text, at } of rests) assert.equal(offset(boards.dark.tracks.page, at), text.includes('\n') ? -48 : 0)
  assert.ok(boards.dark.tracks.caret.every(({ value }) => parseFloat(value.match(/[\d.]+(?=px)/)) < 841))
  assert.ok(boards.dark.loop >= 18 && boards.dark.loop <= 21, `${boards.dark.loop}s`)
  assert.ok(seconds(0, typed[0].at) < 0.5)
  assert.ok(seconds(typed.at(-1).at, 100 + typed[0].at) < 1)
})

test('greets slowly, then types about as fast as it reads, unevenly', () => {
  const { typed } = replay(boards.dark)
  let start = 0
  const speeds = LINES.map((line) => {
    const end = typed.findIndex(({ text }, i) => i > start && text === line)
    const gaps = typed.slice(start, end + 1).flatMap(({ key, at }, i, run) => (i && key !== 'Backspace' && run[i - 1].key !== 'Backspace' ? [((at - run[i - 1].at) / 100) * boards.dark.loop] : []))
    const mean = gaps.reduce((a, b) => a + b) / gaps.length
    const spread = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) / mean
    assert.ok(spread > 0.25, `${line}: ${spread.toFixed(2)}`)
    start = end + 1
    return 12 / mean
  })
  assert.ok(speeds[0] > 80 && speeds[0] < 120, speeds.join())
  assert.ok(speeds.slice(1).every((speed) => speed > 250 && speed < 340), speeds.join())
})

test('changes its mind once: five taps take back a word, and the line goes on', () => {
  const { typed } = replay(boards.dark)
  const slip = typed.findIndex(({ text }) => text === 'im open to work after')
  const gap = (i) => ((typed[i].at - typed[i - 1].at) / 100) * boards.dark.loop
  assert.deepEqual(typed.slice(slip + 1, slip + 7).map(({ key }) => key), [...Array(5).fill('Backspace'), 'o'])
  assert.equal(new Set(boards.dark.strokes.filter(({ key, at }) => key === 'Backspace' && at > typed[slip].at && at < typed[slip + 6].at)).size, 5)
  assert.ok(gap(slip + 1) > 0.2 && gap(slip + 1) < 0.5)
  assert.equal(typed[slip + 6].text, 'im open to work o')
})

test('holds Backspace down through a long erase', () => {
  const { typed } = replay(boards.dark)
  const holds = boards.dark.strokes.filter(({ key, at, up }) => key === 'Backspace' && ((up - at) / 100) * boards.dark.loop > 0.2)
  assert.equal(holds.length, LINES.length)
  for (const { at, up } of holds) assert.ok(typed.filter((edit) => edit.at >= at && edit.at <= up).length > 8)
})

test('a line that starts the one before it is reached by erasing alone', () => {
  const { carets, strokes } = perform([{ script: 'abcdefghijklmnop', hold: 2 }, { script: 'abc', hold: 2 }, { script: 'abcd', hold: 2 }])
  const full = carets.findIndex(({ text }) => text === 'abcdefghijklmnop')
  const texts = carets.map(({ text }) => text)
  const reached = texts.indexOf('abc', full)
  assert.deepEqual(texts.slice(full, reached + 1), Array.from({ length: 14 }, (_, i) => 'abcdefghijklmnop'.slice(0, 16 - i)))
  assert.equal(texts[reached + 1], 'abcd')
  assert.deepEqual([...new Set(strokes.filter(({ at }) => at > carets[full].at && at < carets[reached + 1].at).map(({ key }) => key))], ['Backspace'])
})

test('the board links to its replay and says so, and the website link stays', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  const banner = readme.match(/<a href="https:\/\/kaushrajesh\.com\/keyboard\/" title="[^"]*replay[^"]*">\s*<picture>([^]*?)<\/picture>\s*<\/a>/)[1]
  assert.match(banner, /alt="[^"]*opens a replay[^"]*"/)
  assert.match(readme, /<a href="https:\/\/kaushrajesh\.com">website<\/a>/)
})
