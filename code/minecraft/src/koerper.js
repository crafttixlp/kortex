'use strict'
// Minecraft-Körper: TCP-Server für das Gehirn (SCHNITTSTELLE.md) + Mineflayer-Spieler.
const net = require('net')
const mineflayer = require('mineflayer')
const { pathfinder, Movements } = require('mineflayer-pathfinder')
const { FAEHIGKEITEN, Fehlschlag, liegtFrei, freierStein, KEIN_ZIEL, FEINDE, HAENDE } = require('./faehigkeiten')
const { braucht, merke } = require('./braucht')
const { geht } = require('./geht')
const live = require('./live')
const { eigenschaften } = require('./eigenschaften')
const { befreien, lage, imWasser, luftZiel } = require('./befreien')
const { sinne, REAKTIONEN } = require('./aufmerksamkeit')
const { horche, beobachteKisten, nimmGabe, nameVon, GEBEN } = require('./personen')
const { sprecher } = require('./sprich')
const { halt } = require('./stopp')
const { repariere, mitschneiden } = require('./protokoll-fix')
const { mitschreiber } = require('./mitschreiben')

const WICHTIG = /_log$|_ore$|^ancient_debris$|chest$|^barrel$|^crafting_table$|furnace$|_bed$|^bell$|^water$|^lava$|^wheat$|^carrots$|^potatoes$|_portal/
// Dinge, keine Gegner (Spieler nur, wenn erlaubt): gar nicht erst als Ziel anbieten.
const rund = (v) => [v.x, v.y, v.z].map((n) => Math.round(n * 10) / 10)

// Was man sieht und gebrauchen kann: höchstens 3 je Name, 60 insgesamt.
function bloecke (bot, schaltbares) {
  const idsVon = (passt) => Object.values(bot.registry.blocksByName).filter((b) => passt(b.name)).map((b) => b.id)
  const jeName = {}
  const liste = []
  const nimm = (name, p) => {
    jeName[name] = (jeName[name] || 0) + 1
    liste.push({ name, pos: [p.x, p.y, p.z] })
  }
  const genug = (name) => jeName[name] >= 3 || liste.length >= 60 // dann teure Sichtprüfung sparen
  // Stämme zuerst und getrennt: sonst verdrängen Wasser oder Stein sie. Man sieht Bäume auch durchs Laub.
  for (const stamm of [true, false]) {
    const ids = idsVon((n) => WICHTIG.test(n) && /_log$/.test(n) === stamm)
    for (const p of bot.findBlocks({ matching: ids, maxDistance: 32, count: stamm ? 128 : 384 })) {
      const block = bot.blockAt(p)
      if (genug(block.name)) continue
      if (!liegtFrei(bot, p) || (!stamm && !bot.canSeeBlock(block))) continue // nur was man sieht
      nimm(block.name, p)
    }
  }
  if (schaltbares) { // Türen, Hebel, Knöpfe (EXTRA=tueren)
    for (const p of bot.findBlocks({ matching: idsVon((n) => HAENDE.SCHALTBAR.test(n)), maxDistance: 16, count: 32 })) {
      const block = bot.blockAt(p)
      if (!genug(block.name) && bot.canSeeBlock(block)) nimm(block.name, p)
    }
  }
  // Stein zuletzt und getrennt, damit er nichts verdrängt. Höchstens 300 Sichtprüfungen (Rechenzeit).
  let blicke = 300
  for (const p of freierStein(bot)) {
    if (blicke <= 0 || liste.length >= 60) break
    const block = bot.blockAt(p)
    if (genug(block.name) || !liegtFrei(bot, p)) continue
    blicke--
    if (bot.canSeeBlock(block)) nimm(block.name, p)
  }
  return liste
}

// Lava bis zwei Blöcke daneben, in Fußhöhe oder darunter. Oberirdisch nicht geprüft: kostet bei jedem Schritt.
function lavaNah (bot, p) {
  if (!p || p.y >= 50) return false
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const n of [1, 2]) for (const y of [0, -1]) if (bot.blockAt(p.offset(x * n, y, z * n))?.name === 'lava') return true
  }
  return false
}

