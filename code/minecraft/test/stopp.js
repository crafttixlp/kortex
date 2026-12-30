'use strict'
// Stopp: welche Sätze zählen, und ob der Körper anhält, wartet und sich trotzdem rettet.
const assert = require('assert')
const { Vec3 } = require('vec3')
const { istStopp, gefahr, halt } = require('../src/stopp')
const { FAEHIGKEITEN } = require('../src/faehigkeiten')

const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const JA = ['stopp', 'Stop!', 'STOPPP', 'kortex 4 stopp', 'Kortex4, hör auf!', 'hör auf', 'hör bitte endlich auf', 'halt doch mal an', 'hör auf damit', 'hör auf zu graben', 'hör auf mich zu schlagen',
  'hör auf das haus abzubauen', 'hör damit auf', 'lass das', 'lass das bitte', 'Lass das sein!', 'lass mich in ruhe', 'lass die kühe in ruhe', 'aufhören', 'sofort aufhören!', 'bleib stehen', 'halt!',
  'halt an', 'warte mal', 'nein stopp', 'hey, stopp jetzt', 'schluss jetzt', 'es reicht', 'finger weg', 'kannst du bitte aufhören?', 'nicht schlagen', 'mach das nicht', 'stop it', 'hoer auf', 'stopp kortex7']
const NEIN = ['hör nicht auf', 'hör auf mich', 'warum hast du aufgehört?', 'wenn ich stopp sage, bleibst du stehen', 'stopp?', 'nicht stoppen', 'der zug hält nicht an', 'das ist halt so', 'lass uns gehen',
  'lass das licht an', 'ich warte auf dich', 'ich höre auf dich', 'hallo', 'danke', '', 'hast du genug essen', 'bleib bei mir', 'mach weiter', 'nonstop', 'ich hör jetzt auf', 'der zombie stoppt', 'halt die kuh fest', 'hör mal', undefined]

async function regeln () {
  for (const t of JA) assert(istStopp(t), 'sollte stoppen: ' + t)
  for (const t of NEIN) assert(!istStopp(t), 'sollte nicht stoppen: ' + t)

  const luft = { name: 'air', boundingBox: 'empty' }
  const neu = (faehigkeit, argumente) => {
    const ich = { id: 1, position: new Vec3(0, 64, 0) }
    const abbrueche = []
    const bot = { entity: ich, entities: { 1: ich }, blockAt: () => luft, setControlState () {}, lookAt: async () => {}, nearestEntity: (f) => Object.values(bot.entities).find((e) => e !== ich && f(e)) ?? null }
    const k = { bot, bereit: true, gehirn: {}, aktiv: faehigkeit ? { faehigkeit, argumente } : null }
    k.halt = halt(k, (g) => abbrueche.push(g), () => {}, { pause: 300, schritt: 20 })
    return { k, bot, abbrueche }
  }
  const wesen = (id, name, x) => ({ id, name, position: new Vec3(x, 64, 0) })

  let x = neu('abbauen'); x.k.halt.ruf('Le')
  assert.deepStrictEqual(x.abbrueche, ['gestoppt'])
  let t = Date.now(); await x.k.halt.pause(x.k.aktiv); assert(Date.now() - t >= 280)
  // Rettung läuft weiter, aber nur in echter Gefahr und nie gegen Spieler
  for (const [f, a, feind, ab] of [['fliehen', {}, true, 0], ['fliehen', {}, false, 1], ['angreifen', { wesen: 'zombie' }, true, 0], ['angreifen', { wesen: 'player' }, true, 1], ['angreifen', { wesen: 'cow' }, true, 1], ['abbauen', {}, true, 1]]) {
    x = neu(f, a); if (feind) x.bot.entities[2] = wesen(2, 'zombie', 4)
    x.k.halt.ruf('Le')
    assert.strictEqual(x.abbrueche.length, ab, f + ' ' + JSON.stringify(a) + feind)
  }
  // Gefahr: Lava, Feind in Sicht, wer ihn gerade schlug; nicht: Enderman, Feind hinter der Wand
  x = neu(); assert.strictEqual(gefahr(x.k), null)
  x.bot.entities[2] = wesen(2, 'enderman', 3); assert.strictEqual(gefahr(x.k), null)
  x.bot.entities[2] = wesen(2, 'zombie', 3); assert.strictEqual(gefahr(x.k).id, 2)
  x.bot.world = { raycast: () => ({ name: 'stone' }) }; assert.strictEqual(gefahr(x.k), null)
  x.bot.entities[3] = wesen(3, 'player', 3); x.k.angreifer = { id: 3, t: Date.now() }; assert.strictEqual(gefahr(x.k).id, 3)
  x.bot.blockAt = () => ({ name: 'lava' }); assert.strictEqual(gefahr(x.k), 'feuer')
  // In der Pause flieht er; ohne Weg wehrt er sich gegen Monster, nicht gegen Spieler
  const { fliehen, angreifen } = FAEHIGKEITEN
  for (const [name, erwartet] of [['zombie', ['fliehen', 'angreifen']], ['player', ['fliehen']]]) {
    const getan = new Set()
    FAEHIGKEITEN.fliehen = [async () => { getan.add('fliehen'); throw new Error('kein_weg') }]
    FAEHIGKEITEN.angreifen = [async () => { getan.add('angreifen') }]
    x = neu(); x.bot.entities[2] = wesen(2, name, 3); x.k.angreifer = { id: 2, t: Date.now() }
    x.k.halt.ruf('Le'); await x.k.halt.pause({})
    assert.deepStrictEqual([...getan], erwartet)
  }
  Object.assign(FAEHIGKEITEN, { fliehen, angreifen })
  // Tod oder verlorene Verbindung beendet das Warten
  x = neu(); x.k.halt.ruf('Le'); setTimeout(() => { x.k.tot = true }, 50)
  t = Date.now(); await x.k.halt.pause({}); assert(Date.now() - t < 200)
  console.log('stopp: Regeln bestanden')
}

