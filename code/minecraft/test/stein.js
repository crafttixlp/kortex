'use strict'
// Ende zu Ende gegen flying-squid: mit Holzspitzhacke graben, Stein sehen, abbauen, cobblestone bekommen.
const { createMCServer } = require('flying-squid')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PORT = 25598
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
  const k = starte({ port: PORT, gehirnPort: 25698, werkzeugMelden: true })
  const g = gehirn(25698)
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

  const y = bot.entity.position.y
  const r = await g.tu('graben')
  await warte(1500)
  // Bis zu 6 Stufen, nach 45 s ist Schluss: Er muss so tief sein, wie er meldet, und wenigstens 3 schaffen.
  const stufen = Number(/stufen: (\d+)/.exec(r.grund)?.[1])
  melde('graben', r.ok && stufen >= 3 && Math.round(y - bot.entity.position.y) === stufen, { ok: r.ok, grund: r.grund, von: y, bis: bot.entity.position.y })
  const nach = g.nachrichten.filter((m) => m.typ === 'wahrnehmung' && m.braucht).at(-1)
  melde('braucht nach ergebnis', !!nach?.braucht.herstellen.stone_pickaxe?.hat.cobblestone, nach?.braucht.herstellen.stone_pickaxe)
  melde('braucht nennt das Werkzeug', nach?.braucht.abbauen?.stone?.hat.wooden_pickaxe === 1, nach?.braucht.abbauen)
  melde('Stein wird gemeldet', steine().length > 0 && steine().length <= 3, steine())
  melde('abbauen stone ist moeglich', g.w.geht.abbauen.includes('stone'), g.w.geht.abbauen)

  const zahl = () => bot.inventory.items().filter((i) => i.name === 'cobblestone').reduce((n, i) => n + i.count, 0)
  const vorher = zahl()
  const a = await g.tu('abbauen', { block: 'stone' })
  await warte(1500)
  melde('abbauen stone gibt cobblestone', a.ok && zahl() > vorher, { ok: a.ok, grund: a.grund, vorher, nachher: zahl() })

  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  g.ende(); k.stopp()
  process.exit(fehler ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
