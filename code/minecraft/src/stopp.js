'use strict'
// "Stopp" im Spielchat: ein fester Reflex, nicht gelernt. Er bricht ab und bleibt kurz stehen. Schalter STOPP=ja, Standard aus.
// Der Körper hält die Antwort an das Gehirn so lange zurück; in Gefahr rettet er sich in dieser Zeit selbst.
const { FAEHIGKEITEN, FEINDE } = require('./faehigkeiten')
const { ufer } = require('./befreien')

const PAUSE = 10000 // ms ab dem letzten Stopp
const RETTUNG = 5000 // so lange höchstens am Stück, dann neu hinsehen
const NAH = 8

// Ein Satzstück zählt nur, wenn es ganz aus der Aufforderung besteht: "hör nicht auf" oder "wenn ich stopp sage" sind keine.
const FUELL = /(^|\s)(?:bitte|jetzt|sofort|endlich|mal|doch|kurz|pls|please)(?=\s|$)/g
const AN = /^(?:(?:kortex\w*|cortex\w*|\d+|hey|ey|he|oida|alter|du|mann|man|bot|nein|ne|nee|ok|und|geh|na|sag|halt(?= \S)(?! (?:an|ein|still)$))\s+)+/
const AB = /(?:\s+(?:kortex\w*|cortex\w*|\d+|oida|alter|du|mann|man|bot|ok|hier))+$/
const TUN = '(?:machen|schlagen|hauen|angreifen|abbauen|graben|anfassen|bewegen|weitergehen|weitermachen|klauen|nehmen|zerstören)'
const STOPP = new RegExp('^(?:' + [
  'sto+p+(?: (?:es|das|damit|alle|alles|it|that|now|mit .+|zu \\w+))?',
  'halt(?: (?:an|ein|still))?', 'anhalten', 'stillhalten',
  'h(?:ö|oe|o|e)r (?:(?:damit|mit .+) )?auf(?: damit| mit .+| .*\\bzu \\w+| .*\\w+zu\\w+en)?', 'hea auf',
  'aufhören(?: damit| mit .+)?',
  '(?:(?:kannst|könntest|würdest) du|du (?:sollst|solltest|musst)) (?:.+ )?aufhören', '(?:ich (?:will|möchte),? )?dass? du (?:.+ )?aufhörst',
  'lass (?:das|es|des|den (?:scheiß|scheiss|quatsch|mist|blödsinn|unsinn))(?: (?:sein|bleiben))?', 'lass .+ in ruhe',
  'mach das nicht(?: mehr)?', 'nicht (?:mehr )?(?:weiter)?' + TUN,
  'finger weg(?: .+)?', 'schluss(?: damit| mit .+)?', 'genug damit', 'es reicht', 'reichts',
  'bleib(?:e)? stehen', 'steh still', 'stehen ?bleiben', 'warte?', 'wait'
].join('|') + ')$')

function istStopp (text) {
  const t = String(text ?? '').toLowerCase().replace(/[’'´`]/g, '')
  return (t.match(/[^.,;:!?\n]+[.,;:!?]*/g) ?? []).some((stueck) => {
    let s = stueck.replace(/[^\p{L}\p{N}]+/gu, ' ').replace(FUELL, ' ').replace(/\s+/g, ' ').trim()
    // Eine Frage ist keine Aufforderung, außer "kannst du aufhören?"
    if (/\?/.test(stueck) && !/^(?:.* )?(?:kannst|könntest|würdest) du /.test(s)) return false
    s = s.replace(AN, '')
    return STOPP.test(s) || STOPP.test(s.replace(AB, ''))
  })
}

const BRENNT = /^(lava|fire|soul_fire)$/

// -> null, 'feuer' oder das Wesen, vor dem er sich retten muss
function gefahr (k) {
  const { bot } = k
  const ich = bot.entity.position
  if ([0, 1].some((y) => BRENNT.test(bot.blockAt(ich.offset(0, y, 0))?.name ?? ''))) return 'feuer'
  const a = k.angreifer && Date.now() - k.angreifer.t < 3000 ? bot.entities[k.angreifer.id] : null
  if (a && a !== bot.entity && a.position.distanceTo(ich) < 24) return a
  // Endermen und Golems tun nichts, solange man sie lässt. Hinter einer Wand ist auch der Zombie keine Gefahr.
  const auge = ich.offset(0, 1.62, 0)
  return bot.nearestEntity((e) => {
    if (!FEINDE.has(e.name) || /^(enderman|iron_golem)$/.test(e.name) || e.position.distanceTo(ich) > NAH) return false
    const hin = e.position.offset(0, (e.height ?? 1.8) * 0.8, 0).minus(auge)
    return !bot.world?.raycast?.(auge, hin.normalize(), hin.norm())
  }) ?? null
}

function halt (k, brich, stoppeKoerper, { pause = PAUSE, schritt = 200 } = {}) {
  const warte = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const ruht = () => Date.now() < (k.stoppBis ?? 0)

  // Eine Rettung, die schon läuft, darf zu Ende gehen. Einen Spieler anzugreifen ist keine.
  const rettetSich = () => {
    const { faehigkeit, argumente } = k.aktiv ?? {}
    return /^(fliehen|ausweichen)$/.test(faehigkeit) || (faehigkeit === 'angreifen' && FEINDE.has(argumente?.wesen))
  }

  async function rette (g) {
    const { bot } = k
    const ab = new AbortController()
    const zu = new Promise((resolve) => ab.signal.addEventListener('abort', resolve, { once: true }))
    const uhr = setTimeout(() => ab.abort('zeitlimit'), RETTUNG)
    const tu = (name, a) => Promise.race([FAEHIGKEITEN[name][0](k, a, ab.signal), zu])
    try {
      if (g === 'feuer') {
        const ziel = ufer(bot, 12)
        if (ziel) await bot.lookAt(ziel.offset(0.5, 1, 0.5), true)
        for (const t of ['forward', 'jump', 'sprint']) bot.setControlState(t, true)
        for (let i = 0; i < 20 && k.bereit && !k.tot && gefahr(k) === 'feuer'; i++) await warte(100)
      } else {
        try { await tu('fliehen', { id: g.id, abstand: 12 }) } catch (e) {
          // Kein Weg fort: gegen ein Monster wehrt er sich, gegen einen Spieler nicht.
          if (FEINDE.has(g.name) && !ab.signal.aborted) await tu('angreifen', { id: g.id, wesen: g.name })
        }
      }
    } catch (e) {} finally {
      clearTimeout(uhr)
      ab.abort('fertig')
      stoppeKoerper()
    }
  }

  return {
    ruht,
    ruf (wer) {
      const neu = !ruht()
      k.stoppBis = Date.now() + pause
      if (neu) console.log(`       Stopp von ${wer}`)
      if (k.aktiv && !(rettetSich() && k.bot.entity && gefahr(k))) brich('gestoppt')
    },
    // Bleibt stehen, bis die Pause um ist. Solange gilt die Handlung für das Gehirn als noch nicht beendet.
    async pause (lauf) {
      while (ruht() && k.bereit && !k.tot && !k.ende && k.gehirn) {
        const g = k.bot.entity ? gefahr(k) : null
        lauf.haelt = !g
        if (g) await rette(g)
        await warte(schritt)
      }
      lauf.haelt = false
    }
  }
}

module.exports = { istStopp, gefahr, halt }
