'use strict'
// Schreiben im Spielchat: Bereinigung, Bremse, Schweigen, wenn ein anderer schon geantwortet hat; Ankunft im Nachbau.
const assert = require('assert')
const { sprecher, zeilen } = require('../src/sprich')
const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function neu () {
  const chat = []; const gesagt = []
  const u = { jetzt: 1e6 }
  const k = { bereit: true, ende: false, bot: { username: 'Kortex2', chat: (z) => chat.push(z) } }
  return { k, u, chat, gesagt, s: sprecher(k, (m) => gesagt.push(m), () => u.jetzt) }
}

async function einzeln () {
  // Nie ein Befehl, nie Steuerzeichen, nie zu lang, auch nicht nach dem Umbruch
  const boese = ['/op Kortex2', ' / /stop', '§c/op x', '\u200b/op x', '\n/op x', 'a'.repeat(240) + '/op x', 'Wort '.repeat(47) + 'ende. /op x', '\u2028/op x', '§§a/op x']
  for (const t of boese) for (const z of zeilen(t)) assert(!z.startsWith('/') && z.length <= 240 && !/[\p{C}§]/u.test(z), JSON.stringify(z))
  assert.deepStrictEqual(zeilen('///'), [])
  assert(zeilen('Satz eins ist hier. '.repeat(60)).length === 2)

  let x = neu()
  x.s.sage({ text: 'hallo', an: 'crafttixLP', art: 'antwort' }); await warte(80)
  assert.deepStrictEqual([x.chat, x.gesagt], [['hallo'], [{ typ: 'gesagt', art: 'antwort', an: 'crafttixLP' }]])
  x.s.stopp()

  // Flut: höchstens 10 je Minute
  x = neu()
  for (let i = 0; i < 30; i++) { x.s.sage({ text: 'nr ' + i }); x.u.jetzt += 1600; await warte(55) }
  x.s.stopp()
  assert(x.chat.length <= 10 && x.chat.length >= 5, String(x.chat.length))

  // Ein anderer Kortex war schneller: schweigen. Ein Mensch dazwischen: trotzdem antworten.
  for (const [wer, n] of [['Kortex3', 0], ['crafttixLP', 1]]) {
    x = neu()
    x.s.sage({ text: 'ich bin da', warte: 5000 }); x.u.jetzt += 1000
    x.s.hoerte(wer); x.u.jetzt += 5000; await warte(320)
    assert.strictEqual(x.chat.length, n, wer); x.s.stopp()
  }
  // Das Gehirn war langsam: Der andere antwortete, bevor die eigene Antwort hier ankam.
  x = neu(); const um = x.u.jetzt
  x.u.jetzt += 3000; x.s.hoerte('Kortex3'); x.u.jetzt += 1000
  x.s.sage({ text: 'ich auch', warte: 5000, um }); x.u.jetzt += 9000; await warte(320)
  assert.strictEqual(x.chat.length, 0); x.s.stopp()
  // Eigene Gedanken: Ruhe, solange gerade ein anderer Kortex schrieb
  x = neu(); x.s.hoerte('Kortex3'); x.s.sage({ text: 'g', art: 'gedanke' }); x.u.jetzt += 20000; await warte(80)
  assert.strictEqual(x.chat.length, 0)
  x.u.jetzt += 120000; x.s.sage({ text: 'g', art: 'gedanke' }); x.u.jetzt += 11000; await warte(80)
  assert.strictEqual(x.chat.length, 1); x.s.stopp()
  console.log('sprich: Attrappen bestanden')
}

async function nachbau () {
  const { createMCServer } = require('flying-squid')
  const { starte } = require('../src/koerper')
  const { gehirn } = require('./gehirn-attrappe')
  const serv = createMCServer({ motd: 't', port: 25598, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 1, worldFolder: undefined, generation: { name: 'superflat', options: {} }, kickTimeout: 60000, plugins: {}, modpe: false, 'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true, 'max-entities': 100, version: '1.21.1' })
  await new Promise((resolve) => serv.once('listening', resolve))
  const a = starte({ port: 25598, gehirnPort: 25698, name: 'Kortex2', personen: true, spielchat: true })
  const b = starte({ port: 25598, gehirnPort: 25699, name: 'Kortex3', personen: true })
  const ga = gehirn(25698); const gb = gehirn(25699)
  for (let i = 0; i < 60 && !(ga.w && gb.w); i++) await warte(200)
  await warte(500)
  assert.deepStrictEqual(ga.nachrichten.filter((m) => m.typ === 'online').at(-1)?.namen, ['Kortex3'])
  const gehoert = []
  b.bot.on('messagestr', (t) => gehoert.push(t))
  for (const g of [ga, gb]) g.sende({ typ: 'sagen', text: '/op ich sage hallo von ' + (g === ga ? 'a' : 'b') })
  await warte(1500)
  assert(gehoert.some((t) => t.includes('op ich sage hallo von a')), JSON.stringify(gehoert))
  assert(!gehoert.some((t) => t.includes('von b')), 'ohne Schalter stumm')
  assert(ga.nachrichten.some((m) => m.typ === 'gesagt'))
  console.log('sprich: Nachbau bestanden')
  a.stopp(); b.stopp()
  process.exit(0)
}
einzeln().then(nachbau).catch((e) => { console.error(e); process.exit(1) })
