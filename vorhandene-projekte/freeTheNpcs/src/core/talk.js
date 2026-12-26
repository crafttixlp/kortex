// Gespräche: Zahlen entscheiden, was gesagt wird; Text entsteht nur aus Satzbausteinen (kein LLM).
// Reines JSON, deterministisch über state.rng. Importiert bewusst nicht sim.js (sim.js importiert talk.js).
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { rnd, pick } from './rng.js';
import { addEpisode, factsAbout, feelingAbout, learnFact } from './memory.js';
import { peekRelation, adjust, compatibility } from './relations.js';
import { hear, gossipTrust } from './learning.js';
import { activity } from './hobbies.js';
import { attitudeBias, persuadeTopic, persuade, topicOf, statementOf } from './influence.js';
import { feelBias, goalBias, confide, relieve, feelingWord } from './inner.js';
import { overdueDebt } from './economy.js';
import { paarTalk } from './paar.js';
import { totenErinnerung } from './abschied.js';
import { extraScores, extraChoice, extraPhrase, extraEffect, extraSummary, secretChoice, isExtra } from './talk-extra.js';
import { rede, neuesGespraech, beendeGespraech, antwortSpieler } from './sprache/index.js';
import { sprachEcho } from './gehirn/sprechen.js';
import { gehirnGespraech } from './gehirn/index.js';
import { patzer } from './m3-patzer.js';
import { entdeckenReden } from './entdecken/index.js';

const LOW_NEED = 25, MIN_GOSSIP_TRUST = 35, MIN_FEELING = 10, MIN_MEMORY_FAM = 30, JITTER = 0.05, USED_FACTOR = 0.3;
const PLAYER_NAME = 'Du', PLAYER_WORDS = 'der Neue im Dorf';

export const INTENTS = {
  gruss: { label: 'Gruß', base: 0.9, effect: { listener: { familiarity: 1 } } },
  plaudern: { label: 'Plauderei', base: 0.35, effect: { both: { familiarity: 1.5 }, listenerLikes: 1 } },
  kompliment: { label: 'Kompliment', base: 0, effect: { listener: { affection: 4, trust: 1 } } },
  klagen: { label: 'Klage', base: 0, effect: { listener: { trust: 1.5 }, grumpy: -1 } },
  geruecht: { label: 'Gerücht', base: 0.3, effect: { listener: { trust: 0.5 }, shift: 3 } },
  erinnerung: { label: 'Gemeinsame Erinnerung', base: 0.2, effect: { both: { affection: 2 } } },
  frage: { label: 'Frage', base: 0.3, effect: { both: { familiarity: 1.5 }, listenerLikes: 1 } },
  spott: { label: 'Spott', base: 0, effect: { listener: { affection: -6, trust: -3 } } },
  entschuldigung: { label: 'Entschuldigung', base: 0.6, effect: { listener: { affection: 5, trust: 2 }, maxAffection: 5 } },
  ueberzeugen: { label: 'Überzeugungsversuch', base: 0.12, effect: {} },
  werben: { label: 'Wahlwerbung', base: 0, effect: {} },
  abschied: { label: 'Abschied', base: 0, effect: {} },
};
// Stimmungsbeitrag je Absicht (für mood des Gesprächs)
const MOOD = { gruss: 3, plaudern: 5, kompliment: 15, erinnerung: 12, entschuldigung: 8, klagen: -5, spott: -25 };
// Akkusativ ("über den Hunger"), Bedürfnis, Nominativ ("der Hunger nervt")
const NEEDS = { hunger: ['den Hunger', 'Sattheit', 'der Hunger'], energy: ['die Müdigkeit', 'Energie', 'die Müdigkeit'], social: ['die Einsamkeit', 'Kontakte', 'die Einsamkeit'], fun: ['die Langeweile', 'Spaß', 'die Langeweile'] };

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hasTrait = (n, t) => `${n.traits ?? ''} ${n.trait ?? ''}`.includes(t);
const label = (name) => (name === PLAYER_NAME ? PLAYER_WORDS : name);
const labelAcc = (name) => (name === PLAYER_NAME ? 'den Neuen im Dorf' : name);
const labelDat = (name) => (name === PLAYER_NAME ? 'dem Neuen im Dorf' : name);
// Gehörtes Wissen liegt oft ohne Subjekt vor („ist nett“, „wurde als freundlich beschrieben“): der Satz braucht den Namen davor.
// Mit Bezug auf Sprecher oder Hörer („hat über mich geredet“) passt es nicht in den Mund des Weitererzählers, dann entfällt es.
function wissenSatz(about, fact) {
  if (typeof fact !== 'string' || !fact.trim()) return null;
  const f = fact.trim().replace(/[.!?]+$/, '');
  if (/(^|[^\p{L}])(ich|mich|mir|mein\w*|du|dich|dir|dein\w*|uns|unser\w*)(?![\p{L}])/iu.test(f)) return null;
  if (!/^[a-zäöüß]/.test(f)) return `${f}.`;
  const wer = label(about || ''); if (!wer) return null;
  return `${wer[0].toUpperCase()}${wer.slice(1)} ${f}.`;
}
// Über Einsamkeit klagt niemand mitten im Gespräch
const lowestNeed = (n) => ['hunger', 'energy', 'fun'].reduce((m, k) => (n.needs[k] < n.needs[m] ? k : m), 'hunger');

