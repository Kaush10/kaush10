// Draws every plate in this folder, dark and light, from one description.
// npm i --no-save opentype.js@2.0.2 @fontsource/eb-garamond @fontsource/geist-sans && node assets/build.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

const require = createRequire(import.meta.url)
const font = (file) => opentype.parse(readFileSync(require.resolve(`@fontsource/${file}.woff`)))
const serif = font('eb-garamond/files/eb-garamond-latin-400-normal')
const sans = font('geist-sans/files/geist-sans-latin-400-normal')
const bold = font('geist-sans/files/geist-sans-latin-600-normal')

const themes = {
  dark: {
    plate: '#111317', rule: '#272B33', ink: '#F2F1EC', detail: '#A9ABB1', shadow: 0.55,
    metal: ['#5A5E64', '#33363B', '#26282C'], metalEdge: '#6E727A', well: '#0B0C0E',
    cap: ['#343840', '#1C1E23', '#F2F1EC'], name: ['#F2F1EC', '#BDBBB1', '#141413'],
    lamp: '#4AE07A', usb: '#F2F1EC', stand: '#454A55',
  },
  light: {
    plate: '#F7F7F4', rule: '#D5D4CC', ink: '#141413', detail: '#4E4E4A', shadow: 0.2,
    metal: ['#FDFDFE', '#DDDFE3', '#C6CAD0'], metalEdge: '#A4A9B1', well: '#8F949C',
    cap: ['#FFFFFF', '#D3D3CD', '#141413'], name: ['#2A2C31', '#0E0F11', '#F7F7F4'],
    lamp: '#1F9D4E', usb: '#3A3C42', stand: '#8E939C',
  },
}

const text = (face, string, x, y, size, fill, { anchor = 0, tracking = 0 } = {}) => {
  const options = { letterSpacing: tracking }
  const left = x - face.getAdvanceWidth(string, size, options) * anchor
  return `<path fill="${fill}" d="${face.getPath(string, left, y, size, options).toPathData(1)}"/>`
}
const stops = (colors) => colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')
const down = (id, ...colors) => `<linearGradient id="${id}" x2="0" y2="1">${stops(colors)}</linearGradient>`

/* The keyboard. Keycaps are Cherry-profile: walls lean in, and the dished face sits high. */

const U = 64
const keycap = (t, tone, col, row, units, legend = '') => {
  const x = col * U, y = row * U, w = units * U
  return `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${U - 4}" rx="8" fill="url(#${tone}-wall)"/>
<path d="M${x + 4} ${y + U - 5}L${x + 11} ${y + U - 17}M${x + w - 4} ${y + U - 5}L${x + w - 11} ${y + U - 17}" stroke="#000" stroke-opacity=".18"/>
<rect x="${x + 8.5}" y="${y + 5.5}" width="${w - 17}" height="${U - 21}" rx="7" fill="${t[tone][0]}" stroke="#fff" stroke-opacity=".14"/>${legend}`
}
const keyRow = (t, word, row, tone) => [...word].map((c, i) =>
  keycap(t, tone, i, row, 1, text(bold, c, (i + 0.5) * U, row * U + 38, 35, t[tone][2], { anchor: 0.5 }))).join('')

const profile = (t) => ({
  width: 844, height: 308,
  defs: '<filter id="soft" x="-10%" y="-20%" width="120%" height="150%"><feGaussianBlur stdDeviation="9"/></filter>'
    + down('case', ...t.metal)
    + ['cap', 'name'].map((k) => down(`${k}-wall`, t[k][0], t[k][1])).join('')
    + `<radialGradient id="knob" cx=".35" cy=".3" r=".9">${stops(t.metal)}</radialGradient>`,
  art: `<path d="M248 0V44" stroke="${t.lamp}" stroke-width="6"/>
<rect x="237" y="22" width="22" height="24" rx="4" fill="#26282C" stroke="#6E727A"/>
<rect x="46" y="62" width="404" height="218" rx="26" fill="#000" fill-opacity="${t.shadow}" filter="url(#soft)"/>
<rect x="40" y="44" width="416" height="224" rx="26" fill="url(#case)" stroke="${t.metalEdge}"/>
<rect x="52" y="56" width="392" height="200" rx="14" fill="${t.well}"/>
<g transform="translate(56 60)">
${keyRow(t, 'hey,', 0, 'cap')}${keycap(t, 'cap', 4, 0, 1)}
${keyRow(t, 'its', 1, 'cap')}${keycap(t, 'cap', 3, 1, 3)}
${keyRow(t, 'kaush.', 2, 'name')}
<circle cx="352" cy="32" r="28" fill="#000" fill-opacity=".35"/>
<circle cx="352" cy="31" r="26" fill="url(#knob)" stroke="${t.metalEdge}"/>
<circle cx="352" cy="31" r="18.5" stroke="#000" stroke-opacity=".22"/>
<path d="M352 9v9" stroke="${t.lamp}" stroke-width="4" stroke-linecap="round" transform="rotate(38 352 31)"/>
</g>
${['designing and building', 'interfaces, native apps,', 'and desktop and', 'hardware tools.'].map((line, i) =>
    text(serif, line, 494, 108 + i * 41, 35, t.ink, { tracking: -0.012 })).join('\n')}`,
})

