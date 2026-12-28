'use strict'
// essen und herstellen mit Attrappen-Spieler (flying-squid kann beides nicht).
const assert = require('assert')
const { FAEHIGKEITEN } = require('../src/faehigkeiten')
const registry = require('prismarine-registry')('1.21.1')

const signal = new AbortController().signal
const ids = registry.itemsByName
let gegessen = false; let gebaut = 0
const rezept = { result: { count: 4 }, requiresTable: false, delta: [{ id: ids.oak_log.id, count: -1 }] }
let holz = 1
const bot = {
  registry,
  food: 10,
  inventory: { items: () => [{ name: 'bread' }], count: (id) => id === ids.oak_log.id ? holz : gebaut * 4 },
  equip: async () => {},
  consume: async () => { gegessen = true },
  recipesFor: () => holz ? [rezept] : [],
  recipesAll: () => [rezept],
  craft: async () => { gebaut++; holz-- },
  findBlock: () => null
}

async function main () {
  await FAEHIGKEITEN.essen[0]({ bot }, { gegenstand: 'bread' }, signal)
  assert(gegessen)
  await FAEHIGKEITEN.herstellen[0]({ bot }, { gegenstand: 'oak_planks' }, signal)
  assert.strictEqual(gebaut, 1)
  await assert.rejects(FAEHIGKEITEN.herstellen[0]({ bot }, { gegenstand: 'oak_planks' }, signal), (e) => e.message === 'material_fehlt' && e.fehlt.oak_log === 1)
  for (const n of FAEHIGKEITEN.herstellen[1][0].werte) assert(ids[n], n)
  // Truhe leeren und Dorf plündern
  const { Vec3 } = require('vec3')
  const p = new Vec3(1, 0, 0)
  let inhalt = [{ type: ids.emerald.id, count: 5 }]
  const truhenBot = {
    registry,
    entity: { position: new Vec3(0, 0, 0) },
    world: {},
    pathfinder: { goto: async () => {} },
    findBlock: () => ({ name: 'chest', position: p }),
    findBlocks: () => [p],
    blockAt: () => ({ name: 'chest', position: p }),
    openContainer: async () => ({ containerItems: () => inhalt, withdraw: async () => { inhalt = [] }, close () {} })
  }
  const k = { bot: truhenBot, dorf: p }
  assert.strictEqual(await FAEHIGKEITEN.truhe_leeren[0](k, {}, signal), 'genommen: 5')
  await assert.rejects(FAEHIGKEITEN.truhe_leeren[0](k, {}, signal), /truhe_leer/)
  inhalt = [{ type: ids.bread.id, count: 2 }]
  assert.strictEqual(await FAEHIGKEITEN.dorf_pluendern[0](k, {}, signal), 'truhen: 1, genommen: 2')
  // Dorfsuche in Häppchen: erst "noch nichts", Stand bleibt erhalten
  const leer = { registry, entity: { position: new Vec3(0, 0, 0) }, nearestEntity: () => null, findBlock: () => null, findBlocks: () => [], pathfinder: { goto: async () => {} } }
  const ks = { bot: leer, opt: { haeppchen: 0 }, spirale: null }
  await assert.rejects(FAEHIGKEITEN.dorf_suchen[0](ks, {}, signal), /noch_nichts_gefunden/)
  assert(ks.spirale)
  // Besatzmaterial (1.21.1) wird nach der Reparatur richtig gelesen
  require('../src/protokoll-fix').repariere('1.21.1')
  const { ProtoDefCompiler } = require('protodef').Compiler
  const mcData = require('minecraft-data')('1.21.1')
  const compiler = new ProtoDefCompiler()
  compiler.addTypes(require('minecraft-protocol/src/datatypes/compiler-minecraft'))
  compiler.addProtocol(mcData.protocol, ['play', 'toClient'])
  require('prismarine-nbt').addTypesToCompiler('big', compiler)
  const proto = compiler.compileProtoDefSync()
  const text = (t) => Buffer.concat([Buffer.from([t.length]), Buffer.from(t)])
  const index = Buffer.alloc(4); index.writeFloatBE(0.7)
  const nbtText = Buffer.from([8, 0, 1, 65])
  const bytes = Buffer.concat([text('redstone'), Buffer.from([5]), index, Buffer.from([1]), text('minecraft:iron'), text('dunkel'), nbtText])
  const gelesen = proto.read(bytes, 0, 'ArmorTrimMaterial')
  assert.strictEqual(gelesen.size, bytes.length)
  assert.strictEqual(gelesen.value.overrideArmorAssets[0].value, 'dunkel')
  // Abbauen: Vergrabenes wird gemeldet; lehnt der Server ab, bleibt die Stelle gesperrt
  const erz = { name: 'oak_log', canHarvest: () => true, boundingBox: 'block' }
  let luft = false
  const grabBot = {
    registry, entity: { position: new Vec3(0, 0, 0) }, world: {},
    findBlocks: () => [p],
    blockAt: (q) => q.equals(p) ? erz : { name: luft ? 'air' : 'stone', boundingBox: luft ? 'empty' : 'block' },
    pathfinder: { goto: async () => {}, bestHarvestTool: () => null }, canDigBlock: () => true, dig: async () => {}
  }
  const kg = { bot: grabBot }
  await assert.rejects(FAEHIGKEITEN.abbauen[0](kg, { block: 'oak_log' }, signal), /kein_freiliegender_block/)
  luft = true
  await assert.rejects(FAEHIGKEITEN.abbauen[0](kg, { block: 'oak_log' }, signal), /server_lehnt_ab/)
  await assert.rejects(FAEHIGKEITEN.abbauen[0](kg, { block: 'oak_log' }, signal), /nur_geschuetzte_bloecke/)
  // Aus den echten Protokollen (27.12.):
  // 1) PartialReadError beim Beitritt: ein unlesbares Rezept-/Erfolgspaket stört nicht mehr.
  for (const name of ['packet_advancements', 'packet_declare_recipes']) {
    const c = new ProtoDefCompiler()
    c.addTypes(require('minecraft-protocol/src/datatypes/compiler-minecraft'))
    c.addProtocol(mcData.protocol, ['play', 'toClient'])
    require('prismarine-nbt').addTypesToCompiler('big', c)
    const muell = Buffer.from([1, 0xff, 0xff, 0x7f, 5])
    assert.strictEqual(c.compileProtoDefSync().read(muell, 0, name).size, muell.length, name)
  }
  // 2) dorf_suchen lief 7 Häppchen: auch wenn der Spieler nicht vom Fleck kommt, ist nach dreien Schluss.
  const fest = { ...leer, pathfinder: { goto: async () => { throw Object.assign(new Error(), { name: 'NoPath' }) } } }
  const kf = { bot: fest, opt: { haeppchen: 0 }, spirale: null }
  for (const grund of [/noch_nichts/, /noch_nichts/, /kein_dorf_gefunden/]) await assert.rejects(FAEHIGKEITEN.dorf_suchen[0](kf, {}, signal), grund)
  // 3) essen:dirt
  await assert.rejects(FAEHIGKEITEN.essen[0]({ bot: { ...bot, inventory: { items: () => [{ name: 'dirt' }] } } }, { gegenstand: 'dirt' }, signal), /nicht_essbar/)
  // Protokoll v3: Unsetzbares und nutzloses Ausrüsten
  const mit = (name) => ({ bot: { ...bot, heldItem: null, inventory: { items: () => [{ name }] } } })
  await assert.rejects(FAEHIGKEITEN.platzieren[0](mit('coal'), { gegenstand: 'coal' }, signal), /nicht_platzierbar/)
  await assert.rejects(FAEHIGKEITEN.ausruesten[0](mit('leather'), { gegenstand: 'leather' }, signal), /nicht_ausruestbar/)
  await FAEHIGKEITEN.ausruesten[0](mit('iron_sword'), { gegenstand: 'iron_sword' }, signal)
  // Echter Lesefehler vom Server (lesefehler-Kortex.bin, 16 Bytes): Metadaten eines geworfenen Tranks
  const c2 = new ProtoDefCompiler()
  c2.addTypes(require('minecraft-protocol/src/datatypes/compiler-minecraft'))
  c2.addProtocol(mcData.protocol, ['play', 'toClient'])
  require('prismarine-nbt').addTypesToCompiler('big', c2)
  const echt = Buffer.from('58ed43080701860901001f011a0000ff', 'hex')
  const paket = c2.compileProtoDefSync().read(echt, 0, 'packet')
  assert.strictEqual(paket.size, echt.length)
  assert.strictEqual(paket.value.name, 'entity_metadata')
  // Aus dem 10er-Lauf: nie ein Ding angreifen (Rauswurf)
  const ding = { id: 7, name: 'item', position: new Vec3(1, 0, 0) }
  await assert.rejects(FAEHIGKEITEN.angreifen[0]({ bot: { entities: { 7: ding }, entity: {}, nearestEntity: () => ding }, opt: {} }, { wesen: 'item' }, signal), /kein_gegner/)
  // Aus dem 10er-Lauf: im Wasser Richtung Ufer schwimmen
  const { befreien } = require('../src/befreien')
  const gedrueckt = []; let blick
  const nass = {
    entity: { position: new Vec3(0, 62, 0) },
    blockAt: (q) => q.x >= 3 ? (q.y <= 61 ? { name: 'sand', boundingBox: 'block' } : { name: 'air', boundingBox: 'empty' }) : { name: q.y <= 62 ? 'water' : 'air', boundingBox: 'empty' },
    lookAt: async (p) => { blick = p }, look: async () => {}, setControlState: (n, an) => gedrueckt.push(n), clearControlStates: () => gedrueckt.push('los')
  }
  await befreien(nass, 1, async () => {})
  assert(blick.x > 3 && gedrueckt.includes('jump') && gedrueckt.includes('forward') && gedrueckt.at(-1) === 'los')
  await neues()
  // Luft holen: offen nach oben = nur schwimmen, unter einer Decke = zur offenen Säule daneben.
  const { luftZiel } = require('../src/befreien')
  const see = (decke) => ({
    entity: { position: new Vec3(0, 0, 0) },
    blockAt: (p) => (p.y >= 3 ? { name: 'air', boundingBox: 'empty' } : decke && p.y === 2 && p.x === 0 && p.z === 0 ? { name: 'stone', boundingBox: 'block' } : { name: 'water', boundingBox: 'empty' })
  })
  assert.strictEqual(luftZiel(see(false)), null)
  assert(luftZiel(see(true)))

  // Rezepte: auch Dinge außerhalb der festen Liste werden angeboten, sobald sie gehen.
  const { geht } = require('../src/geht')
  const reg = require('prismarine-registry')('1.21.1')
  const Rezept = require('prismarine-recipe')(reg).Recipe
  const bei = { registry: reg, food: 20, time: { timeOfDay: 0 }, entity: { position: new Vec3(0, 0, 0) }, blockAt: () => null, findBlock: () => null,
    recipesFor: (id) => Rezept.find(id, null).filter((r) => !r.requiresTable && r.delta.every((d) => d.count > 0 || d.id === reg.itemsByName.oak_planks.id)) }
  const g = geht({ bot: bei }, { oak_planks: 4 }, [], [])
  assert(g.herstellen.includes('oak_button'), g.herstellen.join())

  // gehe_zu: Erz tief unten darf nicht als "ok" gelten, nur weil er darüber steht.
  const tief = { entity: { position: new Vec3(0, 75, 0) }, blockAt: () => ({ boundingBox: 'block' }) }
  await assert.rejects(FAEHIGKEITEN.gehe_zu[0]({ bot: { ...tief, pathfinder: { goto: async () => { throw Object.assign(new Error(), { name: 'NoPath' }) } } } }, { ort: [0, 7, 0] }, signal), /kein_weg/)
  await assert.rejects(FAEHIGKEITEN.gehe_zu[0]({ bot: { ...tief, pathfinder: { goto: async () => {} } } }, { ort: [0, 7, 0] }, signal), /nicht_angekommen/)

  console.log('logik: alles bestanden')
}

