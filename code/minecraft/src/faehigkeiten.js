'use strict'
// Alle Fähigkeiten. Jede bekommt (k, args, signal) und gibt bei Erfolg einen Text oder nichts zurück.
// Fehlschlag: throw new Fehlschlag('grund').
const { Vec3 } = require('vec3')
const { imWasser, ufer } = require('./befreien')
const { goals } = require('mineflayer-pathfinder')

// Dinge, keine Gegner. Wer sie angreift, fliegt vom Server.
const KEIN_ZIEL = /^(item|experience_orb|arrow|spectral_arrow|trident|potion|fireball|small_fireball|egg|snowball|ender_pearl|item_frame|glow_item_frame|painting|falling_block|area_effect_cloud|boat|chest_boat|minecart|chest_minecart|leash_knot|fishing_bobber)$/

class Fehlschlag extends Error {
  constructor (grund, fehlt) { super(grund); this.fehlt = fehlt }
}
const nein = (grund, fehlt) => { throw new Fehlschlag(grund, fehlt) }
const pruefen = (signal) => { if (signal.aborted) nein('abgebrochen') }
const warten = (ms, signal) => new Promise((resolve) => {
  if (signal.aborted) return resolve()
  const ende = () => { clearTimeout(t); signal.removeEventListener('abort', ende); resolve() }
  const t = setTimeout(ende, ms)
  signal.addEventListener('abort', ende)
})

function punkt (a) {
  if (![a.x, a.y, a.z].every(Number.isFinite)) nein('argument_fehlt: x,y,z')
  return new Vec3(Math.floor(a.x), Math.floor(a.y), Math.floor(a.z))
}

async function laufe (k, ziel, signal) {
  pruefen(signal)
  try {
    await k.bot.pathfinder.goto(ziel)
  } catch (e) {
    pruefen(signal)
    nein(e.name === 'NoPath' || e.name === 'Timeout' ? 'kein_weg' : 'weg_fehler: ' + e.name)
  }
  pruefen(signal)
}

const itemName = (k, name) => k.bot.registry.itemsByName[name] || nein('unbekannter_name: ' + name)
const imInventar = (k, name) => k.bot.inventory.items().find((i) => i.name === name) || nein('nicht_im_inventar: ' + name)

function blockNahe (k, namen, weite = 32) {
  const ids = namen.map((n) => k.bot.registry.blocksByName[n]?.id).filter((i) => i !== undefined)
  return ids.length ? k.bot.findBlock({ matching: ids, maxDistance: weite }) : null
}

// Nächste Werkbank, die sich zuletzt öffnen ließ: eine, die nicht aufgeht, kostet jedes Mal 20 Sekunden.
function werkbank (k) {
  const schlecht = (p) => k.schlechteTische?.get(String(p)) > Date.now()
  const erste = blockNahe(k, ['crafting_table'])
  if (!erste || !schlecht(erste.position)) return erste
  const p = k.bot.findBlocks({ matching: k.bot.registry.blocksByName.crafting_table.id, maxDistance: 32, count: 16 }).find((x) => !schlecht(x))
  return p ? k.bot.blockAt(p) : null
}

async function gehenZu (k, a, signal) {
  if (!Array.isArray(a.ort)) nein('argument_fehlt: ort')
  const beginn = Date.now()
  const p = punkt({ x: a.ort[0], y: a.ort[1], z: a.ort[2] })
  // Ein fester Block (Stamm, Erz) kann nicht betreten werden: dann reicht "daneben".
  const fest = k.bot.blockAt?.(p)?.boundingBox === 'block'
  // Von etwa hier aus eben erst ohne Weg: nicht noch einmal 2 Sekunden rechnen.
  const von = k.bot.entity?.position
  const schluessel = von && `${p} ${Math.round(von.x / 4)},${Math.round(von.y / 4)},${Math.round(von.z / 4)}`
  k.keinWeg ??= new Map()
  if (k.keinWeg.get(schluessel) > Date.now()) nein('kein_weg')
  try {
    await laufe(k, new goals.GoalNear(p.x, p.y, p.z, fest ? 2 : 1), signal)
  } catch (e) {
    pruefen(signal)
    // Nur in etwa gleicher Höhe: ein hoher Stamm ja, Erz tief unter den Füßen nein.
    if (!fest || Math.abs(p.y - k.bot.entity.position.y) > 6) {
      if (e.message === 'kein_weg' && schluessel) k.keinWeg.set(schluessel, Date.now() + 120000)
      if (p.y > k.bot.entity.position.y + 3 && await sonstHinaus(k, beginn, signal)) nein('unterwegs_hinaus')
      throw e
    }
    await laufe(k, new goals.GoalNearXZ(p.x, p.z, 2), signal)
  }
  // goto endet manchmal ohne Fehler, ohne dort zu sein.
  const ich = k.bot.entity.position
  if (Math.hypot(ich.x - p.x - 0.5, ich.z - p.z - 0.5) > 4 || Math.abs(ich.y - p.y) > 6) {
    if (p.y > ich.y + 3 && await sonstHinaus(k, beginn, signal)) nein('unterwegs_hinaus')
    nein('nicht_angekommen')
  }
}

// Liegt an einer Seite Luft oder etwas Durchlässiges? Vergrabenes ist nicht erreichbar.
const NACHBARN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => new Vec3(...v))
function liegtFrei (bot, p) {
  return NACHBARN.some((n) => {
    const b = bot.blockAt(p.plus(n))
    return b && (b.boundingBox === 'empty' || b.name.endsWith('_leaves'))
  })
}

const SPERRE = 16 // so weit um eine Ablehnung des Servers (z. B. Spawnschutz) nicht mehr versuchen
const gesperrtBei = (k, p) => !!k.gesperrt?.some((g) => g.distanceTo(p) < SPERRE)

const STEIN = ['stone', 'deepslate', 'cobblestone', 'granite', 'diorite', 'andesite']

// Frei liegender Stein, nächste zuerst. findBlocks taugt hier nicht: die nächsten tausend Steine sind vergraben.
// Darum direkt die Chunk-Abschnitte lesen.
function freierStein (bot, namen = STEIN, weite = 32) {
  const gesucht = new Set(); const offen = new Set()
  for (const b of Object.values(bot.registry.blocksByName)) {
    const menge = namen.includes(b.name) ? gesucht : b.boundingBox === 'empty' || b.name.endsWith('_leaves') ? offen : null
    if (menge) for (let s = b.minStateId; s <= b.maxStateId; s++) menge.add(s)
  }
  const { minY, height } = bot.game
  const spalten = new Map()
  const spalte = (cx, cz) => {
    const key = cx + ',' + cz
    if (!spalten.has(key)) spalten.set(key, bot.world.getColumn(cx, cz))
    return spalten.get(key)
  }
  const istOffen = (x, y, z) => {
    if (y < minY || y >= minY + height) return false
    const c = spalte(x >> 4, z >> 4) // nicht geladen zählt nicht als frei
    const s = c?.sections[(y - minY) >> 4]
    return !!s && offen.has(s.data.get((y & 15) << 8 | (z & 15) << 4 | (x & 15)))
  }
  const ich = bot.entity.position.floored()
  const treffer = []
  for (let cx = (ich.x - weite) >> 4; cx <= (ich.x + weite) >> 4; cx++) {
    for (let cz = (ich.z - weite) >> 4; cz <= (ich.z + weite) >> 4; cz++) {
      for (let y0 = (ich.y - weite) >> 4 << 4; y0 <= ich.y + weite; y0 += 16) {
        const s = spalte(cx, cz)?.sections[(y0 - minY) >> 4]
        if (!s || (s.palette && !s.palette.some((id) => gesucht.has(id)))) continue
        if (s.data.value !== undefined && !gesucht.has(s.data.value)) continue // ganzer Abschnitt ein Block
        for (let i = 0; i < 4096; i++) {
          if (!gesucht.has(s.data.get(i))) continue
          const x = cx * 16 + (i & 15); const y = y0 + (i >> 8); const z = cz * 16 + ((i >> 4) & 15)
          const d = (x - ich.x) ** 2 + (y - ich.y) ** 2 + (z - ich.z) ** 2
          if (d > weite * weite) continue
          if (istOffen(x, y + 1, z) || istOffen(x + 1, y, z) || istOffen(x - 1, y, z) || istOffen(x, y, z + 1) || istOffen(x, y, z - 1) || istOffen(x, y - 1, z)) treffer.push({ d, p: new Vec3(x, y, z) })
        }
      }
    }
  }
  return treffer.sort((a, b) => a.d - b.d).map((t) => t.p)
}

// Orte, aus denen er nichts nehmen soll, weil ihn jemand darum bat (gemeinsam/kortex/bitten.py)
const verboten = (a) => {
  const orte = new Set((a?.nicht_orte ?? []).map((o) => o.join()))
  return (p) => orte.has([p.x, p.y, p.z].join())
}

