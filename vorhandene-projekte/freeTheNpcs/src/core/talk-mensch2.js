// Gesprächsstoff und Gesprächsfolgen für Menschlicher, Teil 2: Wetter, Sticheleien über Eigenheiten, Lieblingsgeschichte, falsche Namen,
// Sammelwunsch, angebotene Hilfe, Aussprache nach einem Missverständnis, erzählte Launen. Schlechte Tage färben die Absichten.
// Nach jedem Gespräch bildet jeder seine Vermutung über den anderen (nur aus dem Gehörten). talk-extra.js ruft dieses Modul auf.
// Importiert bewusst nicht sim.js und nicht talk.js. Zufall nur über withX.
import { rnd, pick } from './rng.js';
import { npcNamed, say } from './util.js';
import { peekRelation, adjust, compatibility } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { addItem, holds, ITEM_TEXT } from './village.js';
import { emit } from './events.js';
import { dist } from './world.js';
import { DAY, m2stat, m2sub, wirkt, mx } from './m2-basis.js';
import { schlechterTag, guterTag, wetterArt } from './tagesform.js';
import { hat, marotteOf, peinlich, bemerke } from './marotten.js';
import { MAROTTE, GESCHICHTEN } from './marotten-katalog.js';
import { beobachteTurn, beobachte, vermutTalk, missvKlaeren, wahrWille, guess } from './vermuten.js';
import { WARUM } from './laune.js';

export const M2_KINDS = ['wetter', 'neck', 'wieder', 'verwechselt', 'sammler', 'hilfe', 'klaerung', 'rueckzug', 'laune'];
const WETTER_SATZ = {
  sonnig: (L) => [`Schönes Wetter heute, ${L}!`, `Die Sonne tut gut, ${L}.`, `Bei dem Wetter geht einem das Herz auf, ${L}.`],
  bewoelkt: (L) => [`Grau in grau heute, ${L}.`, `Mal sehen, ob es noch aufklart, ${L}.`, `Ein Tag zwischen den Wolken, ${L}.`],
  regen: (L) => [`Bei dem Regen jagt man keinen Hund vor die Tür, ${L}.`, `Schon wieder Regen, ${L}.`, `Ein Tag für drinnen, ${L}.`],
  sturm: (L) => [`Hörst du den Sturm, ${L}? Das pfeift richtig.`, `Bei dem Sturm bleibe ich lieber drinnen, ${L}.`, `Hoffentlich hält mein Dach, ${L}.`],
  nebel: (L) => [`Man sieht die Hand vor Augen nicht, ${L}.`, `Dieser Nebel ist unheimlich, ${L}.`, `Im Nebel verläuft man sich leicht, ${L}.`],
};
const dabei = (S, L) => peekRelation(S.rel, L.name).affection;
const frisch = (state) => state.t - (state.wetter?.seit ?? 0) < DAY;
const awake = (o) => o.action !== 'sleep';

// Verändert die Nutzenwerte s der Absichten: schlechter Tag, Plappermaul, vermutete Abneigung oder Not, Verlegenheit
export function m2Scores(state, S, L, s) {
  const f = S.form?.wert ?? 0;
  if (schlechterTag(S)) {
    s.klagen += 0.12 + 0.1 * -f;
    if (dabei(S, L) < 25) s.spott += 0.1 + 0.1 * -f;
    if (s.kompliment > 0) s.kompliment = Math.max(0, s.kompliment - 0.12);
  } else if (guterTag(S)) { if (s.kompliment > 0) s.kompliment += 0.05; s.plaudern += 0.04; }
  if (hat(S, 'plappermaul')) s.plaudern += 0.15;
  const pe = S.peinlich;
  if (pe && state.t < pe.bis && pe.vor === L.name) { s.plaudern *= 0.5; s.kompliment = 0; s.entschuldigung = 0; }
  vermutTalk(state, S, L, s);
}

