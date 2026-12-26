// Zusammensein: Beziehungen wachsen, Gerüchte wandern, Gespräche entstehen.
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { clamp, dist } from './world.js';
import { emit } from './events.js';
import { converse } from './talk.js';
import { addEpisode, learnFact } from './memory.js';
import { gossipTrust, hear } from './learning.js';
import { contagion, feel, gen, topicOf } from './influence.js';
import { getRelation, peekRelation, adjust, compatibility } from './relations.js';
import { ACTIONS, whereOf } from './actions.js';
import { maybeTeach } from './hobbyplay.js';
import { teach } from './lessons.js';
import { stir, relieve } from './inner.js';
import { spreadRuf, rufOf } from './village.js';
import { mentionLikes } from './economy.js';
import { afterTalk } from './talk-extra.js';
import { PLAYER, opinionOf, say, remember, npcNamed, emitInfluence } from './util.js';
import { paarMit, zeitTrack } from './paar.js';
import { liebeAfterTalk } from './liebe.js';
import { willeErzaehlt } from './abschied.js';
import { stimmenNachGespraech } from './stimmen.js';
import { vertiefung2Gespraech } from './v2-lauf.js';
import { vertiefung3Gespraech } from './v3-lauf.js';
import { v1NachGespraech } from './v1-lauf.js';

export const STAGE_TEXT = {
  feindschaft: (n, o) => `${n} ist mit ${o} jetzt verfeindet`,
  abneigung: (n, o) => `${n} mag ${o} nicht mehr`,
  fremd: (n, o) => `${n} ist ${o} wieder fremd geworden`,
  bekannt: (n, o) => `${n} ist mit ${o} jetzt bekannt`,
  freund: (n, o) => `${n} ist mit ${o} jetzt befreundet`,
  'enger-freund': (n, o) => `${n} ist mit ${o} jetzt eng befreundet`,
};
export function noteStageChange(state, n, other, change, reason) {
  if (!change.changed) return;
  if (state.t - (n.stageNoted[other] ?? -Infinity) < STAGE_NOTE_PAUSE) return;
  n.stageNoted[other] = state.t;
  emit(state, { type: 'beziehung', actor: n.name, about: other, reason, text: STAGE_TEXT[change.after](n.name, other) });
}

// Wie stark ein Ort Menschen zusammenbringt: Plaudern am meisten, Arbeiten nebeneinander am wenigsten.
export const CLOSENESS = { social: 2, relax: 1, eat: 0.6, work: 0.4 };
export const STAGE_NOTE_PAUSE = 3 * 1440; // dieselbe Beziehung meldet höchstens alle drei Tage einen Wechsel

// Wer am selben Ort Zeit verbringt, lernt sich kennen. Bloße gemeinsame Zeit bringt Vertrautheit und,
// je nachdem wie gut die Charaktere passen, etwas Sympathie oder Abneigung. Mehr als das entsteht erst
// durch das, was zwei miteinander erleben.
export function meetOthers(state, n, hours) {
  const a = n.action, rate = hours * CLOSENESS[a];
  for (const o of state.npcs) {
    if (o === n || o.action !== a || !o.arrived || dist(n, o) > 70) continue;
    contagion(n, o, hours);
    if (paarMit(state, n, o)) contagion(n, o, hours); // Paare stecken sich stärker an
    if (a === 'social' || a === 'relax') zeitTrack(n, o, hours); // Freizeit mit anderen wird gemerkt (Eifersucht)
    const fit = compatibility(n, o) - 0.45, r = getRelation(n.rel, o.name);
    const arrival = 0.06 * rufOf(state, o.name, 'freundlich') * Math.max(0, 1 - r.familiarity / 50); // wer einen Ruf mitbringt, wird beim Kennenlernen danach beurteilt
    const likeTarget = clamp(fit * 200, -30, 60) + arrival, trustTarget = Math.min(60, 30 + r.familiarity * 0.3);
    const towards = (value, target) => (Math.abs(target) > Math.abs(value) || Math.sign(target) !== Math.sign(value) ? (target - value) * 0.04 * rate : 0);
    const change = adjust(n.rel, o.name, {
      familiarity: 2 * rate * (1 - r.familiarity / 100),
      affection: towards(r.affection, likeTarget),
      trust: r.affection > 0 && trustTarget > r.trust ? (trustTarget - r.trust) * 0.04 * rate : 0,
    }, state.t);
    noteStageChange(state, n, o.name, change, `hat viel Zeit mit ${o.name} ${whereOf(n, a)} verbracht`);
    if (state.t - (n.lastMet[o.name] ?? -Infinity) >= 180) {
      n.lastMet[o.name] = state.t;
      addEpisode(n.mem, {
        t: state.t, place: a, who: [o.name], kind: 'gemeinsame-zeit', feeling: Math.round(fit * 60),
        text: `Zeit mit ${o.name} ${whereOf(n, a)} verbracht.`,
      });
      if (a === 'work' && o.w.work >= 1) addEpisode(n.mem, { t: state.t, place: a, who: [o.name], kind: 'arbeit', feeling: 12, dim: 'tuechtig', text: `${o.name} hat ${whereOf(o, 'work')} fleißig gearbeitet.` }); // Kollegen sehen, wer anpackt
    }
  }
}