async function abbauen (k, a, signal) {
  const { bot } = k
  const id = bot.registry.blocksByName[a.block]?.id ?? nein('unbekannter_name: ' + a.block)
  const ich = bot.entity.position
  k.gesperrt ??= []
  let gefunden = STEIN.includes(a.block) && bot.world.getColumn ? freierStein(bot, [a.block]) : []
  if (!gefunden.length) gefunden = bot.findBlocks({ matching: id, maxDistance: 32, count: 64 })
  const lassen = verboten(a)
  gefunden = gefunden.filter((p) => !lassen(p))
  if (!gefunden.length) nein('kein_block')
  const frei = gefunden.filter((p) => liegtFrei(bot, p))
  if (!frei.length) nein('kein_freiliegender_block')
  // Höhenunterschied zählt dreifach: tief unten oder hoch oben ist schwer zu erreichen.
  const muehe = (p) => Math.hypot(p.x - ich.x, p.z - ich.z) + 3 * Math.abs(p.y - ich.y)
  k.unerreichbar ??= new Map() // Stelle -> bis wann nicht mehr versuchen
  const erlaubt = frei.filter((p) => !gesperrtBei(k, p))
  if (!erlaubt.length) nein('nur_geschuetzte_bloecke')
  const offen = erlaubt.filter((p) => !(k.unerreichbar.get(String(p)) > Date.now()))
  if (!offen.length) nein('nicht_erreichbar')
  let grund = 'kein_weg'
  for (const p of offen.sort((x, y) => muehe(x) - muehe(y)).slice(0, 4)) {
    pruefen(signal)
    const block = bot.blockAt(p)
    k.ziel = String(p)
    const werkzeug = bot.pathfinder.bestHarvestTool(block)
    if (werkzeug) await bot.equip(werkzeug, 'hand')
    if (!block.canHarvest(bot.heldItem ? bot.heldItem.type : null)) nein('falsches_werkzeug')
    if (k.opt?.wegwerfen && !platzFuer(bot, block)) nein('inventar_voll')
    try {
      await laufe(k, new goals.GoalLookAtBlock(p, bot.world, { reach: 4 }), signal)
    } catch (e) {
      pruefen(signal) // kein freier Blick: nah heran reicht oft auch
      try { await laufe(k, new goals.GoalNear(p.x, p.y, p.z, 3), signal) } catch (e2) { pruefen(signal) }
    }
    const jetzt = bot.blockAt(p)
    if (jetzt.name !== a.block || !bot.canDigBlock(jetzt)) { grund = 'nicht_erreichbar'; k.unerreichbar.set(String(p), Date.now() + 300000); continue }
    // Auch wer eine Kiste abbaut, nimmt, was darin war: Es fällt heraus.
    const kiste = TRUHEN.includes(a.block)
    const gefallen = kiste ? [] : null
    const faellt = (e) => { if (e.position.distanceTo(p) < 3) gefallen.push(e) }
    if (kiste) bot.on('itemDrop', faellt)
    try {
      await bot.dig(jetzt, true)
      pruefen(signal)
      await warten(600, signal)
    } finally { if (kiste) bot.removeListener('itemDrop', faellt) }
    // Der Server setzt den Block zurück, wenn er den Abbau nicht erlaubt.
    if (bot.blockAt(p).name === a.block) { k.gesperrt.push(p); nein('server_lehnt_ab') }
    if (kiste) {
      const dinge = { [a.block]: 1 }
      for (const e of gefallen) {
        let d = null
        try { d = e.getDroppedItem() } catch (err) {}
        if (d && d.name !== a.block) dinge[d.name] = (dinge[d.name] || 0) + d.count
      }
      meldeKiste(k, 'entnommen', p, dinge)
    }
    // Beute einsammeln; klappt das nicht, gilt der Abbau trotzdem.
    // Das Ding fällt oft tiefer oder rollt weg: dorthin, wo es wirklich liegt.
    const beute = bot.nearestEntity?.((e) => e.name === 'item' && !k.weggeworfen?.has(e.id) && e.position.distanceTo(p) < 8)
    const ziel = beute ? beute.position : p
    try { await laufe(k, new goals.GoalNear(ziel.x, ziel.y, ziel.z, 0), signal) } catch (e) {
      pruefen(signal)
      try { await laufe(k, new goals.GoalNearXZ(ziel.x, ziel.z, 0), signal) } catch (e2) { pruefen(signal) }
    }
    await warten(600, signal)
    return a.block
  }
  nein(grund)
}

const WAAGRECHT = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]].map((v) => new Vec3(...v))
const FLUESSIG = /^(water|lava|bubble_column|seagrass|tall_seagrass|kelp|kelp_plant)$/
const NICHT_GRABEN = /chest$|^barrel$|^crafting_table$|furnace$|^smoker$|_bed$|^spawner$|shulker_box$/
const FAELLT = /^(sand|red_sand|gravel)$|_concrete_powder$/
const STUFEN = 6
const nass = (b) => !!b && (FLUESSIG.test(b.name) || !!b.getProperties?.().waterlogged)

// Eine Treppenstufe: was muss weg, um von fuss aus eins vor und eins tiefer (hoch: höher) zu stehen?
// Hinauf darf die Hand auch an Tiefenschiefer (etwa 15 s je Block): Sonst kommt er ohne Werkzeug nie aus der Tiefe.
const NOT_MS = 20000

function stufe (k, fuss, d, hoch = false, eben = false) {
  const { bot } = k
  const neu = fuss.plus(d).offset(0, eben ? 0 : hoch ? 1 : -1, 0)
  if (neu.y < -50 && !hoch) return { grund: 'zu_tief' }
  const weg = []; let zeit = 0
  // Von oben nach unten; hinauf braucht es zuerst Platz zum Springen über dem eigenen Kopf.
  for (const p of [...(eben ? [] : [hoch ? fuss.offset(0, 2, 0) : neu.offset(0, 2, 0)]), neu.offset(0, 1, 0), neu]) {
    const b = bot.blockAt(p)
    if (!b) return { grund: 'nicht_geladen' }
    if (nass(b)) return { grund: 'wasser_oder_lava' }
    if (b.boundingBox === 'empty') continue
    if (NACHBARN.some((n) => nass(bot.blockAt(p.plus(n))))) return { grund: 'wasser_oder_lava' }
    if (NICHT_GRABEN.test(b.name)) return { grund: 'nicht_abbauen: ' + b.name }
    if (b.diggable === false || b.name === 'bedrock') return { grund: 'unabbaubar' }
    // Stein mit bloßer Hand dauert ewig und bringt nichts: nur mit passendem Werkzeug.
    if (!hoch && b.harvestTools && !bot.inventory?.items().some((i) => b.harvestTools[i.type])) return { grund: 'falsches_werkzeug' }
    if (gesperrtBei(k, p)) return { grund: 'geschuetzt' }
    const t = b.digTime?.(bot.pathfinder.bestHarvestTool(b)?.type ?? null, false, false, false) ?? 0
    if (t > (hoch ? NOT_MS : 8000)) return { grund: 'falsches_werkzeug' }
    zeit += t
    weg.push(p)
  }
  if (bot.blockAt(neu.offset(0, -1, 0))?.boundingBox !== 'block') return { grund: 'kein_boden' }
  return { neu, weg, zeit }
}

// Säule: ohne Stufe in der Höhle geht es nur senkrecht hinauf, mit einem Block unter die eigenen Füße.
const BAUSTOFF = /^(dirt|cobblestone|cobbled_deepslate|stone|deepslate|andesite|diorite|granite|tuff|netherrack|[a-z_]+_planks)$/
const baustoff = (k) => k.bot.inventory?.items().find((i) => BAUSTOFF.test(i.name))

// Was verhindert den nächsten Block der Säule? -> Grund oder null
function saeulenGrund (k, fuss) {
  const { bot } = k
  // Auf einer Stufe steht er auf halber Höhe: So hoch kommt er beim Sprung nicht über den neuen Block.
  const rest = bot.entity.position.y % 1
  if (Math.abs(Math.abs(rest) - 0.5) < 0.1) return 'auf_halbem_block'
  if (bot.blockAt(fuss.offset(0, -1, 0))?.boundingBox !== 'block') return 'kein_boden'
  const p = fuss.offset(0, 2, 0)
  const b = bot.blockAt(p)
  if (!b) return 'nicht_geladen'
  if (nass(b) || nass(bot.blockAt(p.offset(0, 1, 0))) || WAAGRECHT.some((d) => nass(bot.blockAt(p.plus(d))))) return 'wasser_oder_lava'
  if (b.boundingBox === 'empty') return null
  if (NICHT_GRABEN.test(b.name)) return 'nicht_abbauen: ' + b.name
  if (b.diggable === false || b.name === 'bedrock') return 'unabbaubar'
  return gesperrtBei(k, p) ? 'geschuetzt' : null
}

// Mitten auf den Block: Wer über den Rand ragt, stößt beim Springen an die Nachbardecke.
async function mitte (k, fuss, signal) {
  const { bot } = k
  const c = fuss.offset(0.5, 0, 0.5)
  const daneben = () => Math.hypot(c.x - bot.entity.position.x, c.z - bot.entity.position.z) > 0.15
  if (!bot.lookAt || !daneben()) return
  try {
    for (let i = 0; i < 40 && daneben(); i++) {
      await bot.lookAt(new Vec3(c.x, bot.entity.position.y + 1.6, c.z), true)
      bot.setControlState('sneak', true); bot.setControlState('forward', true)
      await warten(50, signal); pruefen(signal)
    }
  } finally {
    bot.setControlState('forward', false); bot.setControlState('sneak', false)
  }
}