// Themen für die Absicht plaudern (und die Aussprache auch bei der Entschuldigung): { intent, topic, reason } oder null
export function m2Choice(state, S, L, intent, halb = false) {
  if (intent !== 'plaudern' && intent !== 'entschuldigung') return null;
  return mx(state, () => {
    const ln = L.name, m = (S.m2 ??= {}), aff = dabei(S, L), f = halb ? 0.3 : 1; // f: Anteil der frei wählbaren Themen, wenn schon ein Dorfthema ansteht
    if (S.missv?.mit === ln && rnd(state, 0, 1) < 0.7) return { intent, topic: { kind: 'klaerung' }, reason: `wollte mit ${ln} ein Missverständnis klären` };
    if (L.missv?.mit === S.name && rnd(state, 0, 1) < 0.6) return { intent, topic: { kind: 'rueckzug' }, reason: `merkt, dass ${ln} sich zurückzieht, und wollte nachfragen` };
    if (intent !== 'plaudern') return null;
    const g = S.vermutung?.[ln];
    if (g?.will === 'hilfe' && g.sicher >= 0.35 && g.mag > -0.2 && aff >= 10 && rnd(state, 0, 1) < 0.7) return { intent, topic: { kind: 'hilfe' }, reason: `glaubt, dass ${ln} Hilfe braucht, und wollte Hilfe anbieten` };
    const ll = S.launeLast;
    if (ll && state.t - ll.t < 4 * DAY && !ll.told.includes(ln) && rnd(state, 0, 1) < 0.45) return { intent, topic: { kind: 'laune', ich: ll.ich, grund: ll.grund }, reason: `wollte ${ln} von der spontanen Laune erzählen` };
    const q = marotteOf(S, 'erzaehler');
    if (q && rnd(state, 0, 1) < 0.3 * f) return { intent, topic: { kind: 'wieder', story: q.geschichte, n: (m.erz?.[ln] ?? 0) }, reason: `will mal wieder die Lieblingsgeschichte erzählen` };
    if (hat(S, 'namensvergesser') && rnd(state, 0, 1) < 0.25 * f) {
      const andere = state.npcs.filter((o) => o !== S && o !== L);
      if (andere.length) return { intent, topic: { kind: 'verwechselt', wrong: pick(state, andere).name }, reason: `hat im Eifer den falschen Namen gesagt` };
    }
    const sa = marotteOf(S, 'sammler');
    if (sa && state.t - ((m.gefragt ??= {})[ln] ?? -Infinity) > 2 * DAY && rnd(state, 0, 1) < 0.3 * f) return { intent, topic: { kind: 'sammler', item: sa.item, hat: holds(L, sa.item) > 0 }, reason: `sammelt ${sa.item} und wollte ${ln} danach fragen` };
    const kenn = Object.entries(S.kenntMarotte?.[ln] ?? {});
    if (kenn.length && rnd(state, 0, 1) < 0.15 * f) { const [id, w] = pick(state, kenn); return { intent, topic: { kind: 'neck', id, sting: w < 0 }, reason: w < 0 ? `ärgert sich ein wenig darüber, ${MAROTTE[id].merkt(ln)}, und wollte sticheln` : `findet es liebenswert, ${MAROTTE[id].merkt(ln)}, und wollte necken` }; }
    const art = wetterArt(state), wetterig = art !== 'sonnig' && art !== 'bewoelkt', p = ((wetterig ? 0.16 : frisch(state) ? 0.1 : 0.04) + (S.wetterfuehlig > 0.6 ? 0.1 : 0)) * f;
    if (rnd(state, 0, 1) < p) return { intent, topic: { kind: 'wetter', art, schlecht: schlechterTag(S) && S.wetterfuehlig > 0.5 }, reason: `sprach über das Wetter (${art === 'regen' ? 'Regen' : art === 'sturm' ? 'Sturm' : art === 'nebel' ? 'Nebel' : art === 'sonnig' ? 'Sonne' : 'Wolken'})` };
    return null;
  });
}

// Alter Baustein (Rückfall und Einstellung „einfach“); im reichen Modus formuliert der Sprachkern
export function m2Alt(state, S, L, topic) {
  const n = L.name;
  switch (topic.kind) {
    case 'wetter': return `${pick(state, WETTER_SATZ[topic.art](n))}${topic.schlecht ? ' Mir schlägt das Wetter heute aufs Gemüt.' : ''}`;
    case 'neck': return `${pick(state, MAROTTE[topic.id].neck).replace('{L}', n)}${topic.sting ? ' Das nervt ein bisschen.' : ' Ist nicht böse gemeint.'}`;
    case 'wieder': return topic.n ? `Ich muss dir noch einmal erzählen, ${n}, ${GESCHICHTEN[topic.story]}.` : `Habe ich dir schon erzählt, ${n}, ${GESCHICHTEN[topic.story]}?`;
    case 'verwechselt': return `Also, ${topic.wrong} – nein, Verzeihung, ${n}! Ich komme mit den Namen durcheinander. Wie geht es dir?`;
    case 'sammler': return topic.hat ? `Du hast ja ${ITEM_TEXT[topic.item] ?? topic.item}, ${n}! Ich sammle so etwas. Magst du es mir überlassen?` : `Hast du zufällig ${ITEM_TEXT[topic.item] ?? topic.item}, ${n}? Ich sammle so etwas.`;
    case 'hilfe': return `Du siehst aus, als könntest du Hilfe brauchen, ${n}. Kann ich etwas tun?`;
    case 'klaerung': return `${n}, ich dachte, du magst mich nicht. Stimmt das? Ich möchte das klären.`;
    case 'rueckzug': return `Ist etwas, ${n}? Mir kommt es vor, als gingst du mir aus dem Weg.`;
    default: return `Neulich habe ich beschlossen, ${topic.ich}, ${n}. ${WARUM[topic.grund]}`;
  }
}
export const m2Summary = (t) => ({
  wetter: 'über das Wetter geplaudert', neck: `${t.listener} wegen einer Eigenheit geneckt`, wieder: `${t.listener} wieder die Lieblingsgeschichte erzählt`, verwechselt: 'den Namen verwechselt und sich verbessert',
  sammler: `${t.listener} nach einem Sammelstück gefragt`, hilfe: `${t.listener} Hilfe angeboten`, klaerung: `ein Missverständnis mit ${t.listener} angesprochen`,
  rueckzug: `${t.listener} nach dem Grund für den Rückzug gefragt`, laune: `${t.listener} von einer spontanen Laune erzählt`,
}[t.topic.kind]);

