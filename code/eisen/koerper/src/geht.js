'use strict'
// "geht" in der Wahrnehmung: nur, was der Körper sicher weiß. Leere Liste = gerade unmöglich.
const { FAEHIGKEITEN, SCHMELZEN, schmelzplan, gesperrtBei } = require('./faehigkeiten')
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
  const nahe = (passt, weite = 32) => {
    const ids = Object.values(reg.blocksByName).filter((b) => passt(b.name)).map((b) => b.id)
    return !!bot.findBlock({ matching: ids, maxDistance: weite })
  }
  const tisch = bot.findBlock({ matching: reg.blocksByName.crafting_table.id, maxDistance: 32 })
  const ofen = !!bot.findBlock({ matching: reg.blocksByName.furnace.id, maxDistance: 32 })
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
    ausruesten: namen.filter((n) => /_(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots)$|^(bow|shield|torch)$/.test(n) && bot.heldItem?.name !== n),
    angreifen: [...new Set(wesen.map((w) => w.art))],
    // Frei liegende Blöcke, die mit dem vorhandenen Werkzeug (oder der Hand) etwas fallen lassen.
    abbauen: [...new Set(bloecke.filter((b) => !/^(water|lava)$|_portal|^bedrock$/.test(b.name) && abbaubar(b.name)).map((b) => b.name))]
  }
  if (!nahe((n) => /chest$|^barrel$/.test(n))) g.truhe_leeren = []
  if (!nahe((n) => n.endsWith('_bed')) || (bot.time.timeOfDay < 12500 && !bot.isRaining)) g.schlafen = []
  if (imWasser(bot) || gesperrtBei(k, bot.entity.position)) g.graben = []
  if (!k.dorf) { g.dorf_pluendern = []; g.dorf_angreifen = [] }
  return g
}

module.exports = { geht }
