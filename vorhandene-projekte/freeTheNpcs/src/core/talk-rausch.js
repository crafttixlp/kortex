// Gesprächsstoff „Sorge ansprechen“ (talk-extra.js ruft dieses Modul auf): wer sich um jemanden sorgt, der zu viel nimmt, spricht ihn darauf an.
// Das kann dessen Einsicht (den Wunsch aufzuhören) wecken; wer etwas zu verbergen hat, kann auch ausweichen oder lügen.
// Zahlen entscheiden, Text aus Satzbausteinen. Importiert bewusst nicht sim.js und nicht talk.js.
import { pick } from './rng.js';
import { withX, npcNamed } from './util.js';
import { emit } from './events.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { erwachsen, verwandt } from './leben.js';
import { decideLie } from './luege.js';
import { rede, reich } from './sprache/index.js';
import { MITTEL, DAY, an, clamp, abhaengig, hauptStoff, rr, rstat } from './rausch-daten.js';

export const RAUSCH_KINDS = ['sorge'];

// Hat S Grund, sich um L zu sorgen (und darf es ansprechen)? { m, a, fam, genesen } oder null
export function sorgeGrund(state, S, L) {
  if (!an(state) || S === L || !erwachsen(S) || !erwachsen(L)) return null;
  const rl = L.rausch, rs = S.rausch, k = rl?.kennt?.[S.name], fam = verwandt(state, S, L);
  if (!rl || !rs || !(k || fam)) return null;
  const auffaellig = rl.notableAt.filter((t) => state.t - t < 14 * DAY).length >= 2 || rl.konsumAt.filter((t) => state.t - t < 7 * DAY).length >= 6;
  const m = abhaengig(L) ?? rl.entzug?.mittel ?? (auffaellig ? k?.mittel ?? hauptStoff(rl) : null);
  if (!m || (!abhaengig(L) && !rl.entzug && !auffaellig)) return null;
  const a = peekRelation(S.rel, L.name).affection, genesen = rs.frei.length > 0;
  if (a < (fam ? 15 : genesen ? 10 : 30) || state.t - (rs.sorgeAt[L.name] ?? -Infinity) < 8 * DAY) return null;
  return { m, a, fam, genesen };
}
export function rauschScores(state, S, L, s) { if (sorgeGrund(state, S, L)) s.ueberzeugen = Math.max(s.ueberzeugen, 0.62); }
export function rauschChoice(state, S, L, intent) {
  const g = intent === 'ueberzeugen' ? sorgeGrund(state, S, L) : null;
  return g && { intent, topic: { kind: 'sorge', m: g.m }, reason: `macht sich Sorgen um ${L.name}, weil ${L.name} zu oft ${MITTEL[g.m].name} nimmt, und will ${L.name} darauf ansprechen` };
}
// Alter Baustein (Rückfall und Einstellung „einfach“); im reichen Modus formuliert der Sprachkern
export function rauschAlt(state, S, L, topic) {
  const n = L.name, K = MITTEL[topic.m].kurz, g = sorgeGrund(state, S, L), fam = g?.fam ?? verwandt(state, S, L), gen = S.rausch.frei.length > 0;
  const T = [`${n}, ich mache mir Sorgen um dich. Das mit dem ${K} tut dir nicht gut.`, `Ehrlich gesagt, ${n}: Ich sehe, wie oft du ${K} nimmst. Kann ich dir helfen?`, `${n}, so kenne ich dich gar nicht. Was ist mit dem ${K}?`];
  if (fam) T.push(`${n}, wir gehören zusammen. Ich sehe, dass es dir mit dem ${K} nicht gut geht.`);
  if (gen) T.push(`Ich kenne das, ${n}. Ich bin selbst vom ${K} losgekommen. Du musst da nicht allein durch.`);
  return pick(state, gen ? T.slice(-1) : T);
}
export const rauschSummary = (t) => `sich Sorgen um ${t.listener} gemacht und es angesprochen`;

