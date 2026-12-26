// Vertiefung: Geld (14c). Schon da: Preise und Feilschen, Verkauf, Leihen und Schulden, Tausch, Nebenverdienst und Gewerbe, Kündigung, neue Stelle und Selbstständigkeit,
// Beiträge für die Dorfkasse, Erbe (economy.js, handel.js, leihe.js, tausch.js, beruf.js, amt.js, abschied.js).
// Neu, bewusst klein und selten (die Bilanztests zu Verkäufen, Sparen, Tausch und Dorfgut liegen knapp an ihren Grenzen): Zeigen und Verbergen von Wohlstand (kein Geld, nur Gerede
// und Gefühle) und die Notfall-Sammlung (höchstens eine je 20 Tage im ganzen Dorf, höchstens drei Geber, je 2 bis 3 €, nie unter 40 € beim Geber; das Geld bleibt im Dorf).
// Nicht gebaut: Sparkasse mit Zinsen und Markttag mit Angebot und Nachfrage (siehe Bericht). Einmal pro Nacht, Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { medianMoney, debtsOf } from './economy.js';
import { RUF_STEP } from './village.js';
import { erwachsen } from './leben.js';
import { v2Stat, zufall01, clamp, nv, sortiert, tagVon, hat } from './v2-basis.js';

export const SAMMEL_PAUSE = 20, MAX_GEBER = 3, GEBEN = [2, 3], GEBER_MIN = 40, NOT_GRENZE = 4;
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const ruf = (state, name, dim, d) => { const r = state.ruf?.[name]; if (r) r[dim] = clamp(r[dim] + d, -100, 100); };

export function geldNacht(state) {
  const V = state.v2, tag = tagVon(state), med = medianMoney(state);
  zeigen(state, tag, med); sammlung(state, V, tag);
}
// Zeigen und Verbergen: Wohlstand verändert, wie das Dorf redet
function zeigen(state, tag, med) {
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.reise || n.money < Math.max(60, 1.4 * med) || tag - (nv(n).zeigT ?? -99) < 25) continue;
    const werte = nv(n).werte ?? [], stolz = hat(n, 'stolz') || (n.grudge ?? 1) >= 1.3 || werte[0] === 'ansehen', still = !stolz && (werte[0] === 'sicherheit' || werte[0] === 'freiheit');
    const z = zufall01('v2-zeig', n.name, tag);
    if (stolz && z < 0.03) {
      nv(n).zeigT = tag; v2Stat(state, 'protzt'); ruf(state, n.name, 'grosszuegig', -2);
      const neider = sortiert(state).filter((x) => x !== n && erwachsen(x) && x.money < med).slice(0, 3); for (const x of neider) stir(x, 'eifersucht', 5, { about: n.name, why: `${n.name} zeigt gern, was ${n.name} sich leisten kann`, t: state.t });
      emit(state, { type: 'protzt', actor: n.name, about: neider[0]?.name ?? null, reason: `hat mit ${Math.round(n.money)} € deutlich mehr als die meisten im Dorf und lässt das gern sehen`, text: `${n.name} zeigt den eigenen Wohlstand gern her` });
    } else if (still && z < 0.02) {
      nv(n).zeigT = tag; nv(n).versteckt = true; v2Stat(state, 'verbirgt');
      emit(state, { type: 'verbirgt-wohlstand', actor: n.name, reason: `hat mit ${Math.round(n.money)} € mehr als die meisten, will damit aber nicht auffallen und gibt sich bescheiden`, text: `${n.name} verbirgt den eigenen Wohlstand` });
    }
  }
}
// Notfall-Sammlung: wer in echter Not ist, bekommt von denen, die genug haben, ein paar Euro; wer sich drückt, wird bemerkt
function sammlung(state, V, tag) {
  if (tag - (V.sammlungT ?? -99) < SAMMEL_PAUSE) return;
  const not = sortiert(state).filter((n) => erwachsen(n) && !n.reise && n.money < 2 * NOT_GRENZE && (n.money < NOT_GRENZE || debtsOf(state, n.name, 'to').length || (nv(n).stress ?? 0) >= 40)).sort((a, b) => a.money - b.money)[0];
  if (!not || zufall01('v2-sammlung', not.name, tag) >= 0.2) return;
  const reiche = sortiert(state).filter((x) => x !== not && erwachsen(x) && !x.reise && x.money >= GEBER_MIN + GEBEN[1]);
  const geber = reiche.filter((x) => (x.attitudes?.geben ?? 0) >= 0 || aff(x, not) >= 25).slice(0, MAX_GEBER);
  if (!geber.length) return;
  const sammler = [...geber].sort((a, b) => aff(b, not) - aff(a, not))[0], drueckt = reiche.find((x) => !geber.includes(x) && x.money >= 80 && (x.attitudes?.geben ?? 0) < 0);
  V.sammlungT = tag; let summe = 0;
  for (const g of geber) { const b = GEBEN[zufall01('v2-geben', g.name, tag) < 0.5 ? 0 : 1]; g.money -= b; not.money += b; summe += b; adjust(not.rel, g.name, { trust: 1, affection: 1 }, state.t); ruf(state, g.name, 'grosszuegig', Math.round(RUF_STEP / 2)); }
  v2Stat(state, 'sammlung'); v2Stat(state, 'sammlungEuro', summe);
  const id = emit(state, { type: 'sammlung', actor: sammler.name, about: not.name, reason: `sieht, dass ${not.name} in Not ist, und sammelt unter ${geber.length} Bewohnern, die genug haben; zusammen kommen ${summe} € zusammen`, text: `${sammler.name} sammelt ${summe} € für ${not.name}` });
  if (drueckt && zufall01('v2-drueckt', drueckt.name, tag) < 0.5) { ruf(state, drueckt.name, 'grosszuegig', -2); v2Stat(state, 'drueckt'); emit(state, { type: 'drueckt-sich', actor: sammler.name, about: drueckt.name, cause: id, reason: `hat ${drueckt.name} gefragt und gesehen, dass ${drueckt.name} reichlich hat und nichts gibt, und es weitererzählt`, text: `${drueckt.name} drückt sich bei der Sammlung für ${not.name}` }); }
}
export const describeGeldV2 = (state, n) => (n.v2?.versteckt ? ['Verbirgt den eigenen Wohlstand'] : []);
