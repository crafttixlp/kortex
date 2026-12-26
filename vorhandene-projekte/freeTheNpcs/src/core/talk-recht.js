// Gesprächsstoff für Dorfregeln und Geheimnisse (talk-extra.js ruft dieses Modul auf).
// Zahlen entscheiden, Text entsteht aus Satzbausteinen. Der Text beim Anvertrauen und Weitererzählen nennt nie, worum es geht;
// der volle Inhalt steht im Grund des Gesprächs (Inspektor, Protokoll). Importiert bewusst nicht sim.js und nicht talk.js.
import { pick, rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { isStimme } from './macht.js';
import { ruleKind, regeltreue, activeRule, note, stance } from './recht.js';
import { recordViolation, fulfilOwe } from './verstoss.js';
import { confideWish, betrayWish, confide, betray, secretOf } from './geheimnis.js';
import { decideLie, onMock } from './luege.js';
import { rede, reich } from './sprache/index.js';

const DAY = 1440, ASK_WINDOW = 5 * DAY;
export const EXTRA_KINDS = ['wahl', 'glaube', 'regel', 'geheimnis', 'nachfrage'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const open = (state, n) => state.recht?.proposals.find((p) => p.by === n.name && p.status === 'offen') ?? null;
// Ein Ziel ist im Dorf bekannt: wer den anderen gut kennt, fragt in der Woche danach, wie es ausging
const goalAsk = (state, speaker, listener) => { const g = listener.goalsDone?.at(-1); return g && state.t - g.t < 7 * DAY && peekRelation(speaker.rel, listener.name).familiarity >= 30 && state.t - (speaker.geh?.asked?.[`ziel|${listener.name}`] ?? -Infinity) > 7 * DAY ? g : null; };
const waitedFor = (state, speaker, listener) => { const w = speaker.geh?.waited?.[listener.name]; return w && state.t - w.t < ASK_WINDOW && state.t - (speaker.geh.asked?.[listener.name] ?? -Infinity) > ASK_WINDOW ? w : null; };

// ---------- Nutzenwerte ----------
export function rechtScores(state, speaker, listener, s) {
  const p = open(state, speaker);
  if (p && listener.recht?.heard?.[p.id] == null) s.ueberzeugen = Math.max(s.ueberzeugen, 0.45 + (isStimme(state, listener.name) ? 0.2 : 0));
  if (speaker.action === 'social' && activeRule(state, 'kein-spott')) s.spott = Math.max(0, s.spott - 0.25 * regeltreue(state, speaker, 'kein-spott'));
  if (speaker.recht?.owes.some((o) => o.to === listener.name)) s.entschuldigung = Math.max(s.entschuldigung, 0.7);
  const c = confideWish(state, speaker, listener);
  if (c) s.klagen = Math.max(s.klagen, Math.min(0.75, c.desire));
  const b = betrayWish(state, speaker, listener);
  if (b) s.geruecht = Math.max(s.geruecht, clamp(0.3 + 0.5 * b.score, 0.3, 0.8));
  if (waitedFor(state, speaker, listener)) s.frage = Math.max(s.frage, 0.7);
  else if (goalAsk(state, speaker, listener)) s.frage = Math.max(s.frage, 0.6);
}
// Überzeugen für den eigenen Vorschlag: { choice, score } oder null
export function regelChoice(state, speaker, listener) {
  const p = open(state, speaker);
  if (!p || listener.recht?.heard?.[p.id] != null) return null;
  return { score: 0.45, choice: { intent: 'ueberzeugen', topic: { kind: 'regel', id: p.id, kindOf: p.kind, aufhebung: p.aufhebung != null }, reason: `${p.aufhebung != null ? 'will eine Regel abschaffen' : 'will eine Regel im Dorf'} (${ruleKind(state, p.kind).label}) und wirbt bei ${listener.name} dafür` } };
}
// Anvertrauen (klagen), Weitererzählen (geruecht), Nachfragen (frage): { intent, topic, reason } oder null
export function secretChoice(state, speaker, listener, intent) {
  const L = listener.name;
  if (intent === 'klagen') {
    const c = confideWish(state, speaker, listener);
    return c && { intent, topic: { kind: 'geheimnis', op: 'anvertrauen', id: c.secret.id, owner: speaker.name }, reason: `vertraut ${L} und wollte sich ein Geheimnis von der Seele reden: ${c.secret.fact}` };
  }
  if (intent === 'geruecht') {
    const b = betrayWish(state, speaker, listener);
    return b && { intent, topic: { kind: 'geheimnis', op: 'verrat', id: b.secret.id, owner: b.secret.owner, about: b.secret.owner, motive: b.motive }, reason: `${b.motive} und wollte ${L} weitererzählen, was ${b.secret.owner} im Vertrauen gesagt hat` };
  }
  if (intent !== 'frage') return null;
  if (waitedFor(state, speaker, listener)) return { intent, topic: { kind: 'nachfrage', sub: 'warum', about: L }, reason: `wartete bei einer Verabredung vergeblich auf ${L} und wollte wissen, warum` };
  if (goalAsk(state, speaker, listener)) return { intent, topic: { kind: 'nachfrage', sub: 'ziel', about: L }, reason: `weiß, dass ${L} sich ein Ziel gesetzt hatte, und wollte wissen, wie es gelaufen ist` };
  const friend = state.npcs.filter((x) => x.name !== L && x !== speaker).sort((a, b) => peekRelation(speaker.rel, b.name).affection - peekRelation(speaker.rel, a.name).affection)[0];
  if (friend && peekRelation(speaker.rel, friend.name).affection >= 30 && withX(state, () => rnd(state, 0, 1)) < 0.4) return { intent, topic: { kind: 'nachfrage', sub: 'meinung', about: friend.name }, reason: `mag ${friend.name} und wollte wissen, was ${L} von ${friend.name} hält` };
  return null;
}

// ---------- Text ----------
// Text: alter Baustein (Rückfall), formuliert vom Sprachkern
export const rechtPhrase = (state, speaker, listener, topic, ctx = {}) => rede(state, speaker, listener, ctx.intent ?? (topic.kind === 'regel' ? 'ueberzeugen' : topic.kind === 'nachfrage' ? 'frage' : topic.op === 'verrat' ? 'geruecht' : 'klagen'), topic, rechtAlt(state, speaker, listener, topic), ctx);
export function rechtAlt(state, speaker, listener, topic) {
  const L = listener.name, X = topic.about ?? '';
  return withX(state, () => {
    if (topic.kind === 'regel') {
      const k = ruleKind(state, topic.kindOf);
      return pick(state, topic.aufhebung
        ? [`Die Regel „${k.label}“ macht mehr Ärger als Nutzen, ${L}. Wir sollten die Regel abschaffen.`, `Hör mal, ${L}: Mit „${k.label}“ hat sich das Dorf keinen Gefallen getan.`, `${L}, lass uns die Regel „${k.label}“ wieder aufheben.`]
        : [`Wir sollten im Dorf eine Regel haben, ${L}: ${k.beschluss}.`, `Mich ärgert das schon lange, ${L}. ${k.beschluss} – das wäre gerecht.`, `Was hältst du davon, ${L}? ${k.beschluss}.`]);
    }
    if (topic.kind === 'nachfrage') {
      return pick(state, topic.sub === 'warum'
        ? [`Sag mal, ${L}, warum bist du neulich nicht gekommen?`, `${L}, ich habe auf dich gewartet. Was war los?`, `Wo warst du, ${L}? Wir waren doch verabredet.`]
        : topic.sub === 'ziel' ? [`Und, ${L}, wie ist es mit deinem Ziel gelaufen?`, `${L}, hast du es geschafft, was du dir vorgenommen hattest?`, `Erzähl mal, ${L}: Hat das mit deinem Vorhaben geklappt?`]
        : [`Was hältst du eigentlich von ${X}, ${L}?`, `Magst du ${X}, ${L}?`, `Wie kommst du mit ${X} aus, ${L}?`]);
    }
    return pick(state, topic.op === 'verrat'
      ? [`Ich weiß da etwas über ${X}, ${L}. Aber von mir hast du es nicht.`, `${L}, unter uns: Über ${X} gibt es etwas, das du wissen solltest.`, `Du darfst es nicht weitersagen, ${L}, aber es geht um ${X}.`]
      : [`Das bleibt bitte unter uns, ${L}.`, `${L}, ich muss dir etwas anvertrauen. Aber sag es niemandem.`, `Versprich mir, dass das unter uns bleibt, ${L}.`, `Ich habe etwas auf dem Herzen, ${L}, und sonst wüsste ich nicht, wem ich es sagen kann.`]);
  });
}
export const rechtSummary = (t) => (t.topic.kind === 'regel' ? `um Zustimmung zu einer Dorfregel geworben` : t.topic.kind === 'nachfrage' ? 'nachgefragt' : t.topic.op === 'verrat' ? `${t.listener} etwas Vertrauliches weitererzählt` : `sich ${t.listener} anvertraut`);

// ---------- Wirkung nach dem Gespräch (cause = das Gesprächsereignis) ----------
export function afterRecht(state, rec) {
  withX(state, () => {
    for (const t of [...(rec.turns ?? [])]) {
      const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener), tp = t.topic ?? {};
      if (!S || !L) continue;
      if (tp.kind === 'regel') persuadeRule(state, S, L, tp);
      else if (tp.kind === 'geheimnis') secretTurn(state, rec, S, L, tp);
      else if (tp.kind === 'nachfrage') answerQuestion(state, rec, S, L, tp);
      else if (t.intent === 'entschuldigung') fulfilOwe(state, S, L, rec.event);
      else if (t.intent === 'spott') mock(state, rec, S, L, t);
    }
  });
}
// Der Zuhörer hört den Vorschlag: seine Haltung rückt ein Stück zum Vorschlagenden, je nach Vertrauen
function persuadeRule(state, S, L, tp) {
  const p = state.recht.proposals.find((x) => x.id === tp.id);
  if (!p) return;
  const told = (L.recht.told ??= {}), n = told[p.id] ?? 0, st = stance(state, L, p);
  L.recht.heard[p.id] = (L.recht.heard[p.id] ?? 0) + (n < 3 ? 0.12 * (100 - st) * (0.3 + 0.7 * peekRelation(L.rel, S.name).trust / 100) * 0.6 ** n : 0);
  told[p.id] = n + 1;
}
function secretTurn(state, rec, S, L, tp) {
  const s = secretOf(state, tp.owner, tp.id);
  if (!s) return;
  if (tp.op === 'anvertrauen') { if (!s.knownBy.includes(L.name)) confide(state, S, L, s, rec.event); return; }
  const k = S.knownSecrets.find((x) => x.id === tp.id), w = k && betrayWish(state, S, L);
  if (k && w && w.secret.id === s.id) betray(state, S, L, w, rec.event);
}
// Der Gefragte antwortet wahr oder lügt (wenn ihn die Frage an ein eigenes Geheimnis rührt); die Antwort kommt als weiterer Redebeitrag ins Gespräch
function answerQuestion(state, rec, asker, owner, tp) {
  if (tp.sub === 'warum') asker.geh.asked[owner.name] = state.t;
  if (tp.sub === 'ziel') asker.geh.asked[`ziel|${owner.name}`] = state.t;
  const s = tp.sub === 'warum' ? owner.secrets.find((x) => x.kind === 'versetzt' && x.about === asker.name) : tp.sub === 'ziel' ? owner.secrets.find((x) => x.kind === 'misserfolg' && state.t - x.t < 8 * DAY) : owner.secrets.find((x) => ['abneigung', 'schwarm'].includes(x.kind) && x.about === tp.about);
  if (!s) return;
  const O = owner.name, X = tp.about;
  const spec = tp.sub === 'ziel' ? { kind: 'ziel', claim: 'Ja, das hat gut geklappt.', fact: `${O} hat das Vorhaben geschafft`, truth: `${O} ist mit dem Vorhaben gescheitert`, sub: `${O} mit dem Vorhaben gescheitert ist`, about: O }
    : tp.sub === 'warum'
    ? { kind: 'ausrede', claim: 'Ich war an dem Tag völlig erschöpft.', fact: `${O} war an dem Tag völlig erschöpft`, truth: `${O} war nicht erschöpft, sondern wollte lieber etwas anderes tun`, sub: `${O} gar nicht erschöpft war`, excuse: 'Erschöpfung', about: asker.name }
    : s.kind === 'abneigung' ? { kind: 'meinung', claim: `Doch, ich mag ${X} sehr gern.`, fact: `${O} mag ${X} sehr gern`, truth: `${O} kann ${X} eigentlich nicht leiden`, sub: `${O} ${X} eigentlich nicht leiden kann`, about: X }
      : { kind: 'meinung', claim: `Ach, ${X} ist mir ganz gleichgültig.`, fact: `${O} ist ${X} gleichgültig`, truth: `${O} mag ${X} sehr`, sub: `${O} ${X} sehr mag`, about: X };
  const lie = decideLie(state, owner, asker, s, { ...spec, cause: rec.event });
  const ziel = {}, alt = lie ? spec.claim : tp.sub === 'warum' ? `Ehrlich gesagt, ${asker.name}: Ich hatte lieber etwas anderes vor. Tut mir leid.` : null;
  // ehrlich, aber verschwiegen (Ziel, Meinung): im reichen Modus ein Ausweichen, damit das Zögern nicht in der Luft hängt (nur Text)
  const still = !alt && reich(state) ? (tp.sub === 'ziel' ? 'ziel' : 'meinung') : null, ref = { typ: 'geheimnis', owner: O, id: s.id };
  const text = alt ? rede(state, owner, asker, 'aussage', { kind: 'aussage', luege: !!lie, kern: lie ? spec.claim : 'Ich hatte lieber etwas anderes vor.', ref }, alt, { ziel })
    : still ? rede(state, owner, asker, 'aussage', { kind: 'aussage', kern: 'Dazu sage ich lieber nichts.', schweigen: still, ref }, 'Dazu sage ich lieber nichts.', { ziel }) : null;
  if (!text) return;
  // hat der Gefragte direkt nach der Frage nur gezögert („Tja, also …“), steht die Antwort in derselben Zeile (nur Text)
  const q = rec.turns.findIndex((t) => t.topic === tp), z = q >= 0 ? rec.turns[q + 1] : null;
  if (z && z.speaker === O && z.inhalt?.bezug?.art === 'zoegern') {
    z.text = `${z.text} ${text}`;
    if (ziel.inhalt) z.inhalt.belege = [...(z.inhalt.belege ?? []), ...(ziel.inhalt.belege ?? [])];
    return;
  }
  if (still) return; // ohne Zögern davor bleibt es wie bisher beim Schweigen
  rec.turns.push({ speaker: O, listener: asker.name, intent: 'plaudern', topic: { kind: 'allgemein' }, antwort: true, text, reason: lie ? `wollte nicht zugeben, dass ${spec.sub}` : 'ist ehrlich und gibt es zu', ...(ziel.inhalt ? { inhalt: ziel.inhalt } : {}) });
}
// Spott: der Verspottete merkt es sich; am Marktplatz verstößt es gegen die Regel „Kein Spott“ (der Verspottete leidet direkt darunter)
function mock(state, rec, S, L, t) {
  note(L, 'spott', state.t, rec.event); note(S, 'gespottet', state.t, rec.event); S.geh.mockAt[L.name] = state.t;
  addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'spott', feeling: -25, event: rec.event, dim: 'freundlich', text: `${S.name} hat sich über mich lustig gemacht.` });
  onMock(state, S, L);
  if (S.action === 'social') recordViolation(state, { kind: 'kein-spott', offender: S, harmed: L, cause: rec.event, reason: t.reason ?? 'wollte sticheln' });
}