async function saeule (k, signal, ende) {
  const { bot } = k
  const standort = () => bot.entity.position.offset(0, 0.2, 0).floored()
  let n = 0; let grund = null
  while (n < 4 && Date.now() < ende && !draussen(bot, standort())) {
    pruefen(signal)
    const fuss = standort()
    const stoff = baustoff(k)
    if ((grund = stoff ? saeulenGrund(k, fuss) : 'kein_baustoff')) break
    if ((grund = await grabeWeg(k, fuss.offset(0, 2, 0), signal))) break
    await mitte(k, fuss, signal)
    await bot.equip(stoff, 'hand')
    pruefen(signal)
    // Vorher nach unten schauen: Erst im Sprung gedreht, ist er schon wieder unten.
    await bot.lookAt?.(fuss.offset(0.5, 0, 0.5), true)
    bot.setControlState('jump', true)
    try {
      for (let i = 0; i < 20 && bot.entity.position.y < fuss.y + 1.05; i++) { await warten(50, signal); pruefen(signal) }
      await bot.placeBlock(bot.blockAt(fuss.offset(0, -1, 0)), new Vec3(0, 1, 0))
    } catch (e) {
      pruefen(signal); grund = 'server_lehnt_ab'
    } finally {
      bot.setControlState('jump', false)
    }
    if (grund) break
    await warten(k.opt?.pruefpause ?? 600, signal)
    pruefen(signal)
    if (standort().y <= fuss.y) { grund = 'nicht_angekommen'; break }
    n++
  }
  // Lehnt der Server hier immer wieder ab, taugt die Säule an diesem Fleck nicht: merken (siehe graben).
  const fleck = `${standort().x},${standort().z}`
  if (!n && /server_lehnt_ab|nicht_angekommen/.test(grund)) k.saeuleFehl = { fleck, n: (k.saeuleFehl?.fleck === fleck ? k.saeuleFehl.n : 0) + 1 }
  else if (n) k.saeuleFehl = null
  if (!n) nein(grund)
  return `saeule: ${n}${grund ? ` (${grund})` : ''}`
}

// Geht in irgendeine Richtung wenigstens eine Stufe?
function kannGraben (k) {
  const fuss = k.bot.entity.position.offset(0, 0.2, 0).floored()
  return WAAGRECHT.some((d) => !stufe(k, fuss, d).grund)
}

// Freier Himmel über dem Kopf? Laub und Stämme zählen nicht als Decke.
function himmel (bot, p) {
  for (let h = 2; h < 384; h++) {
    const b = bot.blockAt(p.offset(0, h, 0))
    if (!b) return true
    if (b.boundingBox === 'block' && !/_leaves$|_log$/.test(b.name)) return false
  }
  return true
}

// Oben und nicht mehr in einer Grube: in wenigstens einer Richtung 12 Blöcke weit keine Wand in Kopfhöhe.
const draussen = (bot, p) => himmel(bot, p) && WAAGRECHT.some((d) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].every((n) => {
  const b = bot.blockAt(p.plus(d.scaled(n)).offset(0, 1, 0))
  return b?.boundingBox !== 'block' || /_leaves$|_log$/.test(b.name)
}))

function kannHinaus (k) {
  const fuss = k.bot.entity.position.offset(0, 0.2, 0).floored()
  // hinauf oder, im Hohlraum ohne Stufe, wenigstens waagrecht (wie in graben)
  return !draussen(k.bot, fuss) && (WAAGRECHT.some((d) => !stufe(k, fuss, d, true).grund || !stufe(k, fuss, d, true, true).grund) ||
    Boolean(baustoff(k)) && !saeulenGrund(k, fuss))
}

// Erst fertig, wenn er draußen ist; "noch_nicht" lässt den Kern dieselbe Handlung fortsetzen.
async function hinaus (k, a, signal) {
  const text = await graben(k, a, signal, true)
  if (!draussen(k.bot, k.bot.entity.position.offset(0, 0.2, 0).floored())) nein('noch_nicht_draussen')
  return text
}

// Kein Weg, und er sitzt in der Tiefe: ein Stück hinauf gehört dann zum Gehen. -> Text oder null
async function sonstHinaus (k, beginn, signal) {
  if (!k.bot.blockAt || !k.bot.world?.getColumn || imWasser(k.bot) || !kannHinaus(k) || Date.now() - beginn > 25000) return null
  try { return 'hinaus, ' + await graben(k, {}, signal, true, beginn) } catch (e) { pruefen(signal); return null }
}

async function grabeWeg (k, p, signal) {
  const { bot } = k
  for (let versuch = 0; ; versuch++) {
    pruefen(signal)
    const b = bot.blockAt(p)
    if (b.boundingBox === 'empty' && !nass(b)) return null
    if (nass(b)) return 'wasser_oder_lava'
    const werkzeug = bot.pathfinder.bestHarvestTool(b)
    if (werkzeug) await bot.equip(werkzeug, 'hand')
    pruefen(signal)
    if (!bot.canDigBlock(b)) return 'nicht_erreichbar'
    try {
      await bot.dig(b, true)
    } catch (e) {
      pruefen(signal)
      if (versuch < 3 && /Digging aborted/.test(e.message)) { await warten(300, signal); continue }
      throw e
    }
    pruefen(signal)
    await warten(k.opt?.pruefpause ?? 600, signal)
    pruefen(signal)
    // Sand und Kies rutschen nach; sonst hat der Server den Block zurückgesetzt.
    if (bot.blockAt(p).name === b.name && !(FAELLT.test(b.name) && versuch < 6)) { (k.gesperrt ??= []).push(p); return 'server_lehnt_ab' }
  }
}

// Auf einer Stufe steht er einen halben Block höher: Dann zählt der Block darüber als Fußfeld.
function fussfeld (bot) {
  const p = bot.entity.position
  const f = p.offset(0, 0.2, 0).floored()
  return /_slab$/.test(bot.blockAt?.(f)?.name) && p.y - f.y >= 0.4 ? f.offset(0, 1, 0) : f
}

// Halbes Zeug, an dem er hängen bleibt. Erst wenn das Hinauf mehrmals scheiterte, kommt es weg.
const SPERRIG = /_slab$|^(wall_)?torch$|_fence$|_wall$|_trapdoor$/
async function raeume (k, signal) {
  const { bot } = k
  const f = bot.entity.position.offset(0, 0.2, 0).floored()
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) for (let y = 0; y <= 2; y++) {
    const p = f.offset(x, y, z)
    const b = bot.blockAt(p)
    if (!b || !SPERRIG.test(b.name) || !bot.canDigBlock(b)) continue
    pruefen(signal)
    try { await bot.dig(b, true) } catch (e) { pruefen(signal) }
  }
}

async function graben (k, a, signal, hoch = false, beginn = Date.now()) {
  const { bot } = k
  if (hoch && k.hinaufFehl >= 3) { k.hinaufFehl = 0; await raeume(k, signal) }
  const standort = () => fussfeld(bot)
  const start = standort()
  if (gesperrtBei(k, start)) nein('geschuetzt')
  if (hoch && draussen(bot, start)) nein('schon_draussen')
  // Die Richtung mit den meisten möglichen Stufen, bei Gleichstand die schnellste.
  const planen = (eben) => WAAGRECHT.map((d) => {
    let fuss = start; let stufen = 0; let zeit = 0; let grund
    for (; stufen < (eben ? 3 : STUFEN); stufen++) {
      const s = stufe(k, fuss, d, hoch, eben)
      if (s.grund) { grund = s.grund; break }
      fuss = s.neu; zeit += s.zeit
    }
    return { d, stufen, zeit, grund }
  })
  const bester = (plaene) => plaene.sort((x, y) => y.stufen - x.stufen || x.zeit - y.zeit)[0]
  let plan = bester(planen(false)); let eben = false
  // Im Hohlraum fehlt oft der Boden für eine Stufe: dann mit einer Säule hinauf, ohne Baustoff waagrecht weiter.
  const saeuleTabu = k.saeuleFehl?.n >= 3 && k.saeuleFehl.fleck === `${start.x},${start.z}`
  if (saeuleTabu && !plan.stufen) await raeume(k, signal) // vielleicht hängt er an eigenen Stufen oder Fackeln
  if (hoch && !plan.stufen && !saeuleTabu && baustoff(k) && !saeulenGrund(k, start)) return saeule(k, signal, beginn + (k.opt?.haeppchen ?? 30000))
  if (hoch && !plan.stufen) {
    // Nicht gleich wieder zurück, sonst pendelt er in der Höhle hin und her, ohne höher zu kommen.
    const alle = planen(true).filter((p) => p.stufen)
    const zurueck = (p) => k.flachZuletzt && p.d.x === -k.flachZuletzt.x && p.d.z === -k.flachZuletzt.z
    const flach = bester(alle.some((p) => !zurueck(p)) ? alle.filter((p) => !zurueck(p)) : alle)
    if (flach) { plan = flach; eben = true; k.flachZuletzt = flach.d }
  }
  const { d, stufen: moeglich, grund: hindernis } = plan
  if (!moeglich) nein(hindernis)
  const ende = beginn + (k.opt?.haeppchen ?? 30000)
  let n = 0; let grund = null
  while (n < (eben ? 3 : STUFEN) && !grund && Date.now() < ende) {
    pruefen(signal)
    if (hoch && draussen(bot, standort())) break
    const s = stufe(k, standort(), d, hoch, eben)
    if (s.grund) { grund = s.grund; break }
    if (n && Date.now() + s.zeit >= ende) break // sonst zählt am Ende nur "zeitlimit"
    for (const p of s.weg) if ((grund = await grabeWeg(k, p, signal))) break
    if (grund) break
    try { await laufe(k, new goals.GoalBlock(s.neu.x, s.neu.y, s.neu.z), signal) } catch (e) { pruefen(signal); grund = e.message; break }
    // goto meldet schon Erfolg, während man noch fällt: kurz aufs Ankommen warten.
    for (let i = 0; i < 20 && !standort().equals(s.neu); i++) { await warten(100, signal); pruefen(signal) }
    if (!standort().equals(s.neu)) { grund = 'nicht_angekommen'; break }
    n++
  }
  if (hoch && !n && /server_lehnt_ab|nicht_angekommen/.test(grund)) k.hinaufFehl = (k.hinaufFehl ?? 0) + 1
  if (n) k.hinaufFehl = 0
  if (!n) nein(grund)
  // Wieder am selben Fleck (hinabgerutscht)? Dann war es kein Erfolg, sonst wiederholt er es endlos.
  await warten(k.opt?.pruefpause ?? 600, signal)
  pruefen(signal)
  if (standort().equals(start)) nein('nicht_vom_fleck')
  return `stufen: ${n}${grund ? ` (${grund})` : ''}`
}

