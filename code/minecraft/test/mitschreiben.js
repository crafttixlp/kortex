'use strict'
// node test/mitschreiben.js: Mitschreiben an einer Attrappen-Welt (echte Chunks, Sichtstrahl von mineflayer).
const assert = require('assert')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { Vec3 } = require('vec3')
const { welt } = require('./welt-attrappe')
const { mitschreiber, FELDER } = require('../src/mitschreiben')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mit-'))
// Boden bis y=63, davor bei x=3 eine hohe, breite Wand; dahinter liegt alles verdeckt.
const bot = welt((x, y, z) => y < 64 ? 'stone' : (x === 3 && y < 72 ? 'dirt' : 'air'))
const setze = (p, n) => {
  const alt = bot.blockAt(p)
  bot.world.setBlockStateId(p, bot.registry.blocksByName[n].defaultState)
  bot.emit('blockUpdate', alt, bot.blockAt(p)) // auf dem Server leitet mineflayer das weiter
}
const wesen = (id, name, p) => ({ id, name, position: p, height: 1.8 })
bot.entities = { 1: bot.entity, 2: wesen(2, 'zombie', new Vec3(-2.5, 64, 0.5)), 3: wesen(3, 'creeper', new Vec3(6.5, 64, 0.5)) }
const lies = (datei) => fs.readFileSync(datei, 'utf8').trim().split('\n').map((z) => JSON.parse(z))

const datei = path.join(dir, 'a.jsonl')
const m = mitschreiber(bot, datei, { takt: 10000 })
assert.strictEqual(FELDER.length, 25)
m.beginn()
setze(new Vec3(1, 63, 0), 'air') // sichtbar
setze(new Vec3(5, 64, 0), 'sand') // hinter der Wand
setze(new Vec3(-20, 63, 0), 'air') // zu weit
bot.entities[2].position = new Vec3(-1.5, 64, 0.5)
m.ende('abbauen')
const [z] = lies(datei)
assert.strictEqual(z.handlung, 'abbauen')
assert.strictEqual(z.bloecke.length, 1, 'nur die sichtbare Änderung in der Nähe')
assert.deepStrictEqual(z.bloecke[0].lage, [1, -1, 0])
const mitte = FELDER.findIndex((f) => f.every((n) => n === 0))
assert.strictEqual(z.bloecke[0].vor[mitte], 'stone')
assert.strictEqual(z.bloecke[0].nach, 'air')
assert.strictEqual(z.bloecke[0].vor[FELDER.findIndex((f) => f.join() === '0,-2,0')], '?', 'unter dem Boden nichts verraten')
assert.strictEqual(z.ruhig.length, 8)
assert(z.aus > 100, 'gezählt, woraus gezogen wurde: ' + z.aus)
assert(z.bloecke[0].t >= z.t)
assert(z.ruhig.every((r) => Math.hypot(...r.lage) <= 10 && r.vor[mitte] === r.nach))

// Ohne Änderung trotzdem 8 ruhige Zellen
const still = path.join(dir, 'c.jsonl')
const s = mitschreiber(bot, still, { takt: 10000 })
s.beginn(); s.ende('warten')
assert.strictEqual(lies(still)[0].ruhig.length, 8)
assert.deepStrictEqual(lies(still)[0].bloecke, [])

// Fließstufe: gleicher Name, andere Stufe ist eine Änderung. Umgebung der Ruhigen zeigt den Beginn.
const wasser = new Vec3(0, 64, 2)
const stufe = (n) => {
  const alt = bot.blockAt(wasser)
  bot.world.setBlockStateId(wasser, bot.registry.blocksByName.water.minStateId + n)
  bot.emit('blockUpdate', alt, bot.blockAt(wasser))
}
stufe(3)
s.beginn(); stufe(5); stufe(5); s.ende('warten')
const f = lies(still)[1]
assert.strictEqual(f.bloecke.length, 1)
assert.strictEqual(f.bloecke[0].vor[mitte], 'water:3')
assert.strictEqual(f.bloecke[0].nach, 'water:5')
assert(f.ruhig.every((r) => !r.vor.includes('water:5')), 'ruhige Umgebung vom Beginn')
assert(f.ruhig.every((r) => r.lage.join() !== '0,0,2'), 'Geändertes ist nicht ruhig')
s.stopp()
assert.deepStrictEqual(z.wesen.map((w) => w.art), ['zombie'], 'hinter der Wand kein Wesen')
assert.strictEqual(z.wesen[0].orte.length, 2)
assert.notDeepStrictEqual(z.wesen[0].orte[0], z.wesen[0].orte[1])

// Deckel je Handlung und je Datei
const klein = path.join(dir, 'b.jsonl')
const n = mitschreiber(bot, klein, { takt: 10000, aenderungen: 2, bytes: 12000 })
for (let i = 0; i < 20; i++) {
  n.beginn()
  for (let dz = -2; dz <= 2; dz++) setze(new Vec3(1, 63, dz), i % 2 ? 'stone' : 'dirt')
  n.ende('graben')
}
assert.strictEqual(lies(klein)[0].bloecke.length, 2)
assert.strictEqual(lies(klein)[0].weggelassen, 3)
assert(fs.statSync(klein).size <= 12000)

