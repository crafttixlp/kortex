// Geheimnisse: entstehen aus echten Vorkommnissen, werden Vertrauten anvertraut, bewahrt oder verraten.
// Zahlen entscheiden jeden Schritt; Zufall nur über den zweiten Strom (withX). Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode, learnFact } from './memory.js';
import { standing } from './influence.js';
import { stir, relieve } from './inner.js';
import { teach } from './lessons.js';
import { lessonWeight } from './learning.js';
import { spreadRuf } from './village.js';
import { ehrgeiz } from './macht.js';
import { npcNamed, withX, PLAYER } from './util.js';
import { checkLeak, dailyLies } from './luege.js';

export const DAY = 1440, TRUST_CONFIDE = 60, HIDE = 0.5, KEEP_DAYS = 20, MAX_SECRETS = 6, MAX_KNOWN = 8, MAX_PLAYER_KNOWS = 40, CONFIDE_PAUSE = 2 * DAY, BETRAY_MIN = 0.2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// base = Grundneigung zu verbergen, weight = wie schwer das Geheimnis wiegt, stigma = was ein Mitwisser von dem Eigentümer danach hält (Zuneigung), dim = Ruf-Stoff
export const SECRET_KINDS = {
  schulden: { base: 0.3, weight: 0.6, stigma: -2, dim: true },
  versetzt: { base: 0.4, weight: 0.4, stigma: -3, dim: true },
  griff: { base: 0.9, weight: 1, stigma: -8, dim: true },
  'gebrochenes-versprechen': { base: 0.3, weight: 0.6, stigma: -4, dim: true },
  abneigung: { base: 0.32, weight: 0.5, stigma: 0, dim: false },
  schwarm: { base: 0.34, weight: 0.7, stigma: 1, dim: false },
  misserfolg: { base: 0.3, weight: 0.5, stigma: -1, dim: false },
  rausch: { base: 0.35, weight: 0.6, stigma: -3, dim: true }, // heimlicher Rausch: Abhängigkeit oder Mondtau-Handel (rausch.js)
};
export const KIND_LABEL = { schulden: 'Schulden', versetzt: 'Verabredung absichtlich versäumt', griff: 'Griff in die Kasse', 'gebrochenes-versprechen': 'Gebrochenes Versprechen', abneigung: 'Heimliche Abneigung', schwarm: 'Heimliche Zuneigung', misserfolg: 'Misserfolg', rausch: 'Heimlicher Rausch' };

