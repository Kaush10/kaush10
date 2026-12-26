import assert from 'node:assert/strict'
import { test } from 'node:test'
import { line, place } from './last-listened.mjs'

const track = { title: 'The Lamp Is Low', artist: 'Laurindo Almeida', trackUrl: 'https://open.spotify.com/track/4QzZVJc6qPTtTkPem7qZRo?si=x' }

test('links the track and drops the query', () => {
  assert.equal(line(track), 'last listened to: [The Lamp Is Low](https://open.spotify.com/track/4QzZVJc6qPTtTkPem7qZRo) by Laurindo Almeida')
})

test('a title cannot break out of its link, open a tag or mention anyone', () => {
  assert.match(line({ ...track, title: 'a](http://x) <img> @someone\n# b' }), /\[a\\\]\\\(http:\/\/x\\\) \\<img\\> \\@someone \\# b\]/)
})

test('masks crude words', () => {
  assert.match(line({ ...track, title: 'Shitty Weather' }), /\[S\\\*\\\*\\\*\\\*\\\* Weather\]/)
})

test('an idle feed gives no line, and a link to another site is an error', () => {
  assert.equal(line({ title: null, artist: null, trackUrl: null }), null)
  assert.throws(() => line({ ...track, trackUrl: 'https://example.com/' }))
})

test('replaces only what is between the comments', () => {
  const readme = 'a\n<!-- last-listened:start -->\nold\n<!-- last-listened:end -->\nb\n'
  assert.equal(place(readme, 'new $1'), readme.replace('old', 'new $1'.replaceAll('$', '$$$$')))
  assert.equal(place(readme.replaceAll('\n', '\r\n'), 'new'), readme.replace('old', 'new').replaceAll('\n', '\r\n'))
  assert.throws(() => place('no comments', 'new'))
})