// a hört von b, wie b über dich denkt, und gleicht die eigene Meinung ein Stück an. Je mehr a b vertraut, desto stärker.
export function gossip(state, a, b) {
  const opB = opinionOf(b);
  if (state.t - a.lastGossip < 45 || Math.abs(opB) < 15) return;
  a.lastGossip = state.t;
  const before = opinionOf(a), weight = 0.35 * (0.5 + peekRelation(a.rel, b.name).trust / 100) * gossipTrust(a, b.name);
  const shift = (opB - before) * weight;
  if (Math.abs(shift) <= 4) return;
  adjust(a.rel, PLAYER, { affection: shift }, state.t);
  const positive = opB > 0;
  hear(a, { from: b.name, about: PLAYER, sign: positive ? 1 : -1, t: state.t });
  const id = emit(state, {
    type: 'geruecht', actor: b.name, about: a.name, cause: b.lastPlayerEvent,
    reason: `hat eine ${positive ? 'gute' : 'schlechte'} Meinung von dir und erzählt davon`,
    text: `${a.name} hört von ${b.name} über dich (${positive ? 'gut' : 'schlecht'})`,
  });
  a.lastPlayerEvent = id;
  remember(state, a, { text: `${b.name} hat erzählt, du seist ${positive ? 'nett' : 'unhöflich'}.`, kind: 'geruecht', feeling: positive ? 20 : -20, source: b.name, who: [PLAYER, b.name], event: id });
  learnFact(a.mem, { about: PLAYER, fact: positive ? 'ist nett' : 'ist unhöflich', source: b.name, t: state.t, dim: 'freundlich', sign: positive ? 1 : -1 });
  spreadRuf(state, { teller: b.name, listener: a.name, about: PLAYER, dim: 'freundlich', sign: positive ? 1 : -1 }, id);
  say(a, positive ? `${b.name} sagt, du bist nett.` : `${b.name} hat von dir erzählt…`, state, { akt: 'gerede', wer: b.name, gut: positive });
}

