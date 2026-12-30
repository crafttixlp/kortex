'use strict'
// Ende zu Ende gegen flying-squid: volles Inventar (wegwerfen, inventar_voll) und Werkbank im engen Stollen aufstellen.
const { createMCServer } = require('flying-squid')
const { Vec3 } = require('vec3')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PORT = 25596
let fehler = 0
const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }

async function main () {
  const mc = require('prismarine-registry')('1.21.1')
  const Item = require('prismarine-item')('1.21.1')
  const serv = createMCServer({
    motd: 'test', port: PORT, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 0,
    worldFolder: undefined, generation: { name: 'superflat', options: { middleId: mc.blocksByName.stone.id, middleThickness: 12 } }, kickTimeout: 60000, plugins: {}, modpe: false,
    'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true,
    'max-entities': 100, version: '1.21.1'
  })
  await new Promise((resolve) => serv.once('listening', resolve))
  const k = starte({ port: PORT, gehirnPort: 25696, extra: ["verschanzen"] })
  const g = gehirn(25696)
  for (let i = 0; i < 100 && !g.w; i++) await warte(200)
  if (!g.w) throw new Error('keine Wahrnehmung')
  await warte(3000)
  const { bot } = k
  const spieler = serv.players[0]
  const setze = (platz, name, n = 1) => spieler.inventory.updateSlot(platz, name && new Item(mc.itemsByName[name].id, n))
  const nah = async (f) => { for (let i = 0; i < 30 && !f(); i++) await warte(200); return f() }

  setze(36, 'dirt', 20)
  await warte(1500)
  melde('wird angeboten', g.w.geht.verschanzen?.length === 1, g.w.geht.verschanzen)
  const v = await g.tu('verschanzen', {})
  await warte(1500)
  melde('verschanzen gelingt', v.ok, v.grund)
  melde('danach nicht mehr angeboten', g.w.geht.verschanzen.length === 0)
  melde('drinnen: nur Wand, keine Wesen', g.w.bloecke.length === 1 && g.w.bloecke[0].name === 'wand' && !g.w.wesen.length, g.w.bloecke)
  const r = await g.tu('warten', {})
  melde('warten geht und lässt die Wand stehen', r.ok && g.w.bloecke[0]?.name === 'wand', r.grund)
  const von = bot.entity.position.clone()
  const w = await g.tu('erkunden', {})
  melde('kommt wieder hinaus', w.ok && bot.entity.position.distanceTo(von) > 2, { grund: w.grund, weit: bot.entity.position.distanceTo(von) })
  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  g.ende(); k.stopp()
  process.exit(fehler ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
