'use strict'
// Spielnamen und die Kurzschrift des Kerns in einfache deutsche Worte übersetzen. Unbekanntes bleibt lesbar stehen.
const DINGE = {
  jungle_log: 'Dschungelstamm', oak_log: 'Eichenstamm', dark_oak_log: 'Schwarzeichenstamm', birch_log: 'Birkenstamm', spruce_log: 'Fichtenstamm', acacia_log: 'Akazienstamm',
  jungle_planks: 'Dschungelbretter', oak_planks: 'Eichenbretter', birch_planks: 'Birkenbretter', spruce_planks: 'Fichtenbretter',
  stick: 'Stöcke', crafting_table: 'Werkbank', chest: 'Truhe', furnace: 'Ofen', ladder: 'Leiter', oak_door: 'Eichentür', torch: 'Fackel',
  oak_sapling: 'Eichensetzling', jungle_sapling: 'Dschungelsetzling', wheat_seeds: 'Weizensamen', cocoa_beans: 'Kakaobohnen', poppy: 'Mohn',
  wooden_sword: 'Holzschwert', wooden_axe: 'Holzaxt', wooden_shovel: 'Holzschaufel', wooden_pickaxe: 'Holzspitzhacke', wooden_hoe: 'Holzhacke',
  stone_sword: 'Steinschwert', stone_axe: 'Steinaxt', stone_shovel: 'Steinschaufel', stone_pickaxe: 'Steinspitzhacke',
  iron_sword: 'Eisenschwert', iron_axe: 'Eisenaxt', iron_shovel: 'Eisenschaufel', iron_pickaxe: 'Eisenspitzhacke',
  dirt: 'Erde', cobblestone: 'Bruchstein', stone: 'Stein', andesite: 'Andesit', diorite: 'Diorit', coal: 'Kohle', iron_ingot: 'Eisenbarren', raw_iron: 'Roheisen', raw_copper: 'Rohkupfer', copper_ingot: 'Kupferbarren', diamond: 'Diamant',
  beef: 'rohes Rindfleisch', cooked_beef: 'Steak', chicken: 'Huhn', porkchop: 'rohes Schweinefleisch', mutton: 'rohes Hammelfleisch', apple: 'Apfel', bread: 'Brot', rotten_flesh: 'verrottetes Fleisch', spider_eye: 'Spinnenauge',
  leather: 'Leder', feather: 'Feder', bone: 'Knochen', arrow: 'Pfeil', bow: 'Bogen', string: 'Faden', ink_sac: 'Tintenbeutel', gunpowder: 'Schwarzpulver',
  water: 'Wasser', lava: 'Lava', coal_ore: 'Kohleerz', iron_ore: 'Eisenerz', copper_ore: 'Kupfererz', gold_ore: 'Golderz', diamond_ore: 'Diamanterz', lapis_ore: 'Lapiserz', redstone_ore: 'Redstone-Erz',
  zombie: 'Zombie', skeleton: 'Skelett', creeper: 'Creeper', spider: 'Spinne', enderman: 'Enderman', drowned: 'Ertrunkener', witch: 'Hexe', zombie_villager: 'Dorfbewohner-Zombie', ender_dragon: 'Enderdrache',
  player: 'Spieler', squid: 'Tintenfisch', glow_squid: 'Leuchttintenfisch', dolphin: 'Delfin', salmon: 'Lachs', cod: 'Kabeljau', tropical_fish: 'Tropenfisch', pufferfish: 'Kugelfisch', axolotl: 'Axolotl',
  cow: 'Kuh', sheep: 'Schaf', pig: 'Schwein', bat: 'Fledermaus', parrot: 'Papagei', ocelot: 'Ozelot', villager: 'Dorfbewohner'
}
const HANDLUNGEN = {
  gehe_zu: 'geht zu', abbauen: 'baut ab:', platzieren: 'stellt auf:', essen: 'isst', herstellen: 'stellt her:', ausruesten: 'nimmt in die Hand:',
  angreifen: 'greift an:', benutzen: 'benutzt', fliehen: 'flieht', erkunden: 'erkundet die Gegend', truhe_leeren: 'leert eine Truhe',
  schlafen: 'will schlafen', dorf_suchen: 'sucht ein Dorf', dorf_pluendern: 'plündert ein Dorf', dorf_angreifen: 'greift ein Dorf an'
}
const GRUENDE = {
  haengt_fest: 'hängt fest', kein_weg: 'kein Weg dorthin', material_fehlt: 'Material fehlt', nicht_ausruestbar: 'geht nicht in die Hand', kein_block: 'nichts davon da',
  abgebrochen: 'abgebrochen', nicht_erreichbar: 'nicht erreichbar', ziel_nicht_da: 'Ziel ist weg', kein_gegner: 'kein Gegner da', kein_dorf_bekannt: 'kein Dorf bekannt',
  keine_werkbank: 'keine Werkbank', schon_in_der_hand: 'schon in der Hand', tod: 'gestorben', zeitlimit: 'hat zu lange gedauert', kein_freier_platz: 'kein Platz',
  kein_bett: 'kein Bett', keine_truhe: 'keine Truhe', server_lehnt_ab: 'Server lehnt ab', satt: 'ist satt', keine_luft: 'musste Luft holen', nicht_essbar: 'nicht essbar', nicht_angekommen: 'nicht angekommen'
}
const ANTRIEBE = { neugier: 'Ist neugierig', vermutung: 'Hat eine Vermutung', hunger: 'Hat Hunger', leben: 'Will überleben', fernziel: 'Arbeitet am großen Ziel', zufall: 'Probiert einfach etwas' }
const STUFENNAMEN = [['holz', 'Holz'], ['bretter', 'Bretter'], ['werkbank', 'Werkbank'], ['holzwerkzeug', 'Holzwerkzeug'], ['stein', 'Stein'], ['steinwerkzeug', 'Steinwerkzeug'],
  ['ofen', 'Ofen'], ['kupfer', 'Kupfer'], ['eisen', 'Eisen'], ['eisenwerkzeug', 'Eisenwerkzeug'], ['diamant', 'Diamant'], ['nether', 'Nether'], ['drache', 'Enderdrache']]