// Wirkung nach dem Gespräch (das Gesprächsereignis steht fest)
export function afterM2(state, rec, a0 = null, b0 = null) {
  mx(state, () => {
    const cause = rec.event;
    for (const t of (rec.turns ?? []).filter((x) => !x.antwort)) { // nachgeschobene Antworten zählen nicht (im reichen Sprachkern stehen sie in derselben Zeile)
      const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener), tp = t.topic ?? {};
      if (!S || !L) continue;
      if (t.intent !== 'abschied') beobachteTurn(state, L, S, t); // L hört, wie S mit ihm spricht
      if (M2_KINDS.includes(tp.kind)) { adjust(S.rel, L.name, { familiarity: 1 }, state.t); adjust(L.rel, S.name, { familiarity: 1 }, state.t); m2sub(state, 'thema', tp.kind); }
      eigenheiten(state, S, L, t, cause);
      themen(state, S, L, tp, cause);
      if (t.intent === 'spott') {
        const zeugen = state.npcs.some((o) => o !== S && o !== L && o.arrived && awake(o) && dist(o, L) < 80);
        if ((hat(L, 'empfindlich') || zeugen) && rnd(state, 0, 1) < (hat(L, 'empfindlich') ? 0.6 : 0.3)) peinlich(state, L, S.name, `wurde von ${S.name} verspottet und schämt sich`, cause);
      }
      zeugen(state, S, L, tp, rec, a0?.name ?? rec.who?.[0]);
      if ((S.missv?.mit === L.name || L.missv?.mit === S.name) && ['kompliment', 'plaudern', 'entschuldigung', 'erinnerung', 'frage'].includes(t.intent) && !['klaerung', 'rueckzug'].includes(tp.kind) && rnd(state, 0, 1) < 0.5) missvKlaeren(state, S, L, cause);
    }
    const [a, b] = a0 && b0 ? [a0, b0] : (rec.who ?? []).map((x) => npcNamed(state, x));
    if (a && b) for (const [o, x] of [[a, b], [b, a]]) if (rnd(state, 0, 1) < 0.3 * (0.5 + peekRelation(o.rel, x.name).familiarity / 100)) bemerke(state, o, x, cause);
  });
}

// Wirkungen der Eigenheiten des Sprechers
function eigenheiten(state, S, L, t, cause) {
  const warm = t.intent === 'plaudern' || t.intent === 'kompliment', gut = compatibility(L, S) >= 0.55;
  if (hat(S, 'plappermaul') && t.intent === 'plaudern') wirkt(state, S, 'plappermaul');
  if (hat(S, 'selbstlacher') && warm && rnd(state, 0, 1) < 0.5) {
    feel(S, 2, 'hat über den eigenen Witz gelacht', state.t); adjust(L.rel, S.name, { affection: gut ? 0.3 : -0.3 }, state.t);
    if (!S.bubble) say(S, 'Hihi, der war gut!', state, { akt: 'selbstlachen' }); wirkt(state, S, 'selbstlacher');
  }
  if (hat(S, 'unterbrecher') && !['abschied', 'gruss'].includes(t.intent) && rnd(state, 0, 1) < 0.35) {
    adjust(L.rel, S.name, { affection: gut ? 0.1 : -0.3 }, state.t);
    addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'unterbrochen', feeling: gut ? 0 : -4, importance: 2, event: cause, text: `${S.name} hat mir mitten im Satz das Wort abgeschnitten.` });
    wirkt(state, S, 'unterbrecher');
  }
}