/* Cards. Every object stands on the same desk line. */

const DESK = 214
const card = (title, caption, scene) => (t) => {
  const { defs, art } = scene(t)
  return {
    width: 420, height: 332, defs,
    art: `<path d="M30 ${DESK}H390" stroke="${t.rule}" stroke-width="2"/>
${art}
${text(serif, title, 30, 256, 32, t.ink, { tracking: -0.012 })}
${caption.map((line, i) => text(sans, line, 30, 282 + i * 21, 15.5, t.detail)).join('\n')}`,
  }
}

// The station console: a CRT face beside a battery readout.
const ridu = (t) => {
  const crt = 'M46 82L60 68H209Q217 68 217 76V184L203 198H54Q46 198 46 190Z'
  const lcd = 'M229 82L243 68H368Q376 68 376 76V184L362 198H237Q229 198 229 190Z'
  const eyes = '<ellipse cx="103" cy="133" rx="17" ry="22"/><ellipse cx="160" cy="133" rx="17" ry="22"/>'
  return {
    defs: `<linearGradient id="metal" x2="1" y2="1">${stops([t.metal[0], t.metal[2], t.metal[1], t.metal[2]])}</linearGradient>
<radialGradient id="phosphor"><stop stop-color="#1FDC4A" stop-opacity=".26"/><stop offset="1" stop-color="#1FDC4A" stop-opacity="0"/></radialGradient>
<pattern id="scan" width="4" height="3" patternUnits="userSpaceOnUse"><path d="M0 .6H4" stroke="#000" stroke-opacity=".4" stroke-width="1.2"/></pattern>
<filter id="bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<clipPath id="crt"><path d="${crt}"/></clipPath>`,
    art: `<path d="M66 206h36v8H66zM320 206h36v8h-36z" fill="#1B1C20"/>
<rect x="34" y="28" width="354" height="180" rx="22" fill="url(#metal)" stroke="${t.metalEdge}"/>
<path d="M54 42v12M61 42v12M68 42v12M75 42v12M82 42v12M89 42v12M96 42v12" stroke="#0B0C0E" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="364" cy="48" r="7.5" fill="#0B0C0E"/><circle cx="364" cy="48" r="4.4" fill="#1FDC4A"/>
<path d="${crt}" fill="#0A0C0A" stroke="#000"/><path d="${lcd}" fill="#0A0C0A" stroke="#000"/>
<g clip-path="url(#crt)"><ellipse cx="131.5" cy="133" rx="100" ry="76" fill="url(#phosphor)"/>
<g stroke="#1FDC4A" stroke-width="11" filter="url(#bloom)">${eyes}</g><g stroke="#5CF27A" stroke-width="7.5">${eyes}</g>
<path d="M46 68H217V198H46Z" fill="url(#scan)"/></g>
<path d="M307 84L281 122H299L294 148L323 110H304L309 84Z" fill="#8DFF9E"/>
<path d="M249 166h24v14h-24zM277 166h24v14h-24zM305 166h24v14h-24z" fill="#8DFF9E"/>
<path d="M333 166h24v14h-24z" fill="#fff" fill-opacity=".18"/><path d="M333 166h14v14h-14z" fill="#8DFF9E"/>`,
  }
}

