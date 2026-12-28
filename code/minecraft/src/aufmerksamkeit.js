'use strict'
// Plötzliches melden und darauf reagieren (SCHNITTSTELLE-AUFMERKSAMKEIT.md).
const { Vec3 } = require('vec3')
const { goals } = require('mineflayer-pathfinder')
const { FEINDE, laufe, nein } = require('./faehigkeiten')

const GESCHOSSE = new Set(['arrow', 'spectral_arrow', 'trident', 'fireball', 'small_fireball', 'tnt'])
const NAH = 10 // Blöcke
const VERGESSEN = 10000 // ms: war etwas so lange weg, ist es wieder neu

// Was ist gerade in der Nähe? Name -> Ort (bei Wesen das nächste dieser Art).
function umgebung (bot) {
  const ich = bot.entity.position
  const da = new Map()
  const merke = (name, pos) => {
    const alt = da.get(name)
    if (!alt || pos.distanceTo(ich) < alt.distanceTo(ich)) da.set(name, pos.clone())
  }
  for (const e of Object.values(bot.entities)) {
    if (e === bot.entity || !e.name || e.position.distanceTo(ich) > NAH) continue
    merke((GESCHOSSE.has(e.name) ? 'geschoss:' : 'wesen:') + e.name, e.position)
  }
  const ids = ['lava', 'fire'].map((n) => bot.registry.blocksByName[n]?.id).filter((i) => i !== undefined)
  for (const p of bot.findBlocks({ matching: ids, maxDistance: 4, count: 4 })) merke('nah:' + bot.blockAt(p).name, p)
  return da
}

function sinne () {
  const zuletzt = new Map() // Name -> wann zuletzt gesehen
  const orte = new Map() // Name -> Ort des letzten Signals
  return {
    orte,
    // Gibt die Namen zurück, die eben neu aufgetaucht sind.
    neu (bot, jetzt = Date.now()) {
      const namen = []
      for (const [name, pos] of umgebung(bot)) {
        if (!(jetzt - zuletzt.get(name) < VERGESSEN)) namen.push(name)
        zuletzt.set(name, jetzt)
        orte.set(name, pos)
      }
      return namen
    },
    vergiss () { zuletzt.clear(); orte.clear() }
  }
}

async function ausweichen (k, a, signal) {
  const { bot } = k
  const ich = bot.entity.position
  // Weg vom zuletzt Gemeldeten, sonst vom nächsten Feind.
  const feind = bot.nearestEntity((e) => FEINDE.has(e.name) && e.position.distanceTo(ich) < 16)
  const gefahr = k.letztesSignal?.map((n) => k.sinne.orte.get(n)).find(Boolean) ?? feind?.position
  if (!gefahr) nein('nichts_zum_ausweichen')
  const weg = ich.minus(gefahr); weg.y = 0
  const r = weg.norm() > 0.1 ? weg.normalize() : new Vec3(1, 0, 0)
  const z = ich.plus(r.scaled(8))
  await laufe(k, new goals.GoalNearXZ(z.x, z.z, 2), signal)
}

async function zuwenden (k, a, signal) {
  const ort = k.sinne.orte.get(a.signal) || nein('nichts_zu_sehen')
  await k.bot.lookAt(ort, true)
  const abstand = a.signal === 'wesen:item' ? 0 : 3
  await laufe(k, new goals.GoalNear(ort.x, ort.y, ort.z, abstand), signal)
}

// Keine Fähigkeiten im hallo: nur Kortex' Aufmerksamkeit ruft sie auf.
const REAKTIONEN = {
  ausweichen: [ausweichen, [], 10],
  zuwenden: [zuwenden, [], 15]
}

module.exports = { sinne, REAKTIONEN }
