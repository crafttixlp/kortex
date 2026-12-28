'use strict'
// Schnelle Ebene: führt geübte Reflexe im Takt der Spielticks aus (Eimer, Boot).
// Was wann zu tun ist, steht nirgends hier: Das entscheidet das Geübte aus der Datei (../lernen.py).
const fs = require('fs')
const { Vec3 } = require('vec3')

const WACH = 30 // Blöcke über dem Boden, ab denen er entscheidet (wie beim Üben)
const NACHLAUF = 20 // Ticks nach der Landung, um den Eimer wieder zu füllen
const SEITE = 1.1
const DINGE = { eimer: /^water_bucket$/, boot: /_boat$|_raft$/ }

function rechne (p, x) {
  for (const i of [0, 2, 4]) {
    const y = p[i + 1].slice()
    for (let a = 0; a < x.length; a++) if (x[a]) for (let b = 0; b < y.length; b++) y[b] += x[a] * p[i][a][b]
    x = i < 4 ? y.map((v) => Math.max(0, v)) : y
  }
  return x
}
const groesster = (l) => l.reduce((b, v, i) => v > l[b] ? i : b, 0)

function lade (datei) {
  const d = JSON.parse(fs.readFileSync(datei, 'utf8'))
  if (d.art !== 'kortex-reflexe' || d.fassung !== 1) throw new Error('unbekannte Reflex-Datei')
  return d
}

