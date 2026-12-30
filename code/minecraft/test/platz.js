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
  const k = starte({ port: PORT, gehirnPort: 25696, wegwerfen: true })
  const g = gehirn(25696)
  for (let i = 0; i < 100 && !g.w; i++) await warte(200)
  if (!g.w) throw new Error('keine Wahrnehmung')
  await warte(3000)
  const { bot } = k
  const spieler = serv.players[0]
  const setze = (platz, name, n = 1) => spieler.inventory.updateSlot(platz, name && new Item(mc.itemsByName[name].id, n))
  const nah = async (f) => { for (let i = 0; i < 30 && !f(); i++) await warte(200); return f() }

  melde('Körper meldet, wozu wegwerfen gut ist', g.nachrichten.find((m) => m.typ === 'hallo').faehigkeiten.find((f) => f.name === 'wegwerfen')?.hilft?.[0] === 'platz')
  setze(36, 'stone_pickaxe'); setze(37, 'wooden_pickaxe'); setze(38, 'oak_button', 5); setze(39, 'crafting_table'); setze(40, 'bow')
  await warte(1500)
  melde('mit Platz wird nichts angeboten', g.w.geht.wegwerfen.length === 0, g.w.geht.wegwerfen)
  const f = await g.tu('wegwerfen', { gegenstand: 'oak_button' })
  melde('mit Platz wirft er nichts weg', !f.ok, f.grund)

  // In den Fels: eng ummauert, ein Block breit, zwei hoch
  const p = bot.entity.position.floored()
  const stein = mc.blocksByName.stone.defaultState
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) for (let y = -1; y <= 3; y++) if (x || z || y < 0 || y > 1) await serv.setBlock(serv.overworld, p.offset(x, y, z), stein)
  await warte(1500)
  const knopf = await g.tu('platzieren', { gegenstand: 'oak_button' })
  melde('für einen Knopf schlägt er keine Nische', !knopf.ok && knopf.grund === 'kein_freier_platz', knopf.grund)
  const t = await g.tu('platzieren', { gegenstand: 'crafting_table' })
  const tisch = () => bot.findBlock({ matching: mc.blocksByName.crafting_table.id, maxDistance: 4 })
  melde('Werkbank im engen Stollen', t.ok && !!(await nah(tisch)), { ok: t.ok, grund: t.grund, wo: tisch()?.position })

  for (let i = 9; i < 45; i++) if (i < 36 || i > 40) setze(i, 'dirt', 64)
  setze(39, 'dirt', 64)
  await nah(() => bot.inventory.emptySlotCount() === 0)
  await warte(1500)
  const angebot = g.w.geht.wegwerfen
  melde('voll: bietet Entbehrliches an', angebot.includes('oak_button') && angebot.includes('wooden_pickaxe') && !angebot.includes('stone_pickaxe') && !angebot.includes('bow'), angebot)
  const voll = await g.tu('abbauen', { block: 'stone' })
  melde('abbauen meldet inventar_voll', !voll.ok && voll.grund === 'inventar_voll', voll.grund)
  const w = await g.tu('wegwerfen', { gegenstand: 'wooden_pickaxe' })
  await warte(1000)
  melde('wegwerfen macht Platz', w.ok && !bot.inventory.items().some((i) => i.name === 'wooden_pickaxe') && bot.inventory.emptySlotCount() === 1, { ok: w.ok, grund: w.grund, frei: bot.inventory.emptySlotCount() })
  setze(37, null) // flying-squid führt den Wurf im eigenen Inventar nicht nach
  await warte(500)
  const nochmal = await g.tu('abbauen', { block: 'stone' })
  await warte(1500)
  melde('danach bringt abbauen wieder etwas', nochmal.ok && bot.inventory.items().some((i) => i.name === 'cobblestone'), { grund: nochmal.grund })
  const gut = await g.tu('wegwerfen', { gegenstand: 'stone_pickaxe' })
  melde('die beste Spitzhacke bleibt', !gut.ok, gut.grund)

  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  g.ende(); k.stopp()
  process.exit(fehler ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
