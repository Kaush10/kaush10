// Writes the last Spotify track into README.md, between the last-listened comments.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const FEED = 'https://spotify-now-playing.kaushrajesh.workers.dev'
const README = new URL('../README.md', import.meta.url)
const SLOT = /(<!-- last-listened:start -->\r?\n).*?(\r?\n<!-- last-listened:end -->)/s
const CRUDE = /\b(?=\w*(?:fuck|shit|bitch|cunt|nigg|fagg|whore))(\w)(\w*)/gi

const plain = (text) => text.trim().replace(/\s+/g, ' ')
  .replace(CRUDE, (_, first, rest) => first + '*'.repeat(rest.length))
  .replace(/[\\`*_{}[\]<>()#+!|~&@]/g, '\\$&')

/** The README line for a track, or null when the feed has nothing to show. */
export function line(track) {
  if (!track?.title || !track.artist) return null
  const url = URL.parse(track.trackUrl)
  if (url?.origin !== 'https://open.spotify.com') throw new Error('unexpected track link')
  return `last listened to: [${plain(track.title)}](${url.origin}${url.pathname}) by ${plain(track.artist)}`
}

export function place(readme, text) {
  if (!SLOT.test(readme)) throw new Error('README.md has no last-listened comments')
  return readme.replace(SLOT, (_, start, end) => start + text + end)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const response = await fetch(FEED, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`the feed answered ${response.status}`)
  const text = line(await response.json())
  if (text) writeFileSync(README, place(readFileSync(README, 'utf8'), text))
  console.log(text ?? 'nothing played lately, README.md unchanged')
}