// Dritte Person, über die der Sprecher etwas zu erzählen hat (Gefühl oder Wissen)
function taleOf(speaker, listener) {
  const names = new Set([...speaker.mem.episodes.flatMap((e) => e.who), ...speaker.mem.knowledge.map((k) => k.about)]);
  let best = null;
  for (const x of names) {
    if (x === speaker.name || x === listener.name) continue;
    const feeling = feelingAbout(speaker.mem, x), known = factsAbout(speaker.mem, x)[0], fact = known?.fact;
    if (Math.abs(feeling) < MIN_FEELING && !fact) continue;
    const w = Math.abs(feeling) + (fact ? 5 : 0);
    if (!best || w > best.w) best = { about: x, feeling, fact, w, ...rufTag(speaker, x, known, feeling) };
  }
  return best;
}

// Welche Ruf-Dimension und welches Vorzeichen die Geschichte über x hat: aus dem Wissen, sonst aus dem prägendsten Erlebnis, sonst "freundlich"
function rufTag(speaker, x, known, feeling) {
  if (known?.dim) return { dim: known.dim, sign: known.sign || Math.sign(feeling) };
  const ep = speaker.mem.episodes.filter((e) => e.dim && e.who.includes(x)).sort((a, b) => b.importance * b.strength - a.importance * a.strength || b.t - a.t)[0];
  return ep ? { dim: ep.dim, sign: Math.sign(ep.feeling) } : { dim: 'freundlich', sign: Math.sign(feeling) };
}

// Gemeinsame Erinnerung (ohne recall, damit das Bewerten das Gedächtnis nicht verändert)
function sharedMemory(speaker, listener) {
  let best = null;
  for (const e of speaker.mem.episodes) {
    if (e.who.includes(listener.name) && e.kind !== 'gespraech' && e.feeling > 0 && (!best || e.importance > best.importance)) best = e;
  }
  return best;
}

export function scoreIntents(state, speaker, listener, ctx) {
  const { turn = 0, used = [] } = ctx || {};
  const r = peekRelation(speaker.rel, listener.name), back = peekRelation(listener.rel, speaker.name);
  const need = speaker.needs[lowestNeed(speaker)];
  const pt = r.familiarity >= 25 ? persuadeTopic(speaker, listener) : null;
  const s = {
    gruss: turn < 2 ? INTENTS.gruss.base - turn * 0.2 : 0,
    plaudern: INTENTS.plaudern.base + r.familiarity / 100 * 0.3,
    kompliment: r.affection < 0 ? 0 : r.affection / 100 * 0.7 + (hasTrait(speaker, 'freundlich') || hasTrait(speaker, 'gesellig') ? 0.2 : 0),
    klagen: need < LOW_NEED ? 0.15 + (LOW_NEED - need) / LOW_NEED * 0.3 + r.trust / 100 * 0.2 : r.trust / 1000,
    geruecht: r.trust >= MIN_GOSSIP_TRUST && taleOf(speaker, listener) ? INTENTS.geruecht.base + r.trust / 100 * 0.4 : 0,
    erinnerung: r.familiarity >= MIN_MEMORY_FAM && (sharedMemory(speaker, listener) || totenErinnerung(state, speaker, listener)) ? INTENTS.erinnerung.base + r.familiarity / 400 : 0,
    frage: INTENTS.frage.base + (1 - r.familiarity / 100) * 0.3,
    spott: r.affection < -15 ? 0.3 - r.affection / 100 : hasTrait(speaker, 'grantig') ? 0.3 : 0,
    entschuldigung: back.affection < -10 && r.affection > 10 ? INTENTS.entschuldigung.base : 0,
    ueberzeugen: pt ? INTENTS.ueberzeugen.base + pt.conviction * 0.4 : 0,
    abschied: 0,
  };
  extraScores(state, speaker, listener, s); // Wahlwerbung, Dorfglauben, Spannung
  paarTalk(state, s, speaker, listener); // Paare sind vertrauter
  // Stimmung färbt das Gespräch: schlechte Laune klagt und stichelt, gute lobt und plaudert
  const m = (speaker.mood ?? 0) / 100;
  if (m < 0) { s.klagen += -m * 0.15; if (r.affection < 15) s.spott += -m * 0.15; }
  if (s.kompliment > 0) s.kompliment += m * 0.15;
  if (m > 0) s.plaudern += m * 0.1;
  if (s.geruecht > 0) s.geruecht += attitudeBias(speaker, 'tratsch');
  // Gefühle und Ziele: Ärger sticht, Dankbarkeit lobt, wer sich versöhnen will, entschuldigt sich; wer sich anvertrauen mag, tut es
  const L = listener.name;
  s.spott += feelBias(speaker, 'spott', L);
  if (s.kompliment > 0) s.kompliment += feelBias(speaker, 'kompliment', L) + goalBias(speaker, 'kompliment');
  s.plaudern += feelBias(speaker, 'plaudern');
  s.entschuldigung += goalBias(speaker, 'entschuldigung', { who: L });
  if (overdueDebt(state, speaker.name, listener.name)) s.klagen += 0.4; // wer Geld zu bekommen hat, erinnert daran
  if (confide(speaker, listener, 'klagen')) s.klagen += 0.25;
  else if (confide(speaker, listener, 'plaudern')) s.plaudern += 0.15;
  for (const id of Object.keys(INTENTS)) {
    let v = Math.min(0.8, s[id]);
    if (id === 'gruss') v = s.gruss;
    if (used.includes(id)) v *= USED_FACTOR;
    s[id] = v > 0 ? clamp(v + rnd(state, 0, JITTER), 0, 1) : 0;
  }
  return s;
}

