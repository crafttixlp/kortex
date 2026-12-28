'use strict'
// Personen: Gaben, Schläge, Chat und Geben mit Attrappen; Name und Chat zusätzlich im Nachbau.
// Aufheben und Werfen kann flying-squid nicht, das muss ein echter Server zeigen.
const assert = require('assert')
const EventEmitter = require('events')
const { Vec3 } = require('vec3')
const { horche, GEBEN, gemeint, werfer } = require('../src/personen')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const spieler = (id, username, x) => ({ id, type: 'player', name: 'player', username, position: new Vec3(x, 64, 0) })
const ding = (id, x, y, name = 'bread', count = 2) => ({ id, name: 'item', position: new Vec3(x, y, 0), getDroppedItem: () => ({ name, count }) })

function attrappe () {
  const bot = new EventEmitter()
  const ich = spieler(1, 'Kortex2', 0)
  const le = spieler(2, 'crafttixLP', 5)
  Object.assign(bot, {
    username: 'Kortex2', entity: ich, entities: { 1: ich, 2: le }, health: 20, _client: new EventEmitter(),
    players: { Kortex2: { username: 'Kortex2', uuid: 'a', entity: ich }, crafttixLP: { username: 'crafttixLP', uuid: 'b', entity: le }, Kortex3: { username: 'Kortex3', uuid: 'c' } },
    pathfinder: { goto: async () => {} }, lookAt: async () => {},
    inventory: { items: () => [{ name: 'bread', type: 7, count: 5 }], count: () => 5 }
  })
  const gemeldet = []
  const k = { bot, opt: { gebefrist: 50 }, ereignis: (art, d) => { assert.strictEqual(art, 'von_person'); gemeldet.push(d) } }
  horche(k)
  return { bot, ich, le, k, gemeldet }
}

async function einzeln () {
  let { bot, ich, le, k, gemeldet } = attrappe()
  // Geworfen von einer Person: Gabe. Abgebautes am Boden daneben: keine. Eigener Wurf: keine.
  const wurf = ding(10, 5.1, 65.32); const boden = ding(11, 5.1, 64.1); const eigen = ding(12, 0, 65.32)
  for (const d of [wurf, boden, eigen]) { bot.emit('entitySpawn', d); bot.emit('playerCollect', ich, d) }
  assert.deepStrictEqual(gemeldet, [{ wer: 'crafttixLP', was: 'gabe', name: 'bread', anzahl: 2 }])
  // Hebt jemand anderes es auf, ist es keine Gabe an Kortex
  bot.emit('entitySpawn', wurf); bot.emit('playerCollect', le, wurf)
  assert.strictEqual(gemeldet.length, 1)
  // Nachlass eines Gestorbenen ist kein Geschenk, auch wenn der Tod erst danach gemeldet wird
  bot.emit('entitySpawn', wurf); bot.emit('entityDead', le); bot.emit('playerCollect', ich, wurf)
  assert.strictEqual(gemeldet.length, 1)
  assert.strictEqual(werfer(bot, wurf), le)

  ;({ bot, ich, le, k, gemeldet } = attrappe())
  bot.emit('health'); bot.emit('entityHurt', ich, le); bot.health = 16; bot.emit('health')
  bot.health = 15; bot.emit('health') // Hunger oder Sturz danach
  bot.emit('entityHurt', ich, { type: 'hostile', name: 'zombie' }); bot.health = 12; bot.emit('health')
  assert.deepStrictEqual(gemeldet, [{ wer: 'crafttixLP', was: 'schaden', menge: 0.2 }])

  gemeldet.length = 0
  const sag = (sender, plainMessage) => bot._client.emit('playerChat', { sender, plainMessage })
  sag('b', 'danke\n\u001b[31m Kortex2 §c!'); sag('a', 'ich selbst'); sag('unbekannt', '<crafttixLP> danke'); sag('b', 'x'.repeat(900)); sag('c', 'hallo crafttixLP')
  assert.strictEqual(gemeldet.length, 3)
  assert(gemeldet[0].gemeint === 'ich' && gemeldet[0].nah && !/[\u0000-\u001f§]/.test(gemeldet[0].text))
  assert(gemeldet[1].text.length === 200)
  assert(gemeldet[2].wer === 'Kortex3' && gemeldet[2].gemeint === 'andere' && !gemeldet[2].nah)
  assert.strictEqual(gemeint('danke Kortex21', 'Kortex2', ['Kortex21']), 'andere')

  const signal = new AbortController().signal
  const [geben] = GEBEN.geben
  const nehmen = (wer) => { bot.toss = async (typ, _, n) => { assert(typ === 7 && n === 3); if (wer) setTimeout(() => bot.emit('playerCollect', wer, ding(20, 4, 64)), 5) } }
  const a = { person: 'crafttixLP', gegenstand: 'bread', anzahl: 3 }
  nehmen(le); assert.strictEqual(await geben(k, a, signal), '3 bread')
  nehmen(ich); await assert.rejects(geben(k, a, signal), /selbst_aufgehoben/)
  nehmen(null); await assert.rejects(geben(k, a, signal), /nicht_angenommen/)
  await assert.rejects(geben(k, { ...a, person: 'Fremder' }, signal), /person_nicht_da/)
  await assert.rejects(geben(k, { ...a, gegenstand: 'dirt' }, signal), /nicht_im_inventar/)
  console.log('personen: Attrappen bestanden')
}

