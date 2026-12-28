'use strict'
// "braucht" in der Wahrnehmung: was für ein Rezept nötig ist (volle Mengen), sofern der Spieler davon schon etwas kennt,
// und welches Werkzeug ein sichtbarer Block verlangt, sofern er es hatte oder schon eine Zutat davon kennt.
const { FAEHIGKEITEN, SCHMELZEN, schmelzplan } = require('./faehigkeiten')

const rezepte = new Map() // Version:Gegenstand -> alle Varianten (ändern sich nicht)

// Alles, was der Spieler je besessen hat. Hängt an k und überlebt Tod und Neuverbindung.
function merke (k, inventar) {
  k.gehabt ??= new Set()
  for (const n of Object.keys(inventar)) k.gehabt.add(n)
}

function varianten (bot, name) {
  const key = bot.version + ':' + name
  if (!rezepte.has(key)) {
    rezepte.set(key, bot.recipesAll(bot.registry.itemsByName[name].id, null, true).map((r) => ({
      tisch: r.requiresTable,
      zutaten: r.delta.filter((d) => d.count < 0).map((d) => [bot.registry.items[d.id].name, -d.count])
    })))
  }
  return rezepte.get(key)
}

function braucht (bot, gehabt, inventar, bloecke = []) {
  const herstellen = {}
  for (const name of FAEHIGKEITEN.herstellen[1][0].werte) {
    if (Object.hasOwn(SCHMELZEN, name)) {
      const bekannt = [...gehabt].find((n) => SCHMELZEN[name].test(n))
      if (!bekannt) continue
      const plan = schmelzplan(inventar, name)
      herstellen[name] = { hat: { [plan.roh ?? bekannt]: 1, [plan.brennstoff ?? 'coal']: 1 }, nahe: ['furnace'] }
      continue
    }
    const fehlt = (r) => r.zutaten.reduce((s, [n, menge]) => s + Math.max(0, menge - (inventar[n] || 0)), 0)
    const kennt = (r) => r.zutaten.filter(([n]) => gehabt.has(n)).length
    // Wenigste fehlende Stücke, dann die bekannteste; sonst die erste.
    const r = varianten(bot, name).filter(kennt).sort((x, y) => fehlt(x) - fehlt(y) || kennt(y) - kennt(x))[0]
    if (r) herstellen[name] = { hat: Object.fromEntries(r.zutaten), ...(r.tisch ? { nahe: ['crafting_table'] } : {}) }
  }
  const abbauen = {}
  for (const name of new Set(bloecke.map((b) => b.name))) {
    const t = bot.registry.blocksByName[name]?.harvestTools
    if (!t) continue
    const passend = Object.keys(t).map(Number).sort((x, y) => x - y).map((id) => bot.registry.items[id]?.name).filter(Boolean) // einfachstes zuerst
    const w = passend.find((n) => inventar[n]) ?? passend.find((n) => gehabt.has(n) || herstellen[n])
    if (w) abbauen[name] = { hat: { [w]: 1 } }
  }
  return Object.keys(abbauen).length ? { herstellen, abbauen } : { herstellen }
}

module.exports = { braucht, merke }