async function nachbau () {
  const { createMCServer } = require('flying-squid')
  const { starte } = require('../src/koerper')
  const { gehirn } = require('./gehirn-attrappe')
  const serv = createMCServer({ motd: 't', port: 25595, 'max-players': 5, 'online-mode': false, logging: false, gameMode: 0, difficulty: 1, worldFolder: undefined, generation: { name: 'superflat', options: {} }, kickTimeout: 60000, plugins: {}, modpe: false, 'view-distance': 4, 'player-list-text': { header: { text: '' }, footer: { text: '' } }, 'everybody-op': true, 'max-entities': 100, version: '1.21.1' })
  await new Promise((resolve) => serv.once('listening', resolve))
  const an = starte({ port: 25595, gehirnPort: 25695, name: 'Kortex2', personen: true, stopp: true, stoppPause: 3000 })
  const aus = starte({ port: 25595, gehirnPort: 25694, name: 'Kortex5', personen: true })
  const ga = gehirn(25695); const gb = gehirn(25694)
  for (let i = 0; i < 100 && !(ga.w && gb.w); i++) await warte(200)
  await warte(2000)
  // Der Nachbau verschickt Spielerchat nicht wie ein echter Server: Nachricht hier in personen.js einspeisen.
  const sag = (k, wer, plainMessage) => { k.bot.players[wer] ??= { username: wer, uuid: 'u-' + wer }; k.bot._client.listeners('playerChat').at(-1)({ sender: k.bot.players[wer].uuid, plainMessage }) }
  const weit = (k) => { const p = k.bot.entity.position; return { ort: [Math.floor(p.x) + 25, Math.floor(p.y), Math.floor(p.z)] } }

  const a = ga.starte('gehe_zu', weit(an)); await warte(1200)
  assert(an.bot.pathfinder.isMoving(), 'läuft')
  sag(an, 'Kortex5', 'Kortex2 stopp'); await warte(300); assert(an.bot.pathfinder.isMoving(), 'Kortexe halten einander nicht an')
  sag(an, 'crafttixLP', 'Kortex2, danke'); await warte(300); assert(an.bot.pathfinder.isMoving(), 'anderer Text ändert nichts')
  const t = Date.now()
  sag(an, 'crafttixLP', 'Kortex2 stopp'); await warte(400)
  const p = an.bot.entity.position.clone()
  const r = await a.fertig; const dauer = Date.now() - t
  assert.strictEqual(r.grund, 'gestoppt'); assert(dauer > 2900 && dauer < 5000, 'wartet ' + dauer)
  assert(an.bot.entity.position.distanceTo(p) < 0.5, 'steht still')
  // Danach geht es normal weiter; ein Stopp zwischen zwei Handlungen hält die nächste auf
  const vor = an.bot.entity.position.clone()
  const zwei = ga.tu('gehe_zu', { ort: [Math.floor(vor.x) + 4, Math.floor(vor.y), Math.floor(vor.z)] })
  assert((await zwei).ok, 'geht weiter')
  sag(an, 'crafttixLP', 'lass das')
  assert.strictEqual((await ga.tu('erkunden')).grund, 'gestoppt')
  assert(ga.nachrichten.some((m) => m.daten?.was === 'text' && m.daten.text === 'lass das'), 'der Text kommt weiter beim Gehirn an')
  // In der Pause rettet er sich: aus Lava, und vor einem Zombie in Sicht
  const spieler = serv.players.find((x) => x.username === 'Kortex2')
  sag(an, 'crafttixLP', 'stopp')
  const l = ga.starte('erkunden'); await warte(300)
  const lava = an.bot.entity.position.floored()
  await serv.setBlock(spieler.world, lava, an.bot.registry.blocksByName.lava.defaultState)
  await warte(300); assert.strictEqual(gefahr(an), 'feuer')
  await warte(2500); assert.strictEqual(gefahr(an), null, 'aus der Lava heraus')
  assert.strictEqual((await l.fertig).grund, 'gestoppt')
  await serv.setBlock(spieler.world, lava, 0); await warte(300) // neben Lava plant er lange Umwege
  const c = ga.starte('gehe_zu', weit(an)); await warte(800)
  sag(an, 'crafttixLP', 'Kortex2 stopp'); await warte(300)
  const boese = an.bot.entities[9999] = { id: 9999, name: 'zombie', type: 'hostile', height: 1.95, position: an.bot.entity.position.offset(4, 0, 0), metadata: [] } // Wesen fallen im Nachbau durch den Boden
  const nahe = an.bot.entity.position.distanceTo(boese.position)
  assert.strictEqual((await c.fertig).grund, 'gestoppt')
  assert(an.bot.entity.position.distanceTo(boese.position) > nahe + 4, 'flieht trotz Stopp')
  delete an.bot.entities[9999]
  // Ohne Schalter bleibt alles wie bisher
  const b = gb.starte('gehe_zu', weit(aus)); await warte(800)
  sag(aus, 'crafttixLP', 'Kortex5 stopp'); await warte(500); assert(aus.bot.pathfinder.isMoving(), 'Schalter aus')
  gb.abbruch(b.id); await b.fertig
  console.log('stopp: Nachbau bestanden')
  an.stopp(); aus.stopp()
  process.exit(0)
}
regeln().then(nachbau).catch((e) => { console.error(e); process.exit(1) })
