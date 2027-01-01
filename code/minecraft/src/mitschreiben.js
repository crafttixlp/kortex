'use strict'
// Mitschreiben fürs Weltmodell (PR 4), Schalter MITSCHREIBEN=ja, sonst aus: geänderte Blöcke nahe der Figur mit
// ihrer Umgebung, ebenso viele unveränderte und die Schritte der Wesen. Eine Zeile JSON je Handlung in eine eigene
// Datei. Nur mit Sichtlinie, sonst "?". Keine Namen von Spielern, keine Orte in der Welt.
const fs = require('fs')
const path = require('path')
const { Vec3 } = require('vec3')
const { RaycastIterator } = require('prismarine-world').iterators

// Die 25 Zellen (Abstand höchstens 2), Reihenfolge wie in code/weltregeln/bloecke.py, hier als [x, y, z] mit y = oben.
const FELDER = []
for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(y) + Math.abs(z) <= 2) FELDER.push([x, y, z])

const GRENZEN = { radius: 8, ruhig: 8, ziele: 16, aenderungen: 32, wesen: 8, schritte: 10, takt: 500, bytes: 50e6, nachlauf: 80, folgen: 4 }
const runde = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 10) / 10)
// Spieltick (20 je Sekunde) nach der Uhr des Körpers, über Handlungen und Neustarts hinweg vergleichbar.
const tick = () => Math.floor(Date.now() / 50)
// Bei Wasser und Lava steckt die Fließstufe nicht im Namen: "water:3".
const FLIESST = /^(water|lava)$/
const kennung = (b) => FLIESST.test(b.name) ? `${b.name}:${b.getProperties().level ?? 0}` : b.name