// Wirkungen der besonderen Themen
function themen(state, S, L, tp, cause) {
  const m = (S.m2 ??= {}), ln = L.name, gut = compatibility(L, S) >= 0.6;
  if (tp.kind === 'wieder') {
    const c = (m.erz ??= {}); c[ln] = (c[ln] ?? 0) + 1; wirkt(state, S, 'erzaehler');
    if (c[ln] >= 3) { adjust(L.rel, S.name, { affection: gut ? 0.2 : -0.5 }, state.t); addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'erzaehlt', feeling: gut ? 2 : -3, importance: 2, event: cause, text: `${S.name} hat die Geschichte schon wieder erzählt.` }); }
  } else if (tp.kind === 'verwechselt') {
    if (!gut) adjust(L.rel, S.name, { affection: -0.3 }, state.t);
    wirkt(state, S, 'namensvergesser');
  } else if (tp.kind === 'sammler') {
    (m.gefragt ??= {})[ln] = state.t; wirkt(state, S, 'sammler');
    const i = (L.items ?? []).findIndex((x) => x.name === tp.item);
    if (i >= 0 && peekRelation(L.rel, S.name).affection >= 15) {
      addItem(S, ...L.items.splice(i, 1));
      adjust(S.rel, ln, { affection: 2, trust: 1 }, state.t); adjust(L.rel, S.name, { affection: 1 }, state.t);
      stir(S, 'freude', 20, { about: ln, why: `hat von ${ln} ein Stück für die Sammlung bekommen`, t: state.t }); feel(L, 2, `hat ${S.name} eine Freude gemacht`, state.t);
      emit(state, { type: 'sammlerstueck', actor: ln, about: S.name, cause, reason: `will ${S.name} eine Freude machen, die oder der ${tp.item} sammelt`, text: `${ln} überlässt ${S.name} ein Stück für die Sammlung` });
      m2stat(state, 'sammlerstueck');
    }
  } else if (tp.kind === 'neck') {
    if (tp.sting) adjust(L.rel, S.name, { affection: -0.8 }, state.t); else { adjust(L.rel, S.name, { affection: 0.4 }, state.t); adjust(S.rel, ln, { affection: 0.2 }, state.t); }
    if (hat(L, 'empfindlich') && rnd(state, 0, 1) < 0.3) peinlich(state, L, S.name, `fühlt sich von ${S.name} auf die Schippe genommen`, cause);
  } else if (tp.kind === 'hilfe') {
    const truth = wahrWille(state, L, S), nd = L.needs, low = ['hunger', 'energy', 'fun'].sort((a, b) => nd[a] - nd[b])[0], g = guess(S, ln);
    if (truth === 'hilfe' || truth === 'essen' || truth === 'ruhe') {
      nd[low] = Math.min(100, nd[low] + 10); adjust(L.rel, S.name, { affection: 1.5, trust: 1 }, state.t); adjust(S.rel, ln, { affection: 1 }, state.t);
      stir(L, 'dankbarkeit', 15, { about: S.name, why: `hat von ${S.name} Hilfe angeboten bekommen`, t: state.t }); m2stat(state, 'hilfeRichtig');
    } else { adjust(L.rel, S.name, { affection: 0.5 }, state.t); g.will = 'nichts'; g.sicher *= 0.7; m2stat(state, 'hilfeUmsonst'); }
    m2stat(state, 'hilfe');
  } else if (tp.kind === 'klaerung' || tp.kind === 'rueckzug') missvKlaeren(state, S, L, cause);
  else if (tp.kind === 'laune') {
    S.launeLast?.told.push(ln); adjust(L.rel, S.name, { affection: 0.5, trust: 0.5 }, state.t);
    beobachte(state, L, S, { will: 'nichts' });
  }
}

// Wer in der Nähe ist, hört Tratsch mit und fühlt sich bei Verdacht beobachtet
function zeugen(state, S, L, tp, rec, erster) {
  if (tp.kind === 'person' && tp.about) {
    const c = npcNamed(state, tp.about);
    if (c && c !== S && c !== L && c.arrived && awake(c) && dist(c, S) < 120 && rnd(state, 0, 1) < 0.5) {
      const sign = Math.sign(tp.sign || tp.feeling || 0);
      beobachte(state, c, S, { ton: sign * 0.6, will: 'tratsch' }); m2stat(state, 'belauscht');
      if (sign < 0) peinlich(state, c, S.name, `hat gehört, wie ${S.name} über die eigene Person lästert`, rec.event);
    }
  }
  if (S.name !== erster) return; // der Verdacht entsteht einmal je Gespräch
  for (const c of state.npcs) {
    if (c === S || c === L || !c.arrived || !awake(c) || dist(c, S) > 140 || (c.vermutRuf?.wert ?? 0) >= -0.1) continue;
    if (rnd(state, 0, 1) < 0.15 * (hat(c, 'empfindlich') ? 2 : 1)) peinlich(state, c, S.name, `glaubt, dass ${S.name} und ${L.name} über die eigene Person reden`, rec.event);
  }
}