// Oberfläche, auf der er landet: die höchste unter seinen vier Fußecken.
function boden (bot, pos, weite = 48) {
  let best = null
  for (const [dx, dz] of [[0, 0], [0.29, 0.29], [0.29, -0.29], [-0.29, 0.29], [-0.29, -0.29]]) {
    const b = unter(bot, pos.offset(dx, 0, dz), weite)
    if (b && (!best || b.y > best.y + 1e-6)) best = b
  }
  return best
}
function unter (bot, pos, weite) {
  for (let i = 0; i <= weite; i++) {
    const b = bot.blockAt(new Vec3(pos.x, pos.y - i, pos.z).floored())
    if (!b) return null // nicht geladen: nichts erfinden
    const nass = /^(water|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/.test(b.name)
    const hoch = nass ? 8 / 9 : b.boundingBox === 'block' ? Math.max(0, ...b.shapes.map((s) => s[4])) : 0
    const y = b.position.y + hoch
    if (hoch && y <= pos.y + 1e-6) return { y, x: pos.x, z: pos.z, hoch, nass, fuellbar: 'waterlogged' in (b.getProperties?.() ?? {}) }
  }
  return null
}

/** melde(art, daten): 'beginn' (laufende Handlung abbrechen!), 'ende'. aktiv: solange nichts anderes steuern lassen. */
function reflexe (bot, wissen, melde = () => {}) {
  const r = { aktiv: null, aus: false }
  let hoechste = null
  let davor = null

  const imFeld = (passt) => bot.inventory.slots.findIndex((s, i) => i >= 36 && i <= 44 && s && passt.test(s.name)) - 36

  function sinne (l, y) {
    const tempo = -bot.entity.velocity.y
    const gehalten = bot.heldItem?.name ?? ''
    const s = {
      abstand_nah: Math.min(y, 6) / 3,
      abstand_weit: y / 15,
      tempo,
      zeit_bis_boden: l.unten ? 0 : Math.min(y / Math.max(tempo, 0.08), 8) / 4,
      fallhoehe: Math.min(l.fall, 40) / 20,
      verzoegerung: Math.min((bot.player?.ping ?? 0) / 50, 6) / 3,
      aufprall: l.unten === 1 ? 1 : 0,
      am_boden: l.unten > 1 ? 1 : 0,
      hand_leer: DINGE[l.art].test(gehalten) ? 0 : 1,
      boot_da: l.art === 'boot' && l.boot() ? 1 : 0,
      seit_klick: Math.min(l.t - l.klick, 10) / 10,
      abstand_bei_klick: Math.min(l.klickY, 6) / 3,
      fuellbar: l.boden.fuellbar ? 1 : 0,
      halb: l.boden.hoch < 0.9 ? 1 : 0, // Oberfläche tiefer als Wasser im selben Block
      nass: l.boden.nass ? 1 : 0,
      heiss: /nether/.test(bot.game.dimension ?? '') ? 1 : 0
    }
    return wissen.sinne.map((n) => { if (!(n in s)) throw new Error('unbekannter Sinn ' + n); return s[n] })
  }

  function ziele (p) {
    const auge = bot.entity.position.offset(0, 1.62, 0)
    const d = p.minus(auge)
    bot.look(Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z)), true)
  }

  const tun = {
    nichts () {},
    benutzen_unten (l) { ziele(new Vec3(l.boden.x, l.boden.y, l.boden.z)); bot.activateItem() },
    benutzen_seitlich (l) {
      const p = bot.entity.position
      const frei = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => unter(bot, new Vec3(p.x + x * SEITE, Math.max(p.y, l.boden.y), p.z + z * SEITE), 48))
        .find((b) => b && Math.abs(b.y - l.boden.y) < 0.01)
      if (!frei) return // kein ebener Platz daneben
      ziele(new Vec3(frei.x, frei.y, frei.z)); bot.activateItem()
    },
    einsteigen (l) {
      const b = l.boot()
      if (!b) return
      const p = bot.entity.position
      const weg = (a, c, h) => Math.max(0, Math.abs(a - c) - h)
      const ab = Math.hypot(weg(p.x, b.position.x, 0.6875), weg(p.z, b.position.z, 0.6875), Math.max(0, p.y + 1.62 - b.position.y - 0.5625))
      if (ab > 3) return // Reichweite wie bei jedem Spieler
      ziele(b.position.offset(0, 0.3, 0))
      bot._client.write('use_entity', { target: b.id, mouse: 0, sneaking: false, hand: 0 })
    }
  }

  function beginne (b, pos) {
    const da = Object.keys(DINGE).filter((a) => wissen.fertigkeiten[a] && imFeld(DINGE[a]) >= 0)
    if (!da.length) return
    const vorher = new Set(Object.keys(bot.entities))
    const neu = (art) => ({
      art, boden: b, fall: hoechste - b.y, t: 0, klick: -99, klickY: 6, unten: 0, leben: bot.health,
      boot: () => Object.values(bot.entities).find((e) => /boat|raft/.test(e.name ?? '') && !vorher.has(String(e.id)) && e.position.distanceTo(bot.entity.position) < 6)
    })
    // Nimmt, wobei er das bessere Gefühl hat.
    let best = null
    for (const art of da) {
      const l = neu(art)
      const x = sinne(l, pos.y - b.y)
      x[wissen.sinne.indexOf('hand_leer')] = 0
      l.gefuehl = rechne(wissen.fertigkeiten[art].gefuehl, x)[0]
      if (!best || l.gefuehl > best.gefuehl) best = l
    }
    r.aktiv = best
    bot.clearControlStates()
    bot.setQuickBarSlot(imFeld(DINGE[best.art]))
    melde('beginn', { art: best.art, fall: best.fall, gefuehl: best.gefuehl })
  }

  function ende (l) {
    r.aktiv = null
    const heil = bot.health >= l.leben
    melde('ende', { art: l.art, fall: Math.round(l.fall * 10) / 10, heil, gefuehl: l.gefuehl, klicks: l.klicks ?? 0 })
  }

  function tick () {
    const e = bot.entity
    if (r.aus || !e || !(bot.health > 0)) { r.aktiv = null; hoechste = null; davor = null; return }
    const pos = e.position
    const steht = e.onGround || e.isInWater || !!bot.vehicle
    if (!r.aktiv) {
      if (steht || hoechste === null) hoechste = pos.y
      hoechste = Math.max(hoechste, pos.y)
      if (!steht && e.velocity.y < -0.1) {
        const b = boden(bot, pos)
        if (b && hoechste - b.y > 3 && pos.y - b.y <= WACH) beginne(b, pos)
      }
    }
    const l = r.aktiv
    if (l) {
      if (steht && !l.unten) l.unten = 1
      else if (l.unten) l.unten++
      if (!l.unten) { // auf dem Weg abgetrieben: Boden neu ansehen
        const b = boden(bot, pos)
        if (b) { l.boden = b; l.fall = hoechste - b.y }
      }
      const y = l.unten ? 0 : Math.max(0, pos.y - l.boden.y)
      if (bot.vehicle || l.unten > (l.art === 'eimer' ? NACHLAUF : 5)) { ende(l); hoechste = pos.y } else {
        const was = wissen.aktionen[groesster(rechne(wissen.fertigkeiten[l.art].hand, sinne(l, y)))]
        if (was !== 'nichts') {
          tun[was](l)
          l.klick = l.t
          l.klickY = Math.max(0, (davor ?? pos.y) - l.boden.y)
          l.klicks = (l.klicks ?? 0) + 1
        }
        l.t++
      }
    }
    davor = pos.y
  }

  const sicher = () => { try { tick() } catch (e) { r.aktiv = null; r.aus = true; console.error('Reflexe aus:', e.message) } }
  bot.on('physicsTick', sicher)
  r.stopp = () => bot.removeListener('physicsTick', sicher)
  return r
}

module.exports = { reflexe, lade, rechne, boden }
