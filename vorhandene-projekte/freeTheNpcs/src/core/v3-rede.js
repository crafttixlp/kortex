// Vertiefung: Feinheiten der Sprache (14d). Schon da: Tonlage und Förmlichkeit je Sprecher (sprache/profil.js), Grußform nach Beziehungsstufe (bau-rahmen.js), Redensarten je Bewohner
// (profil.js, stil.js), Verhandeln über Gefallen und Dorffragen (v2-taktik.js, aushandeln), Flüstern und Rufen (mithoeren.js: Hörweite nach Lautstärke), Körpersprache als Ansicht
// (koerpersprache.js), Gerüchte (social.js, stimmen-talk.js), Redewendungen aus Erleben (kultur.js), Missverständnis aus falscher Vermutung (vermuten.js).
// Neu hier: Lieblingsthemen und Langweiler, Ironie (Vertraute verstehen sie, Fremde nehmen sie wörtlich), Missverständnisse im Gespräch (aus einem Scherz wird eine Kränkung, ein
// klärendes Gespräch stärkt die Beziehung), Schweigen und Themenwechsel (aus Ärger, Verlegenheit oder um ein Geheimnis zu wahren), Dorfwörter, die Zugezogene mit der Zeit lernen.
// Zufall nur über festen Hash mit der Startzahl.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addEpisode } from './memory.js';
import { schlechterTag } from './tagesform.js';
import { erwachsen } from './leben.js';
import { v3Stat, h, nv, npcByName, sortiert, tagVon, decke, lebendig, STELL } from './v3-basis.js';

const R = STELL.rede;
export const THEMEN = ['das Gärtnern', 'das Angeln', 'gutes Essen', 'Musik', 'Handwerk', 'Geschichten aus dem Dorf', 'Tiere', 'das Wetter'];
const HOBBY_THEMA = { gaertnern: 'das Gärtnern', angeln: 'das Angeln', backen: 'gutes Essen', musizieren: 'Musik', zeichnen: 'Handwerk', lesen: 'Geschichten aus dem Dorf' };
const wahl = (state, was, n, aus) => aus[Math.floor(h(state, was, n.name) * aus.length)];
// Lieblingsthemen (zwei) und ein Thema, das ermüdet: aus Hobby und festem Hash
export function themenVon(state, n) { // rein gerechnet (kein Zufall, nichts wird gespeichert)
  const l1 = HOBBY_THEMA[n.hobby?.id ?? n.hobby] ?? wahl(state, 'lieb1', n, THEMEN), rest = THEMEN.filter((t) => t !== l1), l2 = wahl(state, 'lieb2', n, rest), fad = wahl(state, 'fad', n, rest.filter((t) => t !== l2));
  return { lieb: [l1, l2], fad };
}
const vertraut = (S, L) => peekRelation(S.rel, L.name).familiarity >= 40; // wer das weiß, gewinnt den anderen leichter
export const kenntThemaVon = (S, L) => vertraut(S, L);
export const ironisch = (state, n) => erwachsen(n) && h(state, 'ironie', n.name) < 0.3;
export const versteht = (L, S) => { const r = peekRelation(L.rel, S.name); return r.affection >= 25 && r.familiarity >= 50; }; // Vertraute verstehen Ironie