function mitschreiber (bot, datei, opt = {}) {
  const g = { ...GRENZEN, ...opt }
  let groesse = 0
  try { groesse = fs.statSync(datei).size } catch {}
  let bloecke = []
  let zuViel = 0
  let lauf = null
  let fehler = false
  const melde = (e) => { if (!fehler) console.error('Mitschreiben:', e.message); fehler = true } // nie den Körper stören

  const auge = () => bot.entity.position.offset(0, bot.entity.eyeHeight ?? 1.62, 0)
  // Freie Linie vom Auge zum Punkt; der Block, in dem der Punkt liegt, zählt nicht als Wand.
  // "davor" = {pos, alt}: An dieser Stelle zählt noch der alte Block, sonst verriete die Sicht den Ausgang.
  const sieht = (punkt, davor) => {
    const von = auge()
    const weg = punkt.minus(von)
    const weit = weg.norm()
    if (weit < 0.5) return true
    const richtung = weg.scaled(1 / weit)
    const zelle = punkt.floored()
    const treffer = bot.world.raycast(von, richtung, weit, davor && ((b, strahl) => !b.position.equals(davor.pos) && !!strahl.intersect(b.shapes, b.position))) // mit matcher entscheidet allein er
    if (treffer && !treffer.position.equals(zelle)) return false
    if (!davor || davor.pos.equals(zelle) || !davor.alt.shapes.length) return true
    const alt = new RaycastIterator(von, richtung, weit).intersect(davor.alt.shapes, davor.pos)
    return !alt || alt.pos.distanceTo(von) > weit
  }
  const sichtbar = (p, davor) => sieht(p.offset(0.5, 0.5, 0.5), davor)
  const name = (p, davor) => {
    if (!sichtbar(p, davor)) return '?'
    const b = bot.blockAt(p)
    return b ? kennung(b) : '?'
  }
  const umgebung = (p, mitte, davor) => FELDER.map(([x, y, z]) => (x || y || z) ? name(p.offset(x, y, z), davor) : mitte)
  // Folgen: Was wird aus der Zelle seines Griffs und ihren sechs Nachbarn, wenn er danach nichts mehr daran tut?
  // Steht in einer eigenen Datei (folgen-<Name>.jsonl), läuft über das Ende der Handlung hinaus und hält auch "nichts" fest.
  const folgenDatei = path.join(path.dirname(datei), path.basename(datei).replace(/^(mitschreiben-)?/, 'folgen-'))
  const NACHBARN = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
  let folgenGroesse = 0
  try { folgenGroesse = fs.statSync(folgenDatei).size } catch {}
  const griffe = new Map() // Zelle -> {art, t} der letzten Griffe
  const offen = new Set()
  const etwasSichtbar = (p) => [[0.5, 0.5, 0.5], ...NACHBARN.slice(1).map((o) => o.map((n) => 0.5 + 0.45 * n))].some((o) => sieht(p.offset(...o)))
  function schreibeFolge (f, bis) {
    clearTimeout(f.uhr)
    offen.delete(f)
    try {
      if (!bis && (!bot.entity || bot.entity.position.distanceTo(f.wo) > 2 * g.radius)) return // versetzt: nicht zu Ende gesehen
      const { wo, uhr, zellen, ...z } = f
      const zeile = JSON.stringify({ ...z, ...(bis ? { bis } : {}), zellen: zellen.map(({ p, ...c }) => c) }) + '\n'
      if (folgenGroesse + Buffer.byteLength(zeile) > g.bytes) { folgenGroesse = g.bytes; return }
      folgenGroesse += Buffer.byteLength(zeile)
      fs.appendFileSync(folgenDatei, zeile)
    } catch (e) { melde(e) }
  }
  // Wer daran stirbt, hat das Wichtigste gesehen: was bis dahin geschah, zählt ("bis" in Ticks).
  const gestorben = () => { for (const f of [...offen]) schreibeFolge(f, Math.max(1, tick() - f.t)) }
  for (const e of ['death', 'respawn']) bot.on(e, gestorben) // 'death' allein kommt auf dem Server nicht immer
  function folge (alt, neu) {
    const p = neu.position
    const jetzt = tick()
    for (const f of offen) {
      const c = f.zellen.find((c) => c.p.equals(p))
      if (c && c.dann.length < 4) c.dann.push([jetzt - f.t, etwasSichtbar(p) ? kennung(neu) : '?'])
    }
    const griff = griffe.get(p.toString())
    if (!griff || jetzt - griff.t > 400) return
    griffe.delete(p.toString())
    if (!lauf || lauf.folgen >= g.folgen || folgenGroesse >= g.bytes || p.distanceTo(bot.entity.position) > g.radius) return
    lauf.folgen++
    const zellen = NACHBARN.map((o) => ({ o, p: p.offset(...o) })).filter((c) => bot.blockAt(c.p) && (c.p.equals(p) || sichtbar(c.p))) // die eigene Zelle kennt er
      .map((c) => ({ ...c, vor: umgebung(c.p, kennung(bot.blockAt(c.p))), dann: [] }))
    const f = { t: jetzt, art: griff.art, lage: lage(p), von: kennung(alt), nach: kennung(neu), zellen, wo: bot.entity.position.clone() }
    offen.add(f)
    f.uhr = setTimeout(() => schreibeFolge(f), g.nachlauf * 50)
    f.uhr.unref?.()
  }

  const lage = (p) => { const f = bot.entity.position.floored(); return [p.x - f.x, p.y - f.y, p.z - f.z] }

  function aenderung (alt, neu) {
    try {
      if (!alt || !neu || !bot.entity || kennung(alt) === kennung(neu)) return
      folge(alt, neu)
      if (!lauf) return
      const p = neu.position
      lauf.geaendert.add(p.toString()) // auch Verdecktes und Weggelassenes gilt nicht als ruhig
      if (p.distanceTo(bot.entity.position) > g.radius) return
      if (bloecke.length >= g.aenderungen) { zuViel++; return }
      if (sichtbar(p)) bloecke.push({ t: tick(), lage: lage(p), vor: umgebung(p, kennung(alt), { pos: p, alt }), nach: kennung(neu) })
    } catch (e) { melde(e) }
  }
  bot.on('blockUpdate', aenderung)

  // Woran er sich versucht: die Zelle jedes Abbauens, Setzens und Benutzens, vor der Wirkung festgehalten.
  function ziel (art, p) {
    try {
      if (!lauf || !p || !bot.entity) return
      if (art === 'abbauen' || art === 'setzen') {
        if (griffe.size > 50) griffe.clear()
        griffe.set(p.toString(), { art, t: tick() })
        // Greift er selbst noch einmal hin, ist das Weitere keine Folge mehr.
        for (const f of offen) for (const c of f.zellen) if (c.p.equals(p)) c.selbst ??= tick() - f.t
      }
      if (lauf.ziele.length >= g.ziele) return
      lauf.ziele.push({ t: tick(), art, lage: lage(p), name: name(p) })
    } catch (e) { melde(e) }
  }
  const GRIFFE = {
    dig: ['abbauen', (b) => b?.position],
    placeBlock: ['setzen', (b, seite) => b?.position.plus(seite)],
    activateBlock: ['benutzen', (b) => b?.position]
  }
  const originale = {}
  for (const [fn, [art, wo]] of Object.entries(GRIFFE)) {
    const orig = originale[fn] = bot[fn]
    if (!orig) continue
    bot[fn] = function (...a) {
      try { ziel(art, wo(...a)) } catch (e) { melde(e) }
      return orig.apply(this, a)
    }
  }

  // Zum Vergleich: zufällige sichtbare Zellen aus demselben Umkreis wie die Änderungen, mit ihrer Umgebung zu
  // Beginn der Handlung. So viele wie höchstens gebraucht werden; welche ruhig blieben, zeigt sich am Ende.
  // "aus" zählt alle sichtbaren Zellen im Umkreis, aus denen gezogen wurde.
  function ziehe () {
    const wahl = []
    let aus = 0
    const ich = bot.entity.position
    const mitte = ich.floored()
    const r = Math.ceil(g.radius)
    const anzahl = Math.max(g.ruhig, g.aenderungen)
    for (let x = -r; x <= r; x++) {
      for (let y = -r; y <= r; y++) {
        for (let z = -r; z <= r; z++) {
          const p = mitte.offset(x, y, z)
          if (p.distanceTo(ich) > g.radius || !bot.blockAt(p) || !sichtbar(p)) continue
          aus++ // jede sichtbare Zelle hat dieselbe Chance
          if (wahl.length < anzahl) wahl.push(p)
          else { const i = Math.floor(Math.random() * aus); if (i < anzahl) wahl[i] = p }
        }
      }
    }
    for (let i = wahl.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [wahl[i], wahl[j]] = [wahl[j], wahl[i]] }
    return { aus, zellen: wahl.map((p) => { const n = kennung(bot.blockAt(p)); return { p, lage: lage(p), vor: umgebung(p, n), nach: n } }) }
  }

  function probe () {
    try {
      if (!lauf || !bot.entity || lauf.ich.length >= g.schritte) return
      const i = lauf.ich.length
      const ich = bot.entity.position
      lauf.ich.push(runde(ich.minus(lauf.start)))
      const nahe = Object.values(bot.entities)
        .filter((e) => e !== bot.entity && e.name && e.position.distanceTo(ich) <= 2 * g.radius)
        .sort((a, b) => a.position.distanceTo(ich) - b.position.distanceTo(ich))
      let gesehen = 0
      for (const e of nahe) {
        if (gesehen >= g.wesen) break
        if (!sieht(e.position.offset(0, (e.height ?? 1) / 2, 0))) continue
        gesehen++
        let w = lauf.wesen.get(e.id)
        if (!w) lauf.wesen.set(e.id, w = { art: e.name, orte: [] })
        while (w.orte.length < i) w.orte.push(null) // nicht gesehen
        w.orte.push(runde(e.position.minus(lauf.start)))
      }
    } catch (e) { melde(e) }
  }

  let takt = null
  function beginn (argumente) {
    if (!bot.entity) return
    clearInterval(takt)
    bloecke = []
    zuViel = 0
    try {
      lauf = { t: tick(), start: bot.entity.position.clone(), ich: [], wesen: new Map(), geaendert: new Set(), ziele: [], folgen: 0 }
      Object.assign(lauf, ziehe())
      // Nennt die Handlung selbst einen Ort (gehe_zu), ist auch das ein Ziel.
      const ort = Object.values(argumente ?? {}).find((x) => Array.isArray(x) && x.length === 3 && x.every((n) => typeof n === 'number'))
      if (ort) ziel('ort', new Vec3(...ort).floored())
    } catch (e) { melde(e); lauf = null; return }
    probe()
    takt = setInterval(probe, g.takt)
    takt.unref?.()
  }

  function ende (handlung) {
    clearInterval(takt)
    const l = lauf
    if (!l || !bot.entity || groesse >= g.bytes) { lauf = null; return }
    try {
      probe()
      const ruhig = l.zellen.filter((z) => !l.geaendert.has(z.p.toString())).slice(0, Math.max(g.ruhig, bloecke.length))
      const zeile = JSON.stringify({
        handlung,
        t: l.t,
        ziele: l.ziele,
        bloecke,
        ruhig: ruhig.map(({ p, ...z }) => z),
        aus: l.aus,
        ...(zuViel ? { weggelassen: zuViel } : {}),
        ich: l.ich,
        wesen: [...l.wesen.values()]
      }) + '\n'
      if (groesse + Buffer.byteLength(zeile) <= g.bytes) {
        groesse += Buffer.byteLength(zeile)
        fs.appendFileSync(datei, zeile)
      } else groesse = g.bytes // voll: nichts mehr
    } catch (e) { melde(e) }
    lauf = null
  }

  const stopp = () => {
    clearInterval(takt)
    lauf = null
    for (const f of offen) clearTimeout(f.uhr)
    offen.clear()
    for (const e of ['death', 'respawn']) bot.removeListener(e, gestorben)
    bot.removeListener('blockUpdate', aenderung)
    for (const [fn, orig] of Object.entries(originale)) if (orig) bot[fn] = orig
  }
  return { beginn, ende, stopp }
}

module.exports = { mitschreiber, FELDER }