export function chooseIntent(state, speaker, listener, ctx) {
  const scores = scoreIntents(state, speaker, listener, ctx);
  // Der Gruß zu Beginn ist sicher. Danach wird gewichtet gelost: hohe Werte gewinnen oft, aber nicht immer.
  let intent = Object.keys(INTENTS).reduce((m, k) => (scores[k] > scores[m] ? k : m), 'plaudern');
  if ((ctx?.turn ?? 0) > 0) {
    const w = Object.entries(scores).map(([k, v]) => [k, v ** 3]);
    let x = rnd(state, 0, w.reduce((sum, [, v]) => sum + v, 0));
    for (const [k, v] of w) { if (v > 0 && (x -= v) <= 0) { intent = k; break; } }
  }
  const L = listener.name;
  const general = { kind: 'allgemein' };
  const sx = secretChoice(state, speaker, listener, intent); // Geheimnis anvertrauen oder weitererzählen, nachfragen
  if (sx) return sx;
  const c = confide(speaker, listener, intent); // Gefühl anvertrauen
  if (c) return { intent, topic: { kind: 'gefuehl', feeling: c.feeling, about: c.about }, reason: `vertraut ${L} und wollte sich anvertrauen (${feelingWord(speaker)})` };
  const debt = (intent === 'klagen' || intent === 'frage') && overdueDebt(state, speaker.name, L);
  if (debt) return { intent, topic: { kind: 'schuld', amount: debt.amount }, reason: `wartet auf ${debt.amount} € und wollte ${L} daran erinnern` };
  if (intent === 'klagen') {
    const need = lowestNeed(speaker), v = Math.round(speaker.needs[need]);
    if (v >= LOW_NEED) return { intent, topic: general, reason: 'wollte sich einmal Luft machen' };
    return { intent, topic: { kind: 'beduerfnis', need }, reason: `wollte sich über ${NEEDS[need][0]} beklagen (${NEEDS[need][1]} ${v})` };
  }
  if (intent === 'geruecht') {
    const { about, feeling, fact, dim, sign } = taleOf(speaker, listener);
    const topic = { kind: 'person', about, feeling, dim, sign, ...(fact ? { fact } : {}) };
    return { intent, topic, reason: `vertraut ${L} und wollte über ${labelAcc(about)} tratschen` };
  }
  const pt = intent === 'ueberzeugen' ? persuadeTopic(speaker, listener) : null;
  const ex = extraChoice(state, speaker, listener, intent, pt ? INTENTS.ueberzeugen.base + pt.conviction * 0.4 : null); // Wahlwerbung, Dorfglauben
  if (ex) return ex;
  if (intent === 'ueberzeugen' && pt) {
    const tp = topicOf(pt.id);
    return { intent, topic: { kind: 'haltung', id: pt.id, side: pt.side }, reason: `hält ${pt.side === 'pro' ? 'viel' : 'wenig'} von ${tp.label} und wollte ${L} überzeugen` };
  }
  if (intent === 'erinnerung') {
    const e = sharedMemory(speaker, listener), d = !e && totenErinnerung(state, speaker, listener);
    if (d) return { intent, topic: { kind: 'erinnerung', text: d.e.text, t: d.e.t, about: d.name }, reason: `dachte an ${d.name} und die gemeinsame Zeit mit ${L}` };
    return { intent, topic: { kind: 'erinnerung', text: e.text, t: e.t }, reason: `dachte an früher mit ${L}` };
  }
  const reasons = {
    gruss: `sah ${L} und wollte grüßen`, plaudern: 'hatte Lust auf ein bisschen Plauderei', frage: `kennt ${L} noch nicht gut und wollte nachfragen`,
    kompliment: `mag ${L} und wollte etwas Nettes sagen`, spott: `kann ${L} nicht leiden und wollte sticheln`,
    entschuldigung: `wollte sich bei ${L} versöhnen`,
  };
  if (intent === 'plaudern' && speaker.hobby && rnd(state, 0, 1) < 0.5) {
    return { intent, topic: { kind: 'hobby', id: speaker.hobby }, reason: `hatte Lust, von ${activity(speaker.hobby).label} zu erzählen` };
  }
  const topic = intent === 'plaudern' && ctx?.where ? { kind: 'ort', where: ctx.where } : general;
  return { intent, topic, reason: reasons[intent] };
}