// Nach jedem Gespräch (v3-lauf.js): ein Zuhörer versteht eine Absicht falsch
export function missverstandNach(state, rec) {
  const V = state.v3; if (V.missv.length >= 6) return;
  const t = (rec.turns ?? []).find((x) => !x.antwort && ['plaudern', 'kompliment', 'frage', 'erinnerung'].includes(x.intent)); if (!t) return;
  const S = npcByName(state, t.speaker), L = npcByName(state, t.listener); if (!S || !L || !erwachsen(S) || !erwachsen(L) || V.missv.some((m) => (m.a === S.name && m.b === L.name))) return;
  const r = peekRelation(L.rel, S.name), schlecht = schlechterTag(L);
  const p = R.missverstand + (r.trust < 35 ? R.missverstandNiedrigVertrauen : 0) + (schlecht ? R.missverstandSchlechterTag : 0);
  if (h(state, 'mv', rec.event ?? state.t, S.name, L.name) >= p) return;
  const scherz = h(state, 'mv-art', rec.event ?? state.t, S.name) < 0.4 || ironisch(state, S);
  const id = emit(state, { type: 'missverstaendnis-kraenkung', actor: L.name, about: S.name, cause: rec.event ?? null, reason: scherz ? (schlecht ? `hatte einen schlechten Tag und hat einen Scherz von ${S.name} als Kränkung verstanden` : `hat einen Scherz von ${S.name} als Kränkung verstanden, weil das Vertrauen noch gering ist`) : `hat eine freundlich gemeinte Frage von ${S.name} falsch verstanden`, text: `${L.name} versteht ${S.name} falsch und fühlt sich gekränkt` });
  adjust(L.rel, S.name, { affection: -2, trust: -1.5 }, state.t); stir(L, 'aerger', 12, { about: S.name, why: `hat ${S.name} falsch verstanden`, t: state.t });
  addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'missverstaendnis', feeling: -15, importance: 5, event: id, text: `${S.name} hat etwas gesagt, das mich gekränkt hat.` });
  V.missv.push({ a: S.name, b: L.name, art: scherz ? 'scherz' : 'absicht', tag: tagVon(state), ev: id }); v3Stat(state, 'missverstand');
}
// Ein klärendes Gespräch (Thema „aufklaeren“, v3-talk.js)
export function aufklaeren(state, S, L, cause) {
  const V = state.v3, i = V.missv.findIndex((m) => m.a === S.name && m.b === L.name); if (i < 0) return false;
  const m = V.missv[i]; V.missv.splice(i, 1);
  adjust(L.rel, S.name, { trust: 3, affection: 2 }, state.t); adjust(S.rel, L.name, { trust: 1, affection: 1 }, state.t); stir(L, 'dankbarkeit', 5, { about: S.name, why: `${S.name} hat das Missverständnis geklärt`, t: state.t });
  emit(state, { type: 'missverstaendnis-geklaert', actor: S.name, about: L.name, cause: m.ev ?? cause ?? null, reason: `wollte nicht, dass ${L.name} gekränkt bleibt, und hat erklärt, wie es gemeint war`, text: `${S.name} und ${L.name} klären ein Missverständnis` });
  addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'missverstaendnis', feeling: 20, importance: 6, text: `${S.name} hat mir erklärt, wie es gemeint war. Das hat gutgetan.` });
  v3Stat(state, 'missvGeklaert'); return true;
}
// Ironie im Gespräch: Vertraute verstehen sie, Fremde nehmen sie wörtlich
export function ironieDanach(state, S, L, cause) {
  if (versteht(L, S)) { adjust(S.rel, L.name, { affection: 0.6 }, state.t); adjust(L.rel, S.name, { affection: 0.6 }, state.t); v3Stat(state, 'ironieVerstanden'); return; }
  adjust(S.rel, L.name, { affection: -0.3 }, state.t); v3Stat(state, 'ironieWoertlich');
  const V = state.v3; if (V.missv.length >= 6 || V.missv.some((m) => m.a === S.name && m.b === L.name)) return;
  const id = emit(state, { type: 'ironie-woertlich', actor: L.name, about: S.name, cause: cause ?? null, reason: `kennt ${S.name} noch nicht gut genug, um Ironie zu erkennen, und hat die Bemerkung wörtlich genommen`, text: `${L.name} nimmt eine ironische Bemerkung von ${S.name} wörtlich` });
  V.missv.push({ a: S.name, b: L.name, art: 'ironie', tag: tagVon(state), ev: id });
}
// Nachts: alte Missverständnisse verblassen (die Kränkung bleibt), Zugezogene lernen Dorfwörter
export function redeNacht(state) {
  const V = state.v3, tag = tagVon(state);
  V.missv = V.missv.filter((m) => { const ok = tag - m.tag < R.missvFrist && npcByName(state, m.a) && npcByName(state, m.b); if (!ok) v3Stat(state, 'missvVerblasst'); return ok; });
  neueSehen(state, V, tag); woerterLernen(state, V, tag);
}
function neueSehen(state, V, tag) {
  for (const n of state.npcs) if (!V.bekannt.includes(n.name)) { V.bekannt.push(n.name); if (erwachsen(n) && !(n.eltern?.length)) V.neu[n.name] = tag; } // wer später ohne Eltern im Dorf dazukommt, ist zugezogen
  for (const z of Object.keys(V.neu)) if (!npcByName(state, z)) delete V.neu[z];
}
function woerterLernen(state, V, tag) {
  for (const z of Object.keys(V.neu)) {
    const n = npcByName(state, z); if (!n || !lebendig(n)) continue;
    for (const w of V.woerter) {
      if (w.kennt.includes(z) || tag <= w.tag) continue;
      const f = sortiert(state).filter((x) => x !== n && w.kennt.includes(x.name) && lebendig(x) && peekRelation(n.rel, x.name).affection >= 15).sort((a, b) => peekRelation(n.rel, b.name).affection - peekRelation(n.rel, a.name).affection)[0];
      if (!f || h(state, 'wort-l', tag, z, w.wort) >= R.wortLernen) continue;
      wortLernen(state, n, f, w, 'nachts'); break;
    }
    const alle = V.woerter.length >= 3 && V.woerter.every((w) => w.kennt.includes(z));
    if (alle && !nv(n).angekommen) { nv(n).angekommen = true; v3Stat(state, 'angekommen'); feel(n, 4, 'versteht die Redensarten des Dorfes', state.t); emit(state, { type: 'dorfsprache-angekommen', actor: z, reason: 'versteht jetzt die Wörter und Redensarten des Dorfes und gehört dazu', text: `${z} versteht die Dorfsprache von Kleinfeld` }); }
  }
}
export function wortLernen(state, n, von, w, wo) {
  if (w.kennt.includes(n.name)) return;
  w.kennt.push(n.name); decke(w.kennt, 14); v3Stat(state, 'wortGelernt'); adjust(n.rel, von.name, { familiarity: 1 }, state.t);
  emit(state, { type: 'dorfwort-gelernt', actor: n.name, about: von.name, cause: w.ev ?? null, reason: wo === 'nachts' ? `hat von ${von.name} gehört, was „${w.wort}“ im Dorf bedeutet` : `hat nachgefragt, als ${von.name} „${w.wort}“ sagte`, text: `${n.name} lernt das Dorfwort „${w.wort}“` });
}
export const describeRede = (state, n) => { const c = themenVon(state, n); const l = erwachsen(n) ? [`blüht auf bei: ${c.lieb.join(', ')}; ermüdet bei: ${c.fad}`] : []; if (ironisch(state, n)) l.push('sagt manchmal das Gegenteil von dem, was gemeint ist'); const m = (state.v3?.missv ?? []).filter((x) => x.b === n.name).map((x) => `fühlt sich von ${x.a} missverstanden gekränkt`); return [...l, ...m]; };