const nimm = (d, k) => Object.hasOwn(d, k) ? d[k] : null
const ding = (n) => nimm(DINGE, n) || String(n).replace(/^deepslate_(.*_ore)$/, (_, e) => 'tiefes ' + (nimm(DINGE, e) || e)).replaceAll('_', ' ')
function handlung (h) {
  const [art, ...rest] = String(h).split(':')
  const wort = nimm(HANDLUNGEN, art) || art.replaceAll('_', ' ')
  return rest.length ? `${wort} ${ding(rest.join(':'))}` : wort
}
function grund (g) {
  if (!g) return ''
  const [k, ...rest] = String(g).split(':')
  if (k === 'nicht_im_inventar') return `hat nichts davon:${rest.length ? ' ' + ding(rest[0].trim()) : ''}`
  if (k === 'fehler') return 'vom Server abgelehnt'
  return nimm(GRUENDE, k) || ding(g)
}
function ziel (z) {
  const [art, ...rest] = String(z).split(':')
  const was = ding(rest.join(':'))
  if (art === 'hat') return `will haben: ${was}`
  if (art === 'nahe') return `will in die Nähe von ${was}`
  if (art === 'besiegt') return `will besiegen: ${was}`
  if (nimm(HANDLUNGEN, art)) return 'möchte wissen, was passiert'
  return art === 'hunger' ? 'will satt werden' : art === 'leben' ? 'will gesund werden' : ding(z)
}
// "neugier: hat:oak_planks (0.18) über herstellen:oak_planks < abbauen:oak_log": der letzte Schritt kommt zuerst dran.
function warum (w) {
  if (!w) return ''
  const m = /^(\w+)(?:: (.*))?$/.exec(w)
  if (!m) return w
  const antrieb = nimm(ANTRIEBE, m[1]) || ding(m[1])
  if (!m[2]) return antrieb + '.'
  const [was, kette] = m[2].split(' über ')
  const name = was.split(' ')[0]
  const plan = kette ? kette.split(' < ').reverse().map(handlung) : []
  const satz = ['hunger', 'leben'].includes(name) ? `${antrieb}.` : `${antrieb}: ${ziel(name)}.`
  return satz + (plan.length > 1 ? ` Plan: ${plan.join(', dann ')}.` : '')
}
function dauer (s) {
  s = Math.max(0, Math.round(s))
  if (s < 90) return `${s} s`
  if (s < 5400) return `${Math.round(s / 60)} min`
  return `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`
}
const MELDUNGEN = [[/ was slain by (.+?)(?: using .*)?$/, 'getötet von'], [/ was shot by (.+?)(?: using .*)?$/, 'erschossen von'], [/ was blown up by (.+)$/, 'gesprengt von']]
const FEST = [[/ drowned/, 'ertrunken'], [/ starved/, 'verhungert'], [/ hit the ground| fell /, 'abgestürzt'], [/ lava/, 'in Lava verbrannt'], [/ burned| flames| fire/, 'verbrannt'], [/ suffocated/, 'erstickt'], [/ blew up/, 'gesprengt']]
function todesgrund (t) {
  if (t.text) {
    for (const [m, wort] of MELDUNGEN) { const x = m.exec(t.text); if (x) return `${wort} ${ding(x[1].toLowerCase().replaceAll(' ', '_')) === x[1].toLowerCase() ? x[1] : ding(x[1].toLowerCase().replaceAll(' ', '_'))}` }
    for (const [m, wort] of FEST) if (m.test(t.text)) return wort
    return t.text
  }
  if (t.art === 'gegner') return `vermutlich ${t.wer === 'player' ? 'Kampf mit einem Spieler oder Kortex' : 'Gegner: ' + ding(t.wer)}`
  return t.art === 'hunger' ? 'vermutlich verhungert' : 'Ursache unbekannt'
}
// Rangliste: zuerst zählt die weiteste Stufe, dann wer seltener stirbt, dann wer mehr Holz hat.
const ZU_KURZ = 600        // Sekunden Spielzeit; darunter sagt "Tode je Stunde" noch nichts
function rangliste (alle) {
  const werte = alle.map((k) => {
    const stufe = STUFENNAMEN.findLastIndex(([n]) => n in k.stufen)
    return { k, stufe, was: stufe < 0 ? 'noch nichts' : STUFENNAMEN[stufe][1], jeStunde: k.spielzeit < ZU_KURZ ? null : k.tode / k.spielzeit * 3600 }
  })
  return werte.sort((a, b) => b.stufe - a.stufe || (a.jeStunde ?? 1e9) - (b.jeStunde ?? 1e9) || b.k.holz - a.k.holz || a.k.nr - b.k.nr)
}
function stirbt (r) {
  if (r.jeStunde === null) return 'spielt noch zu kurz'
  if (!r.k.tode) return 'noch nie gestorben'
  const n = r.jeStunde < 10 ? r.jeStunde.toFixed(1).replace('.', ',') : String(Math.round(r.jeStunde))
  return `stirbt ${n}-mal je Stunde`
}
if (typeof module !== 'undefined') module.exports = { handlung, warum, grund, ding, todesgrund, dauer, rangliste, stirbt }
