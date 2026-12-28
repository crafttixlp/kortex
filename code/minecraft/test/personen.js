'use strict'
// Personen: Gaben, Schläge, Chat und Geben mit Attrappen; Name und Chat zusätzlich im Nachbau.
// Aufheben und Werfen kann flying-squid nicht, das muss ein echter Server zeigen.
const assert = require('assert')
const EventEmitter = require('events')
const { Vec3 } = require('vec3')
const { horche, beobachteKisten, nimmGabe, GEBEN, gemeint, gespraeche, werfer } = require('../src/personen')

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
  // Aus dem ersten echten Lauf (27.12.): Beute gestorbener Kortexe galt als Geschenk. Jedes Anzeichen reicht.
  const faelle = {
    todesmeldung: (x) => x.bot.emit('message', { translate: 'death.attack.trident', with: ['crafttixLP', 'Drowned'] }, 'system'),
    verschwunden: (x) => { delete x.bot.entities[2]; x.bot.emit('entityGone', x.le) },
    'wiederbelebt, weit weg': (x) => { x.le.position = new Vec3(90, 64, 0) }
  }
  for (const [name, stirb] of Object.entries(faelle)) {
    const x = attrappe()
    x.bot.emit('entitySpawn', wurf); stirb(x); x.bot.emit('playerCollect', x.ich, wurf)
    assert.strictEqual(x.gemeldet.length, 0, name)
  }
  // Ein Spieler kann den Tod eines anderen nicht vortäuschen
  const x = attrappe()
  x.bot.emit('entitySpawn', wurf); x.bot.emit('message', { text: 'crafttixLP was slain' }, 'chat'); x.bot.emit('playerCollect', x.ich, wurf)
  assert.strictEqual(x.gemeldet.length, 1)
  // Zugeworfenes hebt er auf, aber nicht, was einem anderen gilt
  for (const fremd of [false, true]) {
    const y = attrappe(); const ziele = []
    y.bot.pathfinder = { goto: async (z) => { ziele.push(z); delete y.bot.entities[10] }, setGoal () {} }
    if (fremd) y.bot.entities[3] = spieler(3, 'Kortex3', 5.5)
    y.bot.entities[10] = wurf
    y.bot.emit('entitySpawn', wurf)
    await nimmGabe(y.k); await nimmGabe(y.k)
    assert.strictEqual(ziele.length, fremd ? 0 : 1)
  }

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
  const alle = ['Kortex', 'Kortex4', 'Kortex6', 'Kortex7', 'crafttixLP']
  const wen = (t) => alle.filter((n) => gemeint(t, n, alle.filter((x) => x !== n)) === 'ich').join()
  for (const [t, n] of [['kortex 7 das ist sehr interessant', 'Kortex7'], ['deine kiste cortex 4', 'Kortex4'], ['cortex, hallo', 'Kortex'], ['Kortex-6!', 'Kortex6'],
    ['kortex 70', 'Kortex'], ['kortex und kortex7', 'Kortex,Kortex7'], ['crafttixLP 3 brote', 'crafttixLP'], ['und du', '']]) assert.strictEqual(wen(t), n, t)
  // Folgesätze ohne Namen gelten dem, mit dem er redet, bei allen gleich
  let zeit = 1e6
  const ohren = alle.slice(0, 4).map((n) => [n, gespraeche(n, () => zeit)])
  const chat = (wer, t) => { zeit += 5000; return ohren.map(([n, h]) => [n, h(wer, t, alle.filter((x) => x !== n))]).filter((x) => x[1] === 'ich').map((x) => x[0]).join() || ohren.map(([n, h]) => 'offen')[0] }
  const still = (wer, t) => { zeit += 5000; for (const [n, h] of ohren) h(wer, t, alle.filter((x) => x !== n)) }
  assert.strictEqual(chat('crafttixLP', 'kortex 7 das ist sehr interessant'), 'Kortex7')
  still('Kortex7', 'Wohin würdest du reisen?'); still('Kortex6', 'Ich habe Stein.')
  assert.strictEqual(chat('crafttixLP', 'nach afrika'), 'Kortex7')
  still('Kortex6', 'Ein Gedanke.')
  assert.strictEqual(chat('crafttixLP', 'und du'), 'Kortex7')
  zeit += 30000 // Kortex7 schweigt: jeder darf
  assert.deepStrictEqual(ohren.map(([n, h]) => h('crafttixLP', 'hallo?', alle.filter((x) => x !== n))), Array(4).fill('offen'))
  still('Kortex6', 'Hallo!')
  assert.strictEqual(chat('crafttixLP', 'das ist interessant'), 'Kortex6')

  await assert.rejects(GEBEN.geben[0](k, { person: 'crafttixLP', gegenstand: 'bread', anzahl: 1 }, new AbortController().signal), /nicht_eingeholt/)
  le.position = new Vec3(3, 64, 0)
  const signal = new AbortController().signal
  const [geben] = GEBEN.geben
  const nehmen = (wer) => { bot.toss = async (typ, _, n) => { assert(typ === 7 && n === 3); if (wer) setTimeout(() => bot.emit('playerCollect', wer, ding(20, 4, 64)), 5) } }
  const a = { person: 'crafttixLP', gegenstand: 'bread', anzahl: 3 }
  nehmen(le); assert.strictEqual(await geben(k, a, signal), '3 bread')
  nehmen(ich); await assert.rejects(geben(k, a, signal), /selbst_aufgehoben/)
  nehmen(null); await assert.rejects(geben(k, a, signal), /nicht_angenommen/)
  // Eigener Wurf erkannt: Dass jemand daneben gleiche Dinge aufhebt, ist egal. Spätes Nehmen wird nachgemeldet.
  const erde = (id, x) => ding(id, x, x ? 64.1 : 65.32)
  const kx = spieler(3, 'Kortex3', 2); bot.entities[3] = kx
  const werfe = (dann) => { bot.toss = async () => { bot.emit('entitySpawn', erde(30, 0)); setTimeout(dann, 5) } }
  werfe(() => { bot.emit('playerCollect', kx, erde(31, 2)); bot.emit('playerCollect', le, erde(32, 3)); bot.emit('playerCollect', le, erde(30, 3)) })
  assert.strictEqual(await geben(k, a, signal), '3 bread')
  werfe(() => bot.emit('playerCollect', kx, erde(30, 2)))
  await assert.rejects(geben(k, a, signal), /jemand_anderes_nahm_es/)
  werfe(() => { bot.entities[33] = erde(33, 1); bot.entities[33].name = 'item'; bot.emit('entityGone', erde(30, 1)); delete bot.entities[33]; bot.emit('playerCollect', le, erde(33, 1)) })
  assert.strictEqual(await geben(k, a, signal), '3 bread', 'verschmolzen')
  gemeldet.length = 0
  werfe(() => {})
  await assert.rejects(geben(k, a, signal), /nicht_angenommen/)
  bot.emit('playerCollect', le, erde(30, 3)); bot.emit('playerCollect', le, erde(30, 3))
  assert.deepStrictEqual(gemeldet, [{ wer: 'crafttixLP', was: 'angenommen', name: 'bread', anzahl: 3 }])
  // Ein Wurf aus zwei Haufen: Einen hob ein anderer auf, den zweiten die Person
  werfe(() => { bot.emit('entitySpawn', erde(40, 0)); bot.emit('playerCollect', kx, erde(30, 2)); bot.emit('playerCollect', le, erde(40, 3)) })
  assert.strictEqual(await geben(k, a, signal), '3 bread')
  // Kisten: gemeldet wird, wer am offenen Deckel steht, nie er selbst
  gemeldet.length = 0
  beobachteKisten(k)
  const kiste = (x) => ({ name: 'chest', position: new Vec3(x, 64, 0) })
  bot.emit('chestLidMove', kiste(4), 1, null); bot.emit('chestLidMove', kiste(4), 0, null)
  bot.emit('chestLidMove', kiste(0), 1, null); bot.emit('chestLidMove', kiste(40), 1, null)
  assert.deepStrictEqual(gemeldet.map((x) => [x.wer, x.was, x.ort]), [['crafttixLP', 'benutzt', [4, 64, 0]]])
  delete bot.entities[3]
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
