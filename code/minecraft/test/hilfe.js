'use strict'
// Gemeinsames für die Tests gegen flying-squid: feste Welt, Warten auf Ereignisse, sauberes Ende.
// flying-squid fängt sonst jeden Fehler selbst ab und beendet den Prozess mit Code 0 (errorHandler.js).
globalThis.isMocha = true
process.exitCode = 1 // Erfolg meldet nur ende(0)
const { createMCServer } = require('flying-squid')
const { Vec3 } = require('vec3')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Wartet, bis f() wahr ist, höchstens ms. Gibt den letzten Wert zurück; das Urteil fällt der Test.
async function bis (f, ms = 20000) {
  const schluss = Date.now() + ms
  for (;;) {
    const r = f()
    if (r || Date.now() >= schluss) return r
    await warte(50)
  }
}

// Wartet auf eine Wahrnehmung, die nach diesem Aufruf ankommt.
async function neueSicht (g) {
  const alt = g.w
  if (!await bis(() => g.w !== alt)) throw new Error('keine neue Wahrnehmung')
}

// Hängt der Test, endet er mit Fehler statt nie.
function waechter (sekunden) {
  setTimeout(() => { console.error(`FEHLER Test läuft länger als ${sekunden} s, Abbruch`); process.exit(1) }, sekunden * 1000).unref()
}

// Flache Welt. Startpunkt fest statt zufällig, Fallengelassenes fliegt nicht zufällig weg.
async function server ({ port, difficulty = 0, stein = 0 }) {
  const mc = require('prismarine-registry')('1.21.1')
  const options = stein ? { middleId: mc.blocksByName.stone.id, middleThickness: stein } : {}
  const serv = createMCServer({
    motd: 'test', port, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty,
    worldFolder: undefined, generation: { name: 'superflat', options }, kickTimeout: 60000, plugins: {}, modpe: false,
    'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true,
    'max-entities': 100, version: '1.21.1'
  })
  await new Promise((resolve, reject) => { serv.once('error', reject); serv.once('listening', resolve) })
  const start = new Vec3(8, (stein || 3) + 2, 8)
  serv.getSpawnPoint = async () => start.clone()
  const wirf = serv.spawnObject
  serv.spawnObject = (art, welt, pos, o) => wirf(art, welt, pos, { ...o, velocity: new Vec3(0, 0, 0) })
  return { serv, start }
}

// Wartet, bis der Körper im Spiel steht: Wahrnehmung da, Chunks geladen, Boden unter den Füßen.
async function bereit (k, g) {
  if (!await bis(() => g.w, 60000)) throw new Error('keine Wahrnehmung')
  await k.bot.waitForChunksToLoad()
  if (!await bis(() => k.bot.entity.onGround)) throw new Error('kein Boden unter den Füßen')
  await neueSicht(g)
}

// Körper, Gehirn und Server schließen, dann enden.
async function ende (code, { koerper = [], gehirne = [], serv } = {}) {
  for (const g of gehirne) g.ende()
  for (const k of koerper) k.stopp()
  if (serv) await Promise.race([serv.quit(), warte(3000)])
  process.exit(code)
}

module.exports = { warte, bis, neueSicht, waechter, server, bereit, ende }
