'use strict'
// Test gegen flying-squid (nachgebauter Server, kein Mojang-Code, keine EULA).
const { createMCServer } = require('flying-squid')
const { Vec3 } = require('vec3')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const PORT = 25599
let fehler = 0
const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }

async function main () {
  const serv = createMCServer({
    motd: 'test', port: PORT, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 1,
    worldFolder: undefined, generation: { name: 'superflat', options: {} }, kickTimeout: 60000, plugins: {}, modpe: false,
    'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true,
    'max-entities': 100, version: '1.21.1'
  })
  await new Promise((resolve) => serv.once('listening', resolve))
  // flying-squid 1.12 kennt nicht alle Wesen als "mob": fürs Testen nachtragen.
  let bot
  const spawn = (art, pos) => {
    const d = require('minecraft-data')('1.21.1').entitiesByName[art]
    const mob = serv.initEntity('mob', d.id, spieler.world, pos)
    Object.assign(mob, { uuid: require('crypto').randomUUID(), name: art, health: 20, metadata: [], velocity: new Vec3(0, 0, 0), pitch: 0, headPitch: 0, yaw: 0, gravity: new Vec3(0, -20, 0), terminalvelocity: new Vec3(27, 27, 27), friction: new Vec3(15, 0, 15), size: new Vec3(0.75, 1.75, 0.75) })
    mob.updateAndSpawn()
  }
  const k = starte({ port: PORT, gehirnPort: 25699, aufmerksamkeit: true, sichtAlt: 500 })
  const g = gehirn(25699)
  for (let i = 0; i < 100 && !g.w; i++) await warte(200)
  if (!g.w) throw new Error('keine Wahrnehmung')
  await warte(3000)
  ;({ bot } = k)
  const spieler = serv.players[0]
  const mc = bot.registry
  melde('hallo', g.nachrichten.some((m) => m.typ === 'hallo' && m.faehigkeiten.length === 17 && m.reaktionen.join() === 'ausweichen,zuwenden'))
  melde('wahrnehmung', true, { ich: g.w.ich, bloecke: g.w.bloecke.length, tageszeit: g.w.tageszeit })

  const fuss = bot.entity.position.floored()
  const bei = (x, y, z) => fuss.offset(x, y, z)
  const setze = async (p, name) => { await serv.setBlock(spieler.world, p, mc.blocksByName[name].defaultState); await warte(300) }
  const gib = async (slot, name, n) => {
    const Item = require('prismarine-item')(mc.version.minecraftVersion)
    spieler.inventory.updateSlot(slot, new Item(mc.itemsByName[name].id, n))
    await warte(500)
  }
  const pruefe = async (name, faehigkeit, args, zusatz = () => true) => {
    const r = await g.tu(faehigkeit, args)
    await warte(500)
    melde(name, r.ok && zusatz(), { ok: r.ok, grund: r.grund })
  }

  let z = bei(8, 0, 0)
  await pruefe('gehe_zu', 'gehe_zu', { ort: [z.x, z.y, z.z] }, () => bot.entity.position.distanceTo(z) < 2.5)

  const a = g.starte('erkunden')
  await warte(800); g.abbruch(a.id)
  const r = await a.fertig
  const p1 = bot.entity.position.clone(); await warte(1500)
  melde('abbruch', !r.ok && r.grund === 'abgebrochen' && bot.entity.position.distanceTo(p1) < 1.5, { grund: r.grund })

  const b1 = bot.entity.position.floored().offset(3, 0, 0)
  await setze(b1, 'oak_log')
  await pruefe('abbauen', 'abbauen', { block: 'oak_log' }, () => bot.blockAt(b1).name === 'air')

  await gib(36, 'dirt', 8)
  const zahl = () => bot.inventory.items().filter((i) => i.name === 'dirt').reduce((n, i) => n + i.count, 0)
  await pruefe('platzieren', 'platzieren', { gegenstand: 'dirt' }, () => zahl() === 7)

  await gib(37, 'iron_sword', 1)
  await pruefe('ausruesten', 'ausruesten', { gegenstand: 'iron_sword' }, () => bot.heldItem?.name === 'iron_sword')

  // essen und herstellen kann flying-squid nicht: siehe test/logik.js

  spawn('zombie', bot.entity.position.offset(6, 0, 0))
  await warte(1500)
  const zombie = g.w.wesen.find((e) => e.art === 'zombie')
  melde('wesen sichtbar', !!zombie, zombie)
  if (zombie) {
    await pruefe('fliehen', 'fliehen', {})
    for (const e of Object.values(serv.entities)) if (e.type === 'mob') serv.destroyEntity(e)
    spawn('zombie', bot.entity.position.offset(2, 0, 0))
    await warte(1500)
    await pruefe('angreifen', 'angreifen', { wesen: 'zombie' })
  }

  await pruefe('erkunden', 'erkunden', {})

  // Truhen: flying-squid stürzt bei 1.21.1 beim Öffnen ab, siehe test/logik.js

  spawn('villager', bot.entity.position.offset(10, 0, 10))
  await warte(1500)
  await pruefe('dorf_suchen', 'dorf_suchen', {})
  const pl = await g.tu('dorf_pluendern')
  melde('dorf_pluendern ohne Truhe', !pl.ok && pl.grund === 'keine_truhe', { grund: pl.grund })
  for (const e of Object.values(serv.entities)) if (e.type === 'mob') serv.destroyEntity(e)
  await warte(500)
  spawn('villager', bot.entity.position.offset(2, 0, 0))
  await warte(1500)
  k.dorf = bot.entity.position.floored()
  await pruefe('dorf_angreifen', 'dorf_angreifen', {})

  // Aufmerksamkeit: taucht während einer Handlung etwas auf, kommt ein Signal
  for (const e of Object.values(serv.entities)) if (e.type === 'mob') serv.destroyEntity(e)
  await warte(11000)
  const lauf = g.starte('erkunden')
  await warte(500)
  spawn('zombie', bot.entity.position.offset(5, 0, 0))
  await warte(1000)
  const sig = g.nachrichten.find((m) => m.typ === 'ereignis' && m.art === 'signal' && m.daten.namen.includes('wesen:zombie'))
  melde('signal', !!sig, sig?.daten)
  g.abbruch(lauf.id); await lauf.fertig
  const zom = () => Object.values(bot.entities).find((e) => e.name === 'zombie')
  const vorher = zom() ? bot.entity.position.distanceTo(zom().position) : 0
  await pruefe('ausweichen', 'ausweichen', {}, () => !zom() || bot.entity.position.distanceTo(zom().position) > vorher + 3)
  await pruefe('zuwenden', 'zuwenden', { signal: 'wesen:zombie' })

  // Baum wie in der Welt: Stamm, ringsum Laub
  for (const e of Object.values(serv.entities)) if (e.type === 'mob') serv.destroyEntity(e)
  const fussNeu = bot.entity.position.floored()
  const stamm = fussNeu.offset(9, 0, 0)
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y <= 4; y++) if (x || z) await serv.setBlock(spieler.world, stamm.offset(x, y, z), mc.blocksByName.jungle_leaves.defaultState)
  for (let y = 0; y <= 6; y++) await serv.setBlock(spieler.world, stamm.offset(0, y, 0), mc.blocksByName.jungle_log.defaultState)
  await warte(1500)
  melde('Stamm im Laub wird gemeldet', g.w.bloecke.some((b) => b.name === 'jungle_log'), g.w.bloecke.filter((b) => /log/.test(b.name)))
  await pruefe('gehe_zu Stamm', 'gehe_zu', { ort: [stamm.x, stamm.y + 2, stamm.z] })
  const holz = () => bot.inventory.items().filter((i) => i.name === 'jungle_log').reduce((n, i) => n + i.count, 0)
  const vorherHolz = holz()
  bot.unequip && await bot.unequip('hand')
  await pruefe('abbauen Stamm im Laub, leere Hand, Holz im Inventar', 'abbauen', { block: 'jungle_log' }, () => holz() > vorherHolz)

  melde('ereignisse', true, [...new Set(g.nachrichten.filter((m) => m.typ === 'ereignis').map((m) => m.art))])
  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  g.ende(); k.stopp()
  process.exit(fehler ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
