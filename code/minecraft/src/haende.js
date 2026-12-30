'use strict'
// Grundgriffe wie mit Maus und Tastatur. Jeder einzeln zuschaltbar (EXTRA=..., siehe start.js), ohne Hinweis, wozu er gut ist.
const { goals } = require('mineflayer-pathfinder')
const { Vec3 } = require('vec3')

// Schalter -> Fähigkeiten, die er freigibt
const SCHALTER = {
  wegwerfen: ['wegwerfen'],
  truhe_einzeln: ['truhe_nehmen', 'truhe_legen'],
  nutzen: ['nutzen', 'nutzen_auf', 'absteigen'],
  handeln: ['handeln'],
  verschanzen: ['verschanzen', 'warten'],
  leiter: [], // Leitern an die Wand setzen, Ranken klettern
  tueren: [] // Türen, Falltüren, Zauntore, Hebel, Knöpfe sehen (benutzen kann sie dann)
}
const NUTZBAR = /^(bow|crossbow|trident|shield|bucket|water_bucket|lava_bucket|milk_bucket|fishing_rod|snowball|egg|ender_pearl|experience_bottle|splash_potion|lingering_potion|potion|bone_meal|flint_and_steel)$|_boat$/
const WURF = /^(bow|trident|snowball|egg|ender_pearl|splash_potion|lingering_potion|experience_bottle)$/
const SCHALTBAR = /_door$|_trapdoor$|_fence_gate$|^lever$|_button$/