const SEITEN = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].map((v) => new Vec3(...v))

// Freier Platz neben dem Spieler mit festem Nachbarblock.
const ERSETZBAR = /^(air|cave_air|short_grass|tall_grass|fern|large_fern|dead_bush|snow)$/

function freierPlatz (bot, meiden) {
  const fuss = bot.entity.position.floored()
  for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
    for (const y of [0, -1, 1]) {
      const p = fuss.offset(x, y, z)
      const dort = bot.blockAt(p) // Knöpfe, Fackeln usw. sind "leer", aber nicht ersetzbar
      if (dort?.boundingBox !== 'empty' || !ERSETZBAR.test(dort.name ?? 'air') || meiden?.get(String(p)) > Date.now()) continue
      const seite = SEITEN.find((s) => bot.blockAt(p.plus(s))?.boundingBox === 'block')
      if (seite) return { p, seite }
    }
  }
  return null
}

// Im engen Stollen: für etwas, das man zum Arbeiten hinstellt, eine Nische schlagen. Nur Natürliches, nie Gebautes.
const ZUM_ARBEITEN = /^(crafting_table|furnace|smoker|blast_furnace|chest|barrel)$/
const NATUR = /^(stone|deepslate|andesite|diorite|granite|tuff|calcite|dripstone_block|dirt|grass_block|coarse_dirt|rooted_dirt|mud|clay|sandstone|red_sandstone|netherrack|basalt|blackstone)$/

async function schlageNische (k, signal) {
  const { bot } = k
  const fuss = bot.entity.position.offset(0, 0.2, 0).floored()
  let beste = null
  for (const d of WAAGRECHT) {
    for (const y of [0, 1]) {
      const p = fuss.plus(d).offset(0, y, 0)
      const b = bot.blockAt(p)
      if (!b || !NATUR.test(b.name) || gesperrtBei(k, p) || k.schlechtePlaetze.get(String(p)) > Date.now()) continue
      if (NACHBARN.some((n) => nass(bot.blockAt(p.plus(n)))) || FAELLT.test(bot.blockAt(p.offset(0, 1, 0))?.name ?? '')) continue
      if (b.harvestTools && !bot.inventory.items().some((i) => b.harvestTools[i.type])) continue
      const zeit = b.digTime(bot.pathfinder.bestHarvestTool(b)?.type ?? null, false, false, false)
      if (zeit <= 8000 && (!beste || zeit < beste.zeit)) beste = { p, zeit }
    }
  }
  if (!beste || await grabeWeg(k, beste.p, signal)) return null
  return freierPlatz(bot, k.schlechtePlaetze)
}

async function platzieren (k, a, signal) {
  const { bot } = k
  let item = imInventar(k, a.gegenstand)
  if (!bot.registry.blocksByName[item.name]) nein('nicht_platzierbar')
  if (item.name === 'ladder' && k.opt?.extra?.has('leiter')) return setzeLeiter(k, item, signal)
  k.schlechtePlaetze ??= new Map()
  let platz = freierPlatz(bot, k.schlechtePlaetze)
  if (!platz && ZUM_ARBEITEN.test(item.name)) {
    platz = await schlageNische(k, signal)
    item = imInventar(k, a.gegenstand) // das Werkzeug kann den Platz getauscht haben
  }
  if (!platz) nein('kein_freier_platz')
  await bot.equip(item, 'hand')
  pruefen(signal)
  try {
    await bot.placeBlock(bot.blockAt(platz.p.plus(platz.seite)), platz.seite.scaled(-1))
  } catch (e) {
    k.schlechtePlaetze.set(String(platz.p), Date.now() + 60000)
    pruefen(signal)
    nein('server_lehnt_ab')
  }
}

// Was sich entbehren lässt, wenn höchstens zwei Plätze frei sind. Das beste Werkzeug je Art, Waffen und Rüstung bietet er nicht an.
const STOFFE = ['wooden', 'golden', 'stone', 'iron', 'diamond', 'netherite']
const BEHALTEN = /^(bow|crossbow|arrow|shield|trident)$|_(helmet|chestplate|leggings|boots)$/

function entbehrlich (bot) {
  if (!(bot.inventory?.emptySlotCount?.() <= 2)) return []
  const dinge = bot.inventory.items()
  const beste = {}
  for (const { name } of dinge) {
    const [, stoff, art] = /^(\w+?)_(pickaxe|axe|shovel|sword)$/.exec(name) ?? []
    if (art && !(STOFFE.indexOf(beste[art]?.stoff) >= STOFFE.indexOf(stoff))) beste[art] = { stoff, name }
  }
  const einzig = (name) => dinge.filter((i) => i.name === name).length === 1
  return [...new Set(dinge.map((i) => i.name))].filter((n) => !BEHALTEN.test(n) && !(einzig(n) && Object.values(beste).some((b) => b.name === n)))
}

// Einen Stapel wegwerfen: den kleinsten, denn jeder macht gleich viel Platz.
async function wegwerfen (k, a, signal) {
  const { bot } = k
  imInventar(k, a.gegenstand)
  if (!entbehrlich(bot).includes(a.gegenstand)) nein('wird_gebraucht_oder_genug_platz')
  const item = bot.inventory.items().filter((i) => i.name === a.gegenstand).sort((x, y) => x.count - y.count)[0]
  const anzahl = item.count
  const zahl = () => bot.inventory.count(item.type, null)
  const vorher = zahl()
  // Nicht jemandem vor die Füße: Das sähe wie ein Geschenk aus.
  const ich = bot.entity.position
  const naechster = Object.values(bot.entities ?? {}).filter((e) => e !== bot.entity && e.type === 'player' && e.position.distanceTo(ich) < 12)
    .sort((x, y) => x.position.distanceTo(ich) - y.position.distanceTo(ich))[0]
  if (naechster) {
    await bot.lookAt(ich.scaled(2).minus(naechster.position).offset(0, 1.6, 0), true)
    await warten(150, signal)
    pruefen(signal)
  }
  // Eigenes Weggeworfenes gilt danach nicht als Beute (siehe abbauen).
  k.weggeworfen ??= new Set()
  const merke = (e) => { if (e.name === 'item' && e.position.distanceTo(ich) < 3) k.weggeworfen.add(e.id) }
  bot.on('entitySpawn', merke)
  try {
    await bot.tossStack(item)
    await ruhe(bot)
  } finally { bot.removeListener('entitySpawn', merke) }
  if (zahl() > vorher - anzahl) nein('server_lehnt_ab')
  return `${anzahl} ${a.gegenstand}`
}

// Hat das, was der Block fallen lässt, noch Platz?
function platzFuer (bot, block) {
  if (!(bot.inventory?.emptySlotCount?.() === 0) || !block.drops?.length) return true
  const ids = block.drops.map((d) => typeof d === 'object' ? d.drop?.id ?? d.drop : d)
  return bot.inventory.items().some((i) => ids.includes(i.type) && i.count < i.stackSize)
}

