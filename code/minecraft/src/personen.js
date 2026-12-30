'use strict'
// Andere Spieler als Personen: Name, was sie Kortex tun (Ereignis "von_person"), Spielchat hören, etwas geben.
// Chattext ist nur Erfahrung: Er wird gemeldet, nie ausgeführt (einzige Ausnahme: "stopp", siehe stopp.js). Ein Name ist kein Beweis, wer dahintersteckt.
const { goals } = require('mineflayer-pathfinder')
const { laufe, nein } = require('./faehigkeiten')
const { istStopp } = require('./stopp')

const LAENGSTER_TEXT = 200
const istSpieler = (e) => e?.type === 'player' || e?.name === 'player'
const nameVon = (e) => /^\w{1,16}$/.test(e?.username ?? '') ? e.username : null
const saeubern = (t) => String(t ?? '').replace(/§./g, '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, LAENGSTER_TEXT)
// Auch "kortex 7" und "cortex7" meinen Kortex7.
const wort = (name) => {
  const [, stamm, nr] = /^(.*?)(\d*)$/.exec(name)
  return new RegExp(`(^|[^\\w])${stamm.replace(/^k/i, '[kc]')}${nr && '[\\s_-]?' + nr}($|[^\\w])`, 'gi')
}
const stamm = (name) => name.replace(/\d+$/, '').toLowerCase()
const GESPRAECH = 120000 // so lange gilt eine Anrede auch für Folgesätze ohne Namen
const GEDULD = 20000 // antwortet er so lange nicht, dürfen andere einspringen

// Wer im Text beim Namen genannt wird, in der Reihenfolge der Liste. Namen mit Nummer zuerst: "kortex 7" meint nicht Kortex.
function genannt (text, namen) {
  const o = new Set()
  for (const n of [...namen].sort((a, b) => /\d$/.test(b) - /\d$/.test(a) || b.length - a.length)) {
    const rest = text.replace(wort(n), ' ')
    if (rest !== text) { o.add(n); text = rest }
  }
  return namen.filter((n) => o.has(n))
}

function gemeint (text, ich, andere) {
  const o = genannt(text, [ich, ...andere])
  return o.includes(ich) ? 'ich' : o.length ? 'andere' : 'offen'
}

// Mit wem redet jemand gerade? Alle Kortexe hören denselben Chat und kommen so ohne Absprache zum selben Schluss.
function gespraeche (ich, uhr = Date.now) {
  const mit = new Map() // wer -> { partner, zuletzt, wartet }
  const wir = (n) => stamm(n) === stamm(ich)
  return function hoere (wer, text, andere) {
    const jetzt = uhr()
    if (wir(wer)) {
      for (const g of mit.values()) {
        if (g.wartet === null || jetzt - g.wartet > GEDULD || (g.partner && g.partner !== wer)) continue
        g.partner = wer; g.zuletzt = jetzt; g.wartet = null
      }
      return gemeint(text, ich, andere)
    }
    const g = mit.get(wer) ?? { partner: null, zuletzt: 0, wartet: null }
    mit.set(wer, g)
    if (jetzt - g.zuletzt > GESPRAECH || (g.wartet !== null && jetzt - g.wartet > GEDULD)) { g.partner = null; g.wartet = null }
    g.zuletzt = jetzt
    const o = genannt(text, [ich, ...andere])
    if (o.length) {
      g.partner = o.length === 1 && wir(o[0]) ? o[0] : null
      g.wartet = g.partner && jetzt
      return o.includes(ich) ? 'ich' : 'andere'
    }
    g.wartet ??= jetzt
    return !g.partner ? 'offen' : g.partner === ich ? 'ich' : 'andere'
  }
}

// Geworfenes erscheint 0,3 unter den Augen des Werfers. Abgebautes und Beute von Tieren erscheinen woanders.
function werfer (bot, ding) {
  let best = null; let nah = 0.6
  for (const e of Object.values(bot.entities)) {
    if (!istSpieler(e)) continue
    const seite = Math.hypot(e.position.x - ding.position.x, e.position.z - ding.position.z)
    const hoehe = ding.position.y - e.position.y
    if (seite < nah && hoehe > 0.8 && hoehe < 1.7) { best = e; nah = seite }
  }
  return best
}

function horche (k) {
  const { bot } = k
  const melde = (wer, was, daten) => k.ereignis('von_person', { wer, was, ...daten })
  const wuerfe = k.wuerfe = new Map() // Ding -> { wer, wann, wo, person, fuerMich }
  const tote = new Map() // Name -> wann zuletzt gestorben
  // Nachlass liegt genauso da wie Geworfenes. Auf dem echten Server kam die Todesmeldung eines anderen nicht verlässlich an,
  // deshalb reicht ein Anzeichen: tot gemeldet, kein Leben mehr, verschwunden oder gleich danach weit weg (wiederbelebt).
  const nachlass = (w) => {
    if (Math.abs((tote.get(w.wer) ?? 0) - w.wann) < 2000 || w.tot) return true
    const p = Object.values(bot.entities).find((e) => istSpieler(e) && nameVon(e) === w.wer)
    return !p || leer(bot, p) || (Date.now() - w.wann < 5000 && p.position.distanceTo(w.wo) > 24)
  }
  k.istNachlass = nachlass
  // Todesmeldungen sieht jeder im Chat. Der Name kommt aus dem Aufbau der Nachricht, nicht aus freiem Text.
  bot.on('message', (m, art) => {
    if (art !== 'system' || !/^death\./.test(m?.translate ?? '')) return
    const name = String(m.with?.[0] ?? '')
    if (/^\w{1,16}$/.test(name)) tote.set(name, Date.now())
  })

  bot.on('entitySpawn', (e) => {
    if (e.name !== 'item') return
    const w = werfer(bot, e)
    if (w && w !== bot.entity && nameVon(w)) {
      const abstand = (x) => x.position.distanceTo(e.position)
      const naeher = Object.values(bot.entities).some((x) => istSpieler(x) && x !== bot.entity && x !== w && abstand(x) < abstand(bot.entity))
      wuerfe.set(e.id, { wer: nameVon(w), wann: Date.now(), wo: w.position.clone(), tot: leer(bot, w), fuerMich: !naeher })
    }
  })
  bot.on('entityGone', (e) => {
    // Verschwindet der Werfer kurz nach dem Wurf, ist er gestorben und nicht etwa freundlich.
    if (istSpieler(e)) for (const w of wuerfe.values()) if (w.wer === nameVon(e) && Date.now() - w.wann < 3000) w.tot = true
    setTimeout(() => wuerfe.delete(e.id), 1000).unref()
  })
  bot.on('entityDead', (e) => { if (istSpieler(e) && nameVon(e)) tote.set(nameVon(e), Date.now()) })
  bot.on('playerCollect', (sammler, ding) => {
    if (sammler !== bot.entity || !ding) return
    const w = wuerfe.get(ding.id)
    wuerfe.delete(ding.id)
    if (!w) return
    let item = null
    try { item = ding.getDroppedItem?.() } catch (e) {}
    if (!item?.name) return
    const geerbt = nachlass(w)
    console.log(`       ${geerbt ? 'Nachlass' : 'Gabe'} von ${w.wer}: ${item.count} ${item.name}`)
    if (!geerbt) melde(w.wer, 'gabe', { name: item.name, anzahl: item.count })
  })

  // Der Server sagt, wer zugeschlagen hat, aber nicht wie stark: Das steht in der nächsten Lebensmeldung.
  let schlag = null
  let leben = null
  bot.on('entityHurt', (opfer, quelle) => {
    if (opfer === bot.entity) schlag = istSpieler(quelle) && quelle !== bot.entity && nameVon(quelle) ? { wer: nameVon(quelle), wann: Date.now() } : null
  })
  const zaehle = () => {
    if (leben !== null && bot.health < leben && schlag && Date.now() - schlag.wann < 1000) {
      melde(schlag.wer, 'schaden', { menge: (leben - bot.health) / 20 })
      schlag = null
    }
    leben = bot.health
  }
  bot.on('health', zaehle)

  // Nur echte Spielernachrichten: Der Absender kommt aus der Kennung, nicht aus dem Text, der sich fälschen ließe.
  let hoere = null
  bot._client.on('playerChat', (d) => {
    const p = Object.values(bot.players).find((x) => x.uuid === d.sender)
    const wer = nameVon(p)
    const text = saeubern(d.plainMessage)
    if (!wer || !text) return
    const andere = Object.keys(bot.players).filter((n) => /^\w{1,16}$/.test(n) && n !== bot.username)
    hoere ??= gespraeche(bot.username)
    const an = hoere(wer, text, andere)
    if (wer === bot.username) return
    const abstand = p.entity && bot.entity ? p.entity.position.distanceTo(bot.entity.position) : Infinity
    const nah = abstand <= 24
    // Steht kein anderer Spieler näher bei ihm?
    const vorn = nah && !Object.values(bot.entities).some((e) => istSpieler(e) && e !== p.entity && e !== bot.entity && e.position.distanceTo(p.entity.position) < abstand)
    k.sprecher?.hoerte(wer)
    melde(wer, 'text', { text, nah, vorn, gemeint: an, um: Date.now() })
    // Die eine Ausnahme (Schalter STOPP): "stopp" wirkt sofort. Andere Kortexe können ihn damit nicht anhalten.
    if (k.halt && stamm(wer) !== stamm(bot.username) && (an === 'ich' || (an === 'offen' && nah)) && istStopp(text)) k.halt.ruf(wer)
  })
}

// Man sieht den Deckel aufgehen und wer davorsteht. Fässer verraten es nicht. Wem die Kiste gehört, wird nicht behauptet.
function beobachteKisten (k) {
  const { bot } = k
  bot.on('chestLidMove', (block, offen, zweite) => {
    if (!offen || !block?.position) return
    const mitte = block.position.offset(0.5, 0.5, 0.5)
    const da = Object.values(bot.entities).filter((e) => istSpieler(e) && e.position.distanceTo(mitte) <= 5.5)
      .sort((x, y) => x.position.distanceTo(mitte) - y.position.distanceTo(mitte))
    if (!da.length || da[0] === bot.entity || !nameVon(da[0])) return
    for (const b of [block, zweite]) if (b) k.ereignis('von_person', { wer: nameVon(da[0]), was: 'benutzt', name: b.name, ort: [b.position.x, b.position.y, b.position.z] })
  })
}

const leer = (bot, e) => {
  const stelle = bot.registry?.entitiesByName?.player?.metadataKeys?.indexOf('health') ?? -1
  return stelle >= 0 && typeof e.metadata?.[stelle] === 'number' && e.metadata[stelle] <= 0
}

// Wirft ihm jemand etwas zu, hebt er es nach der laufenden Handlung auf, wie ein Mensch es täte.
async function nimmGabe (k, frist = 4000) {
  const { bot } = k
  if (!k.wuerfe || !bot.entity || !(bot.health > 6)) return
  for (const [id, w] of k.wuerfe) {
    const ding = bot.entities[id]
    if (!ding || !w.fuerMich || Date.now() - w.wann > 30000 || ding.position.distanceTo(bot.entity.position) > 8 || k.istNachlass(w)) continue
    const uhr = setTimeout(() => bot.pathfinder.setGoal(null), frist)
    try { await bot.pathfinder.goto(new goals.GoalNear(ding.position.x, ding.position.y, ding.position.z, 0)) } catch (e) {} finally { clearTimeout(uhr) }
    if (bot.entities[id]) await new Promise((resolve) => setTimeout(resolve, Math.max(300, 2300 - (Date.now() - w.wann)))) // Geworfenes lässt sich erst nach 2 s aufheben
    w.fuerMich = false // nur ein Versuch
    return
  }
}

// Folgt genau dem eigenen Wurf. Ringsum hebt ständig jemand gleiche Dinge auf, etwa beim Graben: Das zählt nicht.
// Nimmt die Person es erst, wenn die Handlung schon vorbei ist, meldet er es nach ("angenommen").
function verfolge (k, a, anzahl) {
  const { bot } = k
  const meine = new Set()
  const seit = Date.now()
  let vorbei = null // Grund, mit dem die Handlung endete
  let melde
  const genommen = new Promise((resolve) => { melde = resolve })
  const sorte = (d) => { try { return d?.getDroppedItem?.()?.name ?? null } catch (e) { return null } }
  const passt = (d) => [null, a.gegenstand].includes(sorte(d))
  let erkannt = false
  const erscheint = (d) => {
    if (d.name !== 'item' || Date.now() - seit > 3000 || werfer(bot, d) !== bot.entity) return
    meine.add(d.id)
    erkannt = true
  }
  const verschwindet = (d) => {
    if (!meine.delete(d.id)) return
    // Am Boden verschmelzen gleiche Dinge: Dann ist es jetzt Teil des Nachbarhaufens.
    const haufen = Object.values(bot.entities).filter((x) => x.name === 'item' && x.id !== d.id && sorte(x) === a.gegenstand && x.position.distanceTo(d.position) < 2)
      .sort((x, y) => x.position.distanceTo(d.position) - y.position.distanceTo(d.position))[0]
    if (haufen) meine.add(haufen.id)
  }
  const sammelt = (sammler, d) => {
    if (!d || !passt(d)) return
    const person = nameVon(sammler) === a.person
    if (meine.has(d.id)) {
      meine.delete(d.id)
      if (!person && meine.size) return // der Wurf hat sich geteilt, der Rest liegt noch da
      beende(person ? null : sammler === bot.entity ? 'selbst_aufgehoben' : 'jemand_anderes_nahm_es')
    } else if (!erkannt && vorbei === null && (person || sammler === bot.entity)) beende(person ? null : 'selbst_aufgehoben') // eigenen Wurf nicht erkannt: dann zählt, wer so etwas nahm
  }
  const aus = () => {
    clearTimeout(ende)
    bot.removeListener('entitySpawn', erscheint); bot.removeListener('entityGone', verschwindet); bot.removeListener('playerCollect', sammelt)
  }
  const beende = (grund) => {
    aus()
    if (vorbei === null) { vorbei = grund ?? ''; melde(grund) } else if (!grund) {
      console.log(`       angenommen von ${a.person}: ${anzahl} ${a.gegenstand}`)
      k.ereignis('von_person', { wer: a.person, was: 'angenommen', name: a.gegenstand, anzahl })
    }
  }
  bot.on('entitySpawn', erscheint); bot.on('entityGone', verschwindet); bot.on('playerCollect', sammelt)
  const ende = setTimeout(aus, 60000)
  ende.unref?.()
  // Die Handlung endet, der Wurf wird noch eine Weile beobachtet.
  const fertig = (grund) => { if (vorbei === null) { vorbei = grund; melde(grund) } }
  return { genommen, fertig }
}

async function geben (k, a, signal) {
  const { bot } = k
  const item = bot.inventory.items().find((i) => i.name === a.gegenstand) || nein('nicht_im_inventar: ' + a.gegenstand)
  const da = () => Object.values(bot.entities).find((e) => istSpieler(e) && e !== bot.entity && nameVon(e) === a.person)
  let ziel = da()
  if (!ziel || ziel.position.distanceTo(bot.entity.position) > 24) nein('person_nicht_da')
  // Der andere läuft oft weiter: höchstens dreimal nachgehen.
  for (let i = 0; i < 3; i++) {
    await laufe(k, new goals.GoalFollow(ziel, 2), signal)
    ziel = da() || nein('person_nicht_da')
    if (ziel.position.distanceTo(bot.entity.position) <= 3.5) break
  }
  if (ziel.position.distanceTo(bot.entity.position) > 3.5) nein('nicht_eingeholt')
  await bot.lookAt(ziel.position.offset(0, 1.2, 0), true)
  // Der Server erfährt die Blickrichtung erst mit dem nächsten Tick; vorher flöge es in die alte Richtung.
  await new Promise((resolve) => setTimeout(resolve, 150))
  if (signal.aborted) nein('abgebrochen')
  const vorhanden = bot.inventory.count(item.type, null)
  const anzahl = Math.max(1, Math.min(Math.floor(Number(a.anzahl)) || 1, vorhanden, 64))
  // Gegeben ist es erst, wenn die Person es auch nimmt.
  const wurf = verfolge(k, a, anzahl)
  const uhr = setTimeout(() => wurf.fertig('nicht_angenommen'), k.opt?.gebefrist ?? 15000)
  signal.addEventListener('abort', () => wurf.fertig('abgebrochen'), { once: true })
  try {
    await bot.toss(item.type, null, anzahl)
    const grund = await wurf.genommen
    if (grund) nein(grund)
  } catch (e) {
    wurf.fertig('abgebrochen')
    throw e
  } finally {
    clearTimeout(uhr)
  }
  return `${anzahl} ${a.gegenstand}`
}

const GEBEN = { geben: [geben, [{ name: 'person', art: 'person' }], 45] }

module.exports = { horche, beobachteKisten, nimmGabe, nameVon, GEBEN, gemeint, gespraeche, werfer }