module.exports = function haende (hilf) {
  const { nein, pruefen, warten, laufe, imInventar, anEinerTruhe, oeffne, meldeKiste, wiederInDieHand, mitte, grabeWeg } = hilf

  function merkeInhalt (k, fenster) {
    k.kistenInhalt ??= new Set()
    for (const i of fenster.containerItems()) k.kistenInhalt.add(i.name)
  }

  async function anKiste (k, signal, tun) {
    return anEinerTruhe(k, signal, async (block) => {
      const { bot } = k
      await laufe(k, new goals.GoalLookAtBlock(block.position, bot.world, { reach: 4 }), signal)
      const truhe = await oeffne(k, bot.blockAt(block.position))
      try {
        merkeInhalt(k, truhe)
        return await tun(truhe, block.position)
      } finally { truhe.close() }
    })
  }

  // Genau ein Stück.
  async function truheNehmen (k, { gegenstand }, signal) {
    return anKiste(k, signal, async (truhe, p) => {
      const i = truhe.containerItems().find((i) => i.name === gegenstand) || nein('nicht_in_der_truhe')
      pruefen(signal)
      try { await truhe.withdraw(i.type, null, 1) } catch (e) { nein('inventar_voll') }
      meldeKiste(k, 'entnommen', p, { [gegenstand]: 1 })
      return `genommen: 1 ${gegenstand}`
    })
  }

  async function truheLegen (k, { gegenstand }, signal) {
    const sorte = imInventar(k, gegenstand).type
    return anKiste(k, signal, async (truhe, p) => {
      pruefen(signal)
      try { await truhe.deposit(sorte, null, 1) } catch (e) { nein('truhe_voll') }
      k.kistenInhalt.add(gegenstand)
      meldeKiste(k, 'eingelegt', p, { [gegenstand]: 1 })
      return `gelegt: 1 ${gegenstand}`
    })
  }

  // Was sich beim Benutzen ändern kann.
  const stand = (bot) => JSON.stringify([bot.inventory.items().map((i) => [i.name, i.count, i.durabilityUsed]), bot.heldItem?.name, !!bot.vehicle])

  async function inDieHand (k, name) {
    const item = imInventar(k, name)
    if (k.bot.heldItem?.name !== name) await k.bot.equip(item, 'hand')
  }

  // Rechtsklick, kurz halten, loslassen: in Blickrichtung.
  async function druecken (k, signal) {
    const { bot } = k
    bot.activateItem()
    try { await warten(1200, signal) } finally { bot.deactivateItem() }
    await warten(300, signal)
  }

  async function nutzen (k, { gegenstand }, signal) {
    await inDieHand(k, gegenstand)
    pruefen(signal)
    const vorher = stand(k.bot)
    await druecken(k, signal)
    // Angel und Schild verändern nichts Sichtbares, sie gelten als getan.
    if (stand(k.bot) === vorher && !/^(shield|fishing_rod)$/.test(gegenstand)) nein('keine_wirkung')
  }

  // Rechtsklick auf ein Wesen mit dem, was er gerade hält; Wurfdinge werden darauf gezielt.
  async function nutzenAuf (k, { wesen }, signal) {
    const { bot } = k
    const e = bot.nearestEntity((e) => e !== bot.entity && (e.name === wesen || (wesen === 'player' && e.type === 'player'))) || nein('ziel_nicht_da')
    const held = bot.heldItem?.name ?? ''
    if (WURF.test(held)) {
      if (e.position.distanceTo(bot.entity.position) > 30) nein('zu_weit')
      await bot.lookAt(e.position.offset(0, (e.height ?? 1) * 0.7, 0), true)
      pruefen(signal)
      const vorher = stand(bot)
      await druecken(k, signal)
      if (stand(bot) === vorher) nein('keine_wirkung')
      return
    }
    await laufe(k, new goals.GoalFollow(e, 2), signal)
    await wiederInDieHand(bot, held)
    await bot.lookAt(e.position.offset(0, (e.height ?? 1) * 0.7, 0), true)
    if (/^(villager|wandering_trader)$/.test(e.name)) {
      const laden = await bot.openVillager(e)
      try {
        k.handel ??= new Set()
        for (const t of laden.trades ?? []) if (!t.tradeDisabled) k.handel.add(t.outputItem.name)
        return `bietet: ${(laden.trades ?? []).length}`
      } finally { laden.close() }
    }
    const vorher = stand(bot)
    await bot.activateEntity(e)
    await warten(600, signal)
    if (stand(bot) === vorher) nein('keine_wirkung')
  }

  async function absteigen (k) {
    if (!k.bot.vehicle) nein('nicht_aufgesessen')
    k.bot.dismount()
  }

  async function handeln (k, { gegenstand }, signal) {
    const { bot } = k
    const e = bot.nearestEntity((e) => /^(villager|wandering_trader)$/.test(e.name)) || nein('kein_haendler')
    await laufe(k, new goals.GoalFollow(e, 2), signal)
    const laden = await bot.openVillager(e)
    try {
      const nr = (laden.trades ?? []).findIndex((t) => !t.tradeDisabled && t.outputItem.name === gegenstand)
      if (nr < 0) nein('nicht_im_angebot')
      pruefen(signal)
      try { await bot.trade(laden, nr, 1) } catch (e) { nein('zu_teuer') }
      return `gehandelt: ${gegenstand}`
    } finally { laden.close() }
  }

  // Verschanzen: sich ringsum zubauen (zwei hoch und ein Dach). Gesagt wird nur, wann es geht, nicht wozu.
  const SEITEN = [new Vec3(1, 0, 0), new Vec3(-1, 0, 0), new Vec3(0, 0, 1), new Vec3(0, 0, -1)]
  const STOFF = /^(dirt|coarse_dirt|cobblestone|cobbled_deepslate|stone|deepslate|andesite|diorite|granite|tuff|netherrack|[a-z_]+_planks|[a-z_]+_log)$/
  const fest = (bot, p) => bot.blockAt(p)?.boundingBox === 'block'
  const fussVon = (bot) => bot.entity.position.offset(0, 0.2, 0).floored()
  const zellen = (fuss) => [0, 1].flatMap((y) => SEITEN.map((d) => fuss.plus(d).offset(0, y, 0)))

  function offen (bot, fuss) { // was zum Dichtsein noch fehlt, in Baureihenfolge
    const liste = zellen(fuss).filter((p) => !fest(bot, p))
    const dach = fuss.offset(0, 2, 0)
    if (!fest(bot, dach)) {
      if (!SEITEN.some((d) => fest(bot, dach.plus(d)))) liste.push(dach.plus(SEITEN[0]))
      liste.push(dach)
    }
    return liste
  }
  const stoffZahl = (bot) => bot.inventory.items().reduce((n, i) => n + (STOFF.test(i.name) ? i.count : 0), 0)

  function kannVerschanzen (k) {
    const { bot } = k
    if (!bot.blockAt || !bot.entity) return false
    const fuss = fussVon(bot)
    const fehlt = offen(bot, fuss)
    return fehlt.length > 0 && fest(bot, fuss.offset(0, -1, 0)) && !/water|lava/.test(bot.blockAt(fuss)?.name ?? '') && stoffZahl(bot) >= fehlt.length
  }

  // Steckt er noch in seinem eigenen dichten Unterschlupf?
  function drinnen (k) {
    if (!k.hort) return false
    const fuss = fussVon(k.bot)
    if (!fuss.equals(k.hort) || offen(k.bot, fuss).length) k.hort = null
    return !!k.hort
  }

  async function verschanzen (k, a, signal) {
    const { bot } = k
    if (!kannVerschanzen(k)) nein(stoffZahl(bot) ? 'geht_hier_nicht' : 'kein_baustoff')
    const fuss = fussVon(bot)
    await mitte(k, fuss, signal)
    for (const p of offen(bot, fuss)) {
      pruefen(signal)
      const stoff = bot.inventory.items().find((i) => STOFF.test(i.name)) || nein('kein_baustoff')
      const an = [new Vec3(0, -1, 0), ...SEITEN, new Vec3(0, 1, 0)].find((d) => fest(bot, p.plus(d))) || nein('kein_halt')
      await bot.equip(stoff, 'hand')
      try { await bot.placeBlock(bot.blockAt(p.plus(an)), an.scaled(-1)) } catch (e) { pruefen(signal); if (!fest(bot, p)) nein('platzieren_fehlgeschlagen') }
    }
    if (offen(bot, fuss).length) nein('nicht_dicht')
    k.hort = fuss
  }

  // Wer etwas tut, das hinausführt, macht sich erst eine Seite auf (wie in der Übungswelt).
  async function oeffneUnterschlupf (k, signal) {
    if (!drinnen(k)) return
    const fuss = k.hort
    k.hort = null
    for (const d of SEITEN) {
      const unten = fuss.plus(d)
      if (/water|lava/.test(k.bot.blockAt(unten.plus(d))?.name ?? '')) continue
      if (await grabeWeg(k, unten.offset(0, 1, 0), signal) || await grabeWeg(k, unten, signal)) continue
      return
    }
  }
  // Nichts tun, so lang wie in der Übungswelt (400 Ticks).
  async function abwarten (k, a, signal) { await warten(k.opt?.warteMs ?? 20000, signal) }

  const DRINNEN = /^(warten|essen|herstellen|schlafen|ausruesten|verschanzen|wegwerfen)$/

  const gegenstand = { name: 'gegenstand', art: 'gegenstand' }
  const wesen = { name: 'wesen', art: 'wesen' }
  return {
    SCHALTER,
    SCHALTBAR,
    NUTZBAR,
    merkeInhalt,
    kannVerschanzen,
    drinnen,
    oeffneUnterschlupf,
    DRINNEN,
    FAEHIGKEITEN: {
      truhe_nehmen: [truheNehmen, [gegenstand], 30],
      truhe_legen: [truheLegen, [gegenstand], 30],
      nutzen: [nutzen, [gegenstand], 10],
      nutzen_auf: [nutzenAuf, [{ ...wesen, haelt: true }], 30], // haelt: siehe benutzen
      absteigen: [absteigen, [], 5],
      handeln: [handeln, [gegenstand], 30],
      verschanzen: [verschanzen, [], 30],
      warten: [abwarten, [], 30]
    }
  }
}