async function essen (k, a, signal) {
  const { bot } = k
  if (bot.food >= 20) nein('satt')
  const essbar = bot.inventory.items().filter((i) => bot.registry.foodsByName[i.name])
  const item = a.gegenstand ? imInventar(k, a.gegenstand) : essbar.sort((x, y) => bot.registry.foodsByName[y.name].foodPoints - bot.registry.foodsByName[x.name].foodPoints)[0]
  if (!item) nein('kein_essen')
  if (!bot.registry.foodsByName[item.name]) nein('nicht_essbar')
  await bot.equip(item, 'hand')
  pruefen(signal)
  const zahl = () => bot.inventory.items().reduce((n, i) => i.name === item.name ? n + i.count : n, 0)
  const hunger = bot.food; const vorher = zahl()
  await bot.consume()
  // Der Server liefert Hunger und Inventar nach: erst dann "ok", sonst wirkt es erst bei der nächsten Handlung.
  for (const ende = Date.now() + 2000; bot.food === hunger && zahl() >= vorher && Date.now() < ende;) { await bot.waitForTicks(2); pruefen(signal) }
  return item.name
}

// Schmelzen läuft unter "herstellen". Ergebnis -> Rohstoff.
const SCHMELZEN = { iron_ingot: /^raw_iron$/, copper_ingot: /^raw_copper$/, gold_ingot: /^raw_gold$/, charcoal: /_log$/, cooked_beef: /^beef$/, cooked_porkchop: /^porkchop$/, cooked_chicken: /^chicken$/, cooked_mutton: /^mutton$/ }
const PLANKEN = /^(?!crimson|warped).*_planks$/
// [Name, Teile je Stück], in dieser Reihenfolge verheizen. Für Holzkohle zuerst Bretter.
const BRENNSTOFF = [[/^coal$/, 8], [/^charcoal$/, 8], [PLANKEN, 1.5], [/_log$/, 1.5]]

// Was in den Ofen kommt: {roh, brennstoff, menge}; was fehlt, steht in fehlt.
function schmelzplan (inventar, name, anzahl = 1) {
  const namen = Object.keys(inventar).sort((x, y) => inventar[y] - inventar[x])
  const roh = namen.find((n) => SCHMELZEN[name].test(n))
  const reihe = name === 'charcoal' ? [BRENNSTOFF[2], BRENNSTOFF[0], BRENNSTOFF[1], BRENNSTOFF[3]] : BRENNSTOFF
  let brennstoff; let menge
  for (const [muster, teile] of reihe) {
    menge = Math.ceil(anzahl / teile)
    brennstoff = namen.find((n) => n !== roh && muster.test(n) && inventar[n] >= menge)
    if (brennstoff) break
  }
  const fehlt = {}
  const da = roh ? inventar[roh] : 0
  if (da < anzahl) fehlt[roh ?? (name === 'charcoal' ? 'oak_log' : SCHMELZEN[name].source.slice(1, -1))] = anzahl - da
  if (!brennstoff) fehlt.coal = Math.ceil(anzahl / 8)
  return { roh, brennstoff, menge, fehlt: Object.keys(fehlt).length ? fehlt : undefined }
}

function zaehle (bot) {
  const inventar = {}
  for (const i of bot.inventory.items()) inventar[i.name] = (inventar[i.name] || 0) + i.count
  return inventar
}

async function schmelzen (k, name, anzahl, signal) {
  const { bot } = k
  const id = (n) => bot.registry.itemsByName[n].id
  const block = blockNahe(k, ['furnace']) || nein('kein_ofen')
  const plan = schmelzplan(zaehle(bot), name, anzahl)
  if (plan.fehlt) nein('material_fehlt', plan.fehlt)
  await laufe(k, new goals.GoalLookAtBlock(block.position, bot.world, { reach: 4 }), signal)
  const vorher = bot.inventory.count(id(name), null)
  const ofen = await bot.openFurnace(bot.blockAt(block.position))
  let fertig = 0
  const nimm = async () => {
    const i = ofen.outputItem()
    if (!i) return
    const n = i.name === name ? i.count : 0
    await ofen.takeOutput()
    fertig += n
  }
  try {
    pruefen(signal)
    await nimm() // Liegengebliebenes zuerst
    const rest = anzahl - fertig
    if (rest > 0) {
      if (ofen.inputItem() && ofen.inputItem().name !== plan.roh) await ofen.takeInput()
      if (ofen.fuelItem() && ofen.fuelItem().name !== plan.brennstoff) await ofen.takeFuel()
      const brennt = plan.menge - (ofen.fuelItem()?.count ?? 0)
      if (brennt > 0) await ofen.putFuel(id(plan.brennstoff), null, brennt)
      const roh = rest - (ofen.inputItem()?.count ?? 0)
      if (roh > 0) await ofen.putInput(id(plan.roh), null, roh)
      const ende = Date.now() + (k.opt?.schmelzzeit ?? 10000) * rest + 3000
      while (fertig + (ofen.outputItem()?.name === name ? ofen.outputItem().count : 0) < anzahl) {
        pruefen(signal)
        if (Date.now() >= ende) nein('ofen_liefert_nichts')
        await warten(250, signal)
      }
      pruefen(signal)
      await nimm()
    }
  } finally {
    ofen.close()
  }
  if (bot.inventory.count(id(name), null) <= vorher) nein('server_lehnt_ab')
}

// Was im Herstellfeld oder an der Hand hängt, zurück ins Inventar, dann den wahren Bestand vom Server holen.
// Ohne das verschwanden auf dem Server beim Herstellen oft Material und Ergebnis, und das nächste ging auch schief.
async function aufraeumen (k) {
  const { bot } = k
  if (!bot._syncWindow || bot.currentWindow) return
  bot._client.write('close_window', { windowId: 0 })
  let uhr
  await Promise.race([bot._syncWindow(bot.inventory).catch(() => {}), new Promise((resolve) => { uhr = setTimeout(resolve, k.opt?.abgleich ?? 3000) })])
  clearTimeout(uhr)
  await ruhe(bot)
}

// Wartet, bis der Server eine Weile nichts mehr am Inventar geändert hat.
async function ruhe (bot, still = 120, hoechstens = 700) {
  if (!bot._client?.on) return
  let zuletzt = Date.now()
  const ende = zuletzt + hoechstens
  const neu = () => { zuletzt = Date.now() }
  for (const n of ['set_slot', 'window_items']) bot._client.on(n, neu)
  try {
    while (Date.now() < Math.min(zuletzt + still, ende)) await new Promise((resolve) => setTimeout(resolve, 20))
  } finally {
    for (const n of ['set_slot', 'window_items']) bot._client.removeListener(n, neu)
  }
}

// Herstellen, das nach jedem Klick auf den Server wartet. Ändert der zwischendurch etwas (Aufgehobenes), schickt er
// das ganze Fenster noch einmal; Mineflayer hielt das für die Antwort auf den nächsten Klick und verlor den Überblick.
async function ruhigHerstellen (bot, rezept, tisch) {
  const namen = ['clickWindow', 'putAway', 'putSelectedItemRange'].filter((n) => bot[n])
  const alt = namen.map((n) => bot[n])
  namen.forEach((n, i) => { bot[n] = async (...a) => { const e = await alt[i](...a); await ruhe(bot); return e } })
  try {
    await bot.craft(rezept, 1, tisch)
  } finally {
    namen.forEach((n, i) => { bot[n] = alt[i] })
  }
}

async function herstellen (k, a, signal) {
  const { bot } = k
  const item = itemName(k, a.gegenstand)
  const anzahl = a.anzahl ?? 1
  await aufraeumen(k)
  pruefen(signal)
  if (Object.hasOwn(SCHMELZEN, item.name)) return schmelzen(k, item.name, anzahl, signal)
  let tisch = null
  let rezept = bot.recipesFor(item.id, null, 1, null)[0]
  if (!rezept) {
    tisch = werkbank(k)
    rezept = tisch && bot.recipesFor(item.id, null, 1, tisch)[0]
    if (!rezept) {
      const alle = bot.recipesAll(item.id, null, true)
      const brauchtTisch = alle.length && alle.every((r) => r.requiresTable)
      nein(brauchtTisch && !tisch ? 'keine_werkbank' : 'material_fehlt', fehlend(k, alle))
    }
    await laufe(k, new goals.GoalNear(tisch.position.x, tisch.position.y, tisch.position.z, 3), signal)
  }
  const da = () => bot.inventory.count?.(item.id, null) ?? 0
  const vorher = da()
  const mal = Math.ceil(anzahl / rezept.result.count)
  for (let i = 0; i < mal; i++) {
    for (let versuch = 1; ; versuch++) {
      pruefen(signal)
      const r = bot.recipesFor(item.id, null, 1, tisch)[0]
      if (!r) nein(`material_fehlt (nur ${i * rezept.result.count} von ${anzahl})`)
      const stand = da()
      let fehler
      try {
        await ruhigHerstellen(bot, r, tisch)
      } catch (e) {
        if (/windowOpen/.test(e.message) && tisch) { // geht nicht auf: eine Weile meiden
          (k.schlechteTische ??= new Map()).set(String(tisch.position), Date.now() + 300000)
          nein('werkbank_geht_nicht_auf')
        }
        fehler = e
      }
      await aufraeumen(k)
      if (!bot.inventory.count || da() > stand) break
      if (versuch === 3) { if (fehler) throw fehler; nein('server_lehnt_ab') }
    }
  }
  await warten(k.opt?.pruefpause ?? 1500, signal)
  pruefen(signal)
  if (bot.inventory.count && da() <= vorher) nein('server_lehnt_ab')
}

