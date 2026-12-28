'use strict'
// Andere Spieler als Personen: Name, was sie Kortex tun (Ereignis "von_person"), Spielchat hören, etwas geben.
// Chattext ist nur Erfahrung: Er wird gemeldet, nie ausgeführt. Ein Name ist kein Beweis, wer dahintersteckt.
const { goals } = require('mineflayer-pathfinder')
const { laufe, nein } = require('./faehigkeiten')

const LAENGSTER_TEXT = 200
const istSpieler = (e) => e?.type === 'player' || e?.name === 'player'
const nameVon = (e) => /^\w{1,16}$/.test(e?.username ?? '') ? e.username : null
const saeubern = (t) => String(t ?? '').replace(/§./g, '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, LAENGSTER_TEXT)
const wort = (name) => new RegExp(`(^|[^\\w])${name}($|[^\\w])`, 'i')

function gemeint (text, ich, andere) {
  if (wort(ich).test(text)) return 'ich'
  return andere.some((a) => wort(a).test(text)) ? 'andere' : 'offen'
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
  const wuerfe = new Map() // Ding -> { wer, wann }
  const tote = new Map() // Name -> wann zuletzt gestorben

  bot.on('entitySpawn', (e) => {
    if (e.name !== 'item') return
    const w = werfer(bot, e)
    if (w && w !== bot.entity && nameVon(w)) wuerfe.set(e.id, { wer: nameVon(w), wann: Date.now() })
  })
  bot.on('entityGone', (e) => { setTimeout(() => wuerfe.delete(e.id), 1000).unref() })
  bot.on('entityDead', (e) => { if (istSpieler(e) && nameVon(e)) tote.set(nameVon(e), Date.now()) })
  bot.on('playerCollect', (sammler, ding) => {
    if (sammler !== bot.entity || !ding) return
    const w = wuerfe.get(ding.id)
    wuerfe.delete(ding.id)
    if (!w || Math.abs((tote.get(w.wer) ?? 0) - w.wann) < 2000) return // Nachlass ist kein Geschenk
    let item = null
    try { item = ding.getDroppedItem?.() } catch (e) {}
    if (item?.name) melde(w.wer, 'gabe', { name: item.name, anzahl: item.count })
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
  bot._client.on('playerChat', (d) => {
    const p = Object.values(bot.players).find((x) => x.uuid === d.sender)
    const wer = nameVon(p)
    const text = saeubern(d.plainMessage)
    if (!wer || wer === bot.username || !text) return
    const andere = Object.keys(bot.players).filter((n) => /^\w{1,16}$/.test(n) && n !== bot.username)
    const nah = !!p.entity && p.entity.position.distanceTo(bot.entity.position) <= 24
    melde(wer, 'text', { text, nah, gemeint: gemeint(text, bot.username, andere) })
  })
}

async function geben (k, a, signal) {
  const { bot } = k
  const item = bot.inventory.items().find((i) => i.name === a.gegenstand) || nein('nicht_im_inventar: ' + a.gegenstand)
  const da = () => Object.values(bot.entities).find((e) => istSpieler(e) && e !== bot.entity && nameVon(e) === a.person)
  let ziel = da()
  if (!ziel || ziel.position.distanceTo(bot.entity.position) > 24) nein('person_nicht_da')
  await laufe(k, new goals.GoalFollow(ziel, 2), signal)
  ziel = da() || nein('person_nicht_da')
  await bot.lookAt(ziel.position.offset(0, 1.2, 0), true)
  if (signal.aborted) nein('abgebrochen')
  const vorhanden = bot.inventory.count(item.type, null)
  const anzahl = Math.max(1, Math.min(Math.floor(Number(a.anzahl)) || 1, vorhanden, 64))
  // Gegeben ist es erst, wenn die Person es auch nimmt.
  let fertig
  const genommen = new Promise((resolve) => { fertig = resolve })
  const sammelt = (sammler, ding) => {
    let name = null
    try { name = ding?.getDroppedItem?.()?.name } catch (e) {}
    if (name && name !== a.gegenstand) return
    if (sammler === bot.entity) fertig('selbst_aufgehoben')
    else if (nameVon(sammler) === a.person) fertig(null)
    else if (istSpieler(sammler)) fertig('jemand_anderes_nahm_es')
  }
  bot.on('playerCollect', sammelt)
  const uhr = setTimeout(() => fertig('nicht_angenommen'), k.opt?.gebefrist ?? 6000)
  signal.addEventListener('abort', () => fertig('abgebrochen'), { once: true })
  try {
    await bot.toss(item.type, null, anzahl)
    const grund = await genommen
    if (grund) nein(grund)
  } finally {
    clearTimeout(uhr)
    bot.removeListener('playerCollect', sammelt)
  }
  return `${anzahl} ${a.gegenstand}`
}

const GEBEN = { geben: [geben, [{ name: 'person', art: 'person' }], 30] }

module.exports = { horche, nameVon, GEBEN, gemeint, werfer }
