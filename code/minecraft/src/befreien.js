'use strict'
// Festgefahren oder im Wasser: ohne Wegsuche herauskommen (Tasten direkt drücken).
const RICHTUNGEN = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]

const imWasser = (bot) => /water|bubble_column|seagrass|kelp/.test(bot.blockAt(bot.entity.position)?.name ?? '')

// Nächste Stelle mit festem Boden und zwei freien Blöcken darüber.
function ufer (bot, weite = 24, passt = () => true) {
  const fuss = bot.entity.position.floored()
  for (let r = 1; r <= weite; r++) {
    for (const [x, z] of RICHTUNGEN) {
      for (const y of [0, 1, -1]) {
        const p = fuss.offset(x * r, y, z * r)
        if (bot.blockAt(p)?.name === 'air' && bot.blockAt(p.offset(0, 1, 0))?.name === 'air' && bot.blockAt(p.offset(0, -1, 0))?.boundingBox === 'block' && passt(p)) return p
      }
    }
  }
  return null
}

async function befreien (bot, dauer = 1500, warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  const ziel = imWasser(bot) ? ufer(bot) : null
  if (ziel) await bot.lookAt(ziel.offset(0.5, 1, 0.5), true)
  else await bot.look(Math.random() * 2 * Math.PI, 0, true)
  bot.setControlState('forward', true)
  bot.setControlState('jump', true)
  await warte(ziel ? dauer * 2 : dauer)
  bot.clearControlStates()
}

// Luft holen: Ist über dem Kopf Wasser bis zur Luft, reicht Schwimmen nach oben (null). Sonst die
// nächste Säule, die offen ist (unter Eis, Stein oder einem Überhang).
function luftZiel (bot, weite = 8) {
  const fuss = bot.entity.position.floored()
  const offen = (p) => {
    for (let h = 1; h <= 24; h++) {
      const b = bot.blockAt(p.offset(0, h, 0))
      if (!b) return false
      if (b.name === 'air' || b.name === 'cave_air') return true
      if (b.boundingBox === 'block') return false
    }
    return false
  }
  if (offen(fuss)) return null
  for (let r = 1; r <= weite; r++) {
    for (const [x, z] of RICHTUNGEN) {
      const p = fuss.offset(x * r, 0, z * r)
      if (bot.blockAt(p)?.boundingBox !== 'block' && offen(p)) return p
    }
  }
  return null
}

// Wo steckt er? Für die Zeile im Protokoll.
function lage (bot) {
  const p = bot.entity.position
  return `bei ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}, Fuß ${bot.blockAt(p)?.name}, Kopf ${bot.blockAt(p.offset(0, 1, 0))?.name}, darunter ${bot.blockAt(p.offset(0, -1, 0))?.name}`
}

module.exports = { befreien, lage, ufer, imWasser, luftZiel }