async function neues () {
  const { Vec3 } = require('vec3')
  const { welt } = require('./welt-attrappe')
  const { bloecke } = require('../src/koerper')
  const { geht } = require('../src/geht')
  const { braucht, merke } = require('../src/braucht')
  const Recipe = require('prismarine-recipe')(registry).Recipe
  const name = (n) => registry.blocksByName[n].id
  const stapel = (inv) => Object.entries(inv).filter(([, c]) => c > 0).map(([n, count]) => ({ name: n, type: ids[n].id, count }))

  // 1) Stein: nur frei liegend und sichtbar, höchstens 3 je Name, verdrängt nichts
  const boden = (x, y, z) => y > 63 ? 'air' : y === 63 ? 'grass_block' : y > 59 ? 'dirt' : (x + z * 3 + y * 7) % 11 === 0 ? 'andesite' : 'stone'
  const flach = welt(boden, { von: 30 })
  assert.deepStrictEqual(bloecke(flach), [], 'vergrabener Stein')
  const grube = welt((x, y, z) => {
    if (x >= 1 && x < 9 && z >= -3 && z < 4 && y > 57) return 'air' // offene Grube
    if (x === -10 && y === 50 && z === 0) return 'air' // Höhle: frei, aber unsichtbar
    if (y === 64 && z === 6 && x < 6) return 'oak_log'
    return boden(x, y, z)
  }, { von: 30 })
  let gesehen = bloecke(grube)
  const anzahl = (n) => gesehen.filter((b) => b.name === n).length
  assert.strictEqual(anzahl('stone'), 3)
  assert.strictEqual(anzahl('andesite'), 3)
  assert.strictEqual(anzahl('oak_log'), 3)
  for (const b of gesehen.filter((b) => b.name !== 'oak_log')) assert(b.pos[0] >= 0 && b.pos[0] <= 9 && b.pos[1] < 60, 'nur an der Grube: ' + b.pos)
  // abbauen findet den frei liegenden Stein, auch wenn die nächsten 64 vergraben sind
  grube.pathfinder = { goto: async () => {}, bestHarvestTool: () => null }
  Object.assign(grube, { canDigBlock: () => true, dig: async (b) => grube.world.setBlockStateId(b.position, 0), equip: async () => {}, heldItem: { type: ids.wooden_pickaxe.id } })
  assert.strictEqual(await FAEHIGKEITEN.abbauen[0]({ bot: grube }, { block: 'stone' }, signal), 'stone')
  // Zeit: viele Höhlen (schlimmster Fall), einmal warmlaufen
  const hoehlig = welt((x, y, z) => y < 60 && (x * 31 + y * 17 + z * 13) % 97 === 0 ? 'air' : boden(x, y, z), { von: 0 })
  for (const [art, w] of [['flach', flach], ['Grube', grube], ['Höhlen', hoehlig]]) {
    bloecke(w)
    const t = process.hrtime.bigint()
    for (let i = 0; i < 10; i++) bloecke(w)
    console.log(`bloecke() ${art}: ${(Number(process.hrtime.bigint() - t) / 1e7).toFixed(1)} ms`)
  }

  // 2) Schmelzen über herstellen
  const ofenBot = (inv, { ofen = true, liefert = true, fach = [null, null, null] } = {}) => {
    const log = []
    const b = {
      registry,
      inventory: { items: () => stapel(inv), count: (id) => inv[registry.items[id].name] || 0 },
      world: {},
      pathfinder: { goto: async () => {} },
      findBlock: () => ofen ? { name: 'furnace', position: new Vec3(1, 0, 0) } : null,
      blockAt: (p) => ({ name: 'furnace', position: p }),
      openFurnace: async () => {
        const leg = (i) => async (id, meta, count) => {
          const n = registry.items[id].name
          assert(inv[n] >= count, n)
          inv[n] -= count
          fach[i] = { name: n, count: (fach[i]?.count ?? 0) + count }
          log.push(`${i ? 'fuel' : 'input'} ${n} ${count}`)
          if (liefert && fach[0] && fach[1]) {
            const aus = { raw_iron: 'iron_ingot', oak_log: 'charcoal', beef: 'cooked_beef' }[fach[0].name]
            fach[2] = { name: aus, count: fach[0].count }; fach[0] = null
          }
        }
        const nimm = (i) => async () => { inv[fach[i].name] = (inv[fach[i].name] || 0) + fach[i].count; log.push(`take ${i} ${fach[i].name}`); fach[i] = null }
        return { inputItem: () => fach[0], fuelItem: () => fach[1], outputItem: () => fach[2], putInput: leg(0), putFuel: leg(1), takeInput: nimm(0), takeFuel: nimm(1), takeOutput: nimm(2), close: () => log.push('zu') }
      }
    }
    return { bot: b, log, inv }
  }
  const schmelze = (o, g, opt = {}, s = signal) => FAEHIGKEITEN.herstellen[0]({ bot: o.bot, opt }, { gegenstand: g }, s)
  let o = ofenBot({ raw_iron: 2, oak_planks: 3 })
  await schmelze(o, 'iron_ingot')
  assert.deepStrictEqual(o.log, ['fuel oak_planks 1', 'input raw_iron 1', 'take 2 iron_ingot', 'zu'])
  assert.strictEqual(o.inv.iron_ingot, 1)
  await assert.rejects(schmelze(ofenBot({ raw_iron: 1, coal: 1 }, { ofen: false }), 'iron_ingot'), /kein_ofen/)
  await assert.rejects(schmelze(ofenBot({ raw_iron: 1 }), 'iron_ingot'), (e) => e.message === 'material_fehlt' && e.fehlt.coal === 1)
  await assert.rejects(schmelze(ofenBot({ coal: 1 }), 'iron_ingot'), (e) => e.fehlt.raw_iron === 1)
  await assert.rejects(schmelze(ofenBot({ oak_log: 1 }), 'charcoal'), (e) => e.fehlt.coal === 1) // Rohstoff nicht selbst verheizen
  o = ofenBot({ oak_log: 1, coal: 1, birch_planks: 1 })
  await schmelze(o, 'charcoal')
  assert.strictEqual(o.log[0], 'fuel birch_planks 1')
  o = ofenBot({ beef: 1, coal: 1 }, { fach: [null, null, { name: 'iron_ingot', count: 1 }] }) // Liegengebliebenes zuerst
  await schmelze(o, 'cooked_beef')
  assert.strictEqual(o.log[0], 'take 2 iron_ingot')
  o = ofenBot({ raw_iron: 1, coal: 1 }, { liefert: false })
  await assert.rejects(schmelze(o, 'iron_ingot', { schmelzzeit: -3000 }), /ofen_liefert_nichts/)
  assert.strictEqual(o.log.at(-1), 'zu')
  o = ofenBot({ raw_iron: 1, coal: 1 }, { liefert: false })
  const ab = new AbortController()
  setTimeout(() => ab.abort(), 20)
  await assert.rejects(schmelze(o, 'iron_ingot', {}, ab.signal), /abgebrochen/)
  assert.strictEqual(o.log.at(-1), 'zu')
  const werte = FAEHIGKEITEN.herstellen[1][0].werte
  assert(werte.length <= 80 && ['iron_ingot', 'copper_ingot', 'gold_ingot', 'charcoal', 'cooked_beef', 'cooked_porkchop', 'cooked_chicken', 'cooked_mutton'].every((n) => werte.includes(n)))

  // 3) geht
  const gehtBot = ({ ofen = true, wasser = false } = {}) => ({
    registry, food: 20, time: { timeOfDay: 0 }, entity: { position: new Vec3(0, 0, 0) },
    blockAt: () => ({ name: wasser ? 'water' : 'air' }),
    findBlock: ({ matching }) => ofen && matching === name('furnace') ? {} : null,
    recipesFor: () => []
  })
  const g = (inv, opt, k = {}) => geht({ ...k, bot: gehtBot(opt) }, inv, [], [])
  assert.deepStrictEqual(g({ raw_iron: 1, coal: 1 }).herstellen, ['iron_ingot'])
  assert.deepStrictEqual(g({ raw_iron: 1, coal: 1 }, { ofen: false }).herstellen, [])
  assert.deepStrictEqual(g({ raw_iron: 1 }).herstellen, [])
  assert.deepStrictEqual(g({ coal: 1 }).herstellen, [])
  assert.strictEqual(g({}).graben, undefined)
  assert.deepStrictEqual(g({}, { wasser: true }).graben, [])
  assert.deepStrictEqual(g({}, {}, { gesperrt: [new Vec3(3, 0, 0)] }).graben, [])

  // 4) graben
  const grab = (fuelle, { hacke = true, lehntAb = false } = {}) => {
    const b = welt(fuelle, { radius: 1, von: 40, bis: 70 })
    const gegraben = []
    const item = hacke ? { name: 'wooden_pickaxe', type: ids.wooden_pickaxe.id } : null
    Object.assign(b, {
      heldItem: null,
      canDigBlock: () => true,
      equip: async (i) => { b.heldItem = i },
      dig: async (bl) => { gegraben.push(bl.position); if (!lehntAb) b.world.setBlockStateId(bl.position, 0) },
      pathfinder: { bestHarvestTool: () => item, goto: async (z) => { b.entity.position = new Vec3(z.x + 0.5, z.y, z.z + 0.5) } }
    })
    return { bot: b, gegraben, opt: { pruefpause: 0 } }
  }
  const dig = (k) => FAEHIGKEITEN.graben[0](k, {}, signal)
  const fels = (x, y, z) => y < 64 ? 'stone' : 'air'
  let k = grab(fels)
  assert.strictEqual(await dig(k), 'stufen: 6')
  assert.strictEqual(Math.floor(k.bot.entity.position.y), 58)
  for (let i = 1; i <= 6; i++) { // 3 Blöcke frei über jeder Stufe, Boden darunter: man kommt wieder hinauf
    for (let h = 0; h < 3; h++) assert.strictEqual(k.bot.blockAt(new Vec3(i, 64 - i + h, 0)).boundingBox, 'empty', `${i} ${h}`)
    assert.strictEqual(k.bot.blockAt(new Vec3(i, 63 - i, 0)).name, 'stone')
  }
  // Wasser neben dem Weg nach Osten: andere Richtung; überall: Abbruch
  k = grab((x, y, z) => x === 3 && y === 61 && z === 1 ? 'water' : fels(x, y, z))
  assert.strictEqual(await dig(k), 'stufen: 6')
  assert(k.bot.entity.position.x < 1)
  k = grab((x, y, z) => y === 61 ? 'water' : fels(x, y, z))
  assert.strictEqual(await dig(k), 'stufen: 1 (wasser_oder_lava)')
  k = grab((x, y, z) => y === 63 && (x || z) ? 'water' : fels(x, y, z))
  await assert.rejects(dig(k), /wasser_oder_lava/)
  assert.strictEqual(k.gegraben.length, 0)
  k = grab((x, y, z) => y < 61 && y > 50 ? 'air' : fels(x, y, z))
  assert.strictEqual(await dig(k), 'stufen: 2 (kein_boden)')
  await assert.rejects(dig(grab((x, y, z) => y === 63 ? 'bedrock' : fels(x, y, z), {})), /unabbaubar|nicht_abbauen/)
  await assert.rejects(dig(grab((x, y, z) => y === 63 && (x || z) ? 'chest' : fels(x, y, z))), /nicht_abbauen: chest/)
  await assert.rejects(dig(grab((x, y, z) => y < 64 ? 'deepslate' : 'air', { hacke: false })), /falsches_werkzeug/)
  k = grab(fels, { lehntAb: true })
  await assert.rejects(dig(k), /server_lehnt_ab/)
  assert.strictEqual(k.gesperrt.length, 1)
  await assert.rejects(dig(k), /geschuetzt/)
  k = grab(fels)
  k.bot.entity.position = new Vec3(0.5, -50, 0.5)
  await assert.rejects(dig(k), /zu_tief/)

  // 5) braucht: volle Mengen, nur Bekanntes, gemerkt auch ohne Inventar
  const rb = { version: 'attrappe', registry, recipesAll: (id) => Recipe.find(id, null) }
  const kb = {}
  assert.deepStrictEqual(braucht(rb, new Set(), {}), { herstellen: {} })
  merke(kb, { spruce_planks: 1 }); merke(kb, {})
  let h = braucht(rb, kb.gehabt, {}).herstellen
  assert.deepStrictEqual(h.wooden_pickaxe, { hat: { spruce_planks: 3, stick: 2 }, nahe: ['crafting_table'] })
  assert.deepStrictEqual(h.stick, { hat: { spruce_planks: 2 } })
  assert(!h.iron_ingot && !h.stone_pickaxe && !h.bread)
  h = braucht(rb, new Set(['spruce_planks', 'birch_planks']), { birch_planks: 1 }).herstellen
  assert.deepStrictEqual(h.stick, { hat: { birch_planks: 2 } })
  h = braucht(rb, new Set(['raw_iron']), { birch_planks: 2 }).herstellen
  assert.deepStrictEqual(h.iron_ingot, { hat: { raw_iron: 1, birch_planks: 1 }, nahe: ['furnace'] })
  assert.deepStrictEqual(braucht(rb, new Set(['raw_iron']), {}).herstellen.iron_ingot.hat, { raw_iron: 1, coal: 1 })

  // 6) fehlt: die Variante, der am wenigsten fehlt
  const vb = { registry, inventory: { count: (id) => id === ids.birch_planks.id ? 1 : 0, items: () => [] }, recipesFor: () => [], recipesAll: (id) => Recipe.find(id, null), findBlock: () => null }
  await assert.rejects(FAEHIGKEITEN.herstellen[0]({ bot: vb }, { gegenstand: 'stick' }, signal), (e) => e.fehlt.birch_planks === 1 && Object.keys(e.fehlt).length === 1)
}
main()
