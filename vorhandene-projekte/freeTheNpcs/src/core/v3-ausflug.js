// Vertiefung: Ausflüge und Nacht (14d, Mehr Welt). Ausflüge: ein Bewohner hat Lust auf einen freien Nachmittag am Fluss, am Teich oder im Wald und fragt Freunde; wer zusagt,
// erlebt etwas Gemeinsames (starke gemeinsame Erinnerung, mehr Zuneigung). Der Ausflug ist ein Ereignis des Nachmittags: niemand verlässt dafür die Karte, die Tagesabläufe bleiben.
// Tag und Nacht: Nachtschwärmer treffen sich, wenn andere schlafen, und sagen im Dunkeln manches, was tagsüber ungesagt bliebe. Wetterstimmung gibt es schon (talk-mensch2.js, tagesform.js).
// Einmal pro Nacht, Zufall nur über festen Hash mit der Startzahl.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir, relieve } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { erwachsen, isKind } from './leben.js';
import { v3Stat, h, nv, sortiert, tagVon, lebendig, STELL } from './v3-basis.js';

const A = STELL.ausflug, N = STELL.nacht;
export const ZIELE = ['zum Fluss', 'an den Teich', 'in den Wald'];
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const liste = (ns) => ns.length > 1 ? `${ns.slice(0, -1).join(', ')} und ${ns[ns.length - 1]}` : ns[0];

export function ausflugNacht(state) {
  const V = state.v3, tag = tagVon(state);
  ausflug(state, V, tag); nacht(state, V, tag);
}
function ausflug(state, V, tag) {
  if (tag - V.ausT < A.pause || h(state, 'aus', tag) >= A.pro) return;
  const lust = (n) => (n.langeweile ?? 0) / 2 + (n.feelings?.einsamkeit ?? 0) + (n.curious ? 20 : 0) + 8 * (n.w?.relax ?? 1) + 10 * h(state, 'aus-p', tag, n.name);
  const kand = sortiert(state).filter((n) => erwachsen(n) && lebendig(n));
  const freunde = (n) => kand.filter((x) => x !== n && aff(n, x) >= 30 && aff(x, n) >= 20);
  const p = kand.filter((n) => freunde(n).length).sort((a, b) => lust(b) - lust(a))[0]; if (!p) return;
  const gaeste = freunde(p).filter((x) => h(state, 'aus-z', tag, p.name, x.name) < A.zusage + aff(p, x) / 200).slice(0, A.gaeste); if (!gaeste.length) return;
  const ziel = ZIELE[Math.floor(h(state, 'aus-ziel', tag) * ZIELE.length)], alle = [p, ...gaeste], namen = liste(gaeste.map((g) => g.name));
  const grund = (p.feelings?.einsamkeit ?? 0) >= 10 ? 'fühlt sich allein und will den freien Nachmittag mit Freunden verbringen' : (p.langeweile ?? 0) >= 30 ? 'langweilt sich im Dorf und will einmal etwas anderes sehen' : p.curious ? 'ist neugierig und will einen neuen Winkel der Umgebung zeigen' : 'will mit Freunden einen schönen Nachmittag draußen verbringen';
  const id = emit(state, { type: 'ausflug', actor: p.name, about: gaeste[0].name, reason: grund, text: `${p.name} macht mit ${namen} einen Ausflug ${ziel}` });
  V.ausT = tag; v3Stat(state, 'ausflug'); v3Stat(state, 'ausflugGaeste', gaeste.length);
  for (const x of alle) {
    addEpisode(x.mem, { t: state.t, who: alle.filter((y) => y !== x).map((y) => y.name), kind: 'ausflug', feeling: 32, importance: 7, event: id, text: `Ausflug ${ziel} mit ${liste(alle.filter((y) => y !== x).map((y) => y.name))}: ein schöner Nachmittag, den ich nicht vergesse.` });
    feel(x, 5, `war auf dem Ausflug ${ziel}`, state.t); relieve(x, 'einsamkeit', 0.5); stir(x, 'freude', 10, { why: `Ausflug ${ziel}`, t: state.t });
    for (const y of alle) if (y !== x) adjust(x.rel, y.name, { affection: A.nah, familiarity: 2, trust: 0.5 }, state.t);
  }
}
function nacht(state, V, tag) {
  if (tag - V.nachtT < N.pause || h(state, 'nacht', tag) >= N.pro) return;
  const schwaermer = (n) => erwachsen(n) || (n.age ?? 30) >= 14 ? ((n.w?.sleep ?? 1) < 0.95 ? 2 : 0) + ((n.wake ?? 7) >= 8 ? 1 : 0) + (n.curious ? 1 : 0) + ((n.age ?? 30) < 30 ? 1 : 0) + h(state, 'nacht-s', tag, n.name) : -1;
  const kand = sortiert(state).filter((n) => !isKind(n) && lebendig(n)).sort((a, b) => schwaermer(b) - schwaermer(a));
  const a = kand[0]; if (!a) return;
  const b = kand.slice(1).filter((x) => aff(a, x) >= 20 && aff(x, a) >= 15)[0]; if (!b) return;
  const ort = ['am Brunnen', 'auf dem Marktplatz', 'im Park'][Math.floor(h(state, 'nacht-o', tag) * 3)];
  const id = emit(state, { type: 'nachtrunde', actor: a.name, about: b.name, reason: (a.feelings?.einsamkeit ?? 0) >= 10 ? 'kann nicht schlafen und sucht Gesellschaft' : 'mag die Ruhe der Nacht und sucht jemanden, der auch wach ist', text: `${a.name} und ${b.name} sitzen nachts ${ort} und reden` });
  V.nachtT = tag; v3Stat(state, 'nachtrunde');
  for (const [x, y] of [[a, b], [b, a]]) { adjust(x.rel, y.name, { affection: N.vertrauen, trust: N.vertrauen, familiarity: 1 }, state.t); addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'nachtrunde', feeling: 15, importance: 5, event: id, text: `Nachts ${ort} mit ${y.name} geredet, so offen wie tagsüber selten.` }); relieve(x, 'einsamkeit', 0.4); }
  nv(a).nachtT = tag; nv(b).nachtT = tag;
  if (h(state, 'nacht-v', tag) < N.anvertrauen) { // im Dunkeln fällt manches leichter
    adjust(b.rel, a.name, { trust: 1.5 }, state.t); stir(b, 'dankbarkeit', 4, { about: a.name, why: `${a.name} hat sich nachts anvertraut`, t: state.t });
    emit(state, { type: 'nacht-anvertraut', actor: a.name, about: b.name, cause: id, reason: `hat nachts ${ort} etwas erzählt, was tagsüber ungesagt geblieben wäre`, text: `${a.name} vertraut ${b.name} nachts etwas an` }); v3Stat(state, 'nachtAnvertraut');
  }
}
export const describeAusflug = (state, n) => { const t = nv(n).nachtT; return t != null && tagVon(state) - t <= 3 ? ['war vor Kurzem nachts noch draußen und hat sich mit jemandem unterhalten'] : []; };