// Nach dem Gespräch (cause = das Gesprächsereignis)
export function afterRausch(state, rec) {
  withX(state, () => {
    for (const t of (rec.turns ?? []).filter((x) => !x.antwort)) {
      const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener);
      if (S && L && t.topic?.kind === 'sorge') sorge(state, rec, S, L, t.topic);
    }
  });
}
function sorge(state, rec, S, L, tp) {
  const rs = rr(S), rl = rr(L), M = MITTEL[tp.m], trust = peekRelation(L.rel, S.name).trust, genesen = rs.frei.length > 0, fam = verwandt(state, S, L);
  rs.sorgeAt[L.name] = state.t;
  const sec = (L.secrets ?? []).find((s) => s.kind === 'rausch');
  const lie = sec && decideLie(state, L, S, sec, { kind: 'konsum', claim: 'Ach was, ich nehme kaum etwas.', fact: `${L.name} nimmt kaum etwas`, truth: `${L.name} nimmt regelmäßig ${M.name}`, sub: `${L.name} regelmäßig ${M.name} nimmt`, about: L.name, cause: rec.event });
  const id = emit(state, { type: 'sorge', actor: S.name, about: L.name, cause: rec.event, reason: `${fam ? 'gehört zur Familie von' : 'mag'} ${L.name} und sieht, dass ${L.name} zu oft ${M.name} nimmt (Zuneigung ${Math.round(peekRelation(S.rel, L.name).affection)})`, text: `${S.name} spricht ${L.name} auf ${M.kurz} an` });
  rstat(state, 'sorge');
  if (lie) {
    rl.einsicht = clamp(rl.einsicht + 0.03, 0, 1);
  } else {
    rl.einsicht = clamp(rl.einsicht + 0.2 * (0.4 + 0.6 * trust / 100) * (genesen ? 1.5 : 1), 0, 1);
    adjust(L.rel, S.name, { trust: 2, affection: 1 }, state.t); stir(L, 'dankbarkeit', 8, { about: S.name, why: `hat von ${S.name} ein offenes Wort über ${M.name} gehört`, t: state.t });
  }
  antwort(state, rec, S, L, tp, lie, rl.einsicht);
  adjust(S.rel, L.name, { familiarity: 1 }, state.t);
  addEpisode(S.mem, { t: state.t, who: [L.name], kind: 'rausch', feeling: 0, importance: 4, event: id, text: `Ich habe ${L.name} auf ${M.kurz} angesprochen.` });
  addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'rausch', feeling: lie ? -5 : 10, importance: 4, event: id, text: `${S.name} hat sich Sorgen um mich gemacht und mich auf ${M.kurz} angesprochen.` });
}

// Die Antwort auf die Sorge (nur Text): Leugnen, wenn gelogen wurde, sonst je nach Einsicht. Im reichen Modus hängt sie an das Zögern
// direkt nach der Sorge; sonst kommt sie als nachgeschobene Antwort (antwort: true) ins Gespräch. Im Modus „einfach“ nur die Lüge wie bisher.
function antwort(state, rec, S, L, tp, lie, einsicht) {
  const alt = 'Ach was, ich nehme kaum etwas.', reason = lie ? `will nicht zugeben, dass ${L.name} regelmäßig ${MITTEL[tp.m].name} nimmt` : 'ist ehrlich und gibt es zu';
  if (!reich(state)) { if (lie) rec.turns.push({ speaker: L.name, listener: S.name, intent: 'plaudern', topic: { kind: 'allgemein' }, antwort: true, text: alt, reason }); return; }
  const stufe = lie ? 'luege' : einsicht >= 0.55 || L.rausch?.entzug ? 'einsicht' : einsicht >= 0.3 ? 'zweifel' : 'ausweichen', ziel = {};
  const text = rede(state, L, S, 'aussage', { kind: 'aussage', luege: !!lie, kern: alt, sorge: { stufe, m: tp.m }, ref: { typ: 'rausch', npc: L.name, m: tp.m } }, lie ? alt : 'Vielleicht hast du recht.', { ziel });
  const q = rec.turns.findIndex((t) => t.topic === tp), z = q >= 0 ? rec.turns[q + 1] : null;
  if (z && z.speaker === L.name && z.inhalt?.bezug?.art === 'zoegern') {
    z.text = `${z.text} ${text}`;
    if (ziel.inhalt) z.inhalt.belege = [...(z.inhalt.belege ?? []), ...(ziel.inhalt.belege ?? [])];
    return;
  }
  rec.turns.push({ speaker: L.name, listener: S.name, intent: 'plaudern', topic: { kind: 'allgemein' }, antwort: true, text, reason, ...(ziel.inhalt ? { inhalt: ziel.inhalt } : {}) });
}
