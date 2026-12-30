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
  dirt: 'Erde', coarse_dirt: 'grobe Erde', stone: 'Stein', cobblestone: 'Bruchstein', deepslate: 'Tiefenschiefer', cobbled_deepslate: 'Bruchtiefenschiefer', andesite: 'Andesit', diorite: 'Diorit', granite: 'Granit', tuff: 'Tuffstein',
  gravel: 'Kies', sand: 'Sand', sandstone: 'Sandstein', oak_leaves: 'Eichenlaub', barrel: 'Fass', flint: 'Feuerstein', feather: 'Federn', leather: 'Leder', bone: 'Knochen', bone_meal: 'Knochenmehl', string: 'Fäden', arrow: 'Pfeile', bowl: 'Schüssel',
  rotten_flesh: 'verrottetes Fleisch', spider_eye: 'Spinnenauge', beef: 'rohes Rindfleisch', cooked_beef: 'Steak', mutton: 'rohes Hammelfleisch', baked_potato: 'Ofenkartoffeln', potato: 'Kartoffeln', carrot: 'Karotten', bread: 'Brot', apple: 'Äpfel',
  wheat_seeds: 'Weizenkörner', pumpkin_seeds: 'Kürbiskerne', cocoa_beans: 'Kakaobohnen', white_dye: 'weißer Farbstoff', black_dye: 'schwarzer Farbstoff', yellow_dye: 'gelber Farbstoff', ink_sac: 'Tintenbeutel', oxeye_daisy: 'Margerite', dandelion: 'Löwenzahn',
  wooden_pickaxe: 'Holzspitzhacke', stone_pickaxe: 'Steinspitzhacke', iron_pickaxe: 'Eisenspitzhacke', wooden_axe: 'Holzaxt', stone_axe: 'Steinaxt', wooden_sword: 'Holzschwert', stone_sword: 'Steinschwert', iron_sword: 'Eisenschwert',
  oak_fence: 'Eichenzaun', oak_button: 'Eichenknopf', oak_slab: 'Eichenstufe', oak_stairs: 'Eichentreppe', oak_sign: 'Eichenschild', jungle_slab: 'Dschungelstufe', birch_slab: 'Birkenstufe', andesite_slab: 'Andesitstufe', birch_trapdoor: 'Birkenfalltür',
  jungle_pressure_plate: 'Dschungeldruckplatte', jungle_fence_gate: 'Dschungelzauntor', stripped_jungle_log: 'entrindeter Dschungelstamm', lever: 'Hebel',
  cow: 'Kuh', sheep: 'Schaf', pig: 'Schwein', bat: 'Fledermaus', parrot: 'Papagei', ocelot: 'Ozelot', villager: 'Dorfbewohner'
}
const HANDLUNGEN = {
  gehe_zu: 'geht zu', abbauen: 'baut ab:', platzieren: 'stellt auf:', essen: 'isst', herstellen: 'stellt her:', ausruesten: 'nimmt in die Hand:',
  angreifen: 'greift an:', benutzen: 'benutzt', fliehen: 'flieht', erkunden: 'erkundet die Gegend', truhe_leeren: 'leert eine Truhe',
  graben: 'gräbt', hinaus: 'gräbt sich nach draußen', truhe_fuellen: 'legt in eine Truhe:', geben: 'verschenkt', warten: 'wartet',
  schlafen: 'will schlafen', dorf_suchen: 'sucht ein Dorf', dorf_pluendern: 'plündert ein Dorf', dorf_angreifen: 'greift ein Dorf an'
}
const GRUENDE = {
  haengt_fest: 'hängt fest', kein_weg: 'kein Weg dorthin', material_fehlt: 'Material fehlt', nicht_ausruestbar: 'geht nicht in die Hand', kein_block: 'nichts davon da',
  abgebrochen: 'abgebrochen', nicht_erreichbar: 'nicht erreichbar', ziel_nicht_da: 'Ziel ist weg', kein_gegner: 'kein Gegner da', kein_dorf_bekannt: 'kein Dorf bekannt',
  keine_werkbank: 'keine Werkbank', schon_in_der_hand: 'schon in der Hand', tod: 'gestorben', zeitlimit: 'hat zu lange gedauert', kein_freier_platz: 'kein Platz',
  kein_bett: 'kein Bett', keine_truhe: 'keine Truhe', server_lehnt_ab: 'Server lehnt ab', satt: 'ist satt', keine_luft: 'musste Luft holen', nicht_essbar: 'nicht essbar', nicht_angekommen: 'nicht angekommen'
}
const ANTRIEBE = { neugier: 'Ist neugierig', vermutung: 'Hat eine Vermutung', hunger: 'Hat Hunger', leben: 'Will überleben', fernziel: 'Arbeitet am großen Ziel', tipp: 'Probiert einen Rat aus', enge: 'Will aus der Enge heraus', zufall: 'Probiert einfach etwas' }
const STUFENNAMEN = [['holz', 'Holz'], ['bretter', 'Bretter'], ['werkbank', 'Werkbank'], ['holzwerkzeug', 'Holzwerkzeug'], ['stein', 'Stein'], ['steinwerkzeug', 'Steinwerkzeug'],
  ['ofen', 'Ofen'], ['kupfer', 'Kupfer'], ['eisen', 'Eisen'], ['eisenwerkzeug', 'Eisenwerkzeug'], ['diamant', 'Diamant'], ['nether', 'Nether'], ['drache', 'Enderdrache']]