// Zwei Bewohner reden miteinander. Wer anfängt, ist Urheber; der Grund ist seine wichtigste Absicht im Gespräch.
export const TALK_PAUSE = 360, TALK_KEEP = 40;
export function canTalk(state, a, b) {
  const since = (x, y) => state.t - ((x.lastTalk ??= {})[y.name] ?? -Infinity);
  const pause = lebhaft(state) ? LEBHAFT.talkPause : TALK_PAUSE; // Dorfleben lebhaft: öfter ein Gespräch
  return since(a, b) >= pause && since(b, a) >= pause;
}
export function talk(state, a, b) {
  const rec = converse(state, a, b, { maxTurns: 5, where: whereOf(a, a.action) });
  a.lastTalk[b.name] = b.lastTalk[a.name] = state.t;
  const main = rec.turns.find((t) => !t.antwort && t.speaker === a.name && t.intent !== 'gruss' && t.intent !== 'abschied') || rec.turns[0]; // Klärungszüge (antwort: true) sind nur Wortlaut
  rec.event = emit(state, { type: 'gespraech', actor: a.name, about: b.name, reason: main.reason, text: rec.summary });
  for (const g of rec.gossip ?? []) spreadRuf(state, g, rec.event); // was erzählt wurde, wandert in den Ruf
  afterTalk(state, rec, a, b); // Versprechen, Bekehrung, Spannung
  for (const c of rec.changes) {
    const who = state.npcs.find((x) => x.name === c.who);
    if (!who) continue;
    const partner = a === who ? b.name : a.name, third = c.other !== a.name && c.other !== b.name;
    noteStageChange(state, who, c.other, c.change, third ? `hat von ${partner} etwas über ${c.other === PLAYER ? 'dich' : c.other} gehört` : `hat mit ${partner} gesprochen`);
  }
  const ort = a.action === 'relax' || a.action === 'social' ? a.action : null; // Gespräche färben den Ort
  if (ort) {
    if (rec.mood >= 20) for (const x of [a, b]) teach(state, x, { kind: 'ort', key: ort, good: true }, `hat ${ACTIONS[ort].where} ein gutes Gespräch geführt`, rec.event, true);
    for (const t of rec.turns) if (t.intent === 'spott') teach(state, npcNamed(state, t.listener), { kind: 'ort', key: ort, good: false }, `wurde ${ACTIONS[ort].where} verspottet`, rec.event, true);
  }
  for (const x of [a, b]) {
    const line = rec.turns.find((t) => !t.antwort && t.speaker === x.name && t.intent !== 'gruss' && t.intent !== 'abschied') || rec.turns.find((t) => !t.antwort && t.speaker === x.name);
    if (line) say(x, line.text);
    x.needs.social = clamp(x.needs.social + 12, 0, 100);
    relieve(x, 'einsamkeit', 0.5); // ein Gespräch lindert die Einsamkeit
  }
  for (const x of [a, b]) if (rec.mood >= 15) feel(x, 4, 'hat ein gutes Gespräch geführt', state.t);
  // lebhaft: Ein Gespräch bleibt hängen. Ob es verbindet oder nervt, hängt davon ab, wie gut zwei zueinander passen:
  // wer sich ähnlich ist, wächst zusammen (bis zur Decke der Zuneigung), wer sehr verschieden ist, reibt sich aneinander.
  if (lebhaft(state)) {
    const c = compatibility(a, b), ceil = clamp((c - 0.45) * 200 + 35, 15, 90);
    const d = rec.mood <= -10 ? -LEBHAFT.moodBonus : clamp((c - LEBHAFT.chemie) * 8, -LEBHAFT.moodBonus, LEBHAFT.moodBonus) * (Math.abs(rec.mood) >= 10 ? 1 : 0.5);
    for (const [x, y] of [[a, b], [b, a]]) if (d < 0 || peekRelation(x.rel, y.name).affection < ceil) noteStageChange(state, x, y.name, adjust(x.rel, y.name, { affection: d }, state.t), d < 0 ? `ist mit ${y.name} wieder aneinandergeraten` : `hat sich mit ${y.name} gut unterhalten`);
  }
  for (const t of rec.turns) if (t.intent === 'spott') { feel(npcNamed(state, t.listener), -8, `wurde von ${t.speaker} verspottet`, state.t); stir(npcNamed(state, t.listener), 'aerger', 25, { about: t.speaker, why: `wurde von ${t.speaker} verspottet`, t: state.t }); }
  for (const inf of rec.influence ?? []) { // Überzeugungsversuche: nur Wendepunkte und Trotz ins Protokoll
    if (inf.outcome === 'überzeugt' || inf.outcome === 'bewegt') stir(npcNamed(state, inf.from), 'stolz', 8, { about: inf.to, why: `hat ${inf.to} überzeugt`, t: state.t });
    if (inf.emit === 'einfluss') {
      emitInfluence(state, { type: 'einfluss', actor: inf.from, about: inf.to, reason: inf.reason, cause: rec.event, text: `${inf.from} hat ${inf.to} von ${inf.side === 'pro' ? 'mehr' : 'weniger'} ${topicOf(inf.topic).label} überzeugt` });
    } else if (inf.emit === 'trotz') {
      emitInfluence(state, { type: 'einfluss', actor: inf.to, about: inf.from, reason: inf.reason, cause: rec.event, text: `${inf.to} stellt sich gegen ${gen(inf.from)} Rat` });
    }
  }
  vertiefung2Gespraech(state, rec); // Vertiefungen 14c: Taktik der Überzeugungsversuche (bei settings.vertiefung2 'aus' und in den ersten 60 Tagen ohne Wirkung)
  vertiefung3Gespraech(state, rec); // Vertiefungen 14d: Orte mit Geschichte, Missverständnisse (bei settings.vertiefung3 'aus' und in den ersten 76 Tagen ohne Wirkung)
  liebeAfterTalk(state, rec, a, b); willeErzaehlt(state, a, b, rec.event); // Vertrauen nährt Liebe; ein letzter Wille wird öffentlich
  mentionLikes(a, b); // im Gespräch erwähnt jeder, was er gern mag
  maybeTeach(state, a, b, rec.event);
  (state.talks ??= []).push(rec);
  if (state.talks.length > TALK_KEEP) state.talks.shift();
  v1NachGespraech(state, rec, a, b); // Vertiefungen 14b: Ziele, Unterbrechung, Erinnerung, Lernen, Beziehung (bei settings.vertiefung1 'aus' und in den ersten 60 Tagen ohne Wirkung)
  stimmenNachGespraech(state, rec, a, b, talk); // Etappe 13a: Gruppe, wer zuhört (bei settings.stimmen 'aus' und in den ersten 60 Tagen ohne Wirkung)
  return rec;
}