// Text eines Redebeitrags. Der alte Baustein wird immer gebildet (er zieht aus state.rng wie bisher) und ist der Rückfall;
// im Modus "reich" formuliert der Sprachkern (sprache/) den Satz neu, ohne Zufallszahlen zu verbrauchen.
export function phrase(state, speaker, listener, intent, topic, ctx = {}) {
  if (intent === 'werben' || isExtra(topic)) return extraPhrase(state, speaker, listener, intent === 'werben' || topic?.kind === 'wahl' ? { kind: 'wahl', promise: topic?.promise ?? null } : topic, { ...ctx, intent });
  return rede(state, speaker, listener, intent, topic, altPhrase(state, speaker, listener, intent, topic), ctx);
}
function altPhrase(state, speaker, listener, intent, topic) {
  const L = listener.name, w = topic?.where || 'im Dorf', who = label(topic?.about || ''), whoAcc = labelAcc(topic?.about || ''), whoDat = labelDat(topic?.about || '');
  const need = topic?.kind === 'beduerfnis' ? NEEDS[topic.need][2] : 'alles';
  const pos = (topic?.feeling ?? 0) >= 0;
  const T = {
    gruss: [`Hallo ${L}!`, `Na, ${L}, alles gut?`, `Guten Tag, ${L}!`, `Schön, dich zu sehen, ${L}.`, `Moin, ${L}!`, `Hey ${L}, schön, dich zu treffen!`, `Grüß dich, ${L}!`, `Na, ${L}, wie geht's?`, `Servus ${L}!`, `Ach, ${L}, da bist du ja.`, `Tag, ${L}!`, `${L}, was für ein Zufall!`],
    plaudern: [`Schön ist es hier ${w}, oder?`, `Was gibt's Neues, ${L}?`, `Ein ruhiger Tag heute ${w}.`, `Ich mag es ${w}, da kann man gut reden.`],
    kompliment: [`Du bist wirklich nett, ${L}.`, `Mit dir redet es sich gut, ${L}.`, `Ich schätze dich sehr, ${L}.`, `Schön, dass es dich gibt, ${L}.`],
    klagen: [`Ach, ${L}, ${need} macht mir heute zu schaffen.`, `Ich muss mal klagen: ${need} nervt mich.`, `Mir reicht es langsam, ${L}: ${need} nervt.`, `Seufz, ${need} ist kaum zu ertragen.`],
    geruecht: pos
      ? [`Ich finde ja, ${who} ist ein guter Mensch.`, `Über ${whoAcc} hört man nur Nettes.`, `Mit ${whoDat} kommt man prima aus.`, `Auf ${whoAcc} lasse ich nichts kommen.`, `Man kann sich auf ${whoAcc} verlassen.`, `Von ${whoDat} könnten sich manche eine Scheibe abschneiden.`, `${whoDat} gönne ich alles Gute.`, `Mit ${whoDat} habe ich gern zu tun.`]
      : [`Pass auf bei ${whoDat}, da wäre ich vorsichtig.`, `Über ${whoAcc} hört man nichts Gutes.`, `Mit ${whoDat} hatte ich nur Ärger.`, `Mit ${whoDat} werde ich einfach nicht warm.`, `Bei ${whoDat} wundert mich gar nichts mehr.`, `${whoAcc} würde ich nicht um Hilfe bitten.`, `Von ${whoDat} halte ich mich lieber fern.`],
    erinnerung: [`Weißt du noch, ${L}, damals?`, `Das war schön mit uns, damals.`, `Daran denke ich oft zurück, ${L}.`, `Erinnerst du dich, ${L}?`],
    frage: [`Wie geht es dir, ${L}?`, `Was machst du so den ganzen Tag?`, `Erzähl mal, ${L}, was treibt dich um?`, `Wohnst du gern hier, ${L}?`],
    spott: [`Na, ${L}, wieder nichts geschafft?`, `Du siehst aber mitgenommen aus, ${L}.`, `Ach, ${L}, du schon wieder.`, `Was für ein Auftritt, ${L}.`],
    entschuldigung: [`Tut mir leid wegen neulich, ${L}.`, `Entschuldige, ${L}, das war nicht so gemeint.`, `${L}, lass uns wieder gut sein.`, `Ich war zu hart zu dir, ${L}.`],
    ueberzeugen: [`Glaub mir, ${L}, da liege ich richtig.`, `Ich sag dir, ${L}, so ist es.`, `Findest du nicht auch, ${L}?`],
    abschied: [`Ich muss weiter, ${L}. Bis bald!`, `Tschüss, ${L}!`, `Man sieht sich, ${L}.`, `Mach's gut, ${L}!`, `Bis später, ${L}!`, `Ich muss los, ${L}. Mach's gut!`, `Wir sehen uns, ${L}!`, `Bis morgen, ${L}!`, `Schönen Tag noch, ${L}!`, `Ich hab noch was vor, ${L}. Bis dann!`, `Pass auf dich auf, ${L}!`, `Es war schön mit dir, ${L}.`],
  };
  if (topic?.kind === 'schuld') {
    const a = topic.amount;
    return pick(state, intent === 'frage'
      ? [`Sag mal, ${L}, denkst du an die ${a} €, die ich dir geliehen habe?`, `${L}, wie sieht es mit den ${a} € aus?`, `Wann kann ich mit den ${a} € rechnen, ${L}?`]
      : [`${L}, ich warte noch auf meine ${a} €.`, `Die ${a} € von neulich wären längst fällig, ${L}.`, `Ich muss das mal sagen, ${L}: Geliehenes bringt man zurück.`]);
  }
  if (topic?.kind === 'gefuehl') {
    const a = topic.about ? who : 'jemand', ac = topic.about ? whoAcc : 'jemanden', d = topic.about ? whoDat : 'jemandem';
    const G = {
      aerger: [`Ich ärgere mich noch immer über ${ac}, ${L}.`, `${L}, ${a} hat mich richtig wütend gemacht.`, `Das hat mich geärgert, ${L}, mit ${d} bin ich noch nicht fertig.`],
      trauer: [`Mir ist schwer ums Herz, ${L}.`, `Ach, ${L}, ich bin gerade ziemlich traurig.`, `Es geht mir nicht gut, ${L}, ich muss das loswerden.`],
      einsamkeit: [`Ich fühle mich in letzter Zeit so allein, ${L}.`, `Gut, dass du da bist, ${L}, mir fehlte Gesellschaft.`, `Es war still um mich, ${L}. Danke, dass du dir Zeit nimmst.`],
      angst: [`${L}, ${a} macht mir Angst.`, `Ich habe ein ungutes Gefühl, ${L}, seit das passiert ist.`, `Mir sitzt der Schreck noch in den Gliedern, ${L}.`],
      freude: [`Mir ging es lange nicht so gut, ${L}!`, `Ich bin richtig glücklich heute, ${L}.`, `Stell dir vor, ${L}, ich muss einfach lächeln.`],
      stolz: [`Ich bin richtig stolz auf mich, ${L}.`, `${L}, das hat mir niemand zugetraut, und ich habe es geschafft.`, `Heute habe ich etwas erreicht, ${L}. Das tut gut.`],
      eifersucht: [`${L}, ich bin eifersüchtig und muss es dir sagen.`, `Es tut mir weh, ${L}, wie viel Zeit du mit anderen verbringst.`, `Ich vermisse dich, ${L}, und ich bin eifersüchtig.`],
      dankbarkeit: [`Ich bin ${d} so dankbar, ${L}.`, `${L}, ${a} hat mir eine große Freude gemacht.`, `Es war so lieb von ${d}, ${L}, das vergesse ich nicht.`],
    };
    if (topic.feeling === 'dankbarkeit' && topic.about === L) return pick(state, [`Danke noch mal, ${L}, das hat mir viel bedeutet.`, `${L}, deine Freude von neulich trage ich noch mit mir herum.`, `Ich bin dir wirklich dankbar, ${L}.`]);
    return pick(state, G[topic.feeling]);
  }
  if (topic?.kind === 'erinnerung' && topic.about) return pick(state, [`Ich denke an ${topic.about}, ${L}. Weißt du noch: „${topic.text}“`, `Weißt du noch, ${L}? „${topic.text}“ Das war mit ${topic.about}.`]);
  if (topic?.kind === 'hobby') {
    const h = activity(topic.id).label;
    T.plaudern = [`Nichts geht über ${h}, ${L}.`, `${h} ist mein Ausgleich, da vergesse ich alles andere.`, `Hast du schon mal ${h} probiert, ${L}? Ich kann es nur empfehlen.`, `${h} macht mir gerade am meisten Freude, ${L}.`];
  }
  if (topic?.kind === 'haltung') {
    const S = statementOf(topic.id, topic.side), low = S[0].toLowerCase() + S.slice(1);
    const wrap = topic.side === 'pro' ? [`Glaub mir, ${low}`, `Ich sag dir, ${low}`, `Findest du nicht auch: ${S}`] : [`Mal ehrlich, ${low}`, `Ich sag dir, ${low}`, `Hör auf mich, ${low}`];
    return pick(state, wrap);
  }
  let text = pick(state, T[intent]);
  if (intent === 'geruecht' && topic?.fact) { const w = wissenSatz(topic.about, topic.fact); if (w) text = `${text} ${w}`; }
  return text;
}

