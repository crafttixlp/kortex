'use strict'
process.exitCode = 1 // bleibt ein Versprechen ewig offen, ist das ein Fehler
// Zusätzliche Griffe (src/haende.js) mit Attrappen. Gegen einen echten Server noch nicht geprüft.
const assert = require('assert')
const { Vec3 } = require('vec3')
const { FAEHIGKEITEN, HAENDE } = require('../src/faehigkeiten')

const signal = new AbortController().signal
const main = async () => {
  // Dorfbewohner: ansehen merkt das Angebot, handeln kauft genau das.
  const gekauft = []
  const dorf = { name: 'villager', position: new Vec3(1, 0, 0), height: 1.9 }
  const bot = {
    entity: { position: new Vec3(0, 0, 0) }, heldItem: null, vehicle: null,
    inventory: { items: () => [] },
    pathfinder: { goto: async () => {}, setGoal () {}, stop () {} },
    nearestEntity: (f) => f(dorf) ? dorf : null,
    lookAt: async () => {},
    openVillager: async () => ({ trades: [{ outputItem: { name: 'bread' }, tradeDisabled: false }], close () {} }),
    trade: async (laden, nr) => gekauft.push(nr),
    dismount: () => { bot.vehicle = null },
    on () {}, once () {}, removeListener () {}
  }
  const k = { bot, opt: { extra: new Set() } }
  await assert.rejects(FAEHIGKEITEN.handeln[0](k, { gegenstand: 'emerald' }, signal), /nicht_im_angebot/)
  await FAEHIGKEITEN.nutzen_auf[0](k, { wesen: 'villager' }, signal)
  assert.deepStrictEqual([...k.handel], ['bread'])
  await FAEHIGKEITEN.handeln[0](k, { gegenstand: 'bread' }, signal)
  assert.deepStrictEqual(gekauft, [0])
  await assert.rejects(FAEHIGKEITEN.absteigen[0](k), /nicht_aufgesessen/)
  bot.vehicle = {}
  await FAEHIGKEITEN.absteigen[0](k)
  assert.strictEqual(bot.vehicle, null)

  // Nur bei diesen Griffen meldet der Körper, dass es auf das Ding in der Hand ankommen kann.
  const haelt = Object.entries(FAEHIGKEITEN).filter(([, f]) => f[1].some((a) => a.haelt)).map(([name]) => name)
  assert.deepStrictEqual(haelt.sort(), ['benutzen', 'nutzen_auf'])

  // Benutzen in der Hand: ohne Wirkung kein Erfolg.
  let eimer = 'bucket'
  let fuellen = false
  bot.inventory.items = () => [{ name: eimer, count: 1 }]
  bot.equip = async () => { bot.heldItem = { name: eimer } }
  bot.activateItem = () => { if (fuellen) eimer = 'water_bucket' }
  bot.deactivateItem = () => {}
  await assert.rejects(FAEHIGKEITEN.nutzen[0](k, { gegenstand: 'bucket' }, signal), /keine_wirkung/)
  fuellen = true
  await FAEHIGKEITEN.nutzen[0](k, { gegenstand: 'bucket' }, signal)

  assert(HAENDE.SCHALTBAR.test('oak_door') && HAENDE.SCHALTBAR.test('stone_button') && !HAENDE.SCHALTBAR.test('stone'))
  assert(HAENDE.NUTZBAR.test('oak_boat') && !HAENDE.NUTZBAR.test('dirt'))
  // Verschanzen: ringsum zwei hoch und Dach, mit Baustoff; ohne genug Stoff wird es nicht angeboten.
  const bloecke = new Set()
  const boden = (p) => p.y < 64 || bloecke.has(String(p))
  let dabei = 5
  const b = {
    entity: { position: new Vec3(0.5, 64, 0.5) }, heldItem: null,
    inventory: { items: () => dabei ? [{ name: 'dirt', count: dabei }] : [] },
    blockAt: (p) => ({ name: boden(p) ? 'dirt' : 'air', boundingBox: boden(p) ? 'block' : 'empty', position: p }),
    equip: async () => {},
    placeBlock: async (an, f) => { const p = an.position.plus(f); assert(boden(an.position), 'ohne Halt'); bloecke.add(String(p)); dabei-- },
    on () {}, once () {}, removeListener () {}
  }
  const h = { bot: b, opt: {} }
  assert(!HAENDE.kannVerschanzen(h))
  await assert.rejects(FAEHIGKEITEN.verschanzen[0](h, {}, signal), /geht_hier_nicht/)
  dabei = 20
  assert(HAENDE.kannVerschanzen(h))
  await FAEHIGKEITEN.verschanzen[0](h, {}, signal)
  assert.strictEqual(bloecke.size, 10)
  assert(HAENDE.drinnen(h) && !HAENDE.kannVerschanzen(h))
  b.entity.position = new Vec3(5.5, 64, 0.5)
  assert(!HAENDE.drinnen(h))

  console.log('haende: ok')
  process.exit(0)
}
main().catch((e) => { console.error(e); process.exit(1) })
