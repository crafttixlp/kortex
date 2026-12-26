// Zusätze zu den Gesprächen (talk.js ruft dieses Modul auf): Wahlwerbung (werben), Dorfglauben im Überzeugungsversuch und Spannung.
// Zahlen entscheiden, Text entsteht aus Satzbausteinen. Importiert bewusst nicht sim.js und nicht talk.js.
import { pick } from './rng.js';
import { withX } from './util.js';
import { emit } from './events.js';
import { adjust } from './relations.js';
import { ehrgeiz, stimmeOf } from './macht.js';
import { campaigners, campaign, promiseWish } from './wahl.js';
import { pitchOf, pitchEffect, tension } from './bekehrung.js';
import { beliefById, claimOf } from './glaube.js';
import { rechtScores, regelChoice, secretChoice, rechtAlt, rechtSummary, afterRecht, EXTRA_KINDS } from './talk-recht.js';
import { MENSCH_KINDS, menschScores, menschChoice, menschAlt, menschSummary, afterMensch } from './talk-mensch.js'; // Erinnerung, Zwiespalt, Abendgedanke
import { DORF_KINDS, dorfScores, dorfChoice, dorfAlt, dorfSummary, afterDorf } from './talk-dorf.js'; // Kultur, Dorffragen, Träume
import { rede } from './sprache/index.js'; // Sprachkern
import { JAHR_KINDS } from './jahr-talk.js'; // Themen des Jahreslaufs (aus m3Choice)
import { WISSEN_KINDS } from './wissen-talk.js'; // Themen aus Wissen und Werken (aus m3Choice)
import { LEBEN_KINDS } from './leben-talk.js'; // Insiderwitze (aus m3Choice)
import { FEIN_KINDS } from './fein-talk.js';
import { V2_KINDS } from './v2-talk.js';
import { V3_KINDS } from './v3-talk.js';
import { TIEF_KINDS } from './tief-talk.js';
import { ERW_KINDS } from './erw-talk.js'; // Gewohnheiten, Andenken, Wettbewerb (aus m3Choice)
import { WELTLAUF_KINDS } from './welt-rede.js'; // Gewohnheiten, Andenken, Wettbewerb (aus m3Choice)
import { V1_KINDS } from './v1-talk.js'; // Vertiefungen 14b (aus m3Choice)
import { ZUS_KINDS } from './zus-talk.js'; // Zusammenleben 14a (aus m3Choice)
import { STIMMEN_KINDS } from './stimmen-talk.js'; // Mitgehörtes und Zettel (aus m3Choice)
import { M2_KINDS, m2Scores, m2Choice, m2Alt, m2Summary, afterM2 } from './talk-mensch2.js'; // Wetter, Eigenheiten, Vermutungen, Launen
import { M3_KINDS, m3Scores, m3Choice, m3Alt, m3Summary, afterM3 } from './menschlich3.js'; // Groll, Wiedersehen, Prägung, Krise, Rolle
import { RAUSCH_KINDS, rauschScores, rauschChoice, rauschAlt, rauschSummary, afterRausch } from './talk-rausch.js'; // Sorge ansprechen (Rauschmittel)

export { secretChoice };
export const isExtra = (topic) => EXTRA_KINDS.includes(topic?.kind) || DORF_KINDS.includes(topic?.kind) || MENSCH_KINDS.includes(topic?.kind) || M2_KINDS.includes(topic?.kind) || M3_KINDS.includes(topic?.kind) || RAUSCH_KINDS.includes(topic?.kind); // Themen, die dieses Modul sprechen lässt
const RECHT = ['regel', 'geheimnis', 'nachfrage']; // Dorfregeln und Geheimnisse (talk-recht.js)

const FRICTION = 0.08;
const WHAT = { fest: 'ein Fest', schulden: 'weniger Streit um Schulden', ruhe: 'Ruhe im Park' };

// Verändert die Nutzenwerte s (Absicht → 0..1): werben, Glaube im Überzeugungsversuch, Spannung, Ansehen der Dorfstimme
export function extraScores(state, speaker, listener, s) {
  s.werben = campaigners(state).includes(speaker.name) && !campaigners(state).includes(listener.name) ? Math.min(0.8, 0.55 + 0.2 * ehrgeiz(state, speaker)) : 0;
  const pitch = state.glaube?.beliefs.length ? pitchOf(state, speaker, listener) : null;
  if (pitch) s.ueberzeugen = Math.max(s.ueberzeugen, pitch.score);
  if (state.glaube?.beliefs.length && tension(state, speaker, listener)) { s.spott += FRICTION; if (s.ueberzeugen > 0) s.ueberzeugen += FRICTION; }
  rechtScores(state, speaker, listener, s); // Dorfregeln und Geheimnisse
  dorfScores(state, speaker, listener, s); // Kultur, Dorffragen, Träume
  menschScores(state, speaker, listener, s); // Zwiespalt und Abendgedanke
  m2Scores(state, speaker, listener, s); // schlechter Tag, Eigenheiten, Vermutungen
  rauschScores(state, speaker, listener, s); // Sorge um jemanden, der zu viel nimmt
  m3Scores(state, speaker, listener, s); // Krise, Groll, Prägung, Rolle je nach Gegenüber
  if (stimmeOf(state) === listener.name) { s.kompliment += s.kompliment > 0 ? 0.05 : 0; s.gruss += s.gruss > 0 ? 0.05 : 0; }
}