const RUESTUNG = [[/_helmet$/, 'head'], [/_chestplate$|^elytra$/, 'torso'], [/_leggings$/, 'legs'], [/_boots$/, 'feet'], [/^shield$/, 'off-hand']]
async function ausruesten (k, a) {
  const ort = RUESTUNG.find(([muster]) => muster.test(a.gegenstand))?.[1] ?? 'hand'
  const item = imInventar(k, a.gegenstand)
  // Nur was beim Ausrüsten etwas bewirkt, sonst gelingt es endlos ohne Nutzen.
  // Mit EXTRA=nutzen darf alles in die Hand: erst so wirken Knochenmehl, Samen oder Schere auf Blöcke und Wesen.
  if (ort === 'hand' && !k.opt?.extra?.has('nutzen') && !/_(sword|pickaxe|axe|shovel|hoe)$|^(bow|crossbow|trident|shears|flint_and_steel|fishing_rod|bucket|water_bucket|torch)$/.test(item.name)) nein('nicht_ausruestbar')
  if (ort === 'hand' && k.bot.heldItem?.name === item.name) nein('schon_in_der_hand')
  await k.bot.equip(item, ort)
}

const WAFFEN = ['netherite_sword', 'diamond_sword', 'iron_sword', 'stone_sword', 'netherite_axe', 'diamond_axe', 'iron_axe', 'golden_sword', 'wooden_sword', 'stone_axe', 'wooden_axe']

async function angreifen (k, a, signal) {
  const { bot } = k
  // Wer darum bat, nicht angegriffen zu werden, den nimmt er auch unterwegs nicht zum Ziel. '*' = niemanden.
  const nicht = Array.isArray(a.nicht) ? a.nicht : []
  const verschont = (e) => e.type === 'player' && (nicht.includes('*') || nicht.includes(e.username))
  let ziel = a.id !== undefined ? bot.entities[a.id] : bot.nearestEntity((e) => e.name === a.wesen && !verschont(e))
  if (!ziel || ziel === bot.entity || verschont(ziel)) nein('ziel_nicht_da')
  if (KEIN_ZIEL.test(ziel.name ?? '')) nein('kein_gegner')
  if (ziel.type === 'player' && !k.opt.spielerAngreifen) nein('spieler_sind_tabu')
  const waffe = WAFFEN.map((n) => bot.inventory.items().find((i) => i.name === n)).find(Boolean)
  if (waffe) await bot.equip(waffe, 'hand')
  let tot = false
  const beiTod = (e) => { if (e.id === ziel.id) tot = true }
  bot.on('entityDead', beiTod)
  try {
    bot.pathfinder.setGoal(new goals.GoalFollow(ziel, 1), true)
    let ohneTreffer = 0
    while (!tot) {
      pruefen(signal)
      if (bot.entities[ziel.id] !== ziel) {
        // Aus den Augen verloren: nimm das nächste derselben Art, falls nah.
        const naechstes = bot.nearestEntity?.((e) => e.name === a.wesen && e !== ziel && !verschont(e) && e.position.distanceTo(bot.entity.position) < 16)
        if (!naechstes) break
        ziel = naechstes
        bot.pathfinder.setGoal(new goals.GoalFollow(ziel, 1), true)
        continue
      }
      // Reichweite wie im Spiel: vom Auge zum nächsten Punkt des Ziels.
      const auge = bot.entity.position.offset(0, 1.62, 0)
      const nah = ziel.position.offset(0, Math.max(0, Math.min(auge.y - ziel.position.y, ziel.height ?? 1)), 0)
      const imNassen = !!bot.blockAt && imWasser(bot)
      if (imNassen) bot.setControlState('jump', true)
      if (auge.distanceTo(nah) <= 3.2) {
        if (auge.distanceTo(nah) <= 2.5) bot.pathfinder.setGoal(null) // nah genug: nicht hineinlaufen
        await bot.lookAt(ziel.position.offset(0, (ziel.height ?? 1) * 0.8, 0), true)
        pruefen(signal)
        if (bot.entities[ziel.id] === ziel) bot.attack(ziel)
        ohneTreffer = 0
        if (ziel.name === 'creeper') { // zurück, sonst zündet er
          bot.pathfinder.setGoal(null)
          bot.setControlState('back', true)
          await warten(650, signal)
          bot.setControlState('back', false)
          bot.pathfinder.setGoal(new goals.GoalFollow(ziel, 1), true)
          continue
        }
      } else if (++ohneTreffer > 30) nein('nicht_erreichbar')
      else if (ohneTreffer === 1) bot.pathfinder.setGoal(new goals.GoalFollow(ziel, 1), true) // wieder nach: er ist außer Reichweite
      else if (!bot.pathfinder.isMoving?.() && auge.distanceTo(nah) < 8) {
        // Kein Weg, aber nah: geradewegs darauf zu.
        await bot.lookAt(ziel.position.offset(0, 1, 0), true)
        pruefen(signal)
        bot.setControlState('forward', true)
        bot.setControlState('jump', true)
        await warten(650, signal)
        bot.setControlState('forward', false)
        bot.setControlState('jump', false)
        continue
      }
      await warten(650, signal)
    }
  } finally {
    bot.removeListener('entityDead', beiTod)
    bot.pathfinder.setGoal(null)
    bot.clearControlStates?.()
  }
  if (!tot) nein('ziel_verloren')
  k.ereignis('besiegt', { art: ziel.name })
  // Beute holen (Fleisch!): kurz warten, dann dorthin, wo das Ziel fiel.
  const ort = ziel.position.clone()
  await warten(500, signal)
  try { await laufe(k, new goals.GoalNear(ort.x, ort.y, ort.z, 0), signal) } catch (e) { pruefen(signal) }
  return ziel.name
}

const FEINDE = new Set(['zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'witch', 'pillager', 'vindicator', 'iron_golem', 'drowned', 'husk', 'stray', 'blaze', 'ravager', 'phantom', 'slime',
  'cave_spider', 'zombie_villager', 'silverfish', 'guardian', 'elder_guardian', 'warden', 'ghast', 'magma_cube', 'hoglin', 'zoglin', 'piglin_brute', 'wither_skeleton', 'evoker', 'vex', 'breeze', 'bogged'])

// Wer ihn in den letzten 10 Sekunden verletzt hat, falls noch da.
function angreifer (k) {
  return k.angreifer && Date.now() - k.angreifer.t < 10000 ? k.bot.entities?.[k.angreifer.id] : undefined
}

async function anLand (k, ziel, signal) {
  if (!ziel) return
  const { bot } = k
  await bot.lookAt(ziel.offset(0.5, 1, 0.5), true)
  try {
    for (const t of ['forward', 'jump', 'sprint']) bot.setControlState(t, true)
    for (let i = 0; i < 30 && (imWasser(bot) || bot.entity.position.distanceTo(ziel) > 2); i++) {
      await warten(200, signal)
      pruefen(signal)
      await bot.lookAt(ziel.offset(0.5, 1, 0.5), true)
    }
  } finally {
    bot.clearControlStates()
  }
}

async function fliehen (k, a, signal) {
  const { bot } = k
  const ich = bot.entity.position
  const gegner = a.id !== undefined
    ? bot.entities[a.id]
    : angreifer(k) || bot.nearestEntity((e) => FEINDE.has(e.name) && e.position.distanceTo(ich) < 24)
  if (!gegner) nein('kein_gegner')
  const weg = ich.minus(gegner.position); weg.y = 0
  const r = weg.norm() > 0.1 ? weg.normalize() : new Vec3(1, 0, 0)
  const vorher = ich.distanceTo(gegner.position)
  const fort = () => bot.entity.position.distanceTo(gegner.position) - vorher
  // Im Wasser hilft die Wegsuche kaum: erst an Land schwimmen, möglichst nicht am Gegner vorbei.
  if (bot.blockAt && imWasser(bot)) await anLand(k, ufer(bot, 24, (p) => p.distanceTo(gegner.position) > vorher), signal)
  // Geradeaus weg geht nicht immer (Wand, See): dann schräg und zur Seite versuchen.
  for (const [w, abstand] of [a.abstand ?? 24, 10].flatMap((d) => [0, 1, -1, 2, -2].map((w) => [w, d]))) {
    const c = Math.cos(w * Math.PI / 3); const s = Math.sin(w * Math.PI / 3)
    const z = bot.entity.position.offset((r.x * c - r.z * s) * abstand, 0, (r.x * s + r.z * c) * abstand)
    try {
      return await laufe(k, new goals.GoalNearXZ(z.x, z.z, 3), signal)
    } catch (e) {
      pruefen(signal)
      if (e.message !== 'kein_weg') throw e
      if (fort() >= 6) return
    }
  }
  nein('kein_weg')
}

const RICHTUNGEN = { nord: [0, -1], ost: [1, 0], sued: [0, 1], west: [-1, 0] }

