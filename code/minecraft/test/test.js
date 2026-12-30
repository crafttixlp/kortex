'use strict'
// Test gegen flying-squid (nachgebauter Server, kein Mojang-Code, keine EULA).
const { warte, bis, waechter, server, bereit, ende } = require('./hilfe')
const { Vec3 } = require('vec3')
const { starte } = require('../src/koerper')
const { gehirn } = require('./gehirn-attrappe')

const PORT = 25599
let fehler = 0
const melde = (name, gut, info) => { if (!gut) fehler++; console.log(`${gut ? 'OK    ' : 'FEHLER'} ${name}`, info ? JSON.stringify(info) : '') }

async function main () {
  waechter(600)
  const { serv, start } = await server({ port: PORT, difficulty: 1 })
  const k = starte({ port: PORT, gehirnPort: 25699, aufmerksamkeit: true, sichtAlt: 500 })
  const g = gehirn(25699)
  await bereit(k, g)
  const { bot } = k
  const spieler = serv.players[0]
  const mc = bot.registry
  // Test-Wesen stehen still: Die Physik von flying-squid 1.12 lässt sie je nach Last durch den Boden fallen.
  // flying-squid 1.12 kennt nicht alle Wesen als "mob": fürs Testen nachtragen.
  const gesetzt = []
  const spawn = async (art, pos) => {
    const d = require('minecraft-data')('1.21.1').entitiesByName[art]
    const mob = serv.initEntity('mob', d.id, spieler.world, pos.clone())
    Object.assign(mob, { uuid: require('crypto').randomUUID(), name: art, health: 20, metadata: [], velocity: new Vec3(0, 0, 0), pitch: 0, headPitch: 0, yaw: 0, gravity: new Vec3(0, -20, 0), terminalvelocity: new Vec3(27, 27, 27), friction: new Vec3(15, 0, 15), size: new Vec3(0.75, 1.75, 0.75) })
    mob.calculatePhysics = async () => ({ position: mob.position, onGround: true })
    mob.updateAndSpawn()
    gesetzt.push(mob)
    await bis(() => Object.values(bot.entities).some((e) => e.name === art && e.position.distanceTo(pos) < 1) && g.w.wesen.some((e) => e.art === art))
  }
  // Auch Besiegte: flying-squid meldet dem Körper ihr Verschwinden sonst nie.
  const leeren = async () => {
    for (const mob of gesetzt.splice(0)) serv.destroyEntity(mob)
    await bis(() => !Object.values(bot.entities).some((e) => e.name === 'zombie' || e.name === 'villager'))
  }
  const zurueck = async () => {
    await spieler.teleport(start.clone())
    await bis(() => bot.entity.position.distanceTo(start) < 0.5 && bot.entity.onGround)
  }
  const namen = ['gehe_zu', 'abbauen', 'graben', 'hinaus', 'platzieren', 'essen', 'herstellen', 'ausruesten', 'angreifen', 'fliehen', 'erkunden', 'truhe_leeren', 'truhe_fuellen', 'schlafen', 'benutzen', 'dorf_suchen', 'dorf_pluendern', 'dorf_angreifen']
  const hallo = g.nachrichten.find((m) => m.typ === 'hallo')
  const gemeldet = hallo?.faehigkeiten.map((f) => f.name) ?? []
  melde('hallo', gemeldet.slice().sort().join() === namen.slice().sort().join() && hallo.reaktionen.join() === 'ausweichen,zuwenden', { gemeldet, reaktionen: hallo?.reaktionen })
  melde('wahrnehmung', true, { ich: g.w.ich, bloecke: g.w.bloecke.length, tageszeit: g.w.tageszeit })

  const fuss = bot.entity.position.floored()
  const bei = (x, y, z) => fuss.offset(x, y, z)
  const setze = async (p, name) => { await serv.setBlock(spieler.world, p, mc.blocksByName[name].defaultState); await bis(() => bot.blockAt(p).name === name) }
  const gib = async (slot, name, n) => {
    const Item = require('prismarine-item')(mc.version.minecraftVersion)
    spieler.inventory.updateSlot(slot, new Item(mc.itemsByName[name].id, n))
    await bis(() => bot.inventory.slots[slot]?.name === name && bot.inventory.slots[slot].count === n)
  }
  const pruefe = async (name, faehigkeit, args, zusatz = () => true) => {
    const r = await g.tu(faehigkeit, args)
    await bis(() => !r.ok || zusatz(), 10000) // die Folgen kommen nach dem Ergebnis an
    melde(name, r.ok && zusatz(), { ok: r.ok, grund: r.grund })
  }

  let z = bei(8, 0, 0)
  await pruefe('gehe_zu', 'gehe_zu', { ort: [z.x, z.y, z.z] }, () => bot.entity.position.distanceTo(z) < 2.5)

  const p0 = bot.entity.position.clone()
  const a = g.starte('erkunden')
  await bis(() => bot.entity.position.distanceTo(p0) > 2); g.abbruch(a.id)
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

  await spawn('zombie', bot.entity.position.offset(6, 0, 0))
  const zombie = g.w.wesen.find((e) => e.art === 'zombie')
  melde('wesen sichtbar', !!zombie, zombie)
  if (zombie) {
    await pruefe('fliehen', 'fliehen', {})
    await leeren()
    await spawn('zombie', bot.entity.position.offset(2, 0, 0))
    await pruefe('angreifen', 'angreifen', { wesen: 'zombie' })
  }

  await leeren()
  await zurueck()
  await pruefe('erkunden', 'erkunden', {})

  // Truhen: flying-squid stürzt bei 1.21.1 beim Öffnen ab, siehe test/logik.js

  await zurueck()
  await spawn('villager', bot.entity.position.offset(10, 0, 10))
  await pruefe('dorf_suchen', 'dorf_suchen', {})
  const pl = await g.tu('dorf_pluendern')
  melde('dorf_pluendern ohne Truhe', !pl.ok && pl.grund === 'keine_truhe', { grund: pl.grund })
  await leeren()
  await spawn('villager', bot.entity.position.offset(2, 0, 0))
  k.dorf = bot.entity.position.floored()
  await pruefe('dorf_angreifen', 'dorf_angreifen', {})

  // Aufmerksamkeit: taucht während einer Handlung etwas auf, kommt ein Signal
  await leeren()
  await zurueck()
  await warte(11000) // so lange muss ein Wesen weg sein, damit es wieder neu ist (aufmerksamkeit.js VERGESSEN)
  const marke = g.nachrichten.length
  const p2 = bot.entity.position.clone()
  const lauf = g.starte('erkunden')
  await bis(() => bot.entity.position.distanceTo(p2) > 1)
  const signal = () => g.nachrichten.slice(marke).find((m) => m.typ === 'ereignis' && m.art === 'signal' && m.daten.namen.includes('wesen:zombie'))
  await spawn('zombie', bot.entity.position.floored().offset(5, 0, 0))
  const sig = await bis(signal, 5000)
  melde('signal', !!sig, sig?.daten)
  g.abbruch(lauf.id); await lauf.fertig
  const zom = () => Object.values(bot.entities).find((e) => e.name === 'zombie')
  const vorher = zom() ? bot.entity.position.distanceTo(zom().position) : 0
  await pruefe('ausweichen', 'ausweichen', {}, () => !zom() || bot.entity.position.distanceTo(zom().position) > vorher + 3)
  await pruefe('zuwenden', 'zuwenden', { signal: 'wesen:zombie' })

  // Baum wie in der Welt: Stamm, ringsum Laub
  await leeren()
  await zurueck()
  const fussNeu = bot.entity.position.floored()
  const stamm = fussNeu.offset(9, 0, 0)
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y <= 4; y++) if (x || z) await serv.setBlock(spieler.world, stamm.offset(x, y, z), mc.blocksByName.jungle_leaves.defaultState)
  for (let y = 0; y <= 6; y++) await serv.setBlock(spieler.world, stamm.offset(0, y, 0), mc.blocksByName.jungle_log.defaultState)
  await bis(() => g.w.bloecke.some((b) => b.name === 'jungle_log'))
  melde('Stamm im Laub wird gemeldet', g.w.bloecke.some((b) => b.name === 'jungle_log'), g.w.bloecke.filter((b) => /log/.test(b.name)))
  await pruefe('gehe_zu Stamm', 'gehe_zu', { ort: [stamm.x, stamm.y + 2, stamm.z] })
  const holz = () => bot.inventory.items().filter((i) => i.name === 'jungle_log').reduce((n, i) => n + i.count, 0)
  const vorherHolz = holz()
  bot.unequip && await bot.unequip('hand')
  await pruefe('abbauen Stamm im Laub, leere Hand, Holz im Inventar', 'abbauen', { block: 'jungle_log' }, () => holz() > vorherHolz)

  melde('ereignisse', true, [...new Set(g.nachrichten.filter((m) => m.typ === 'ereignis').map((m) => m.art))])
  console.log(fehler ? `${fehler} fehlgeschlagen` : 'alles bestanden')
  await ende(fehler ? 1 : 0, { koerper: [k], gehirne: [g], serv })
}
main().catch((e) => { console.error(e); process.exit(1) })