// Absicht werben oder ueberzeugen mit Glaubensthema: { intent, topic, reason } oder null (pt = Haltungsthema des Sprechers, falls vorhanden)
export function extraChoice(state, speaker, listener, intent, ptStrength = null) {
  const L = listener.name, rg = intent === 'ueberzeugen' ? regelChoice(state, speaker, listener) : null;
  if (rg && (ptStrength == null || rg.score > ptStrength)) return rg.choice;
  const sg = rauschChoice(state, speaker, listener, intent); // Sorge ansprechen
  if (sg) return sg;
  const m3 = m3Choice(state, speaker, listener, intent); // Beistand, Groll, Wiedersehen, Krise, Prägung, Rolle
  // Ein Thema des Jahreslaufs (Jahreszeit, Vorrat, Feiertag, Baustelle) weicht einem Dorfthema (Kultur, Traum): sonst verdrängt es die Weitergabe
  // von Sprüchen und Liedern, und kaum etwas wird Dorfgut (gemessen über 24 Startzahlen, 120 Tage: Kultur benutzt 244 statt 287, Dorfgut in 7 statt
  // 18 Dörfern; so 330 und 19). Ohne Jahreslauf gibt es kein Jahresthema, dort bleibt alles wie vorher.
  if (m3 && (JAHR_KINDS.includes(m3.topic.kind) || WISSEN_KINDS.includes(m3.topic.kind) || LEBEN_KINDS.includes(m3.topic.kind) || FEIN_KINDS.includes(m3.topic.kind) || STIMMEN_KINDS.includes(m3.topic.kind) || V2_KINDS.includes(m3.topic.kind) || V1_KINDS.includes(m3.topic.kind) || ZUS_KINDS.includes(m3.topic.kind) || V3_KINDS.includes(m3.topic.kind) || ERW_KINDS.includes(m3.topic.kind) || WELTLAUF_KINDS.includes(m3.topic.kind) || TIEF_KINDS.includes(m3.topic.kind))) return dorfChoice(state, speaker, listener, intent, ptStrength) ?? m3;
  if (m3) return m3;
  const mc = menschChoice(state, speaker, listener, intent); // Erinnerung in erinnerter Fassung, Zwiespalt, Abendgedanke
  if (mc) return mc;
  const dc = dorfChoice(state, speaker, listener, intent, ptStrength);
  const m2 = m2Choice(state, speaker, listener, intent, !!dc); // Wetter, Eigenheiten, Hilfe, Aussprache, Launen (neben einem Dorfthema nur selten)
  if (m2) return m2;
  if (dc) return dc;
  if (intent === 'werben') return { intent, topic: { kind: 'wahl', promise: promiseWish(state, speaker, listener) }, reason: `will Dorfstimme werden und wirbt um die Stimme von ${L}` };
  if (intent === 'ueberzeugen' && state.glaube?.beliefs.length) {
    const p = pitchOf(state, speaker, listener);
    if (p && (ptStrength == null || p.score > ptStrength)) return { intent, topic: { kind: 'glaube', id: p.b.id, against: p.against }, reason: p.against ? `hält nichts von „${p.b.saying}“ und wollte ${L} davon abbringen` : `glaubt daran, dass ${claimOf(p.b)}, und wollte ${L} davon erzählen` };
  }
  return null;
}

