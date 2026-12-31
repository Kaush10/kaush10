import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SHIFTED, perform } from './typing.mjs'

const LINES = [
  'im a product designer.',
  'ive built vinskal, sites for businesses,\nand many tools',
  'right now im working on unreleased\nios projects and other experiments but,',
  'im open to work once I graduate\nin may (2027)',
  'hey im kaush',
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
    const target = { drift: '.led', orbit: '.spot' }[name] ?? (name.endsWith('-glow') ? `#${name},#${name.slice(0, -5)}-rim` : `#${name}`)
    assert.ok(svg.includes(`\n${target}{animation-name:${name}}\n`), `${name} runs on ${target}`)
  }
  return { svg, tracks, letters, strokes, loop: parseFloat(svg.match(/animation-duration:([\d.]+)s/)[1]) }
}

const value = (track, at) => track.findLast((frame) => frame.at <= at).value
const seen = ({ letters }, at) => letters.filter(({ track }) => value(track, at) === 'opacity:1')
  .sort((a, b) => a.y - b.y || a.x - b.x).map(({ c }) => c).join('')
const offset = (track, at) => Number(value(track, at).match(/-?[\d.]+(?=px)/)?.[0] ?? 0)
const bare = (text) => text.replace(/\s/g, '')

const replay = (board) => {
  const { strokes, tracks } = board
  const shift = strokes.filter(({ key }) => key === 'ShiftLeft')
  const typed = [], beats = [], explained = new Set()
  const start = Math.min(...tracks.caret.map(({ at }) => offset(tracks.caret, at)))
  let text = 'hey im kaush'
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
    assert.equal(text, 'hey im kaush')
    const changes = [...board.tracks.caret, ...board.letters.flatMap(({ track }) => track)].map(({ at }) => at).filter((at) => at > 0 && at < 100)
    assert.deepEqual(changes.filter((at) => !explained.has(at)), [])
  })

  test(`${theme}: a key and its glow go down together`, () => {
    for (const [name, track] of Object.entries(board.tracks).filter(([name]) => name.endsWith('-glow'))) {
      const at = (frames, value) => frames.filter((frame) => frame.value === value).map((frame) => frame.at)
      assert.deepEqual(at(track, 'opacity:1'), at(board.tracks[name.slice(0, -5)], 'transform:translateY(2.5px)'))
    }
  })

  test(`${theme}: the loop ends as it starts`, () => {
    for (const [name, track] of Object.entries(board.tracks)) {
      assert.ok(track.every(({ at }) => at >= 0 && at <= 100), name)
      assert.equal(track[0].at, 0, name)
      assert.equal(track.at(-1).value, track[0].value, name)
    }
  })

  test(`${theme}: the lights keep their own time, and hold still for reduced motion`, () => {
    const [still, moving] = board.svg.match(/<style>[^]*<\/style>/)[0].split('@media (prefers-reduced-motion:no-preference){')
    assert.doesNotMatch(still, /animation-name/)
    const clocks = ['#page', '\\.led', '\\.spot'].map((target) => Number(moving.match(new RegExp(`${target}\\{animation-duration:([\\d.]+)s`))?.[1]))
    assert.ok(clocks.every((seconds) => seconds > 0), clocks.join())
    assert.equal(new Set(clocks).size, 3)
    assert.ok(new Set(board.tracks.drift.map(({ value }) => value)).size > 5)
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
  const rests = beats.filter(({ at, last }) => last && seconds(last.at, at) > 1)
  assert.deepEqual([...rests.map(({ text }) => text), typed.at(-1).text], LINES)
  assert.ok(seconds(rests[3].last.at, rests[3].at) > 3.9)
  for (const { text, at } of rests) assert.equal(offset(boards.dark.tracks.page, at), text.includes('\n') ? -48 : 0)
  assert.ok(boards.dark.tracks.caret.every(({ value }) => parseFloat(value.match(/[\d.]+(?=px)/)) < 841))
})

test('types at 120 to 150 words a minute, unevenly', () => {
  const { typed } = replay(boards.dark)
  let start = 0
  for (const line of LINES) {
    const end = typed.findIndex(({ text }, i) => i > start && text === line)
    const gaps = typed.slice(start, end + 1).flatMap(({ key, at }, i, run) => (i && key !== 'Backspace' && run[i - 1].key !== 'Backspace' ? [((at - run[i - 1].at) / 100) * boards.dark.loop] : []))
    const mean = gaps.reduce((a, b) => a + b) / gaps.length
    const spread = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) / mean
    assert.ok(12 / mean >= 120 && 12 / mean <= 150, `${line}: ${(12 / mean).toFixed(1)}`)
    assert.ok(spread > 0.15, `${line}: ${spread.toFixed(2)}`)
    start = end + 1
  }
})

test('changes its mind once: five taps take back a word, and the line goes on', () => {
  const { typed } = replay(boards.dark)
  const slip = typed.findIndex(({ text }) => text === 'im open to work after')
  const gap = (i) => ((typed[i].at - typed[i - 1].at) / 100) * boards.dark.loop
  assert.deepEqual(typed.slice(slip + 1, slip + 7).map(({ key }) => key), [...Array(5).fill('Backspace'), 'o'])
  assert.equal(new Set(boards.dark.strokes.filter(({ key, at }) => key === 'Backspace' && at > typed[slip].at && at < typed[slip + 6].at)).size, 5)
  assert.ok(gap(slip + 1) > 0.4 && gap(slip + 1) < 0.8)
  assert.equal(typed[slip + 6].text, 'im open to work o')
})

test('holds Backspace down through a long erase', () => {
  const { typed } = replay(boards.dark)
  const holds = boards.dark.strokes.filter(({ key, at, up }) => key === 'Backspace' && ((up - at) / 100) * boards.dark.loop > 0.4)
  assert.equal(holds.length, LINES.length)
  for (const { at, up } of holds) assert.ok(typed.filter((edit) => edit.at >= at && edit.at <= up).length > 8)
})

test('a line that starts the one before it is reached by erasing alone', () => {
  const { carets, strokes } = perform([{ script: 'abcdefghijklmnop', hold: 2 }, { script: 'abc', hold: 2 }])
  const texts = carets.map(({ text }) => text)
  const reached = texts.indexOf('abc')
  assert.deepEqual(texts.slice(0, reached + 1), Array.from({ length: 14 }, (_, i) => 'abcdefghijklmnop'.slice(0, 16 - i)))
  assert.equal(texts[reached + 1], 'abcd')
  assert.deepEqual([...new Set(strokes.filter(({ at }) => at < carets[reached + 1].at).map(({ key }) => key))], ['Backspace'])
})
