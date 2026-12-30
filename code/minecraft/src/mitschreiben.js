'use strict'
// Mitschreiben fürs Weltmodell (PR 4), Schalter MITSCHREIBEN=ja, sonst aus: geänderte Blöcke nahe der Figur mit
// ihrer Umgebung, ebenso viele unveränderte und die Schritte der Wesen. Eine Zeile JSON je Handlung in eine eigene
// Datei. Nur mit Sichtlinie, sonst "?". Keine Namen von Spielern, keine Orte in der Welt.
const fs = require('fs')

// Die 25 Zellen (Abstand höchstens 2), Reihenfolge wie in code/weltregeln/bloecke.py, hier als [x, y, z] mit y = oben.
const FELDER = []
for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(y) + Math.abs(z) <= 2) FELDER.push([x, y, z])

const GRENZEN = { radius: 8, ruhig: 8, aenderungen: 32, wesen: 8, schritte: 10, takt: 500, bytes: 50e6 }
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
  const sieht = (punkt) => {
    const von = auge()
    const weg = punkt.minus(von)
    const weit = weg.norm()
    if (weit < 0.5) return true
    const treffer = bot.world.raycast(von, weg.scaled(1 / weit), weit)
    return !treffer || treffer.position.equals(punkt.floored())
  }
  const sichtbar = (p) => sieht(p.offset(0.5, 0.5, 0.5))
  const name = (p) => {
    if (!sichtbar(p)) return '?'
    const b = bot.blockAt(p)
    return b ? kennung(b) : '?'
  }
  const umgebung = (p, mitte) => FELDER.map(([x, y, z]) => (x || y || z) ? name(p.offset(x, y, z)) : mitte)
  const lage = (p) => { const f = bot.entity.position.floored(); return [p.x - f.x, p.y - f.y, p.z - f.z] }

  function aenderung (alt, neu) {
    try {
      if (!lauf || !alt || !neu || !bot.entity || kennung(alt) === kennung(neu)) return
      const p = neu.position
      lauf.geaendert.add(p.toString()) // auch Verdecktes und Weggelassenes gilt nicht als ruhig
      if (p.distanceTo(bot.entity.position) > g.radius) return
      if (bloecke.length >= g.aenderungen) { zuViel++; return }
      if (sichtbar(p)) bloecke.push({ t: tick(), lage: lage(p), vor: umgebung(p, kennung(alt)), nach: kennung(neu) })
    } catch (e) { melde(e) }
  }
  bot.on('blockUpdate', aenderung)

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
  function beginn () {
    if (!bot.entity) return
    clearInterval(takt)
    bloecke = []
    zuViel = 0
    try {
      lauf = { t: tick(), start: bot.entity.position.clone(), ich: [], wesen: new Map(), geaendert: new Set() }
      Object.assign(lauf, ziehe())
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

  const stopp = () => { clearInterval(takt); lauf = null; bot.removeListener('blockUpdate', aenderung) }
  return { beginn, ende, stopp }
}

module.exports = { mitschreiber, FELDER }