function starte (opt = {}) {
  const o = {
    host: 'localhost', port: 25565, name: 'Kortex', version: '1.21.1', auth: 'offline',
    gehirnPort: 4711, takt: 1000, spielerAngreifen: false, personen: false, spielchat: false, besitz: false, stopp: false, ...opt
  }
  const k = { opt: o, bot: null, gehirn: null, aktiv: null, erkundet: 0, sinne: sinne(), letztesSignal: null, dorf: null, bereit: false, ende: false }
  const t0 = Date.now()
  const zeit = () => Math.floor((Date.now() - t0) / 50) // Spielticks
  const sende = (m) => { if (k.gehirn && !k.gehirn.destroyed) k.gehirn.write(JSON.stringify(m) + '\n') }
  k.ereignis = (art, daten = {}) => sende({ typ: 'ereignis', art, t: zeit(), daten })
  // Nur hier (nach hallo und ergebnis) kommt "braucht" mit, nicht im Sekundentakt.
  const frisch = () => {
    if (!(k.bereit && k.bot.entity && k.bot.health > 0)) return
    const w = wahrnehmung()
    const b = braucht(k.bot, k.gehabt, w.inventar, o.werkzeugMelden ? w.bloecke : [])
    // Auch, wie das aussieht, was er herstellen könnte
    if (w.eigenschaften) w.eigenschaften = { ...eigenschaften(k.bot.registry, Object.keys(b.herstellen)), ...w.eigenschaften }
    sende({ ...w, braucht: b })
  }
  const ergebnis = (id, ok, grund, fehlt) => {
    const melde = () => { sende({ typ: 'ergebnis', id, ok, grund, t: zeit(), fehlt }); frisch() }
    if (!k.tot) return melde()
    // Erst wenn er wieder aufgewacht ist: Sonst wählt das Gehirn nach altem Ort und altem Leben.
    const bis = Date.now() + 8000
    const warte = () => {
      if (k.tot && Date.now() < bis) return setTimeout(warte, 100)
      setTimeout(melde, k.tot ? 0 : 500) // der neue Ort kommt kurz nach dem neuen Leben
    }
    warte()
  }

  const koennen = o.personen ? { ...FAEHIGKEITEN, ...GEBEN } : { ...FAEHIGKEITEN }
  const extra = (o.extra = new Set(o.extra ?? []))
  if (extra.has('wegwerfen')) o.wegwerfen = true
  if (!o.wegwerfen) delete koennen.wegwerfen // Versuch, siehe start.js
  for (const [schalter, namen] of Object.entries(HAENDE.SCHALTER)) {
    if (schalter !== 'wegwerfen' && !extra.has(schalter)) for (const n of namen) delete koennen[n]
  }
  const hallo = () => {
    sende({
      typ: 'hallo',
      version: '0.2',
      welt: 'minecraft-' + k.bot.version,
      sichtweite: 32,
      reaktionen: o.aufmerksamkeit ? Object.keys(REAKTIONEN) : [], // vorerst aus
      faehigkeiten: Object.entries(koennen).map(([name, f]) => ({ name, argumente: f[1], ...(o.personen && o.besitz && ['truhe_leeren', 'abbauen'].includes(name) ? { nimmt_aus: ['chest', 'trapped_chest', 'barrel'] } : {}), ...(name === 'essen' ? { hilft: ['hunger'] } : {}), ...(name === 'wegwerfen' ? { hilft: ['platz'] } : {}), ...(name === 'fliehen' || name === 'angreifen' ? { hilft: ['bedrohung'] } : {}) }))
    })
    k.meldeOnline?.()
    frisch()
  }

  // Die Blocksuche ist das Teuerste am Körper. Wer am selben Fleck mit demselben Besitz steht, sieht
  // bis zu 4 Sekunden lang dasselbe (nach Handlungen, die Blöcke ändern, sofort neu).
  function umschau (inventar) {
    const p = k.bot.entity.position
    const inv = JSON.stringify(inventar)
    const s = k.sicht
    if (!s || Date.now() - s.t > (o.sichtAlt ?? 4000) || s.inv !== inv || p.distanceTo(s.p) >= 2) {
      k.sicht = { t: Date.now(), p: p.clone(), inv, bloecke: bloecke(k.bot, o.extra.has('tueren')), nahe: new Map() }
    }
    return k.sicht
  }

  function wahrnehmung () {
    const { bot } = k
    const ich = bot.entity.position
    const inventar = {}
    for (const i of bot.inventory.items()) inventar[i.name] = (inventar[i.name] || 0) + i.count
    merke(k, inventar)
    // Im eigenen dichten Unterschlupf sieht er nur Wände, keine Wesen (wie in der Übungswelt).
    const drin = !!k.hort && HAENDE.drinnen(k)
    const wesen = (drin ? [] : Object.values(bot.entities))
      .filter((e) => e !== bot.entity && e.position.distanceTo(ich) <= 24 && Math.abs(e.position.y - ich.y) <= 6 && e.name && !KEIN_ZIEL.test(e.name) && (o.spielerAngreifen || o.personen || e.name !== 'player'))
      .sort((a, b) => a.position.distanceTo(ich) - b.position.distanceTo(ich))
      .slice(0, 32)
      .map((e) => {
        const art = e.name ?? null
        const stelle = bot.registry.entitiesByName[art]?.metadataKeys?.indexOf('health') ?? -1
        const leben = stelle >= 0 ? e.metadata[stelle] : undefined
        const wer = o.personen && art === 'player' ? nameVon(e) : null
        return { id: e.id, art, ...(wer ? { wer } : {}), pos: rund(e.position), ...(FEINDE.has(art) ? { feind: true } : {}), leben: typeof leben === 'number' ? Math.min(1, leben / (e.name === 'player' ? 20 : bot.registry.entitiesByName[art]?.maxHealth || 20)) : null }
      })
    const gesehen = drin ? [{ name: 'wand', pos: rund(ich) }] : umschau(inventar).bloecke
    return {
      typ: 'wahrnehmung',
      t: zeit(),
      ich: {
        pos: rund(ich),
        leben: bot.health === undefined ? null : bot.health / 20,
        hunger: bot.food === undefined ? null : bot.food / 20,
        dimension: bot.game.dimension ?? null,
        bewaffnet: Object.keys(inventar).some((n) => /_(sword|axe)$/.test(n)),
        hand: bot.heldItem?.name ?? ''
      },
      inventar,
      bloecke: gesehen,
      wesen,
      geht: geht(k, inventar, wesen.filter((x) => o.spielerAngreifen || x.art !== 'player'), gesehen),
      tageszeit: bot.time.timeOfDay === undefined ? null : bot.time.timeOfDay / 24000,
      ...(o.eigenschaften ? { eigenschaften: eigenschaften(bot.registry, [...gesehen.map((b) => b.name), ...wesen.map((x) => x.art), ...Object.keys(inventar)], FEINDE) } : {})
    }
  }

  function stoppeKoerper () {
    const { bot } = k
    if (!bot?.entity) return
    bot.pathfinder.setGoal(null)
    bot.stopDigging()
    bot.deactivateItem()
    bot.clearControlStates()
    if (bot.currentWindow) bot.closeWindow(bot.currentWindow)
  }

  function brich (grund) { k.aktiv?.abbruch.abort(grund) }
  if (o.personen && o.stopp) k.halt = halt(k, brich, stoppeKoerper, o.stoppPause ? { pause: o.stoppPause } : {})

  async function fuehreAus ({ id, faehigkeit, argumente }) {
    const alle = { ...koennen, ...REAKTIONEN }
    const f = Object.hasOwn(alle, faehigkeit) ? alle[faehigkeit] : null
    if (!f) return ergebnis(id, false, 'unbekannte_faehigkeit')
    if (!k.bereit) return ergebnis(id, false, 'nicht_im_spiel')
    if (k.aktiv) return ergebnis(id, false, 'beschaeftigt')
    const abbruch = new AbortController()
    const { signal } = abbruch
    const lauf = { id, abbruch, faehigkeit, argumente }
    k.aktiv = lauf
    if (k.halt?.ruht()) { // eben kam ein Stopp: erst stehen bleiben, danach neu entscheiden
      await k.halt.pause(lauf)
      k.aktiv = null
      return ergebnis(id, false, k.tot ? 'tod' : 'gestoppt')
    }
    const uhr = setTimeout(() => abbruch.abort('zeitlimit'), (o.zeitlimit ?? f[2]) * 1000)
    const gestoppt = new Promise((resolve, reject) => signal.addEventListener('abort', () => {
      stoppeKoerper()
      reject(new Fehlschlag(signal.reason))
    }, { once: true }))
    let ok = true
    let wo = ''
    let grund = null
    let fehlt
    const hoehe = /^(hinaus|graben)$/.test(faehigkeit) && k.bot.entity ? Math.round(k.bot.entity.position.y) : null
    k.mit?.beginn(argumente)
    try {
      grund = (await Promise.race([(async () => {
        if (k.hort && !HAENDE.DRINNEN.test(faehigkeit)) await HAENDE.oeffneUnterschlupf(k, signal)
        return f[0](k, argumente || {}, signal)
      })(), gestoppt])) ?? null
    } catch (e) {
      ok = false
      fehlt = e.fehlt
      grund = signal.aborted ? signal.reason : e instanceof Fehlschlag ? e.message : 'fehler: ' + e.message
    }
    clearTimeout(uhr)
    if (/^(abbauen|graben|hinaus|platzieren|benutzen|herstellen|schlafen|truhe_|dorf_|nutzen|handeln|verschanzen)/.test(faehigkeit)) k.sicht = null
    // Festgefahren: erst freikommen, sonst scheitert auch jede weitere Handlung.
    if ((grund === 'haengt_fest' || grund === 'zeitlimit' || grund === 'kein_weg') && k.bot.entity) {
      wo = ' ' + lage(k.bot)
      if (grund === 'haengt_fest' || imWasser(k.bot)) await befreien(k.bot).catch(() => {})
    }
    if (ok && faehigkeit === 'gehe_zu' && k.bot.entity) wo = ' ' + lage(k.bot)
    // Ob hinaus wirklich höher bringt, sieht man sonst nirgends.
    if (hoehe !== null && k.bot.entity) wo += ` Höhe ${hoehe}->${Math.round(k.bot.entity.position.y)}`
    if (grund === 'gestoppt') {
      await k.halt.pause(lauf)
      if (k.tot) grund = 'tod'
    } else if (o.personen && grund !== 'tod' && k.bereit) await nimmGabe(k).catch(() => {})
    k.aktiv = null
    k.mit?.ende(faehigkeit)
    // Für daten/konsole.log: jedes Häppchen und jeder Grund.
    console.log(`       ${faehigkeit}${Object.values(argumente || {}).length ? ' ' + Object.values(argumente).filter((x) => !Array.isArray(x) || x.every((y) => typeof y === 'number')).join(' ') : ''}: ${ok ? 'ok' : 'nein'}${grund ? ' (' + grund + ')' : ''}${wo}`)
    ergebnis(id, ok, grund, fehlt)
  }

  function nachricht (zeile) {
    let m
    try { m = JSON.parse(zeile) } catch (e) { return k.ereignis('protokollfehler', { grund: 'kein_json' }) }
    if (m?.typ === 'aktion') fuehreAus(m)
    else if (m?.typ === 'sagen') k.sprecher?.sage(m)
    else if (m?.typ === 'abbruch' && k.aktiv && k.aktiv.id === m.id) brich('abgebrochen')
  }

  const server = net.createServer((s) => {
    if (k.gehirn && !k.gehirn.destroyed) return s.destroy() // nur ein Gehirn je Körper
    k.gehirn = s
    let rest = ''
    s.setEncoding('utf8')
    s.on('data', (d) => {
      const zeilen = (rest + d).split('\n')
      rest = zeilen.pop()
      if (rest.length > 1e6) return s.destroy()
      zeilen.filter((z) => z.trim()).forEach(nachricht)
    })
    s.on('error', () => {})
    s.on('close', () => { if (k.gehirn === s) { k.gehirn = null; brich('gehirn_getrennt') } })
    if (k.bereit) hallo()
  })
  server.listen(o.gehirnPort, '127.0.0.1')

  let takt = null
  let sinnesTakt = null
  let atemTakt = null
  let taucht = false
  const schreibeLive = o.liveOrdner ? live(o.liveOrdner, o.name) : () => {}
  function verbinde () {
    repariere(o.version)
    const bot = k.bot = mineflayer.createBot({ host: o.host, port: o.port, username: o.name, version: o.version, auth: o.auth, viewDistance: 6 }) // weniger Chunks = weniger Rechenlast
    bot.loadPlugin(pathfinder)
    if (o.personen) bot.once('spawn', () => horche(k))
    if (o.personen && o.besitz) bot.once('spawn', () => beobachteKisten(k))
    if (o.personen && o.spielchat) {
      bot.once('spawn', () => { k.sprecher = sprecher(k, sende); melde() })
      const melde = () => { if (k.bereit) sende({ typ: 'online', namen: Object.keys(bot.players).filter((n) => /^\w{1,16}$/.test(n) && n !== bot.username) }) }
      k.meldeOnline = melde
      bot.on('playerJoined', melde)
      bot.on('playerLeft', () => setTimeout(melde, 100).unref())
      bot.once('end', () => k.sprecher?.stopp())
    }
    if (o.fehlerDatei) mitschneiden(bot._client, o.fehlerDatei)
    if (o.mitschreiben) bot.once('spawn', () => { k.mit?.stopp(); k.mit = mitschreiber(bot, o.mitschreiben) })
    let leben = null
    let inventarAlt = {}
    bot.once('spawn', () => {
      const wege = new Movements(bot)
      // Beim Laufen darf nur Laub und Geranke weg; alles andere entscheidet das Gehirn selbst.
      wege.canDig = true
      for (const b of Object.values(bot.registry.blocks)) if (!/_leaves$|^vine$|^cobweb$/.test(b.name)) wege.blocksCantBreak.add(b.id)
      if (o.extra.has('leiter') && bot.registry.blocksByName.vine) wege.climbables.add(bot.registry.blocksByName.vine.id)
      wege.allow1by1towers = false
      wege.scafoldingBlocks = [] // beim Laufen keine Erde aus dem Inventar verbauen
      wege.exclusionAreasStep = [(b) => lavaNah(bot, b.position) ? 40 : 0] // ein Schubser genügt sonst
      bot.pathfinder.setMovements(wege)
      bot.pathfinder.thinkTimeout = 2000 // ms; aussichtslose Wege früh aufgeben
      bot.pathfinder.searchRadius = 96 // höchstens so weite Umwege, damit die Suche nicht ohne Grenze wächst
      bot.pathfinder.tickTimeout = 10
      k.bereit = true
      hallo()
      if (o.aufmerksamkeit) sinnesTakt = setInterval(() => {
        if (!bot.entity || !(bot.health > 0)) return
        const namen = k.sinne.neu(bot)
        // Nur was während einer Handlung auftaucht, ist plötzlich.
        if (namen.length && k.aktiv && !Object.hasOwn(REAKTIONEN, k.aktiv.faehigkeit)) {
          k.letztesSignal = namen
          k.ereignis('signal', { namen })
        }
      }, 250)
      atemTakt = setInterval(() => {
        if (!bot.entity || bot.oxygenLevel === undefined) return
        if (bot.oxygenLevel <= 8) { // Reflex vor allem anderen: auftauchen
          if (!taucht) { taucht = true; brich('keine_luft') }
          bot.setControlState('jump', true)
          const ziel = luftZiel(bot) // unter etwas Festem: erst seitlich dorthin, wo es offen ist
          if (ziel) bot.lookAt(ziel.offset(0.5, 1.6, 0.5), true)
          bot.setControlState('forward', !!ziel)
        } else if (taucht && bot.oxygenLevel >= 18) { taucht = false; bot.setControlState('jump', false); bot.setControlState('forward', false) }
        if ((!k.aktiv || k.aktiv.haelt) && !taucht) bot.setControlState('jump', imWasser(bot)) // Wasser treten
      }, 200)
      takt = setInterval(() => {
        if (!bot.entity || !(bot.health > 0)) return
        const w = wahrnehmung()
        for (const [name, n] of Object.entries(w.inventar)) {
          if (n > (inventarAlt[name] || 0)) k.ereignis('gegenstand', { name, anzahl: n - (inventarAlt[name] || 0) })
        }
        inventarAlt = w.inventar
        sende(w)
        schreibeLive(w)
      }, o.takt)
      o.beiStart?.(k)
    })
    let zurueck = []
    bot.on('forcedMove', () => {
      const jetzt = Date.now()
      const hier = bot.entity.position.clone()
      zurueck = [...zurueck.filter((z) => jetzt - z.t < 5000 && z.p.distanceTo(hier) < 1), { t: jetzt, p: hier }]
      // Nur beim Laufen: wer steht und baut oder herstellt, hängt nicht.
      if (zurueck.length >= 6 && bot.pathfinder.isMoving()) {
        zurueck = []
        if (k.aktiv?.faehigkeit === 'abbauen' && k.ziel) (k.unerreichbar ??= new Map()).set(k.ziel, jetzt + 300000)
        brich('haengt_fest')
      }
    })
    bot.on('health', () => {
      if (leben !== null && bot.health < leben) k.ereignis('schaden', { menge: (leben - bot.health) / 20 })
      leben = bot.health
    })
    // Zwei Quellen für den Tod, denn mineflayers 'death' allein hat auf dem Server welche verpasst.
    let gestorben = 0
    const tod = () => {
      if (Date.now() - gestorben < 3000) return
      gestorben = Date.now()
      k.tot = true
      // Erst weiter, wenn die Umgebung da ist: Ein Weg vor geladenen Chunks ist Kandidat für den vollen Speicher.
      bot.once('spawn', () => {
        const frei = () => { k.tot = false }
        Promise.race([bot.waitForChunksToLoad?.(), new Promise((resolve) => setTimeout(resolve, 5000).unref())]).then(frei, frei)
      })
      console.log(`       gestorben ${lage(bot)}`)
      brich('tod')
      k.ereignis('tod', { pos: rund(bot.entity.position) })
    }
    bot.on('death', tod)
    // Wer hat ihn verletzt? Vor dem darf er auch fliehen, wenn es ein Spieler ist.
    bot._client.on('damage_event', (p) => {
      if (p.entityId === bot.entity?.id && p.sourceCauseId > 0) k.angreifer = { id: p.sourceCauseId - 1, t: Date.now() }
    })
    bot.on('messagestr', (text, art) => { // echte Todesursache für Protokoll und Panel
      if (art === 'system' && text.startsWith(bot.username + ' ') && !/^\S+ (joined|left|has (made|completed|reached)) /.test(text)) console.log(`       Todesmeldung: ${text}`)
    })
    bot._client.on('death_combat_event', tod)
    bot.on('error', (e) => console.error('Minecraft-Fehler:', e.message))
    bot.on('end', (grund) => {
      console.error('Verbindung beendet:', grund)
      const warImSpiel = k.bereit
      k.bereit = false
      clearInterval(takt)
      clearInterval(sinnesTakt)
      clearInterval(atemTakt)
      k.sinne.vergiss()
      brich('getrennt')
      k.ereignis('getrennt', { grund })
      if (warImSpiel) k.gehirn?.end() // ohne Spiel soll das Gehirn nichts lernen; es verbindet sich danach neu
      if (!k.ende) setTimeout(verbinde, 5000)
    })
  }
  verbinde()

  k.stopp = () => {
    k.ende = true
    brich('ende')
    clearInterval(takt)
    clearInterval(sinnesTakt)
    clearInterval(atemTakt)
    k.bot.quit()
    k.gehirn?.destroy()
    server.close()
  }
  return k
}

module.exports = { lavaNah, starte, bloecke }