export function applyEffect(state, speaker, listener, intent, topic) {
  if (isExtra(topic)) return extraEffect(state, speaker, listener, topic);
  const e = INTENTS[intent].effect, changes = [], S = speaker.name, L = listener.name;
  if (intent === 'ueberzeugen') { const influence = persuade(state, speaker, listener, topic.id); return { changes: influence.changes, influence }; }
  // Zuneigung wächst nur bis zu einer Decke, die davon abhängt, wie gut zwei zueinander passen
  const run = (x, other, d) => {
    if (lebhaft(state) && other !== PLAYER_NAME) d = { ...d, ...(d.affection ? { affection: d.affection * LEBHAFT.affection } : {}), ...(d.familiarity ? { familiarity: d.familiarity * LEBHAFT.familiarity } : {}), ...(d.trust ? { trust: d.trust * LEBHAFT.trust } : {}) }; // Dorfleben lebhaft: Gespräche prägen stärker
    if (d.affection > 0) {
      const partner = other === S ? speaker : other === L ? listener : null;
      const ceil = partner ? clamp((compatibility(x, partner) - 0.45) * 200 + 35, 15, 90) : 60;
      d = { ...d, affection: d.affection * clamp(1 - peekRelation(x.rel, other).affection / ceil, 0, 1) };
    }
    // Vertrauen braucht Zuneigung, Vertrautheit wächst immer langsamer
    const r = peekRelation(x.rel, other);
    if (d.trust > 0) d = { ...d, trust: d.trust * clamp(1 - r.trust / (45 + Math.max(0, r.affection) * 0.5), 0, 1) };
    if (d.familiarity > 0) d = { ...d, familiarity: d.familiarity * (1 - r.familiarity / 100) };
    changes.push({ who: x.name, other, change: adjust(x.rel, other, d, state.t) });
  };
  if (e.both) { run(speaker, L, e.both); run(listener, S, e.both); }
  if (e.listener) {
    const d = { ...e.listener };
    if (e.maxAffection != null) d.affection = clamp(e.maxAffection - peekRelation(listener.rel, S).affection, 0, d.affection); // nicht über +5 hinaus
    run(listener, S, d);
  }
  if (topic?.kind === 'gefuehl') { // Anvertrauen erleichtert um 30 %; der Zuhörer fühlt sich vertraut (bei der Klage zählt das schon die Absicht)
    relieve(speaker, topic.feeling, 0.3);
    if (intent !== 'klagen') run(listener, S, { trust: 1.5 });
  }
  if (intent === 'entschuldigung' && speaker.goal?.kind === 'versoehnen' && speaker.goal.target === L) run(speaker, L, { affection: 3 }); // wer den ersten Schritt tut, wird milder
  if (topic?.kind === 'hobby' && listener.hobby === topic.id) { run(speaker, L, { affection: 1.5 }); run(listener, S, { affection: 1.5 }); }
  if (e.listenerLikes && compatibility(speaker, listener) > 0.5) run(listener, S, { affection: e.listenerLikes });
  if (e.grumpy && hasTrait(listener, 'grantig')) run(listener, S, { affection: e.grumpy });
  if (e.shift && topic?.kind === 'person' && topic.about !== L) {
    if (topic.fact) learnFact(listener.mem, { about: topic.about, fact: topic.fact, source: S, t: state.t, dim: topic.dim, sign: topic.sign });
    const sign = Math.sign(topic.feeling || 0), trust = peekRelation(listener.rel, S).trust;
    // Wer Erzähler S schon als unzuverlässig kennt, glaubt ihm weniger; das Gerücht wird für spätere Prüfung gemerkt.
    if (sign) hear(listener, { from: S, about: topic.about, sign, t: state.t });
    if (topic.about === PLAYER_NAME || state.npcs.some((x) => x.name === topic.about)) run(listener, topic.about, { affection: sign * e.shift * trust / 100 * gossipTrust(listener, S) }); // über Verstorbene entsteht keine Beziehung mehr
  }
  return { changes };
}

