export const SHIFTED = Object.fromEntries([...'1234567890-=[]\\;\',./'].map((c, i) => [c, '!@#$%^&*()_+{}|:"<>?'[i]]))
const UNSHIFTED = Object.fromEntries(Object.entries(SHIFTED).map(([k, v]) => [v, k]))
const NAMED = { ' ': 'Space', '\n': 'Enter', '⌫': 'Backspace' }
const FINGERS = ['1qaz', '2wsx', '3edc', '4rfv5tgb', '6yhn7ujm', '8ik,', '9ol.', "0p;/-['=]"]
const REPEAT = { delay: 0.225, every: 0.03 }

const key = (c) => NAMED[c] ?? UNSHIFTED[c] ?? c.toLowerCase()
const shifted = (c) => c in UNSHIFTED || c !== c.toLowerCase()
const finger = (c) => FINGERS.findIndex((keys) => keys.includes(key(c)))
export const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
export const written = (script) => [...script].reduce((text, c) => (c === '⌫' ? text.slice(0, -1) : text + c), '')

export const shared = (a, b) => {
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return i
}

const reach = (from, to, word) => {
  if (to === '⌫') return from === '⌫' ? 0.1 : 0.26 + word.lastIndexOf('⌫') * 0.07
  if (from === '⌫') return 0.13
  if (to === ' ' || to === '\n') return 0.078
  if (from === ' ' || from === '\n') return 0.08 + word.length * 0.006
  if (from === to) return 0.104
  const [a, b] = [finger(from), finger(to)]
  return a === b ? 0.116 : a < 4 === b < 4 ? 0.083 : 0.072
}

export const perform = (lines, rest = 0.6) => {
  const jitter = random(202)
  const human = () => 0.84 + jitter() ** 2 * 0.5
  const texts = lines.map(({ script }) => written(script))
  const beats = texts.map((text) => ({ text }))
  const opening = [...texts[0]].map((c) => ({ c }))
  const strokes = [], cells = [], carets = [{ at: 0, text: texts[0] }]
  let screen = [...opening], now = lines[0].hold - rest

  const string = () => screen.map(({ c }) => c).join('')
  const press = (name, down = 0.08 + jitter() * 0.03, at = now) => strokes.push({ key: name, at, up: now + down })
  const show = () => carets.push({ at: now, text: string() })
  const land = (c) => {
    const cell = { c, text: string() + c, at: now }
    screen.push(cell)
    cells.push(cell)
    show()
  }
  const erase = () => {
    screen.pop().gone = now
    show()
  }
  const clear = (kept) => {
    if (screen.length - kept > 8) {
      const start = now, ticks = screen.length - (kept && kept + 2) - 1
      press('Backspace', REPEAT.delay + (ticks - 1) * REPEAT.every + 0.02)
      erase()
      for (let i = 0; i < ticks; i++) {
        now = start + REPEAT.delay + i * REPEAT.every
        erase()
      }
      now += 0.17
    }
    while (screen.length > kept) {
      press('Backspace')
      erase()
      now += reach('⌫', '⌫') * human()
    }
  }
  const type = (script) => {
    let before = '', pace = 1
    for (const [i, c] of [...script].entries()) {
      if (before) now += reach(before, c, script.slice(i).split(/\s/)[0]) * human() * pace
      if (shifted(c)) {
        const early = now
        now += 0.03
        press('ShiftLeft', 0.07, early - 0.03)
      }
      if (c === ' ') pace = 0.92 + jitter() * 0.2
      press(key(c))
      if (c === '⌫') erase()
      else land(c)
      before = c
    }
  }

  for (const [i, { script, hold }] of [...lines.entries()].slice(1).concat([[0, lines[0]]])) {
    const kept = shared(string(), texts[i])
    beats[(i || lines.length) - 1].gone = now
    clear(kept)
    now += 0.2 + jitter() * 0.16
    type(script.slice(kept))
    beats[i].typed = now
    now += i ? hold : rest
  }
  screen.forEach((cell, i) => { cell.gone = opening[i].gone })
  return { loop: now, strokes: strokes.sort((a, b) => a.at - b.at), cells, carets, beats }
}