// A display showing the site's opening horizon, and the paper lantern from its studio.
const site = (t) => ({
  defs: `<clipPath id="screen"><rect x="45" y="37" width="240" height="140" rx="4"/></clipPath>
<filter id="haze" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
<radialGradient id="planet" gradientUnits="userSpaceOnUse" cx="165" cy="319" r="180"><stop offset=".86" stop-color="#07060F"/><stop offset=".95" stop-color="#081A3A"/><stop offset=".99" stop-color="#2F6F9F"/><stop offset="1" stop-color="#BFE3F2"/></radialGradient>
<linearGradient id="paper">${stops(['#D9A93F', '#FBE58C', '#FFF2B0', '#FBE58C', '#D9A93F'])}</linearGradient>`,
  art: `<path d="M151 184h28v24h-28z" fill="${t.stand}"/><rect x="123" y="206" width="84" height="8" rx="3" fill="#26282D" stroke="#656873"/>
<rect x="38.5" y="30.5" width="253" height="154" rx="9" fill="#0E0F12" stroke="#656873"/>
<g clip-path="url(#screen)"><rect x="45" y="37" width="240" height="140" fill="#EEEEEA"/>
<g filter="url(#haze)">${[['#D9A0A8', 93], ['#D8705C', 101], ['#EC9058', 110], ['#F8B068', 118], ['#F8D8A0', 126], ['#FFF6E6', 133]].map(([c, y], i) =>
    `<path fill="${c}" d="M20 ${(168 + i * 2.5).toFixed(1)}C85 ${140 + i * 3} 105 ${y} 165 ${y}S245 ${140 + i * 3} 310 ${(168 + i * 2.5).toFixed(1)}V230H20Z"/>`).join('')}</g>
<circle cx="165" cy="319" r="180" fill="url(#planet)"/></g>
<path d="M346 0V66" stroke="${t.stand}" stroke-width="2"/>
<rect x="330" y="64" width="32" height="8" rx="2" fill="#7A3B22"/>
<path d="M331 72H361Q382 88 382 111T361 150H331Q310 134 310 111T331 72Z" fill="url(#paper)"/>
<path d="M324 78H368M316 87H376M312 96H380M310 105H382M310 114H382M311 123H381M315 132H377M321 141H371" stroke="#8A5A1C" stroke-opacity=".5"/>
<rect x="330" y="150" width="32" height="8" rx="2" fill="#7A3B22"/>
<path d="M346 158v8" stroke="#C8452E" stroke-width="2"/><path d="M342 166h8l2 22h-12z" fill="#C8452E"/>`,
})

// A sound test on the LED grid, and the switch that makes the sound, pulled apart.
const thock = (t) => {
  const wave = [1, 2, 4, 3, 6, 4, 7, 5, 3, 6, 4, 2, 5, 7, 4, 6, 3, 4, 2, 3, 1]
  const played = 12
  const dots = { '#33333A': [], '#FF00AA': [], '#EDEDED': [] }
  wave.forEach((reach, i) => {
    for (let j = -7; j <= 7; j++) dots[Math.abs(j) < reach ? (i < played ? '#FF00AA' : '#EDEDED') : '#33333A'].push(`M${52 + i * 9} ${132 + j * 9}h0`)
  })
  return {
    defs: down('bone', '#FFFFFF', '#D9D7CD') + down('housing', '#4A4D55', '#1B1C20'),
    art: `<rect x="34" y="52" width="216" height="162" rx="16" fill="#070708" stroke="${t.metalEdge}"/>
${Object.entries(dots).map(([c, d]) => `<path stroke="${c}" stroke-width="5.6" stroke-linecap="round" d="${d.join('')}"/>`).join('\n')}
<path d="M299 28Q331 34 363 28Q367 27 368 31L380 70Q381 75 376 75H286Q281 75 282 70L294 31Q295 27 299 28Z" fill="url(#bone)" stroke="#8F8D84"/>
<path d="M294 31Q331 41 368 31" stroke="#8F8D84" stroke-opacity=".6"/>
<path d="M324 84h14v13h11v12h-36v-12h11z" fill="#FF00AA"/>
<path d="M307 116h48l9 28h-66z" fill="url(#housing)" stroke="#6E727A"/><path d="M317 122h28l3 10h-34z" fill="#0B0C0E" fill-opacity=".6"/>
<path d="M320 150h22l-22 5h22l-22 5h22l-22 5h22" stroke="${t.detail}" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M294 172h74v7h-5l-4 23h-56l-4-23h-5z" fill="url(#housing)" stroke="#6E727A"/>
<path d="M326 202h10v12h-10z" fill="#1B1C20" stroke="#6E727A"/><path d="M312 202v9M350 202v9" stroke="#C99A3B" stroke-width="3"/>`,
  }
}