function summarize(a, b, where, turns) {
  const has = (i) => turns.some((t) => t.intent === i);
  const verb = has('spott') ? 'einander gestichelt' : has('kompliment') ? 'Nettigkeiten ausgetauscht' : 'geplaudert';
  const t = ['spott', 'entschuldigung', 'geruecht', 'werben', 'ueberzeugen', 'klagen', 'kompliment', 'erinnerung', 'frage'].map((i) => turns.find((x) => x.intent === i)).find(Boolean);
  const what = {
    spott: () => 'sich über den anderen lustig gemacht', entschuldigung: () => 'sich entschuldigt', kompliment: () => 'ein Kompliment gemacht',
    geruecht: () => (t.topic.kind === 'geheimnis' ? extraSummary(t) : `über ${labelAcc(t.topic.about)} getratscht`), werben: () => extraSummary(t), ueberzeugen: () => (isExtra(t.topic) ? extraSummary(t) : `versucht, ${t.listener} von ${t.topic.side === 'pro' ? 'mehr' : 'weniger'} ${topicOf(t.topic.id).label} zu überzeugen`), erinnerung: () => 'sich an früher erinnert', frage: () => (t.topic.kind === 'schuld' ? 'nach dem geliehenen Geld gefragt' : 'neugierig nachgefragt'),
    klagen: () => (t.topic.kind === 'schuld' ? 'ans geliehene Geld erinnert' : isExtra(t.topic) ? extraSummary(t) : t.topic.need ? `sich über ${NEEDS[t.topic.need][0]} beklagt` : 'sich beklagt'),
  };
  return `${a.name} und ${b.name} haben ${where} ${verb}${t ? `; ${t.speaker} hat ${what[t.intent]()}` : ''}.`;
}