// Alter Baustein (zweiter Zufallsstrom wie bisher), dann formuliert der Sprachkern (ohne Zufallszahlen)
const EXTRA_INTENT = { wahl: 'werben', glaube: 'ueberzeugen', regel: 'ueberzeugen', dorffrage: 'ueberzeugen', nachfrage: 'frage', fassung: 'erinnerung' };
export const extraPhrase = (state, speaker, listener, topic, ctx = {}) => rede(state, speaker, listener, ctx.intent ?? EXTRA_INTENT[topic.kind] ?? (topic.kind === 'geheimnis' ? (topic.op === 'verrat' ? 'geruecht' : 'klagen') : 'plaudern'), topic, withX(state, () => phrase(state, speaker, listener, topic)), ctx);
function phrase(state, speaker, listener, topic) {
  const L = listener.name;
  if (RECHT.includes(topic.kind)) return rechtAlt(state, speaker, listener, topic);
  if (DORF_KINDS.includes(topic.kind)) return dorfAlt(state, speaker, listener, topic);
  if (MENSCH_KINDS.includes(topic.kind)) return menschAlt(state, speaker, listener, topic);
  if (M2_KINDS.includes(topic.kind)) return m2Alt(state, speaker, listener, topic);
  if (M3_KINDS.includes(topic.kind)) return m3Alt(state, speaker, listener, topic);
  if (RAUSCH_KINDS.includes(topic.kind)) return rauschAlt(state, speaker, listener, topic);
  if (topic.kind === 'wahl') {
    const T = {
      null: [`Ich würde gern Dorfstimme werden, ${L}. Kann ich auf dich zählen?`, `Denk bei der Wahl an mich, ${L}.`, `${L}, ich bitte um deine Stimme für das Amt der Dorfstimme.`],
      fest: [`Wenn ich Dorfstimme werde, ${L}, gibt es ein Fest.`, `Gib mir deine Stimme, ${L}, dann feiern wir bald zusammen.`, `Mit mir als Dorfstimme wird gefeiert, ${L}.`],
      schulden: [`Als Dorfstimme sorge ich dafür, ${L}, dass Schulden weniger Streit machen.`, `Wähl mich, ${L}, dann kümmere ich mich um Streit ums Geld.`, `Ich helfe beim Schlichten, ${L}, wenn du mich wählst.`],
      ruhe: [`Als Dorfstimme halte ich den Park ruhig, ${L}.`, `Wähl mich, ${L}, dann bleibt es im Park friedlich.`, `Mir liegt die Ruhe im Park am Herzen, ${L}.`],
    };
    return pick(state, T[topic.promise ?? 'null']);
  }
  const b = beliefById(state, topic.id), say = b?.saying ?? 'Es gibt mehr als Zufall.';
  return pick(state, topic.against
    ? [`Glaub das nicht, ${L}: Das ist nur Zufall.`, `${L}, an dem Gerede ist nichts dran.`, `Ich halte nichts davon, ${L}. Zufall, mehr nicht.`]
    : [`Hör mal, ${L}: ${say}`, `Ich sag dir, ${L}: ${say}`, `Mir ist aufgefallen, ${L}: ${say}`]);
}

// Wirkung: werben verschiebt die Unterstützung, ein Glaubensgespräch kann annehmen oder zweifeln lassen
export function extraEffect(state, speaker, listener, topic) {
  if (RECHT.includes(topic.kind) || DORF_KINDS.includes(topic.kind) || MENSCH_KINDS.includes(topic.kind) || M2_KINDS.includes(topic.kind) || M3_KINDS.includes(topic.kind) || RAUSCH_KINDS.includes(topic.kind)) return { changes: [] }; // die Wirkung kommt nach dem Gespräch (afterTalk), wenn das Ereignis feststeht
  if (topic.kind === 'wahl') { const r = campaign(state, speaker, listener, topic.promise); return { changes: r.changes, extra: r.promise ? { type: 'versprechen', promise: r.promise } : null }; }
  const r = pitchEffect(state, speaker, listener, topic);
  return { changes: [], extra: r.extra ?? null };
}
export const extraSummary = (t) => (RAUSCH_KINDS.includes(t.topic.kind) ? rauschSummary(t) : M3_KINDS.includes(t.topic.kind) ? m3Summary(t) : M2_KINDS.includes(t.topic.kind) ? m2Summary(t) : MENSCH_KINDS.includes(t.topic.kind) ? menschSummary(t) : DORF_KINDS.includes(t.topic.kind) ? dorfSummary(t) : RECHT.includes(t.topic.kind) ? rechtSummary(t) : t.topic.kind === 'wahl' ? `um die Stimme von ${t.listener} geworben` : `${t.listener} von einem Dorfglauben erzählt`);

// Nach dem Gespräch (cause = das Gesprächsereignis): Versprechen und Bekehrung ins Protokoll, Reibung zwischen Gläubigen und Skeptikern
export function afterTalk(state, rec, a, b) {
  afterRecht(state, rec); // Regeln, Geheimnisse, Lügen
  afterDorf(state, rec); // Kultur weitergeben, Haltung zur Dorffrage, Träume
  afterM2(state, rec, a, b); // Vermutungen bilden, Eigenheiten, Aussprache, Peinlichkeiten
  afterM3(state, rec, a, b); // Wiedersehen, Beistand, Groll ansprechen, Entschuldigung annehmen
  afterMensch(state, rec); // Erzähltes merken, Streit und Berichtigung, Rat, Lob und Spott fürs Selbstbild
  afterRausch(state, rec); // Sorge: Einsicht, Ausweichen oder Lüge
  for (const x of rec.extras ?? []) {
    if (x.type === 'versprechen') {
      const p = x.promise;
      p.eventId = emit(state, { type: 'versprechen', actor: p.by, about: p.to, cause: rec.event, reason: `will Dorfstimme werden und wirbt um die Stimme von ${p.to}`, text: `${p.by} verspricht ${p.to}: ${WHAT[p.what]}` });
    } else emit(state, { ...x, cause: rec.event });
  }
  if (state.glaube?.beliefs.length && tension(state, a, b)) {
    adjust(a.rel, b.name, { affection: -1 }, state.t); adjust(b.rel, a.name, { affection: -1 }, state.t);
    state.glaubeStats.spannung = (state.glaubeStats.spannung || 0) + 1;
  }
}
