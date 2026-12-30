'use strict'
// Ende zu Ende gegen flying-squid: verschanzen, drinnen warten und wieder hinaus.
const { bis, neueSicht, waechter, server, bereit, ende } = require('./hilfe')
const { Vec3 } = require('vec3')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const PORT = 25596
let fehler = 0
const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }

async function main () {
  const mc = require('prismarine-registry')('1.21.1')
  const Item = require('prismarine-item')('1.21.1')
  waechter(600)
  const { serv } = await server({ port: PORT, stein: 12 })
  const k = starte({ port: PORT, gehirnPort: 25696, extra: ["verschanzen"] })
  const g = gehirn(25696)
  await bereit(k, g)
  const { bot } = k
  const spieler = serv.players[0]
  const setze = (platz, name, n = 1) => spieler.inventory.updateSlot(platz, name && new Item(mc.itemsByName[name].id, n))

  setze(36, 'dirt', 20)
  await bis(() => g.w.geht.verschanzen?.length === 1)
  melde('wird angeboten', g.w.geht.verschanzen?.length === 1, g.w.geht.verschanzen)
  const v = await g.tu('verschanzen', {})
  await bis(() => g.w.geht.verschanzen?.length === 0 && g.w.bloecke[0]?.name === 'wand')
  melde('verschanzen gelingt', v.ok, v.grund)
  melde('danach nicht mehr angeboten', g.w.geht.verschanzen.length === 0)
  melde('drinnen: nur Wand, keine Wesen', g.w.bloecke.length === 1 && g.w.bloecke[0].name === 'wand' && !g.w.wesen.length, g.w.bloecke)
  const r = await g.tu('warten', {})
  await neueSicht(g)
  melde('warten geht und lässt die Wand stehen', r.ok && g.w.bloecke[0]?.name === 'wand', r.grund)
  const von = bot.entity.position.clone()
  const w = await g.tu('erkunden', {})
  melde('kommt wieder hinaus', w.ok && bot.entity.position.distanceTo(von) > 2, { grund: w.grund, weit: bot.entity.position.distanceTo(von) })
  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  await ende(fehler ? 1 : 0, { koerper: [k], gehirne: [g], serv })
}
main().catch((e) => { console.error(e); process.exit(1) })