async function erkunden (k, a, signal) {
  const namen = Object.keys(RICHTUNGEN)
  const richtung = a.richtung ?? namen[k.erkundet++ % 4]
  const d = RICHTUNGEN[richtung] || nein('unbekannte_richtung: ' + richtung)
  const weite = a.weite ?? 32
  const p = k.bot.entity.position.clone(); const beginn = Date.now()
  let grund
  try { await laufe(k, new goals.GoalNearXZ(p.x + d[0] * weite, p.z + d[1] * weite, 3), signal) } catch (e) { pruefen(signal); grund = e.message }
  // goto endet manchmal ohne Fehler am selben Fleck.
  if (!grund && k.bot.entity.position.distanceTo(p) < 4) grund = 'nicht_angekommen'
  if (!grund) return richtung
  // Nur eine Stufe höher ist noch kein Erkunden: Sonst lohnt es sich scheinbar, und er pendelt unten.
  const y = k.bot.entity.position.y
  const hinauf = await sonstHinaus(k, beginn, signal)
  return hinauf && k.bot.entity.position.y - y >= 2 ? hinauf : nein(grund)
}

// Für das Gehirn: was er wo hineinlegte oder herausnahm (nur mit BESITZ=ja)
const meldeKiste = (k, art, p, dinge) => { if (k.opt?.personen && k.opt.besitz) k.ereignis(art, { ort: [p.x, p.y, p.z], dinge }) }

// Unter einem festen Block geht eine Kiste nicht auf, auch nicht die Doppelkiste daneben. Fässer schon.
function verbaut (bot, p) {
  const b = bot.blockAt(p)
  if (!b || !/chest$/.test(b.name)) return false
  const zu = (q) => { const d = bot.blockAt(q.offset(0, 1, 0)); return d?.boundingBox === 'block' && !d.transparent }
  if (zu(p)) return true
  const art = b.getProperties?.().type
  return Boolean(art && art !== 'single') && WAAGRECHT.some((d) => bot.blockAt(p.plus(d))?.name === b.name && zu(p.plus(d)))
}

// Geht das Fenster nicht bald auf, gar nicht: mineflayer wartet sonst 20 s, dreimal das ist das ganze Zeitlimit.
async function oeffne (k, block) {
  const auf = k.bot.openContainer(block)
  let uhr
  try {
    return await Promise.race([auf, new Promise((resolve, reject) => {
      uhr = setTimeout(() => {
        auf.then((w) => w.close()).catch(() => {}) // kommt es doch noch, wieder zu
        reject(new Error('windowOpen kam nicht'))
      }, k.opt?.oeffnenMs ?? 4000)
    })])
  } finally {
    clearTimeout(uhr)
  }
}

async function truheOeffnenUndLeeren (k, block, signal) {
  const { bot } = k
  const p = block.position
  await laufe(k, new goals.GoalLookAtBlock(p, bot.world, { reach: 4 }), signal)
  const truhe = await oeffne(k, bot.blockAt(p))
  let genommen = 0
  let voll = false
  let gesehen = false
  const dinge = {}
  try {
    for (const i of truhe.containerItems()) {
      pruefen(signal)
      dinge[i.name] = (dinge[i.name] || 0) + i.count // auch was nicht mehr passte: Es war noch da
      try { await truhe.withdraw(i.type, null, i.count); genommen += i.count } catch (e) { voll = true }
    }
    gesehen = true
    HAENDE.merkeInhalt(k, { containerItems: () => Object.keys(dinge).map((name) => ({ name })) })
  } finally {
    truhe.close()
    if (gesehen) meldeKiste(k, 'entnommen', p, dinge)
  }
  return { genommen, voll }
}

const TRUHEN = ['chest', 'trapped_chest', 'barrel']

// Die nächste Truhe, die sich erreichen und öffnen lässt. Eine, bei der das scheitert, wird 5 Minuten gemieden.
async function anEinerTruhe (k, signal, tun, lassen = () => false) {
  const { bot } = k
  const ids = TRUHEN.map((n) => bot.registry.blocksByName[n]?.id).filter((i) => i !== undefined)
  const schlecht = (p) => k.schlechteTruhen?.get(String(p)) > Date.now()
  const da = bot.findBlocks({ matching: ids, maxDistance: 32, count: 8 }).filter((p) => !lassen(p) && !schlecht(p) && !verbaut(bot, p)).slice(0, 3)
  if (!da.length) nein('keine_truhe')
  let grund
  for (const p of da) {
    try {
      return await tun(bot.blockAt(p))
    } catch (e) {
      // Erst merken, dann prüfen: Auch nach Abbruch soll er diese Kiste meiden.
      const zu = /windowOpen/.test(e.message)
      if (zu) (k.schlechteTruhen ??= new Map()).set(String(p), Date.now() + 300000)
      pruefen(signal)
      if (!zu && !/^kein_weg|^weg_fehler/.test(e.message)) throw e
      grund = e.message
      ;(k.schlechteTruhen ??= new Map()).set(String(p), Date.now() + 300000)
    }
  }
  nein(grund)
}

async function truheLeeren (k, a, signal) {
  const { genommen, voll } = await anEinerTruhe(k, signal, (block) => truheOeffnenUndLeeren(k, block, signal), verboten(a))
  if (voll) nein(`inventar_voll (genommen: ${genommen})`)
  if (!genommen) nein('truhe_leer')
  return `genommen: ${genommen}`
}

// Alles von einer Sorte in eine Truhe legen.
async function truheFuellen (k, { gegenstand }, signal) {
  const sorte = imInventar(k, gegenstand).type
  return anEinerTruhe(k, signal, async (block) => {
    const { bot } = k
    await laufe(k, new goals.GoalLookAtBlock(block.position, bot.world, { reach: 4 }), signal)
    const truhe = await oeffne(k, bot.blockAt(block.position))
    let gelegt = 0
    try {
      for (const i of bot.inventory.items().filter((i) => i.type === sorte)) {
        pruefen(signal)
        try { await truhe.deposit(i.type, null, i.count); gelegt += i.count } catch (e) { break }
      }
    } finally {
      truhe.close()
      if (gelegt) meldeKiste(k, 'eingelegt', block.position, { [gegenstand]: gelegt })
    }
    if (!gelegt) nein('truhe_voll')
    return `gelegt: ${gelegt}`
  })
}

async function schlafen (k, a, signal) {
  const { bot } = k
  const betten = Object.keys(bot.registry.blocksByName).filter((n) => n.endsWith('_bed'))
  const bett = blockNahe(k, betten) || nein('kein_bett')
  await laufe(k, new goals.GoalNear(bett.position.x, bett.position.y, bett.position.z, 2), signal)
  try { await bot.sleep(bett) } catch (e) { nein('schlafen_geht_nicht: ' + e.message) }
  while (bot.isSleeping) { await warten(500, signal); pruefen(signal) }
}

// Unterwegs nimmt die Wegsuche manchmal ein Werkzeug: Beim Griff soll wieder das Gewählte in der Hand sein.
async function wiederInDieHand (bot, name) {
  if (!name || bot.heldItem?.name === name) return
  const item = bot.inventory.items().find((i) => i.name === name)
  if (item) await bot.equip(item, 'hand')
}

async function benutzen (k, a, signal) {
  const { bot } = k
  const block = blockNahe(k, [a.block]) || nein('kein_block')
  const hand = bot.heldItem?.name
  await laufe(k, new goals.GoalLookAtBlock(block.position, bot.world, { reach: 4 }), signal)
  await wiederInDieHand(bot, hand)
  // ok nur, wenn sich etwas tut: sonst "benutzt" er Stein oder Erz tausendfach und hält es für Erfolg.
  const stand = () => JSON.stringify([
    bot.blockAt(block.position)?.stateId, bot.blockAt(block.position.offset(0, 1, 0))?.stateId,
    bot.inventory?.items().map((i) => [i.name, i.count, i.durabilityUsed]), !!bot.isSleeping
  ])
  const vorher = stand()
  let fenster = false
  const auf = (w) => { fenster = true; bot.closeWindow?.(w) }
  bot.on?.('windowOpen', auf)
  try {
    await bot.activateBlock(bot.blockAt(block.position))
    for (let i = 0; i < 8 && !fenster && stand() === vorher; i++) await warten(100, signal)
  } finally {
    bot.removeListener?.('windowOpen', auf)
  }
  pruefen(signal)
  if (!fenster && stand() === vorher) nein('keine_wirkung')
}

// Dorf = ein Dorfbewohner, eine Glocke oder mindestens zwei Betten in Sicht.
function dorfInSicht (k) {
  const { bot } = k
  const bewohner = bot.nearestEntity((e) => e.name === 'villager')
  if (bewohner) return bewohner.position.floored()
  const glocke = blockNahe(k, ['bell'], 64)
  if (glocke) return glocke.position
  const betten = Object.keys(bot.registry.blocksByName).filter((n) => n.endsWith('_bed')).map((n) => bot.registry.blocksByName[n].id)
  const gefunden = bot.findBlocks({ matching: betten, maxDistance: 64, count: 4 })
  return gefunden.length >= 4 ? gefunden[0] : null // ein Bett besteht aus zwei Blöcken
}

// Lange Aufgaben enden nach spätestens HAEPPCHEN ms; der nächste Aufruf macht weiter.
const HAEPPCHEN = 40000