// The Ayn Thor open and seen from the front, 2 units per mm. Same drawing as the ThorDDD repo.
const wallpaper = `<linearGradient id="sky" x2=".1" y2="1"><stop stop-color="#0059d5"/><stop offset=".48" stop-color="#53baff"/><stop offset=".73" stop-color="#ffdcc6"/><stop offset="1" stop-color="#ffad83"/></linearGradient>
<linearGradient id="ridge" x2=".2" y2="1"><stop stop-color="#488bff"/><stop offset="1" stop-color="#0045ba"/></linearGradient>
<linearGradient id="water" x2=".1" y2="1"><stop stop-color="#77dfff"/><stop offset="1" stop-color="#0879fb"/></linearGradient>
<g id="peaks"><rect width="288" height="162" fill="url(#sky)"/><circle cx="188" cy="85" r="31" fill="#ffeed5" opacity=".2"/><circle cx="188" cy="85" r="22" fill="#fff6de"/>
<path fill="#708ce9" d="M0 73 55 94 85 76 157 111 210 93 252 65 288 90V162H0Z"/><path fill="url(#ridge)" d="M0 87 55 57 87 81 97 78 146 109 179 119 227 100 288 74V162H0Z"/><path fill="#1056ce" d="m55 57 18 34 28 9 18 21 60-2-33-10-49-31-10 3Z"/><path fill="#0b388d" d="M0 102 27 89 95 122 162 139 212 117 255 91 288 87V162H0Z"/><path fill="#05245f" d="M0 114 77 140 175 152 243 125 288 105V162H0Z"/></g>
<g id="valley"><rect width="288" height="162" fill="url(#sky)"/>
<path fill="#708ce9" d="M0 30 32 44 74 35 153 68 222 35 254 52 288 44V162H0Z"/><path fill="url(#ridge)" d="M0 34 52 63 72 58 139 83 188 70 241 44 288 31V162H0Z"/><path fill="#1056ce" d="M0 54 98 85 159 90 227 76 288 49V162H0Z"/><path fill="#0b388d" d="M0 72 79 97 147 101 213 90 288 68V162H0Z"/><path fill="#05245f" d="M0 112 63 118 159 111 225 108 288 89V162H0Z"/><path fill="url(#water)" d="M152 87C83 99 190 94 180 105S69 119 219 162H73C-36 118 146 111 160 106S75 99 152 87Z"/></g>`
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#1B1C20" stroke="#5A5D66" stroke-width=".8"/>`
const stick = (x, y) => `<circle cx="${x}" cy="${y}" r="19" fill="#08090B" stroke="#4A4D55" stroke-width=".8"/><circle cx="${x}" cy="${y}" r="15.2" stroke="#8FE9F0" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="11.5" fill="url(#thumb)" stroke="#08090B" stroke-width="1.4"/>`
const handheld = `<rect x="-3.5" y="187" width="307" height="20" rx="6" fill="#0E0F11" stroke="#3A3D44" stroke-width=".8"/>
<path d="M15 .5h270a14.5 14.5 0 0 1 14.5 14.500v159a4 4 0 0 1-4 4h-291a4 4 0 0 1-4-4V15A14.5 14.5 0 0 1 15 .5Z" fill="url(#shell)" stroke="#5D6068"/>
<path d="M15 3.500h270a11.5 11.5 0 0 1 11.5 11.500v160h-293V15A11.5 11.5 0 0 1 15 3.500Z" fill="#050607"/>
<g clip-path="url(#glass)"><svg x="12" y="11" width="276" height="155.25" viewBox="0 0 288 162" preserveAspectRatio="xMidYMid slice"><use href="#peaks"/></svg></g>
<path d="M6 199h288a5.5 5.5 0 0 1 5.5 5.500V360a17.5 17.5 0 0 1-17.5 17.500H18A17.5 17.5 0 0 1 .5 360V204.500A5.5 5.5 0 0 1 6 199Z" fill="url(#shell)" stroke="#5D6068"/>
<path d="M3.5 201h293v144a14 14 0 0 1-14 14h-59.500l-5-14.500H82L77 359H17.500a14 14 0 0 1-14-14Z" fill="url(#deck)" stroke="#0A0B0C" stroke-width=".8"/>
<rect x="1" y="176.5" width="298" height="24" rx="6" fill="url(#barrel)" stroke="#08090A" stroke-width=".8"/>
<path d="M44 177v23M256 177v23" stroke="#050607" stroke-width="1.6"/><path d="M45.5 177.500v22M257.5 177.500v22" stroke="#6B6F78" stroke-opacity=".5" stroke-width=".6"/>
<svg x="74.5" y="208" width="151" height="131.5" viewBox="0 0 288 162" preserveAspectRatio="xMidYMid slice"><use href="#valley"/></svg>
${dot(65, 210)}${dot(59, 327)}${dot(235, 210)}${dot(241, 327)}${stick(35, 235)}${stick(265, 290)}
<circle cx="35" cy="290" r="19" fill="#0F1012"/><path d="M29.5 274.500h11v10h10v11h-10v10h-11v-10h-10v-11h10Z" fill="#24262A" stroke="#50535B" stroke-width=".8" stroke-linejoin="round"/>
<path d="M13 331h22M265 331h22" stroke="#050607" stroke-width="2.6" stroke-linecap="round"/>
<circle cx="265" cy="237" r="23" fill="#0F1012"/>
${[['X', 265, 224.5], ['Y', 252.5, 237], ['A', 277.5, 237], ['B', 265, 249.5]].map(([c, x, y]) =>
    `<circle cx="${x}" cy="${y}" r="7.2" fill="#24262A" stroke="#50535B" stroke-width=".8"/>${text(bold, c, x, y + 2.9, 8, '#D9DBE0', { anchor: 0.5 })}`).join('')}
<rect x="135.5" y="347" width="29" height="10" rx="2" fill="#141518" stroke="#50535B" stroke-width=".8"/>${text(bold, 'AYN', 150, 354.5, 7, '#9A9DA6', { anchor: 0.5 })}
<g fill="#0E0F11" stroke="#50535B" stroke-width=".8"><circle cx="95" cy="352" r="3"/><circle cx="205" cy="352" r="3"/><rect x="38" y="364.5" width="38" height="7" rx="3.5"/><rect x="91" y="364.5" width="16" height="7" rx="3.5"/><circle cx="181" cy="368" r="3.5"/><rect x="202" y="364.5" width="40" height="7" rx="2"/></g>
<rect x="142" y="365" width="16" height="6" rx="3" fill="#000" stroke="#8B8E97"/>`
const thor = (t) => ({
  defs: wallpaper + `<linearGradient id="shell" x2=".3" y2="1">${stops(['#3A3C42', '#222327', '#16171A'])}</linearGradient>
<linearGradient id="barrel" x2="0" y2="1"><stop stop-color="#0C0D0F"/><stop offset=".3" stop-color="#4A4D55"/><stop offset=".55" stop-color="#25272B"/><stop offset="1" stop-color="#08090A"/></linearGradient>
<linearGradient id="deck" x2=".7" y2="1">${stops(['#101114', '#26282D', '#33353B'])}</linearGradient>
<clipPath id="glass"><rect x="12" y="11" width="276" height="155.25" rx="6"/></clipPath>
<radialGradient id="thumb"><stop stop-color="#17181B"/><stop offset=".62" stop-color="#2A2C31"/><stop offset=".7" stop-color="#3D4047"/><stop offset="1" stop-color="#1B1C20"/></radialGradient>`,
  art: `<path d="M294 119h16v10h-16zM296 196h12v8h-12z" fill="${t.stand}"/>
<g fill="#14151A" stroke="#656873"><rect x="222.5" y="27.5" width="159" height="92" rx="5"/><rect x="242.5" y="128.5" width="119" height="69" rx="5"/><rect x="262.5" y="203.5" width="79" height="10" rx="3"/></g>
<use href="#peaks" transform="translate(225.7 30.5) scale(.53)"/><use href="#valley" transform="translate(245.4 131.4) scale(.393)"/>
<circle cx="333" cy="208.5" r="2" fill="#4AE07A"/>
<path d="M106 196V200Q106 208.5 114 208.5H258" stroke="${t.usb}" stroke-width="3"/><path d="M102 190h8v9h-8zM255 205h8v7h-8z" fill="${t.usb}"/>
<g transform="translate(40 24) scale(.44)">${handheld}</g>`,
})

