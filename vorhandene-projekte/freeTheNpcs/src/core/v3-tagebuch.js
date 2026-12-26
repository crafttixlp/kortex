// Vertiefung: Tagebücher (14d, Mehr Werkzeuge für dich). Jeder Bewohner (ab 14 Jahren) schreibt in der Nachtruhe einen kurzen Eintrag in eigenem Ton, aus dem, was der Tag
// ihm wirklich gebracht hat (stärkste Erinnerung der letzten 24 Stunden). Du kannst es im Inspektor lesen (tagebuchVon, reine Abfrage). Im Dorf ist ein fremdes Tagebuch zu lesen
// ein Vertrauensbruch: wer eifersüchtig oder aufgebracht ist, liest selten heimlich mit; wird es bemerkt, kostet es Vertrauen. Ergänzt die einzelnen Tagebuchwerke (m3-werk.js).
// Zufall nur über festen Hash mit der Startzahl.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { addEpisode } from './memory.js';
import { isKind } from './leben.js';
import { v3Stat, h, nv, npcByName, sortiert, tagVon, decke, hat, lebendig, DAY, STELL } from './v3-basis.js';

const T = STELL.tagebuch;
const BANAL = new Set(['gruss', 'plaudern', 'gemeinsame-zeit', 'gespraech', 'tagesnotiz', 'arbeit']);
export function tonVon(n) { // der eigene Ton: aus dem Wesen
  if (hat(n, 'grantig')) return ['Nichts Neues. ', 'Wie immer. '];
  if (hat(n, 'gesellig') || hat(n, 'redet')) return ['Heute war viel los. ', 'Ein bewegter Tag. '];
  if (n.curious || hat(n, 'neugierig') || hat(n, 'verspielt')) return ['Heute habe ich etwas Spannendes erlebt. ', 'Was für ein Tag! '];
  if (hat(n, 'fleißig')) return ['Viel geschafft heute. ', 'Ein Tag voller Arbeit. '];
  if (hat(n, 'faul') || hat(n, 'verfressen')) return ['Ein gemütlicher Tag. ', 'Heute ging es ruhig zu. '];
  if (hat(n, 'gutmütig')) return ['Ein guter Tag. ', 'Heute war ich zufrieden. '];
  return ['Heute ist Folgendes passiert. ', 'Zum Tag ist zu sagen: '];
}
export function tagebuchNacht(state) {
  const V = state.v3, tag = tagVon(state);
  for (const n of sortiert(state)) {
    if (isKind(n) || !lebendig(n)) continue;
    const c = nv(n), eps = (n.mem?.episodes ?? []).filter((e) => e.t > state.t - DAY && !BANAL.has(e.kind)).sort((a, b) => (b.importance - a.importance) || (Math.abs(b.feeling) - Math.abs(a.feeling)) || (a.id - b.id));
    const ton = tonVon(n), kopf = ton[Math.floor(h(state, 'tb', tag, n.name) * ton.length)];
    const text = (kopf + (eps[0] ? eps[0].text : 'Es gab nichts, was ich festhalten müsste.')).slice(0, T.laenge);
    (c.tb ??= []).push({ tag, text }); decke(c.tb, T.eintraege); v3Stat(state, 'tagebuch');
  }
  lesen(state, V, tag);
}
function lesen(state, V, tag) {
  for (const n of sortiert(state)) {
    if (isKind(n) || !lebendig(n) || h(state, 'tb-l', tag, n.name) >= T.lesen) continue;
    const grund = (n.feelings?.eifersucht ?? 0) >= 15 ? 'ist eifersüchtig' : (n.feelings?.aerger ?? 0) >= 20 ? 'ist aufgebracht' : null; if (!grund) continue;
    const o = sortiert(state).filter((x) => x !== n && lebendig(x) && !isKind(x) && (nv(x).tb?.length ?? 0) && peekRelation(n.rel, x.name).familiarity >= 50).sort((a, b) => peekRelation(n.rel, a.name).trust - peekRelation(n.rel, b.name).trust)[0]; if (!o) continue;
    const id = emit(state, { type: 'tagebuch-gelesen', actor: n.name, about: o.name, reason: `${grund} und will wissen, was ${o.name} aufschreibt`, text: `${n.name} liest heimlich im Tagebuch von ${o.name}` });
    v3Stat(state, 'tagebuchGelesen'); addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'tagebuch', feeling: -8, importance: 4, event: id, text: `Ich habe heimlich im Tagebuch von ${o.name} gelesen. Richtig war das nicht.` });
    if (h(state, 'tb-e', tag, n.name, o.name) < T.entdeckt) {
      adjust(o.rel, n.name, { trust: -8, affection: -3 }, state.t); stir(o, 'aerger', 18, { about: n.name, why: `${n.name} hat im Tagebuch gelesen`, t: state.t });
      emit(state, { type: 'tagebuch-bemerkt', actor: o.name, about: n.name, cause: id, reason: `hat bemerkt, dass jemand im Tagebuch gelesen hat, und sieht darin einen Vertrauensbruch`, text: `${o.name} merkt, dass ${n.name} im Tagebuch gelesen hat` });
      addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'tagebuch', feeling: -30, importance: 7, event: id, text: `${n.name} hat in meinem Tagebuch gelesen. Das vergesse ich nicht.` }); v3Stat(state, 'tagebuchBemerkt');
    }
  }
}
// Abfrage für dich (Inspektor): die jüngsten Einträge, neueste zuerst
export const tagebuchVon = (state, name, limit = 5) => { const n = npcByName(state, name); return n ? [...(n.v3?.tb ?? [])].reverse().slice(0, Math.max(1, Math.min(T.eintraege, limit))).map((e) => ({ tag: e.tag, text: e.text })) : null; };
export const describeTagebuch = (state, n) => (n.v3?.tb?.length ? [`Tagebuch: ${n.v3.tb[n.v3.tb.length - 1].text}`] : []);
