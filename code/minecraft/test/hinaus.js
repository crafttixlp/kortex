'use strict'
// Ende zu Ende gegen flying-squid: verschüttet und ohne Werkzeug. erkunden bringt ihn wieder hinauf.
const { createMCServer } = require('flying-squid')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const { Vec3 } = require('vec3')
const PORT = 25597
let fehler = 0
const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }

async function main () {
  const mc = require('prismarine-registry')('1.21.1')
  const serv = createMCServer({
    motd: 'test', port: PORT, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 0,
    worldFolder: undefined, generation: { name: 'superflat', options: { middleId: mc.blocksByName.stone.id, middleThickness: 12 } }, kickTimeout: 60000, plugins: {}, modpe: false,
    'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true,
    'max-entities': 100, version: '1.21.1'
  })
  await new Promise((resolve) => serv.once('listening', resolve))
  const k = starte({ port: PORT, gehirnPort: 25697 })
  const g = gehirn(25697)
  for (let i = 0; i < 100 && !g.w; i++) await warte(200)
  if (!g.w) throw new Error('keine Wahrnehmung')
  await warte(3000)
  const { bot } = k
  const spieler = serv.players[0]
  const Item = require('prismarine-item')('1.21.1')
  spieler.inventory.updateSlot(36, new Item(mc.itemsByName.wooden_pickaxe.id, 1))
  await warte(1500)
  const steine = () => g.w.bloecke.filter((b) => b.name === 'stone')
  melde('vergrabener Stein wird nicht gemeldet', steine().length === 0, steine())
  melde('graben ist nicht gesperrt', g.w.geht.graben === undefined)
  melde('braucht nur nach ergebnis', g.w.braucht === undefined)

  await g.tu('graben')
  await warte(1000)
  // Eingang zuschütten, Spitzhacke weg
  const p = bot.entity.position.floored(); const oben = 15
  for (let x = p.x - 7; x <= p.x + 7; x++) for (let z = p.z - 7; z <= p.z + 7; z++) for (let y = p.y + 2; y <= oben; y++) await serv.setBlock(serv.overworld, new Vec3(x, y, z), mc.blocksByName.stone.defaultState)
  spieler.inventory.updateSlot(36, null)
  await warte(1500)
  melde('Spitzhacke weg, graben gesperrt', g.w.geht.graben?.length === 0, bot.inventory.items().map((i) => i.name))
    melde('ohne Schalter kein Werkzeug gemeldet', g.nachrichten.every((m) => !m.braucht?.abbauen))
  const tief = () => g.w.geht.hinaus?.length > 0
  melde('unter der Erde', tief(), bot.entity.position)
  for (let i = 0; i < 8 && tief(); i++) {
    const y = bot.entity.position.y; const t = Date.now()
    const e = await g.tu('erkunden')
    console.log('erkunden', e.ok, e.grund, `saeuleFehl ${JSON.stringify(k.saeuleFehl ?? null)}`, `Höhe ${y} -> ${bot.entity.position.y}, ${Math.round((Date.now() - t) / 1000)} s`)
  }
  melde('oben angekommen', !tief(), bot.entity.position)

  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  g.ende(); k.stopp()
  process.exit(fehler ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