const nimm = (d, k) => Object.hasOwn(d, k) ? d[k] : null
const ding = (n) => nimm(DINGE, n) || String(n).replace(/^deepslate_(.*_ore)$/, (_, e) => 'tiefes ' + (nimm(DINGE, e) || e)).replaceAll('_', ' ')
function handlung (h) {
  const [art, ...rest] = String(h).split(':')
  const wort = nimm(HANDLUNGEN, art) || art.replaceAll('_', ' ')
  if (art === 'geben' && rest.length) { const [wer, was] = rest.join(':').split('|'); return `schenkt ${wer}: ${ding(was || 'etwas')}` }
  if (/^-?[\d.]+,/.test(rest[0] || '')) return art === 'gehe_zu' ? 'geht zu einer Stelle, die er kennt' : wort.replace(/:$/, '')
  return rest.length ? `${wort} ${ding(rest.join(':'))}` : wort.replace(/:$/, '')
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
  if (art === 'hat') return `will ${was} haben`
  if (art === 'nahe') return `will in die Nähe von ${was}`
  if (art === 'besiegt') return `will ${was} besiegen`
  if (nimm(HANDLUNGEN, art)) return `will wissen, was passiert, wenn er ${NEBENSATZ[art] ? NEBENSATZ[art].replace('…', was) : 'das tut'}`
  return art === 'hunger' ? 'will satt werden' : art === 'leben' ? 'will gesund werden' : ding(z)
}
const NEBENSATZ = {
  gehe_zu: 'zu … geht', abbauen: '… abbaut', platzieren: '… aufstellt', essen: '… isst', herstellen: '… herstellt', ausruesten: '… in die Hand nimmt', angreifen: '… angreift', benutzen: '… benutzt',
  fliehen: 'flieht', erkunden: 'die Gegend erkundet', truhe_leeren: 'eine Truhe leert', truhe_fuellen: '… in eine Truhe legt', graben: 'gräbt', hinaus: 'sich nach draußen gräbt', dorf_suchen: 'ein Dorf sucht', schlafen: 'schläft'
}
// "neugier: hat:oak_planks (0.18) über herstellen:oak_planks < abbauen:oak_log": der letzte Schritt kommt zuerst dran.
// Zerlegt die Kurzschrift: was er will, warum, wie stark es ihn reizt und in welchen Schritten.
function gedanke (w) {
  const leer = { will: '', antrieb: '', reiz: null, plan: [] }
  if (!w) return leer
  let m
  if ((m = /^bitte: zu (\S+), will es selbst/.exec(w))) return { ...leer, will: `will zu ${m[1]} gehen`, antrieb: 'Er wurde darum gebeten und macht es gern' }
  if ((m = /^bitte: (\S+) für (\S+), will es selbst/.exec(w))) return { ...leer, will: `will ${m[2]} einen Gefallen tun`, antrieb: 'Er wurde darum gebeten und macht es gern', plan: [handlung(m[1])] }
  if ((m = /^geben: (\S+) an (\S+)(?: \(([\d.]+)\))?/.exec(w))) return { ...leer, will: `will ${m[2]} etwas schenken: ${ding(m[1])}`, antrieb: 'Probiert aus, ob Schenken sich lohnt', reiz: m[3] ? Number(m[3]) : null }
  if ((m = /^bedrohung: ([^,\s]+)/.exec(w))) return { ...leer, will: `will sich in Sicherheit bringen oder wehren: ${ding(m[1])}`, antrieb: 'Fühlt sich bedroht' }
  if (/^platz:/.test(w)) return { ...leer, will: 'will Platz im Inventar', antrieb: 'Hat zu viel dabei' }
  m = /^(\w+)(?:: (.*))?$/.exec(w)
  if (!m || /^(bitte|sprechen)$/.test(m[1])) return { ...leer, will: w }
  const antrieb = nimm(ANTRIEBE, m[1]) || ding(m[1])
  if (!m[2]) return { ...leer, antrieb }
  const [was, kette] = m[2].split(' über ')
  const zahl = /\(([\d.]+)\)/.exec(was)
  return { will: ziel(was.split(' ')[0]), antrieb, reiz: zahl ? Number(zahl[1]) : null, plan: kette ? kette.split(' < ').reverse().map(handlung) : [] }
}
const gross = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// --- Was er von jemandem hält und was er im Chat versteht ---
function gefuehl (mag) {
  return mag <= -0.5 ? 'mag er gar nicht' : mag <= -0.15 ? 'mag er eher nicht' : mag < 0.15 ? 'ist ihm ziemlich egal' : mag < 0.5 ? 'mag er' : 'mag er sehr'
}
const mal = (n, eins, viele) => n === 1 ? eins : `${n} ${viele}`
function erlebt (x, wer) {
  const was = x.ding ? ding(x.ding) : 'etwas'
  if (x.was === 'gabe') return `${wer} schenkte ihm ${x.anzahl > 1 ? x.anzahl + ' × ' : ''}${was}` + (x.wert > 0.05 ? '' : '. Das brachte ihm nichts, er hatte wohl schon genug')
  if (x.was === 'schaden') return `${wer} schlug ihn` + (x.mal > 1 ? ` ${x.mal}-mal` : '')
  if (x.was === 'lob') return `Lob: „${x.text}“`
  if (x.was === 'schimpfen') return `Klang böse: „${x.text}“`
  if (x.was === 'gegeben') return `Er schenkte ${wer} ${was}` + (x.mal > 1 ? ` (${x.mal}-mal)` : '')
  return `Er griff ${wer} an` + (x.mal > 1 ? ` (${x.mal}-mal)` : '')
}
// Was in den zwei Minuten geschah, nach denen er seine Meinung änderte
function anlass (w) {
  const g = w.geschah
  const teile = [g.schaden && mal(g.schaden, 'ein Schlag', 'Schläge'), g.gabe && mal(g.gabe, 'ein Geschenk', 'Geschenke'), g.lob && mal(g.lob, 'ein Lob', 'Mal Lob'), g.schimpfen && mal(g.schimpfen, 'ein böser Satz', 'böse Sätze')].filter(Boolean)
  const nach = { angreifen: 'er hatte vorher selbst angegriffen', geben: 'er hatte vorher etwas verschenkt' }[w.tat]
  return (teile.join(', ') || 'es geschah nichts Gutes und nichts Böses') + (nach ? ` (${nach})` : '')
}
function wen (n, wer) { return n === '*' ? 'niemanden' : n === wer ? wer + ' nicht' : n + ' nicht' }
// -> [was er herausgehört hat, was er daraus macht, ob er folgt: true, false oder null]
function deutung (g) {
  const b = g.bitte || {}
  let was = null
  if (g.tut) was = `Darum gebeten: ${handlung(g.tut)}.`
  else if (g.will === 'komm') was = `Er soll zu ${g.wer} kommen.`
  else if (b.lass === 'angreifen') was = `Er soll ${wen(b.wen, g.wer)} angreifen.`
  else if (b.lass === 'nehmen') was = `Er soll nichts aus den Kisten von ${g.wer} nehmen.`
  else if (b.lass === 'das') was = 'Er soll aufhören mit dem, was er gerade tut.'
  else if (b.darf) was = b.darf === 'nehmen' ? 'Er darf wieder aus den Kisten nehmen.' : 'Er darf wieder angreifen.'
  if (was) {
    if (b.darf) return [was, 'Hat er sich gemerkt.', null]
    if (g.folgt === true || (g.folgt === undefined && !g.will)) return [was, 'Er folgt.', true]
    if (g.folgt === false) return [was, 'Er sagt Nein.', false]
    return [was, g.tut ? 'Das geht gerade nicht oder ist ihm zu gefährlich.' : `Er sieht ${g.wer} gerade nicht.`, null]
  }
  if (g.wert > 0) return ['Ein Lob oder Dank.', 'Das tut ihm gut.', null]
  if (g.wert < 0) return ['Klingt böse.', 'Das mag er nicht.', null]
  if (g.zuruf === 'anderes') return ['Eine Bitte kennt er darin nicht.', 'Er hört auf und macht etwas anderes.', null]
  if (g.zuruf === 'innehalten') return ['Eine Bitte kennt er darin nicht.', 'Er bleibt stehen.', null]
  return ['Keine Bitte und kein Lob erkannt.', 'Er macht weiter wie vorher.', null]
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
if (typeof module !== 'undefined') module.exports = { gedanke, gefuehl, erlebt, anlass, deutung, handlung, grund, ding, todesgrund, dauer, rangliste, stirbt }