export function converse(state, a, b, opts = {}) {
  const maxTurns = Math.max(2, opts.maxTurns ?? 4), where = opts.where ?? 'im Dorf';
  const turns = [], changes = [], influence = [], gossip = [], extras = [], used = { [a.name]: [], [b.name]: [] }, gespraech = neuesGespraech(a, b);
  for (let i = 0; i < maxTurns; i++) {
    const [sp, li] = i % 2 === 0 ? [a, b] : [b, a];
    const last = i === maxTurns - 1;
    const c = last ? { intent: 'abschied', topic: { kind: 'allgemein' }, reason: 'wollte sich verabschieden' }
      : chooseIntent(state, sp, li, { turn: i, used: used[sp.name], where });
    const sp2 = sp, li2 = li; // der Abschied kommt von dem, der nicht zuletzt gesprochen hat
    used[sp2.name].push(c.intent);
    const tctx = { turn: turns.length, gespraech, where, ziel: {} }; // Nummer der Zeile im Gespräch (Klärungszüge davor zählen mit)
    const text0 = phrase(state, sp2, li2, c.intent, c.topic, tctx);
    const pz = patzer(state, sp2, li2, c.intent, c.topic, text0, i), text = pz.text; // Versprecher, Faden verloren, vergessen, wiederholt, missverstanden (nur Wortlaut, m3-patzer.js)
    const eff = applyEffect(state, sp2, li2, c.intent, c.topic);
    sprachEcho(state, sp2, li2, gespraech); // Sprechen lernen: wie kam die Zeile an? (nur Wortlaut)
    changes.push(...eff.changes);
    if (eff.influence) influence.push(eff.influence);
    if (eff.extra) extras.push(eff.extra);
    turns.push({ speaker: sp2.name, listener: li2.name, intent: c.intent, topic: c.topic, text, reason: c.reason, ...(tctx.ziel.inhalt ? { inhalt: tctx.ziel.inhalt } : {}) });
    if (pz.klaerung) turns.push({ speaker: pz.klaerung.speaker, listener: pz.klaerung.listener, intent: 'plaudern', topic: { kind: 'allgemein' }, antwort: true, text: pz.klaerung.text, reason: pz.klaerung.reason }); // der Klärungszug (kein eigener Gesprächsschritt)
    if (c.intent === 'geruecht' && c.topic.kind === 'person') gossip.push({ teller: sp2.name, listener: li2.name, about: c.topic.about, dim: c.topic.dim, sign: c.topic.sign }); // für den Ruf (social.js)
  }
  beendeGespraech(state, gespraech);
  gehirnGespraech(state, a, b); // Lernen durch Sagen: eigene Regeln als Rat weitergeben
  entdeckenReden(state, a, b); // eigene Entdeckungen, Wörter und Können weitergeben (entdecken/)
  const echte = turns.filter((t) => !t.antwort); // Klärungszüge (antwort: true) sind nur Wortlaut: sie zählen weder für die Stimmung noch für die Zusammenfassung
  const mood = clamp(echte.reduce((m, t) => m + (MOOD[t.intent] ?? 0), 0), -100, 100);
  const summary = summarize(a, b, where, echte);
  for (const [x, o] of [[a, b], [b, a]]) {
    addEpisode(x.mem, { t: state.t, place: a.action, who: [o.name], kind: 'gespraech', feeling: clamp(mood, -40, 40), text: summary });
  }
  return { t: state.t, who: [a.name, b.name], place: a.action, turns, summary, mood, changes, influence, gossip, extras };
}