// Nach stopp() kommt nichts mehr; eine kaputte Datei stört nicht.
m.stopp(); n.stopp()
assert.strictEqual(bot.listenerCount('blockUpdate'), 0)
const kaputt = mitschreiber(bot, path.join(dir, 'gibt', 'es', 'nicht'))
const laut = console.error
console.error = () => {}
kaputt.beginn(); kaputt.ende('warten'); kaputt.stopp()
console.error = laut
// Sicht wie vor der Änderung, in beide Richtungen. Auge bei (0.5, 65.62, 0.5); Zellen rechts von x=2.
const probe = path.join(dir, 'd.jsonl')
const w = mitschreiber(bot, probe, { takt: 10000 })
const q = new Vec3(2, 65, 0)
const hinten = FELDER.findIndex((f) => f.join() === '1,0,0')
setze(q, 'dirt')
w.beginn(); setze(q, 'air'); w.ende('abbauen')
assert.strictEqual(lies(probe)[0].bloecke[0].vor[hinten], '?', 'durch das frische Loch nichts verraten')
w.beginn(); setze(q, 'dirt'); w.ende('platzieren')
assert.notStrictEqual(lies(probe)[1].bloecke[0].vor[hinten], '?', 'der neue Block verdeckt vorher nichts')

// Ziele: Zelle und Name vor der Wirkung; der Aufruf selbst geht unverändert durch.
w.stopp()
bot.dig = (b) => 'gegraben'
bot.placeBlock = () => 'gesetzt'
const original = bot.dig
const zielDatei = path.join(dir, 'e.jsonl')
const x = mitschreiber(bot, zielDatei, { takt: 10000 })
x.beginn({ ort: [1.5, 64, 0.5] })
assert.strictEqual(bot.dig(bot.blockAt(new Vec3(1, 63, 1))), 'gegraben')
assert.strictEqual(bot.placeBlock(bot.blockAt(new Vec3(1, 63, 1)), new Vec3(0, 1, 0)), 'gesetzt')
x.ende('graben')
const ziele = lies(zielDatei)[0].ziele
assert.deepStrictEqual(ziele.map((z) => [z.art, z.lage.join()]), [['ort', '1,0,0'], ['abbauen', '1,-1,1'], ['setzen', '1,0,1']])
assert.strictEqual(ziele[1].name, 'stone')
x.stopp()
assert.strictEqual(bot.dig, original)

// Folgen: ein Griff, danach rutscht Sand nach. Läuft über das Ende der Handlung hinaus; ohne Griff keine Zeile.
async function folgen () {
  const y = mitschreiber(bot, path.join(dir, 'mitschreiben-X.jsonl'), { takt: 10000, nachlauf: 4 })
  const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const fdatei = path.join(dir, 'folgen-X.jsonl')
  const p = new Vec3(1, 64, 1)
  const oben = p.offset(0, 1, 0)
  setze(p, 'dirt'); setze(oben, 'sand')
  y.beginn()
  setze(new Vec3(0, 63, 2), 'dirt') // nicht er
  bot.dig(bot.blockAt(p)); setze(p, 'air')
  y.ende('abbauen')
  setze(oben, 'air'); setze(p, 'sand')
  await warte(300)
  const zeilen = lies(fdatei)
  assert.strictEqual(zeilen.length, 1)
  const [f] = zeilen
  const zelle = (o) => f.zellen.find((c) => c.o.join() === o)
  assert.deepStrictEqual([f.art, f.von, f.nach], ['abbauen', 'dirt', 'air'])
  assert.deepStrictEqual([zelle('0,0,0').dann[0][1], zelle('0,1,0').dann[0][1]], ['sand', 'air'])
  assert.deepStrictEqual(zelle('-1,0,0').dann, [], 'auch "nichts geschah" steht da')
  assert.strictEqual(zelle('0,1,0').vor[mitte], 'sand')
  // Zweiter eigener Griff an derselben Zelle wird gekennzeichnet; wer versetzt wird, hinterlässt nichts.
  y.beginn()
  bot.dig(bot.blockAt(p)); setze(p, 'air')
  bot.placeBlock(bot.blockAt(p.offset(0, -1, 0)), new Vec3(0, 1, 0)); setze(p, 'dirt')
  y.ende('abbauen')
  await warte(300)
  assert(lies(fdatei)[1].zellen.find((c) => c.o.join() === '0,0,0').selbst >= 0)
  const anzahl = lies(fdatei).length
  const hier = bot.entity.position
  y.beginn()
  bot.dig(bot.blockAt(p)); setze(p, 'air')
  bot.entity.position = hier.offset(100, 0, 0)
  await warte(300)
  assert.strictEqual(lies(fdatei).length, anzahl)
  bot.entity.position = hier
  // Tod mitten im Zusehen: Das bis dahin Gesehene bleibt.
  setze(p, 'dirt')
  y.beginn()
  bot.dig(bot.blockAt(p)); setze(p, 'air'); setze(p, 'lava')
  bot.emit('death')
  const tod = lies(fdatei)[anzahl]
  assert(tod.bis >= 1)
  assert.strictEqual(tod.zellen[0].dann[0][1], 'lava:0')
  y.stopp()
}
folgen().then(() => {
  fs.rmSync(dir, { recursive: true })
  console.log('mitschreiben: alles bestanden')
}).catch((e) => { console.error(e); process.exit(1) })
