export const SHIFTED = Object.fromEntries([...'1234567890-=[]\\;\',./'].map((c, i) => [c, '!@#$%^&*()_+{}|:"<>?'[i]]))
const UNSHIFTED = Object.fromEntries(Object.entries(SHIFTED).map(([k, v]) => [v, k]))
const NAMED = { ' ': 'Space', '\n': 'Enter', '⌫': 'Backspace' }
const FINGERS = ['1qaz', '2wsx', '3edc', '4rfv5tgb', '6yhn7ujm', '8ik,', '9ol.', "0p;/-['=]"]
const REPEAT = { delay: 0.15, every: 0.007 }
const RETURN = 0.085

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
  if (to === '⌫') return from === '⌫' ? 0.09 : 0.15 + word.lastIndexOf('⌫') * 0.04
  if (from === '⌫') return 0.09
  if (to === ' ' || to === '\n') return from === ',' ? 0.1 : 0.035
  if (from === ' ' || from === '\n') return 0.04 + word.length * 0.0035
  const [a, b] = [finger(from), finger(to)]
  return a === b ? 0.05 : a < 4 === b < 4 ? 0.038 : 0.031
}

export const perform = (lines, lead = 0.3, rest = 0.2) => {
  const jitter = random(202)
  const human = () => 0.84 + jitter() ** 2 * 0.5
  const texts = lines.map(({ script }) => written(script))
  const strokes = [], cells = [], carets = [{ at: 0, text: '' }], beats = [], screen = []
  let now = lead

  const string = () => screen.map(({ c }) => c).join('')
  const press = (name, down = 0.05 + jitter() * 0.03, at = now) => strokes.push({ key: name, at, up: now + down })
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
      now += 0.08
    }
    while (screen.length > kept) {
      press('Backspace')
      erase()
      now += reach('⌫', '⌫') * human()
    }
  }
  const type = (script, tempo = 1) => {
    const last = {}
    let before = '', pace = tempo
    for (const [i, c] of [...script].entries()) {
      if (before) now += reach(before, c, script.slice(i).split(/\s/)[0]) * human() * pace
      now = Math.max(now, (last[key(c)] ?? 0) + RETURN)
      last[key(c)] = now
      if (shifted(c)) {
        now += 0.04
        press('ShiftLeft', 0.02, now - 0.04)
      }
      if (c === ' ') pace = tempo * (0.92 + jitter() * 0.2)
      press(key(c))
      if (c === '⌫') erase()
      else land(c)
      before = c
    }
  }

  for (const [i, { script, hold, tempo }] of lines.entries()) {
    type(script.slice(screen.length), tempo)
    const typed = now
    now += hold
    beats.push({ typed, gone: now })
    clear(shared(texts[i], texts[i + 1] ?? ''))
    now += 0.05 + jitter() * 0.06
  }
  return { loop: now + rest, strokes: strokes.sort((a, b) => a.at - b.at), cells, carets, beats }
}