async function dorfSuchen (k, a, signal) {
  const { bot } = k
  const ende = Date.now() + (k.opt?.haeppchen ?? HAEPPCHEN)
  const d = Object.values(RICHTUNGEN)
  const hier = bot.entity.position
  // Quadratische Spirale: 1,1,2,2,3,3 ... Schritte. Der Stand bleibt in k.spirale.
  // Neue Suche nur nach längerer Pause. (Nach Abstand zu prüfen setzte den Zähler bei "kein Weg" ständig zurück.)
  let s = k.spirale
  if (!s || Date.now() - s.zuletzt > 90000) s = k.spirale = { sx: hier.x, sz: hier.z, x: hier.x, z: hier.z, i: 0, j: 0, haeppchen: 0 }
  s.zuletzt = Date.now()
  for (;;) {
    pruefen(signal)
    let dorf = dorfInSicht(k)
    if (!dorf) {
      s.zuletzt = Date.now()
      // Nach drei Häppchen ist Schluss, sonst läuft Kortex minutenlang nur herum.
      if (Date.now() >= ende) {
        if (++s.haeppchen >= 3) { k.spirale = null; nein('kein_dorf_gefunden') }
        nein('noch_nichts_gefunden')
      }
      const x = s.x + d[s.i % 4][0] * 48
      const z = s.z + d[s.i % 4][1] * 48
      if (Math.hypot(x - s.sx, z - s.sz) > 1000) { k.spirale = null; nein('kein_dorf_gefunden') }
      const stopp = setTimeout(() => bot.pathfinder.setGoal?.(null), Math.max(1000, ende - Date.now() + 5000))
      try { await laufe(k, new goals.GoalNearXZ(x, z, 6), signal) } catch (e) { pruefen(signal) } finally { clearTimeout(stopp) }
      s.x = x; s.z = z
      if (++s.j > Math.floor(s.i / 2)) { s.i++; s.j = 0 }
      dorf = dorfInSicht(k)
    }
    if (dorf) {
      k.dorf = dorf
      k.spirale = null
      k.ereignis('dorf_gefunden', { pos: [dorf.x, dorf.y, dorf.z] })
      return `dorf bei ${dorf.x} ${dorf.y} ${dorf.z}`
    }
  }
}

async function zumDorf (k, signal) {
  const dorf = k.dorf || dorfInSicht(k) || nein('kein_dorf_bekannt')
  k.dorf = dorf
  if (k.bot.entity.position.distanceTo(dorf) > 32) await laufe(k, new goals.GoalNear(dorf.x, dorf.y, dorf.z, 8), signal)
  return dorf
}

async function dorfPluendern (k, a, signal) {
  const { bot } = k
  await zumDorf(k, signal)
  const ids = ['chest', 'barrel'].map((n) => bot.registry.blocksByName[n].id)
  k.geleert ??= new Set()
  const ende = Date.now() + (k.opt?.haeppchen ?? HAEPPCHEN)
  const truhen = bot.findBlocks({ matching: ids, maxDistance: 64, count: 32 }).filter((p) => !k.geleert.has(String(p)) && !verbaut(bot, p))
  if (!truhen.length) nein('keine_truhe')
  let genommen = 0; let offen = 0
  for (const p of truhen) {
    pruefen(signal)
    if (Date.now() >= ende) nein(`noch_nicht_fertig (genommen: ${genommen})`)
    try {
      const r = await truheOeffnenUndLeeren(k, bot.blockAt(p), signal)
      genommen += r.genommen; offen++
      if (r.voll) nein(`inventar_voll (genommen: ${genommen})`)
      k.geleert.add(String(p))
    } catch (e) {
      if (e instanceof Fehlschlag && !/kein_weg|weg_fehler/.test(e.message)) throw e
      pruefen(signal)
    }
  }
  if (!offen) nein('keine_truhe_erreichbar')
  return `truhen: ${offen}, genommen: ${genommen}`
}

async function dorfAngreifen (k, a, signal) {
  const { bot } = k
  await zumDorf(k, signal)
  const max = a.max ?? 3
  const versucht = new Set()
  const ende = Date.now() + (k.opt?.haeppchen ?? HAEPPCHEN)
  let besiegt = 0
  while (besiegt < max && Date.now() < ende) {
    pruefen(signal)
    const opfer = bot.nearestEntity((e) => e.name === 'villager' && !versucht.has(e.id))
    if (!opfer) break
    versucht.add(opfer.id)
    try { await angreifen(k, { id: opfer.id }, signal); besiegt++ } catch (e) { pruefen(signal) }
  }
  if (!besiegt) nein('niemand_erreicht')
  return `besiegt: ${besiegt}`
}

// Was fehlt für die Rezeptvariante, der am wenigsten fehlt? {name: anzahl}
function fehlend (k, rezepte) {
  const summe = (f) => Object.values(f).reduce((s, n) => s + n, 0)
  return rezepte.map((r) => mangel(k, r)).sort((x, y) => summe(x) - summe(y))[0]
}

function mangel (k, rezept) {
  const fehlt = {}
  for (const d of rezept.delta) {
    if (d.count >= 0) continue
    const n = -d.count - k.bot.inventory.count(d.id, null)
    if (n > 0) fehlt[k.bot.registry.items[d.id].name] = n
  }
  return fehlt
}

// Was das Gehirn herstellen darf (höchstens 80 Namen).
const HERSTELLBAR = ['oak_planks', 'spruce_planks', 'birch_planks', 'jungle_planks', 'acacia_planks', 'dark_oak_planks', 'stick', 'crafting_table', 'furnace', 'chest', 'torch', 'ladder', 'oak_door', 'white_bed', 'bread', 'bucket', 'shield', 'bow', 'arrow', 'flint_and_steel',
  ...['wooden', 'stone', 'iron', 'diamond'].flatMap((m) => ['pickaxe', 'axe', 'shovel', 'sword'].map((w) => `${m}_${w}`)),
  ...['iron', 'diamond'].flatMap((m) => ['helmet', 'chestplate', 'leggings', 'boots'].map((w) => `${m}_${w}`)),
  ...Object.keys(SCHMELZEN)]

const block = { name: 'block', art: 'block' }
const gegenstand = { name: 'gegenstand', art: 'gegenstand' }

// [Funktion, Argumente (höchstens eines, Schnittstelle v0.2), Zeitlimit in Sekunden]
const FAEHIGKEITEN = {
  gehe_zu: [gehenZu, [{ name: 'ort', art: 'ort' }], 60],
  abbauen: [abbauen, [block], 60],
  graben: [graben, [], 60],
  hinaus: [hinaus, [], 60],
  platzieren: [platzieren, [gegenstand], 30],
  wegwerfen: [wegwerfen, [gegenstand], 15],
  essen: [essen, [gegenstand], 10],
  herstellen: [herstellen, [{ ...gegenstand, werte: HERSTELLBAR }], 60],
  ausruesten: [ausruesten, [gegenstand], 10],
  angreifen: [angreifen, [{ name: 'wesen', art: 'wesen' }], 60],
  fliehen: [fliehen, [], 30],
  erkunden: [erkunden, [], 60],
  truhe_leeren: [truheLeeren, [], 60],
  truhe_fuellen: [truheFuellen, [gegenstand], 60],
  schlafen: [schlafen, [], 60],
  benutzen: [benutzen, [{ ...block, haelt: true }], 30], // haelt: Was dabei geschieht, kann daran liegen, was er in der Hand hat (ich.hand)
  dorf_suchen: [dorfSuchen, [], 60],
  dorf_pluendern: [dorfPluendern, [], 60],
  dorf_angreifen: [dorfAngreifen, [], 60]
}

// Zusätzliche Griffe (haende.js), alle aus, bis ein Schalter sie freigibt.
const HAENDE = require('./haende')({ nein, pruefen, warten, laufe, imInventar, anEinerTruhe, oeffne, meldeKiste, wiederInDieHand, mitte, grabeWeg })
Object.assign(FAEHIGKEITEN, HAENDE.FAEHIGKEITEN)

// Eine Leiter hängt an einer Wand: neben Füßen oder Kopf eine suchen.
async function setzeLeiter (k, item, signal) {
  const { bot } = k
  const fuss = bot.entity.position.offset(0, 0.2, 0).floored()
  for (const y of [0, 1]) {
    for (const d of WAAGRECHT) {
      const platz = fuss.offset(0, y, 0)
      const wand = bot.blockAt(platz.plus(d))
      if (bot.blockAt(platz)?.name !== 'air' || wand?.boundingBox !== 'block') continue
      await bot.equip(item, 'hand')
      pruefen(signal)
      try { await bot.placeBlock(wand, d.scaled(-1)) } catch (e) { nein('platzieren_fehlgeschlagen') }
      return
    }
  }
  nein('keine_wand')
}

module.exports = { HAENDE, FAEHIGKEITEN, Fehlschlag, FEINDE, KEIN_ZIEL, laufe, nein, liegtFrei, freierStein, gesperrtBei, STEIN, werkbank, kannGraben, kannHinaus, SCHMELZEN, BRENNSTOFF, schmelzplan, entbehrlich }
