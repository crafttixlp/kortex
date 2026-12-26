// Vertiefung: Unglücke (14d, Mehr Welt). Brand, Hochwasser oder Sturm treffen das Dorf selten (Ausnahme vom Grundsatz: Natur), aber spürbar.
// Alle erwachsenen Bewohner entscheiden selbst, ob sie am Tag danach helfen; wer hilft und wer sich drückt, prägt Beziehungen für lange Zeit
// (starke Erinnerungen, kleine Wirkung auf Zuneigung, Vertrauen und Ruf). Einmal pro Nacht, Zufall nur über festen Hash mit der Startzahl.
import { emit, URHEBER_NATUR } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { RUF_STEP } from './village.js';
import { erwachsen } from './leben.js';
import { wortPraegen } from './v3-raetsel.js';
import { v3Stat, h, clamp, nv, npcByName, sortiert, tagVon, decke, hat, lebendig, STELL } from './v3-basis.js';

const U = STELL.unglueck;
export const UNGLUECK_ART = {
  brand: { name: 'Brand', nom: 'der Brand', grund: 'ein Blitz hat ein Dach in Brand gesetzt', schaden: 'das Dach ist angekohlt', wort: 'Brandtag', fund: 'ein angekohlter Dachbalken' },
  hochwasser: { name: 'Hochwasser', nom: 'das Hochwasser', grund: 'der Bach ist nach langem Regen über die Ufer getreten', schaden: 'der Keller steht unter Wasser', wort: 'Wassernot', fund: 'ein vom Wasser gezeichnetes Brett' },
  sturm: { name: 'Sturm', nom: 'der Sturm', grund: 'ein Sturm hat Ziegel und Zäune fortgerissen', schaden: 'Dach und Zaun sind beschädigt', wort: 'Sturmnacht', fund: 'ein verbogener Wetterhahn' },
};
const ARTEN = Object.keys(UNGLUECK_ART);
const aff = (a, b) => peekRelation(a.rel, b.name).affection;

