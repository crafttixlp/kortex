'use strict'
// Ende zu Ende gegen flying-squid: volles Inventar (wegwerfen, inventar_voll) und Werkbank im engen Stollen aufstellen.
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
  const k = starte({ port: PORT, gehirnPort: 25696, wegwerfen: true })
  const g = gehirn(25696)
  await bereit(k, g)
  const { bot } = k
  const spieler = serv.players[0]
  const setze = (platz, name, n = 1) => spieler.inventory.updateSlot(platz, name && new Item(mc.itemsByName[name].id, n))
  const liegt = (platz, name) => bis(() => (bot.inventory.slots[platz]?.name ?? null) === name)

  melde('Körper meldet, wozu wegwerfen gut ist', g.nachrichten.find((m) => m.typ === 'hallo').faehigkeiten.find((f) => f.name === 'wegwerfen')?.hilft?.[0] === 'platz')
  setze(36, 'stone_pickaxe'); setze(37, 'wooden_pickaxe'); setze(38, 'oak_button', 5); setze(39, 'crafting_table'); setze(40, 'bow')
  await liegt(40, 'bow')
  await neueSicht(g)
  melde('mit Platz wird nichts angeboten', g.w.geht.wegwerfen.length === 0, g.w.geht.wegwerfen)
  const f = await g.tu('wegwerfen', { gegenstand: 'oak_button' })
  melde('mit Platz wirft er nichts weg', !f.ok, f.grund)

  // In den Fels: eng ummauert, ein Block breit, zwei hoch
  const p = bot.entity.position.floored()
  const stein = mc.blocksByName.stone.defaultState
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) for (let y = -1; y <= 3; y++) if (x || z || y < 0 || y > 1) await serv.setBlock(serv.overworld, p.offset(x, y, z), stein)
  await bis(() => bot.blockAt(p.offset(3, 3, 3)).name === 'stone')
  await neueSicht(g)
  const knopf = await g.tu('platzieren', { gegenstand: 'oak_button' })
  melde('für einen Knopf schlägt er keine Nische', !knopf.ok && knopf.grund === 'kein_freier_platz', knopf.grund)
  const t = await g.tu('platzieren', { gegenstand: 'crafting_table' })
  const tisch = () => bot.findBlock({ matching: mc.blocksByName.crafting_table.id, maxDistance: 4 })
  melde('Werkbank im engen Stollen', t.ok && !!(await bis(tisch, 6000)), { ok: t.ok, grund: t.grund, wo: tisch()?.position })

  for (let i = 9; i < 45; i++) if (i < 36 || i > 40) setze(i, 'dirt', 64)
  setze(39, 'dirt', 64)
  await bis(() => bot.inventory.emptySlotCount() === 0 && g.w.geht.wegwerfen.includes('oak_button'))
  const angebot = g.w.geht.wegwerfen
  melde('voll: bietet Entbehrliches an', angebot.includes('oak_button') && angebot.includes('wooden_pickaxe') && !angebot.includes('stone_pickaxe') && !angebot.includes('bow'), angebot)
  const voll = await g.tu('abbauen', { block: 'stone' })
  melde('abbauen meldet inventar_voll', !voll.ok && voll.grund === 'inventar_voll', voll.grund)
  const w = await g.tu('wegwerfen', { gegenstand: 'wooden_pickaxe' })
  await bis(() => bot.inventory.emptySlotCount() === 1, 10000)
  melde('wegwerfen macht Platz', w.ok && !bot.inventory.items().some((i) => i.name === 'wooden_pickaxe') && bot.inventory.emptySlotCount() === 1, { ok: w.ok, grund: w.grund, frei: bot.inventory.emptySlotCount() })
  setze(37, null) // flying-squid führt den Wurf im eigenen Inventar nicht nach
  await liegt(37, null)
  const nochmal = await g.tu('abbauen', { block: 'stone' })
  await bis(() => bot.inventory.items().some((i) => i.name === 'cobblestone'), 10000)
  melde('danach bringt abbauen wieder etwas', nochmal.ok && bot.inventory.items().some((i) => i.name === 'cobblestone'), { grund: nochmal.grund })
  const gut = await g.tu('wegwerfen', { gegenstand: 'stone_pickaxe' })
  melde('die beste Spitzhacke bleibt', !gut.ok, gut.grund)

  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  await ende(fehler ? 1 : 0, { koerper: [k], gehirne: [g], serv })
}
main().catch((e) => { console.error(e); process.exit(1) })
