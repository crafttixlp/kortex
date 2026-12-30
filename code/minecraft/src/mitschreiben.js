'use strict'
// Mitschreiben fürs Weltmodell (PR 4), Schalter MITSCHREIBEN=ja, sonst aus: geänderte Blöcke nahe der Figur mit
// ihrer Umgebung, ebenso viele unveränderte und die Schritte der Wesen. Eine Zeile JSON je Handlung in eine eigene
// Datei. Nur mit Sichtlinie, sonst "?". Keine Namen von Spielern, keine Orte in der Welt.
const fs = require('fs')

// Die 25 Zellen (Abstand höchstens 2), Reihenfolge wie in code/weltregeln/bloecke.py, hier als [x, y, z] mit y = oben.
const FELDER = []
for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) if (Math.abs(x) + Math.abs(y) + Math.abs(z) <= 2) FELDER.push([x, y, z])

const GRENZEN = { radius: 8, aenderungen: 32, wesen: 8, schritte: 10, takt: 500, bytes: 50e6 }
const runde = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 10) / 10)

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
  const name = (p) => (sichtbar(p) && bot.blockAt(p)?.name) || '?'
  const umgebung = (p, mitte) => FELDER.map(([x, y, z]) => (x || y || z) ? name(p.offset(x, y, z)) : mitte)
  const lage = (p) => { const f = bot.entity.position.floored(); return [p.x - f.x, p.y - f.y, p.z - f.z] }

  function aenderung (alt, neu) {
    try {
      if (!lauf || !alt || !neu || alt.name === neu.name || !bot.entity) return
      const p = neu.position
      if (p.distanceTo(bot.entity.position) > g.radius) return
      if (bloecke.length >= g.aenderungen) { zuViel++; return }
      if (sichtbar(p)) bloecke.push({ p: p.clone(), lage: lage(p), vor: umgebung(p, alt.name), nach: neu.name })
    } catch (e) { melde(e) }
  }
  bot.on('blockUpdate', aenderung)

  // Zum Vergleich: zufällige sichtbare Zellen, an denen sich nichts geändert hat.
  function ruhige (anzahl) {
    const liste = []
    const mitte = bot.entity.position.floored()
    const zufall = () => Math.floor(Math.random() * 9) - 4
    for (let i = 0; i < anzahl * 8 && liste.length < anzahl; i++) {
      const p = mitte.offset(zufall(), zufall(), zufall())
      if (bloecke.some((b) => b.p.equals(p)) || !sichtbar(p)) continue
      const n = bot.blockAt(p)?.name
      if (n) liste.push({ lage: lage(p), vor: umgebung(p, n), nach: n })
    }
    return liste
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
    lauf = { start: bot.entity.position.clone(), ich: [], wesen: new Map() }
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
      const zeile = JSON.stringify({
        handlung,
        bloecke: bloecke.map(({ p, ...b }) => b),
        ruhig: ruhige(bloecke.length),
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