// Neigung zu helfen (0..1): Nähe zum Betroffenen, Geselligkeit und Wesen
export function helfNeigung(n, b) {
  return clamp(U.helfBasis + U.helfNaehe * Math.max(0, aff(n, b)) / 100 + 0.1 * ((n.w?.social ?? 1) - 1) + (hat(n, 'gutmütig') || hat(n, 'fleißig') ? 0.1 : 0) - (hat(n, 'grantig') || hat(n, 'faul') ? 0.15 : 0), 0.05, 0.95);
}
export function unglueckNacht(state) {
  const V = state.v3, tag = tagVon(state);
  if (V.ung) { if (tag - V.ung.tag >= U.ende) ende(state, V); return; }
  if (tag - V.ungT < U.pause || h(state, 'ung', tag) >= U.pro) return;
  const kand = sortiert(state).filter((n) => erwachsen(n) && lebendig(n)); if (kand.length < 4) return;
  const art = ARTEN[Math.floor(h(state, 'ung-art', tag) * ARTEN.length)];
  const b = kand.map((n) => ({ n, w: h(state, 'ung-b', tag, n.name) })).sort((x, y) => x.w - y.w)[0].n, A = UNGLUECK_ART[art];
  const id = emit(state, { type: 'unglueck', actor: URHEBER_NATUR, about: b.name, reason: A.grund, text: `${A.name} in Kleinfeld: bei ${b.name} ${A.schaden}` });
  V.ung = { art, tag, ev: id, b: b.name, helfer: [], drueck: [] }; V.ungT = tag; v3Stat(state, `ung-${art}`); v3Stat(state, 'unglueck');
  stir(b, 'trauer', 15, { why: `${A.name}: ${A.schaden}`, t: state.t }); feel(b, -8, `${A.name} hat das Haus getroffen`, state.t);
  addEpisode(b.mem, { t: state.t, who: [], kind: 'unglueck', feeling: -40, importance: 8, event: id, text: `${A.name}: ${A.schaden}. Das vergesse ich nicht.` });
  helfen(state, V, b, id, A);
}
function helfen(state, V, b, ung, A) {
  const rest = kandidaten(state, b), nein = [];
  for (const n of rest) { const p = helfNeigung(n, b); if (h(state, 'ung-h', ung, n.name) < p) V.ung.helfer.push(n.name); else nein.push({ n, p }); }
  let n = 0;
  for (const nm of V.ung.helfer) {
    const x = npcByName(state, nm); adjust(x.rel, b.name, { affection: 1.5, trust: 1 }, state.t); adjust(b.rel, x.name, { affection: 2, trust: 1.5 }, state.t);
    stir(b, 'dankbarkeit', 8, { about: x.name, why: `${x.name} hat beim ${A.name} geholfen`, t: state.t }); feel(x, 3, `hat beim ${A.name} angepackt`, state.t);
    if (state.ruf?.[x.name]) state.ruf[x.name].grosszuegig = clamp(state.ruf[x.name].grosszuegig + U.ruf, -100, 100);
    addEpisode(x.mem, { t: state.t, who: [b.name], kind: 'unglueck', feeling: 18, importance: 7, event: ung, text: `Beim ${A.name} habe ich ${b.name} geholfen.` });
    const nah = aff(x, b) >= 30;
    if (n++ < U.maxEreignisse) emit(state, { type: 'unglueck-hilfe', actor: x.name, about: b.name, cause: ung, reason: nah ? `mag ${b.name} und lässt ${b.name} nach dem ${A.name} nicht allein` : `sieht, dass im Dorf alle anpacken, und hilft ${b.name} beim Aufräumen`, text: `${x.name} hilft ${b.name} nach dem ${A.name}` });
    v3Stat(state, 'ungHilft');
  }
  const paare = V.ung.helfer.slice(0, 4); for (const p of paare) for (const q of paare) if (p < q) { adjust(npcByName(state, p).rel, q, { familiarity: 0.5 }, state.t); adjust(npcByName(state, q).rel, p, { familiarity: 0.5 }, state.t); }
  nein.sort((x, y) => x.p - y.p); let m = 0;
  for (const { n: d } of nein) {
    V.ung.drueck.push(d.name); v3Stat(state, 'ungDrueckt');
    addEpisode(d.mem, { t: state.t, who: [b.name], kind: 'unglueck', feeling: -10, importance: 5, event: ung, text: `Beim ${A.name} bei ${b.name} habe ich mich gedrückt.` });
    if (state.ruf?.[d.name]) state.ruf[d.name].verlaesslich = clamp(state.ruf[d.name].verlaesslich - U.ruf, -100, 100);
    for (const nm of V.ung.helfer) { const x = npcByName(state, nm); adjust(x.rel, d.name, { trust: -0.6, affection: -0.4 }, state.t); addEpisode(x.mem, { t: state.t, who: [d.name], kind: 'unglueck', feeling: -15, importance: 6, event: ung, text: `${d.name} hat sich beim ${A.name} gedrückt, während ich angepackt habe.` }); }
    if (m++ < 2) emit(state, { type: 'unglueck-gedrueckt', actor: d.name, about: b.name, cause: ung, reason: `hatte andere Dinge im Kopf und hat sich nach dem ${A.name} bei ${b.name} nicht blicken lassen`, text: `${d.name} drückt sich nach dem ${A.name}` });
  }
}
const kandidaten = (state, b) => sortiert(state).filter((n) => n !== b && erwachsen(n) && lebendig(n));
function ende(state, V) {
  const u = V.ung, b = npcByName(state, u.b), A = UNGLUECK_ART[u.art]; V.ung = null;
  decke(V.ungV, U.verlauf); V.ungV.push({ art: u.art, tag: u.tag, b: u.b, helfer: u.helfer.length, drueck: u.drueck.length, ev: u.ev });
  if (!b) return;
  const gut = u.helfer.length >= U.mindHelfer;
  const id = emit(state, { type: 'unglueck-ende', actor: b.name, cause: u.ev, reason: gut ? `ist nach dem ${A.name} dankbar, dass ${u.helfer.length} aus dem Dorf mit angepackt haben` : `muss nach dem ${A.name} das Meiste allein schaffen und merkt sich, wer gefehlt hat`, text: gut ? `${b.name} dankt dem Dorf nach dem ${A.name}` : `${b.name} bleibt nach dem ${A.name} fast allein` });
  if (gut) { stir(b, 'dankbarkeit', 10, { why: `das Dorf hat nach dem ${A.name} zusammengehalten`, t: state.t }); v3Stat(state, 'ungZusammen'); } else { stir(b, 'einsamkeit', 12, { why: `kaum jemand hat nach dem ${A.name} geholfen`, t: state.t }); v3Stat(state, 'ungAllein'); }
  nv(b).fund = { art: u.art, tag: tagVon(state), ev: id, ung: u.ev };
  if (u.helfer.length + u.drueck.length >= 3) wortPraegen(state, V, [A.wort, `der Tag, an dem ${A.nom} Kleinfeld getroffen hat`], b, id);
}
export const describeUnglueck = (state, n) => { const u = state.v3?.ung; if (!u) return []; if (u.b === n.name) return [`Nach dem ${UNGLUECK_ART[u.art].name}: ${u.helfer.length} helfen, ${u.drueck.length} drücken sich`]; return u.helfer.includes(n.name) ? [`hilft nach dem ${UNGLUECK_ART[u.art].name} bei ${u.b}`] : u.drueck.includes(n.name) ? [`hat sich beim ${UNGLUECK_ART[u.art].name} gedrückt`] : []; };