// ---------- Du sprichst mit einem Bewohner ----------
// Satzbausteine für das, was der Spieler sagt (wenn er keinen eigenen Text eingibt)
const PLAYER_LINES = {
  gruss: ['Hallo!', 'Guten Tag!', 'Moin!'],
  plaudern: ['Schönes Wetter heute, oder?', 'Und, was gibt es so Neues?', 'Ein ruhiger Tag, nicht wahr?'],
  kompliment: ['Du bist wirklich nett.', 'Mit dir redet es sich gut.', 'Schön, dass es dich gibt.'],
  frage: ['Wie geht es dir?', 'Was machst du so den ganzen Tag?', 'Wohnst du gern hier?'],
  entschuldigung: ['Tut mir leid wegen vorhin.', 'Entschuldige, das war nicht so gemeint.', 'Lass uns wieder gut sein.'],
  spott: ['Na, wieder nichts geschafft?', 'Du siehst aber mitgenommen aus.', 'Was für ein Auftritt.'],
};
// Antwort-Schlüssel: Absicht der Antwort und Satzbausteine (je mindestens drei)
const REPLY = {
  warm: ['kompliment', ['Das freut mich, danke dir!', 'Oh, wie lieb von dir.', 'Du bist auch ein guter Mensch.']],
  antwort: ['plaudern', ['Mir geht es gut, danke.', 'Ach, man hat immer zu tun.', 'Ja, ich bin gern hier.']],
  neutral: ['gruss', ['Hallo.', 'Na, guten Tag.', 'Moin.']],
  kalt: ['abschied', ['Ich muss weiter.', 'Hm. Ich habe zu tun.', 'Bis dann.']],
  patzig: ['spott', ['Sag mal, geht es noch?', 'Das sagt der Richtige.', 'Misch dich nicht ein.']],
  gekraenkt: ['klagen', ['Das war nicht nett von dir.', 'Autsch, das tut weh.', 'Muss das sein?']],
  verzeihen: ['plaudern', ['Schon gut, vergessen wir es.', 'Na gut, Schwamm drüber.', 'Danke, das bedeutet mir was.']],
};
export const playerLine = (state, intent) => pick(state, PLAYER_LINES[intent]);
export const PLAYER_MOOD = { gruss: 3, plaudern: 5, kompliment: 15, frage: 4, entschuldigung: 8, spott: -25 };

// Die Antwort entscheidet sich an Zahlen: Zuneigung und Vertrauen zu dir (nach der Wirkung), Charakter, Gesagtes
export function replyTo(state, n, intent, said = null, freitext = null) {
  const r = peekRelation(n.rel, PLAYER_NAME), score = r.affection + r.trust / 4, grantig = hasTrait(n, 'grantig');
  let key;
  if (intent === 'spott') key = grantig || r.affection < 0 ? 'patzig' : 'gekraenkt';
  else if (intent === 'entschuldigung') key = r.affection > -5 ? 'verzeihen' : 'kalt';
  else if (score < 0) key = grantig && score < -10 ? 'patzig' : 'kalt';
  else if (score >= 25 && intent !== 'gruss') key = intent === 'frage' ? 'antwort' : 'warm';
  else key = intent === 'frage' || intent === 'plaudern' ? 'antwort' : 'neutral';
  const [out, lines] = REPLY[key];
  const text = said ?? pick(state, lines);
  return { intent: out, key, text: said ?? (intent === 'gruss' ? null : antwortSpieler(state, n, intent, key, freitext)) ?? text };
}