const plates = {
  profile,
  'card-ridu': card('Ridu Station', ['Local-first Zenless Zone Zero companion', 'for iPhone and Apple Watch.'], ridu),
  'card-site': card('kaushrajesh.com', ['Personal site with a WebGL horizon, 3D studio,', 'project archive, and browser demos.'], site),
  'card-thock': card('thock&co.', ['Custom mechanical keyboard builds, photos,', 'and sound notes.'], thock),
  'card-thor': card('ThorDDD', ['Standalone Windows desktop app for Ayn Thor', 'dual-screen USB docking.'], thor),
}

// Plates sit 6px inside the file, so two cards and the space between them line up with the header.
for (const [name, plate] of Object.entries(plates)) {
  for (const [theme, t] of Object.entries(themes)) {
    const { width, height, defs, art } = plate(t)
    const frame = `x="6.5" y="6.5" width="${width - 13}" height="${height - 13}" rx="16"`
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none">
<defs><clipPath id="frame"><rect ${frame}/></clipPath>
${defs}</defs>
<rect ${frame} fill="${t.plate}"/>
<g clip-path="url(#frame)">
${art}
</g>
<rect ${frame} stroke="${t.rule}"/>
</svg>
`
    writeFileSync(fileURLToPath(new URL(`${name}-${theme}.svg`, import.meta.url)), svg)
  }
}
