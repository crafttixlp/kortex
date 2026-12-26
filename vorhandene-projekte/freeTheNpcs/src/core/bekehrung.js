// Weitergabe des Glaubens im Gespräch: Annehmen, Zweifeln und Spannung zwischen Gläubigen und Skeptikern. Entscheidung nach Zahlen.
import { rnd } from './rng.js';
import { withX } from './util.js';
import { peekRelation } from './relations.js';
import { lessonWeight } from './learning.js';
import { glaubensneigung, living, beliefById, striking, matches, claimOf, whereOf, bump, dropFollower, glaubeStat, START_FOLLOWER, DAY } from './glaube.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const ADOPT_MIN = 0.2, PITCH_PAUSE = 7 * DAY, TALK_MIN_FAM = 20, SPEAK_MIN = 50;

// Eigene starke Erlebnisse des Zuhörers (letzte 30 Tage) zum Umstand: { fit, against } nach Vorzeichen des Glaubens
function ownExperience(state, L, b) {
  let fit = 0, against = 0;
  for (const ep of L.mem.episodes) if (striking(ep, state.t) && matches(ep, b.circumstance)) { if (Math.sign(ep.feeling) === (b.sign === 'glück' ? 1 : -1)) fit++; else against++; }
  return { fit, against };
}
// Wie bereit L ist, S zu glauben (Annehmen) bzw. S zu widersprechen (Zweifeln), jeweils ohne Zufall
export function adoptionScore(state, L, S, b) {
  const r = peekRelation(L.rel, S.name), own = ownExperience(state, L, b);
  return 0.35 * clamp((r.trust - 30) / 70, -1, 1) + 0.3 * clamp(r.affection / 100, -1, 1) + (L.vorbild && b.followers[L.vorbild] != null ? 0.2 : 0) + 0.4 * (glaubensneigung(L) - 0.4)
    + 0.08 * Math.min(2, own.fit) - 0.1 * Math.min(3, own.against) - 0.5 * Math.max(0, -lessonWeight(L, 'tratsch', S.name));
}
export const doubtScore = (state, L, S, b) => {
  const r = peekRelation(L.rel, S.name), own = ownExperience(state, L, b);
  return 0.35 * clamp((r.trust - 30) / 70, -1, 1) + 0.3 * clamp(r.affection / 100, -1, 1) + 0.1 * Math.min(3, own.against) + 0.25 * (0.6 - glaubensneigung(L)) - 0.15 * (b.followers[L.name] ?? 0) / 100 - 0.1;
};

// Der Sprecher möchte etwas weitergeben: { b, against, score } oder null
export function pitchOf(state, S, L) {
  if (peekRelation(S.rel, L.name).familiarity < TALK_MIN_FAM) return null;
  let best = null;
  for (const b of living(state)) {
    const cS = b.followers[S.name], pitched = state.t - (S.glaube.pitched[`${b.id}|${L.name}`] ?? -Infinity) < PITCH_PAUSE;
    if (pitched) continue;
    const spread = cS >= SPEAK_MIN && b.followers[L.name] == null && !L.glaube.skeptic[b.id] ? { b, against: false, score: 0.15 + 0.3 * cS / 100 } : null;
    const against = S.glaube.skeptic[b.id] && b.followers[L.name] != null && b.followers[L.name] >= 20 ? { b, against: true, score: 0.2 + 0.1 * (1 - glaubensneigung(S)) } : null;
    for (const c of [spread, against]) if (c && (!best || c.score > best.score)) best = c;
  }
  return best;
}

// Wirkung des Gesprächs: gibt { extra } zurück (ein Ereignis für social.talk) oder nichts
export const pitchEffect = (state, S, L, topic) => withX(state, () => pitch(state, S, L, topic));
function pitch(state, S, L, topic) {
  const b = beliefById(state, topic.id);
  if (!b) return {};
  S.glaube.pitched[`${b.id}|${L.name}`] = state.t;
  const r = peekRelation(L.rel, S.name);
  if (topic.against) { // der Skeptiker redet dem Gläubigen den Glauben aus
    if (doubtScore(state, L, S, b) + rnd(state, -0.05, 0.05) >= ADOPT_MIN) {
      bump(state, L, b, -8, state.t); glaubeStat(state, 'ausgeredet');
      if (b.followers[L.name] < 10) dropFollower(state, L, b, `hat von ${S.name} gehört, dass nichts dahinter steckt, und glaubt nicht mehr daran`);
    }
    return {};
  }
  const sc = adoptionScore(state, L, S, b) + rnd(state, -0.05, 0.05);
  if (sc >= ADOPT_MIN) {
    b.followers[L.name] = Math.max(b.followers[L.name] ?? 0, START_FOLLOWER); b.last[L.name] = state.t; glaubeStat(state, 'angenommen');
    if (L.glaube.ever) return {};
    L.glaube.ever = true; glaubeStat(state, 'bekehrung');
    const own = ownExperience(state, L, b), first = r.trust >= 50 ? `vertraut ${S.name}` : r.affection >= 25 ? `mag ${S.name}` : `hört ${S.name} aufmerksam zu`;
    return { extra: { type: 'bekehrung', actor: L.name, about: S.name, reason: `${first} und ${own.fit ? `hat selbst ${b.sign === 'glück' ? 'Gutes' : 'Schlimmes'} ${whereOf(b.circumstance)} erlebt` : 'ist offen für solche Gedanken'}`, text: `${L.name} glaubt jetzt auch, dass ${claimOf(b)}` } };
  }
  if ((r.affection < -5 || r.trust < 30) && glaubensneigung(L) < 0.5 && !L.glaube.skeptic[b.id]) { L.glaube.skeptic[b.id] = true; glaubeStat(state, 'skeptiker'); }
  return {};
}

// Spannung: Anhänger gegen Skeptiker oder zwei Glauben mit entgegengesetztem Vorzeichen zum selben Umstand
export function tension(state, a, b) {
  for (const x of living(state)) {
    for (const [p, q] of [[a, b], [b, a]]) {
      if (x.followers[p.name] != null && q.glaube.skeptic[x.id]) return true;
      if (x.followers[p.name] == null) continue;
      for (const y of living(state)) if (y !== x && y.followers[q.name] != null && y.circumstance.kind === x.circumstance.kind && y.circumstance.key === x.circumstance.key && y.sign !== x.sign) return true;
    }
  }
  return false;
}