async function nachbau () {
  const { createMCServer } = require('flying-squid')
  const { starte } = require('../src/koerper')
  const { gehirn } = require('./gehirn-attrappe')
  const serv = createMCServer({ motd: 't', port: 25597, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 1, worldFolder: undefined, generation: { name: 'superflat', options: {} }, kickTimeout: 60000, plugins: {}, modpe: false, 'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true, 'max-entities': 100, version: '1.21.1' })
  await new Promise((resolve) => serv.once('listening', resolve))
  const a = starte({ port: 25597, gehirnPort: 25697, name: 'Kortex2', personen: true, spielerAngreifen: true })
  const b = starte({ port: 25597, gehirnPort: 25696, name: 'Kortex3' })
  // Der Nachbau meldet Spieler mit einer falschen Artnummer: fürs Testen richtigstellen.
  a.bot._client.prependListener('spawn_entity', (p) => { if (serv.players.some((x) => x.uuid === p.objectUUID)) p.type = a.bot.registry.entitiesByName.player.id })
  const ga = gehirn(25697); const gb = gehirn(25696)
  // Der Nachbau setzt Spieler zufällig weit auseinander: zusammenholen.
  for (let i = 0; i < 60 && !(ga.w && gb.w); i++) await warte(200)
  await warte(1000)
  const [p1, p2] = ['Kortex2', 'Kortex3'].map((n) => serv.players.find((x) => x.username === n))
  await p2.teleport(p1.position.offset(3, 0, 0))
  for (let i = 0; i < 60 && !(ga.w?.wesen.some((x) => x.wer) && gb.w); i++) await warte(200)
  assert.strictEqual(ga.w.wesen.find((x) => x.art === 'player')?.wer, 'Kortex3')
  assert(!gb.w.wesen.some((x) => x.art === 'player'), 'ohne Schalter wie bisher')
  const kann = (g) => g.nachrichten.find((m) => m.typ === 'hallo').faehigkeiten.map((f) => f.name)
  assert(kann(ga).includes('geben') && !kann(gb).includes('geben'))
  b.bot.chat('Danke Kortex2')
  await warte(1500)
  console.log('personen: Name und Schalter im Nachbau bestanden; Chat im Nachbau:', JSON.stringify(ga.nachrichten.filter((m) => m.art === 'von_person').map((m) => m.daten)))
  a.stopp(); b.stopp()
  process.exit(0)
}
einzeln().then(nachbau).catch((e) => { console.error(e); process.exit(1) })