export function initGeheimnisVillager(n) { n.secrets ??= []; n.lies ??= []; n.knownSecrets ??= []; n.geh ??= { seq: 0, caught: 0, confideAt: -1e9, mockAt: {}, waited: {}, asked: {} }; n.geh.mockAt ??= {}; n.geh.waited ??= {}; n.geh.asked ??= {}; }
export function initGeheimnis(state) {
  state.geheimStats ??= {}; state.player.knows ??= [];
  state.npcs.forEach(initGeheimnisVillager);
}
export const geheimStat = (state, key, n = 1) => { const st = (state.geheimStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const kindStat = (state, kind) => { const st = ((state.geheimStats ??= {}).kinds ??= {}); st[kind] = (st[kind] || 0) + 1; };

// Ehrlichkeit 0..1 aus dem Charakter, ohne Zufall; wer schon ertappt wurde, wird etwas vorsichtiger mit Lügen
export function ehrlichkeit(n) {
  const a = n.attitudes ?? {}, w = n.w ?? {};
  const v = 0.62 - 0.15 * (n.curious ? 1 : 0) - 0.08 * ((w.social ?? 1) - 1) - 0.08 * (w.work < 0.8 ? 1 : 0) + 0.12 * ((n.forgive ?? 1) - 1) + 0.1 * ((n.grudge ?? 1) - 1) + 0.0008 * (a.arbeit ?? 0) - 0.0006 * (a.tratsch ?? 0) + 0.06 * Math.min(3, n.geh?.caught ?? 0);
  return clamp(v, 0, 1);
}
// Wie sehr jemand etwas verbergen würde: Rücksicht auf das Ansehen (Beliebtheit × Ehrgeiz), Scham (Trauer, schlechte Stimmung), Stolz, wenig Ehrlichkeit
export function hideScore(state, n, kind) {
  const concern = standing(state, n) * ehrgeiz(state, n), shame = clamp((n.feelings?.trauer ?? 0) / 100 + Math.max(0, -(n.mood ?? 0)) / 200, 0, 1), pride = (n.feelings?.stolz ?? 0) / 100;
  return SECRET_KINDS[kind].base + 0.6 * concern + 0.3 * shame + 0.2 * pride + 0.15 * (1 - ehrlichkeit(n));
}
export const secretOf = (state, owner, id) => npcNamed(state, owner)?.secrets.find((s) => s.id === id) ?? null;

// Im Moment des Vorkommnisses: entsteht ein Geheimnis? { about, fact, eventId }; gibt es zurück oder null
export function maybeSecret(state, n, kind, { about = null, fact, eventId = null }) {
  initGeheimnisVillager(n);
  if (n.secrets.some((s) => s.kind === kind && s.about === about) || hideScore(state, n, kind) < HIDE) return null;
  const s = { id: `${n.name}-${++n.geh.seq}`, owner: n.name, kind, about, fact, t: state.t, eventId, knownBy: [], weight: SECRET_KINDS[kind].weight, via: {}, leaked: [], verratEvents: [] };
  n.secrets.push(s);
  if (n.secrets.length > MAX_SECRETS) n.secrets.sort((a, b) => b.weight - a.weight || b.t - a.t).length = MAX_SECRETS;
  geheimStat(state, 'secrets'); kindStat(state, kind);
  return s;
}

// ---------- Anvertrauen ----------
export function confideWish(state, speaker, listener) {
  const tr = peekRelation(speaker.rel, listener.name).trust, f = speaker.feelings ?? {};
  if (tr < TRUST_CONFIDE || state.t - (speaker.geh?.confideAt ?? -Infinity) < CONFIDE_PAUSE || lessonWeight(speaker, 'verschwiegen', listener.name) < -0.15) return null;
  let best = null;
  for (const s of speaker.secrets ?? []) {
    if (s.knownBy.includes(listener.name) || s.about === listener.name) continue;
    const desire = 0.2 + 0.4 * s.weight + 0.3 * (f.trauer ?? 0) / 100 + 0.2 * (f.angst ?? 0) / 100 + 0.15 * (f.einsamkeit ?? 0) / 100 + 0.2 * clamp((tr - TRUST_CONFIDE) / 40, 0, 1);
    if (!best || desire > best.desire) best = { secret: s, desire };
  }
  return best;
}
const learn = (state, listener, s, from, cause) => {
  listener.knownSecrets.push({ owner: s.owner, id: s.id, kind: s.kind, about: s.about, fact: s.fact, from, t: state.t, event: cause, aff0: peekRelation(listener.rel, s.owner).affection });
  if (listener.knownSecrets.length > MAX_KNOWN) listener.knownSecrets.shift();
  learnFact(listener.mem, { about: s.owner, fact: s.fact, source: from, t: state.t, certainty: 90 });
  if (!s.knownBy.includes(listener.name)) s.knownBy.push(listener.name);
  s.via[listener.name] = { from, t: state.t, event: cause, kept: 0 };
};
export function confide(state, speaker, listener, s, cause) {
  speaker.geh.confideAt = state.t;
  relieve(speaker, 'trauer', 0.3); relieve(speaker, 'angst', 0.3);
  if (listener.rel) adjust(listener.rel, speaker.name, { trust: 4, affection: 1 }, state.t); // wer sich anvertraut, macht den anderen vertrauter
  adjust(speaker.rel, listener.name, { trust: 1, familiarity: 2 }, state.t);
  const id = emit(state, { type: 'anvertraut', actor: speaker.name, about: listener.name, cause, reason: `vertraut ${listener.name} unter vier Augen an: „${s.fact}“`, text: `${speaker.name} vertraut ${listener.name} etwas an` });
  if (listener.name !== PLAYER) {
    learn(state, listener, s, speaker.name, id);
    addEpisode(listener.mem, { t: state.t, who: [speaker.name], kind: 'geheimnis', feeling: 10, event: id, text: `${speaker.name} hat mir etwas anvertraut: ${s.fact}.` });
  } else { s.knownBy.push(PLAYER); s.via[PLAYER] = { from: speaker.name, t: state.t, event: id, kept: 0 }; state.player.knows.push({ owner: s.owner, kind: s.kind, fact: s.fact, t: state.t, id: s.id }); if (state.player.knows.length > MAX_PLAYER_KNOWS) state.player.knows.shift(); }
  addEpisode(speaker.mem, { t: state.t, who: [listener.name], kind: 'geheimnis', feeling: 12, event: id, text: `Ich habe ${listener.name} etwas anvertraut: ${s.fact}.` });
  geheimStat(state, 'anvertraut');
  return id;
}

// ---------- Bewahren oder Verraten ----------
// Ob jemand ein Geheimnis, das er kennt, an l weitergibt: Neigung zum Tratsch, Abkühlung gegenüber dem Eigentümer, Gunst bei l, Betroffenheit von l; dagegen Zuneigung und Vertrauen zum Eigentümer
export function betrayScore(state, c, l, k) {
  const owner = npcNamed(state, k.owner), r = peekRelation(c.rel, owner.name), affL = peekRelation(c.rel, l.name).affection;
  const comp = [
    [0.5 * Math.max(0, (c.attitudes?.tratsch ?? 0)) / 100, 'redet gern über andere'],
    [r.affection < 0 && r.affection < k.aff0 ? 0.25 + 0.3 * (-r.affection / 100) : 0, `ist auf ${owner.name} nicht mehr gut zu sprechen`],
    [0.25 * clamp(affL / 100, 0, 1) * (peekRelation(l.rel, c.name).affection < affL ? 1 : 0.5), `will bei ${l.name} gut dastehen`],
    [k.about === l.name ? 0.45 : 0, `findet, dass ${l.name} es wissen muss`],
    [owner.lies.some((x) => !x.found && x.to === l.name && x.secretId === k.id) ? 0.4 + 0.4 * clamp(affL / 100, 0, 1) : 0, `findet, dass ${l.name} nicht belogen werden darf`],
  ];
  const loyal = 0.35 * Math.max(0, r.affection) / 100 + 0.2 * r.trust / 100 - 0.12 * Math.max(0, lessonWeight(c, 'verschwiegen', owner.name));
  const top = comp.reduce((m, x) => (x[0] > m[0] ? x : m));
  return { score: -0.3 + comp.reduce((s, x) => s + x[0], 0) - loyal, motive: top[1] };
}
export function betrayWish(state, c, l) {
  if (peekRelation(c.rel, l.name).trust < 35) return null;
  let best = null;
  for (const k of c.knownSecrets ?? []) {
    const s = secretOf(state, k.owner, k.id);
    if (!s || l.name === c.name || (l.name === k.owner && k.from === k.owner) || (s.knownBy.includes(l.name) && l.name !== k.owner)) continue;
    if (l.name === k.owner && (!npcNamed(state, k.from) || l.geh?.knowsLeak?.[s.id]?.includes(k.from))) continue; // dem Eigentümer wird derselbe Verrat nur einmal gemeldet (und nicht über jemanden, den es nicht mehr gibt)
    const b = betrayScore(state, c, l, k);
    if (b.score >= BETRAY_MIN && (!best || b.score > best.score)) best = { ...b, secret: s, known: k };
  }
  return best;
}
// Verrat: l erfährt das Geheimnis; Ereignis mit dem Gespräch, in dem c es erfuhr, als Ursache
export function betray(state, c, l, w, cause) {
  const { secret: s, known: k, motive } = w, owner = npcNamed(state, s.owner), direct = k.from === s.owner;
  const learned = s.via[c.name]?.event ?? k.event ?? null;
  if (!s.leaked.includes(c.name)) s.leaked.push(c.name); if (s.leaked.length > 12) s.leaked.shift();
  const id = emit(state, { type: 'verrat', actor: c.name, about: s.owner, cause: learned, reason: `${motive} und erzählt ${l.name} weiter, was ${direct ? s.owner : k.from} im Vertrauen gesagt hat`, text: `${c.name} trägt ein Geheimnis von ${s.owner} weiter an ${l.name}` });
  s.verratEvents.push(id); if (s.verratEvents.length > 12) s.verratEvents.shift(); geheimStat(state, 'verrat');
  adjust(c.rel, l.name, { trust: 1 }, state.t); adjust(c.rel, owner.name, { affection: -1 }, state.t);
  if (l.name === s.owner) { ownerLearns(state, owner, direct ? c.name : k.from, s, id); return id; } // das Gerücht kommt zum Eigentümer zurück
  learn(state, l, s, c.name, id);
  addEpisode(l.mem, { t: state.t, who: [s.owner, c.name], kind: 'geheimnis', feeling: -5, source: c.name, event: id, text: `${c.name} hat mir von ${s.owner} erzählt: ${s.fact}.` });
  const st = SECRET_KINDS[s.kind].stigma;
  if (st) adjust(l.rel, s.owner, { affection: st }, state.t);
  if (SECRET_KINDS[s.kind].dim) spreadRuf(state, { teller: c.name, listener: l.name, about: s.owner, dim: 'verlaesslich', sign: -1 }, id);
  checkLeak(state, s, c, l, id);
  return id;
}
// Der Eigentümer erfährt, dass es weitergetragen wurde: Ärger, weniger Vertrauen, Lehre "kann nichts für sich behalten"
export function ownerLearns(state, owner, traitor, s, cause) {
  const t = npcNamed(state, traitor);
  if (!t || owner.geh.knowsLeak?.[s.id]?.includes(traitor)) return;
  ((owner.geh.knowsLeak ??= {})[s.id] ??= []).push(traitor);
  adjust(owner.rel, traitor, { trust: -25, affection: -6 }, state.t);
  stir(owner, 'aerger', 40, { about: traitor, why: `hat erfahren, dass ${traitor} ein anvertrautes Geheimnis weitererzählt hat`, t: state.t });
  teach(state, owner, { kind: 'verschwiegen', key: traitor, good: false }, `hat erfahren, dass ${traitor} ein anvertrautes Geheimnis weitererzählt hat`, cause);
}

// ---------- Jede Nacht ----------
export const geheimDaily = (state) => withX(state, () => daily(state));
function daily(state) {
  for (const n of state.npcs) {
    for (const id of Object.keys(n.geh?.knowsLeak ?? {})) if (!n.secrets.some((s) => s.id === id)) delete n.geh.knowsLeak[id]; // Geheimnis gibt es nicht mehr
    for (const s of n.secrets) { // wer das Geheimnis bewahrt, wird zuverlässiger (alle 20 Tage ein Schritt, höchstens dreimal)
      for (const [c, v] of Object.entries(s.via)) {
        if (c === PLAYER || s.leaked.includes(c) || v.kept >= 3 || state.t - v.t < KEEP_DAYS * DAY * (v.kept + 1)) continue;
        v.kept++; if (v.kept === 1) geheimStat(state, 'bewahrt');
        teach(state, n, { kind: 'verschwiegen', key: c, good: true }, `hat ${c} vor ${Math.round((state.t - v.t) / DAY)} Tagen etwas anvertraut, und davon ist nichts nach außen gedrungen`, v.event);
      }
    }
    for (const o of state.npcs) {
      if (o === n) continue;
      const r = peekRelation(n.rel, o.name), back = peekRelation(o.rel, n.name);
      const friendOfFriend = standing(state, o) >= 0.4 || state.npcs.some((x) => x !== n && x !== o && peekRelation(n.rel, x.name).affection >= 30 && peekRelation(x.rel, o.name).affection >= 30); // der andere ist beliebt oder ein Freund von Freunden
      if (r.affection < -15 && friendOfFriend && state.t - (n.lastTalk?.[o.name] ?? -Infinity) < 10 * DAY && state.t - (n.geh.mockAt[o.name] ?? -Infinity) > 10 * DAY) maybeSecret(state, n, 'abneigung', { about: o.name, fact: `${n.name} kann ${o.name} eigentlich nicht leiden, tut aber freundlich`, eventId: n.lastActionEvent });
      if ((r.love ?? 0) >= 50 && (back.love ?? 0) < 30) maybeSecret(state, n, 'schwarm', { about: o.name, fact: `${n.name} liebt ${o.name}, aber ${o.name} erwidert das nicht`, eventId: n.lastActionEvent }); // einseitige Liebe (liebe.js)
    }
  }
  dailyLies(state);
}
// Zeilen für den Inspektor (der Ansicht, die alles sieht): wer das Geheimnis kennt, wie es um die Lügen steht
export function describeGeheimnis(state, n) {
  const out = [];
  for (const s of n.secrets ?? []) out.push(`${KIND_LABEL[s.kind]}: ${s.fact} (wissen: ${s.knownBy.length ? s.knownBy.join(', ') : 'niemand sonst'})`);
  for (const k of n.knownSecrets ?? []) out.push(`Weiß von ${k.owner}: ${k.fact} (erfahren von ${k.from})`);
  for (const l of n.lies ?? []) out.push(`Hat ${l.to} gesagt: „${l.claim}“, stimmt aber nicht: ${l.truth} (${l.found ? `aufgeflogen an Tag ${Math.floor(l.found / DAY) + 1}` : 'noch nicht aufgeflogen'}${l.weisse ? ', Notlüge' : ''})`);
  return out;
}
// Was Du weißt (anvertraute Geheimnisse), neueste zuerst
export const playerKnows = (state) => [...(state.player.knows ?? [])].reverse().map((k) => `${k.fact} (anvertraut)`);
// Der Spieler kann ein Geheimnis erfahren, wenn ein Bewohner ihm ab Vertrauen 60 etwas anvertraut (playerSay mit „frage“). Gibt { text, id } oder null.
export function playerConfide(state, n, cause) {
  initGeheimnisVillager(n);
  const w = confideWish(state, n, { name: PLAYER });
  if (!w || w.desire < 0.45) return null;
  const id = confide(state, n, { name: PLAYER, rel: null }, w.secret, cause);
  return { text: 'Das bleibt unter uns, ja? Ich muss dir etwas anvertrauen …', id };
}
