'use strict'
// "geht" in der Wahrnehmung: nur, was der Körper sicher weiß. Leere Liste = gerade unmöglich.
const { FEINDE, FAEHIGKEITEN, SCHMELZEN, schmelzplan, gesperrtBei, kannGraben, kannHinaus, werkbank, entbehrlich, HAENDE } = require('./faehigkeiten')
const { imWasser } = require('./befreien')

// Alles, was sich mit dem Besitz gerade herstellen lässt, aus den Rezepten der Server-Version.
// Nur neu gerechnet, wenn sich Besitz oder Werkbank ändern (sonst zu teuer bei 10 Kortexen).
function herstellbar (k, inventar, tisch) {
  const { bot } = k
  const schluessel = JSON.stringify(inventar) + !!tisch
  if (k.rezeptStand?.schluessel !== schluessel) {
    const namen = !Object.keys(inventar).length ? [] : Object.keys(bot.registry.recipes ?? {})
      .filter((id) => bot.recipesFor(Number(id), null, 1, tisch).length).map((id) => bot.registry.items[id].name)
    k.rezeptStand = { schluessel, namen }
  }
  return k.rezeptStand.namen
}

function geht (k, inventar, wesen, bloecke) {
  const { bot } = k
  const namen = Object.keys(inventar)
  const reg = bot.registry
  // Einmal je Umschau suchen (siehe koerper.js).
  const einmal = (name, suche) => {
    const m = k.sicht?.nahe
    if (!m) return suche()
    if (!m.has(name)) m.set(name, suche())
    return m.get(name)
  }
  const nahe = (passt, weite = 32) => {
    const ids = Object.values(reg.blocksByName).filter((b) => passt(b.name)).map((b) => b.id)
    return !!bot.findBlock({ matching: ids, maxDistance: weite })
  }
  const tisch = einmal('tisch', () => werkbank(k))
  const ofen = einmal('ofen', () => !!bot.findBlock({ matching: reg.blocksByName.furnace.id, maxDistance: 32 }))
  const schmelzbar = ofen ? Object.keys(SCHMELZEN).filter((n) => !schmelzplan(inventar, n).fehlt) : []
  const werkzeuge = [null, ...namen.map((n) => reg.itemsByName[n]?.id)]
  const abbaubar = (name) => {
    const t = reg.blocksByName[name]?.harvestTools
    return !t || werkzeuge.some((id) => id !== null && t[id])
  }
  const g = {
    herstellen: [...new Set([...herstellbar(k, inventar, tisch), ...schmelzbar])],
    essen: bot.food < 20 ? namen.filter((n) => reg.foodsByName[n]) : [],
    platzieren: namen.filter((n) => reg.blocksByName[n]),
    ...(k.opt?.wegwerfen ? { wegwerfen: entbehrlich(bot) } : {}),
    ausruesten: namen.filter((n) => /_(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots)$|^(bow|shield|torch)$/.test(n) && bot.heldItem?.name !== n),
    angreifen: [...new Set(wesen.map((w) => w.art))],
    // Frei liegende Blöcke, die mit dem vorhandenen Werkzeug (oder der Hand) etwas fallen lassen.
    benutzen: [...new Set(bloecke.map((b) => b.name))],
    abbauen: [...new Set(bloecke.filter((b) => !/^(water|lava)$|_portal|^bedrock$/.test(b.name) && abbaubar(b.name)).map((b) => b.name))]
  }
  const truheDa = einmal('truhe', () => nahe((n) => /chest$|^barrel$/.test(n)))
  g.truhe_fuellen = truheDa ? namen : []
  if (!truheDa) g.truhe_leeren = []
  if (!einmal('bett', () => nahe((n) => n.endsWith('_bed'))) || (bot.time.timeOfDay < 12500 && !bot.isRaining)) g.schlafen = []
  if (imWasser(bot) || gesperrtBei(k, bot.entity.position) || (bot.blockAt && !kannGraben(k))) g.graben = []
  // Im Abenteuermodus lässt der Server kein Abbauen zu: gar nicht erst versuchen, sonst hält er es für sein Unvermögen.
  if (bot.game?.gameMode === 'adventure') { g.abbauen = []; g.graben = [] }
    // Auch aus dem Wasser: In einem engen Loch ist es der einzige Weg. Stufen an Wasser schließt hinaus selbst aus.
  if (bot.blockAt) g.hinaus = !gesperrtBei(k, bot.entity.position) && kannHinaus(k) ? [null] : []
  const x = k.opt?.extra
  if (x?.has('truhe_einzeln')) {
    g.truhe_nehmen = truheDa ? [...(k.kistenInhalt ?? [])] : []
    g.truhe_legen = truheDa ? namen : []
  }
  if (x?.has('nutzen')) {
    g.ausruesten = namen.filter((n) => bot.heldItem?.name !== n)
    g.nutzen = namen.filter((n) => HAENDE.NUTZBAR.test(n))
    g.nutzen_auf = [...new Set(wesen.map((w) => w.art))]
    g.absteigen = bot.vehicle ? [null] : []
  }
  if (x?.has('handeln')) g.handeln = wesen.some((w) => /^(villager|wandering_trader)$/.test(w.art)) ? [...(k.handel ?? [])] : []
  if (x?.has('leiter') && !namen.includes('ladder')) g.platzieren = g.platzieren.filter((n) => n !== 'ladder')
  if (x?.has('verschanzen')) g.verschanzen = HAENDE.kannVerschanzen(k) ? [null] : []
  const bedroht = wesen.some((w) => FEINDE.has(w.art)) || (k.angreifer && Date.now() - k.angreifer.t < 10000 && bot.entities?.[k.angreifer.id])
  g.fliehen = bedroht ? [null] : []
  if (!k.dorf) { g.dorf_pluendern = []; g.dorf_angreifen = [] }
  return g
}

module.exports = { geht }
