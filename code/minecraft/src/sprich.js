'use strict'
// Schreibt in den Spielchat, was das Gehirn sagen will, und bremst dabei: nie ein Befehl, nie eine Flut.
const LAENGE = 240 // Minecraft erlaubt 256
const TEILE = 2 // so viele Zeilen hat eine Antwort höchstens
const ABSTAND = 1500 // ms zwischen zwei eigenen Zeilen
const JE_MINUTE = 10
const JE_STUNDE = 120
const RUHE = 120000 // so lange nach der Zeile eines anderen Kortex behält er eigene Gedanken für sich
const WARTESCHLANGE = 4

const stamm = (name) => String(name).replace(/\d+$/, '').toLowerCase()

// Eine Zeile, die mit / beginnt, wäre ein Befehl.
const saeubern = (t) => String(t ?? '').replace(/§./g, '').replace(/[\p{C}\p{Zl}\p{Zp}§]/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s/]+/, '').trim()

function zeilen (text) {
  const o = []
  let rest = saeubern(text)
  while (rest && o.length < TEILE) {
    let bis = rest.length
    if (bis > LAENGE) {
      const stueck = rest.slice(0, LAENGE)
      const satz = Math.max(stueck.lastIndexOf('. '), stueck.lastIndexOf('! '), stueck.lastIndexOf('? '))
      bis = satz > 60 ? satz + 1 : stueck.lastIndexOf(' ') > 60 ? stueck.lastIndexOf(' ') : LAENGE
    }
    const zeile = saeubern(rest.slice(0, bis)) // auch die zweite Zeile darf kein Befehl werden
    if (zeile) o.push(zeile)
    rest = rest.slice(bis).trim()
  }
  return o
}

function sprecher (k, sende, uhr = Date.now) {
  const { bot } = k
  let schlange = []
  let gesagt = []
  let andere = -Infinity // wann zuletzt ein anderer Kortex schrieb
  let zug = null
  const frei = () => {
    const jetzt = uhr()
    gesagt = gesagt.filter((t) => jetzt - t < 3600000)
    return gesagt.length < JE_STUNDE && gesagt.filter((t) => jetzt - t < 60000).length < JE_MINUTE
  }
  const weiter = () => {
    zug = null
    if (k.ende || !k.bereit) { schlange = []; return }
    const jetzt = uhr()
    // Hat inzwischen ein anderer geantwortet oder etwas erzählt, erübrigt es sich.
    schlange = schlange.filter((x) => !(x.still && andere >= x.seit) && !(x.gedanke && jetzt - andere < RUHE))
    const i = schlange.findIndex((x) => x.ab <= jetzt)
    if (i >= 0 && jetzt - (gesagt.at(-1) ?? -Infinity) >= ABSTAND) {
      const [x] = schlange.splice(i, 1)
      if (frei()) {
        gesagt.push(jetzt)
        console.log('       sagt: ' + x.zeile)
        bot.chat(x.zeile)
        sende({ typ: 'gesagt', art: x.gedanke ? 'gedanke' : 'antwort', ...(x.an ? { an: x.an } : {}) })
      } else console.log('       behält für sich (zu viel geredet): ' + x.zeile)
    }
    if (schlange.length) zug = setTimeout(weiter, 250)
  }
  return {
    hoerte (wer) { if (stamm(wer) === stamm(bot.username)) andere = uhr() },
    sage (m) {
      const gedanke = m.art === 'gedanke'
      const jetzt = uhr()
      if (gedanke && jetzt - andere < RUHE) return
      // Ab wann es zählt: Das Gehirn braucht selbst eine Weile, inzwischen kann ein anderer geantwortet haben.
      const seit = Number.isFinite(m.um) && m.um <= jetzt && jetzt - m.um < 60000 ? m.um : jetzt
      const warte = gedanke ? 2000 + Math.random() * 8000 : Math.min(Math.max(Number(m.warte) || 0, 0), 15000)
      for (const zeile of zeilen(m.text)) {
        if (schlange.length >= WARTESCHLANGE) return
        schlange.push({ zeile, an: m.an, gedanke, still: warte > 0, seit, ab: Math.max(jetzt, seit + warte) })
      }
      if (!zug) zug = setTimeout(weiter, 50)
    },
    stopp () { clearTimeout(zug); zug = null; schlange = [] }
  }
}

module.exports = { sprecher, zeilen }
