// Lügen: wer lügt, entscheidet sich an Ehrlichkeit, Einsatz und Vertrauen. Die Lüge wird gespeichert; der Zuhörer merkt sich die Behauptung als Wissen.
// Sie fliegt auf, wenn der Zuhörer selbst das Gegenteil erlebt oder die Wahrheit von jemandem hört, dem er mehr vertraut. Notlügen zählen getrennt und fliegen nur bei Nachtragenden auf.
// Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dist } from './world.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode, learnFact } from './memory.js';
import { stir } from './inner.js';
import { teach } from './lessons.js';
import { spreadRuf } from './village.js';
import { knownLike } from './economy.js';
import { npcNamed, say, withX } from './util.js';
import { ehrlichkeit, geheimStat } from './geheimnis.js';

const DAY = 1440, LIE_AT = 0.2, SIGHT_WINDOW = 3 * DAY, REPAY_WINDOW = 14 * DAY, MAX_LIES = 12, LEISURE = ['social', 'relax', 'hobby'];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const WHERE = { social: 'am Marktplatz', relax: 'im Park', hobby: 'beim Hobby' };

// Lust zu lügen aus Einsatz (Gewicht des Geheimnisses), Scham, Ehrlichkeit und Vertrauen in den Fragenden
export function lieScore(state, owner, asker, stakes) {
  const shame = clamp((owner.feelings?.trauer ?? 0) / 100 + Math.max(0, -(owner.mood ?? 0)) / 200, 0, 1);
  return 0.2 + 0.7 * stakes + 0.25 * shame - 0.5 * ehrlichkeit(owner) - 0.2 * peekRelation(owner.rel, asker.name).trust / 100;
}
// Eine Lüge speichern: spec = { kind, claim (wörtlich gesagt), fact (als Wissen des Zuhörers), truth, sub (Nebensatz für Gründe), excuse, secret, stakes, cause, weisse, item, said }
export function tellLie(state, owner, asker, spec) {
  if (owner.lies.some((l) => l.to === asker.name && l.kind === spec.kind && !l.found && state.t - l.t < REPAY_WINDOW)) return null;
  const lie = { id: `${owner.name}-L${++owner.geh.seq}`, kind: spec.kind, to: asker.name, about: spec.about ?? owner.name, claim: spec.claim, truth: spec.truth, sub: spec.sub ?? spec.truth, excuse: spec.excuse ?? null, item: spec.item ?? null,
    t: state.t, eventId: spec.cause ?? null, secretId: spec.secret?.id ?? null, stakes: spec.stakes ?? 0, weisse: !!spec.weisse, found: null };
  owner.lies.push(lie); if (owner.lies.length > MAX_LIES) owner.lies.shift();
  learnFact(asker.mem, { about: owner.name, fact: spec.fact ?? spec.claim, source: owner.name, certainty: 70, t: state.t });
  addEpisode(asker.mem, { t: state.t, who: [owner.name], kind: 'gespraech', feeling: 0, event: spec.cause ?? null, source: owner.name, text: `${owner.name} hat mir gesagt: ${spec.claim}` });
  geheimStat(state, 'luegen'); if (lie.weisse) geheimStat(state, 'weisse');
  return lie;
}
// Der Fragende berührt ein Geheimnis: lügt der Eigentümer? (ohne Ereignis: niemand weiß es)
export function decideLie(state, owner, asker, secret, spec) {
  const stakes = secret.weight + (spec.extra ?? 0);
  if (lieScore(state, owner, asker, stakes) + rnd(state, -0.1, 0.1) < LIE_AT) return null;
  const lie = tellLie(state, owner, asker, { ...spec, secret, stakes: clamp(stakes, 0, 1) });
  if (lie && spec.said) say(owner, spec.said, state);
  return lie;
}
// Notlüge: freundlich gemeint, wenn man den anderen mag; kein Geheimnis, kaum Einsatz
export const whiteLie = (state, owner, to, spec) => withX(state, () => {
  if (peekRelation(owner.rel, to.name).affection < 10 || rnd(state, 0, 1) >= 0.3 + 0.5 * (1 - ehrlichkeit(owner))) return null;
  return tellLie(state, owner, to, { ...spec, weisse: true, stakes: 0 });
});

// ---------- Auffliegen ----------
export function discover(state, liar, lie, how, cause, source = null) {
  const L = npcNamed(state, lie.to);
  if (!L || lie.found) return null;
  const why = { leak: `hat von ${source} gehört, dass ${lie.sub}`, repay: `hat erlebt, dass ${lie.sub}`, sight: `hat ${liar.name} fit und munter ${WHERE[liar.action] ?? 'im Dorf'} gesehen, obwohl angeblich ${lie.excuse} der Grund war`, like: `hat selbst erfahren, dass ${lie.sub}`, mock: `hat selbst gehört, wie ${liar.name} sich über ${lie.about} lustig machte, obwohl das Gegenteil behauptet wurde` }[how];
  lie.found = state.t;
  const id = emit(state, { type: 'luege-aufgeflogen', actor: L.name, about: liar.name, cause, reason: why, text: `${L.name} kommt ${liar.name} auf die Schliche` });
  lie.foundEvent = id; geheimStat(state, lie.weisse ? 'aufgeflogenWeisse' : 'aufgeflogen');
  const k = 1 + lie.stakes;
  adjust(L.rel, liar.name, { trust: -20 * k, affection: -4 * k }, state.t);
  stir(L, 'aerger', clamp(35 * k, 0, 100), { about: liar.name, why: `hat gemerkt, dass ${liar.name} gelogen hat`, t: state.t });
  teach(state, L, { kind: 'ehrlich', key: liar.name, good: false }, `hat erfahren, dass ${liar.name} nicht die Wahrheit gesagt hat`, id);
  learnFact(L.mem, { about: liar.name, fact: lie.truth, source: source ?? 'selbst', certainty: 90, t: state.t, dim: 'verlaesslich', sign: -1 });
  addEpisode(L.mem, { t: state.t, who: [liar.name], kind: 'luege', feeling: -35 * k, event: id, dim: 'verlaesslich', source: source ?? 'selbst', text: `${liar.name} hat mich angelogen: ${lie.truth}.` });
  const l2 = state.npcs.filter((x) => x !== L && x !== liar).sort((a, b) => peekRelation(L.rel, b.name).trust - peekRelation(L.rel, a.name).trust)[0];
  if (l2) spreadRuf(state, { teller: L.name, listener: l2.name, about: liar.name, dim: 'verlaesslich', sign: -1 }, id);
  stir(liar, 'angst', 20, { about: L.name, why: 'wurde bei einer Lüge ertappt', t: state.t }); stir(liar, 'trauer', 15, { about: L.name, why: 'wurde bei einer Lüge ertappt', t: state.t });
  liar.geh.caught++;
  if (peekRelation(liar.rel, L.name).affection > -10) liar.recht.owes.push({ to: L.name, kind: 'luege', t: state.t, eventId: id, rule: null });
  return id;
}
// Ein Weitererzähler (verrat) bringt die Wahrheit zu jemandem, der von dem Eigentümer belogen wurde: wer dem Erzähler mehr traut, glaubt ihm
export function checkLeak(state, s, c, l, cause) {
  const owner = npcNamed(state, s.owner);
  for (const lie of owner.lies) if (!lie.found && lie.to === l.name && lie.secretId === s.id && peekRelation(l.rel, c.name).trust > peekRelation(l.rel, owner.name).trust) discover(state, owner, lie, 'leak', cause, c.name);
}
// Rückzahlung (leihe.js): wer behauptet hatte, kein Geld zu haben, und kurz darauf voll zahlt, fliegt auf
export function onRepay(state, B, L, d, cause) {
  // Der Zweig lie.kind === 'geld' wird derzeit nicht erzeugt (nirgends entsteht eine solche Lüge); er bleibt für später stehen.
  for (const lie of B.lies) if (!lie.found && lie.kind === 'geld' && lie.to === L.name && state.t - lie.t < REPAY_WINDOW) discover(state, B, lie, 'repay', cause);
  const i = B.secrets.findIndex((s) => s.kind === 'schulden' && s.about === L.name);
  if (i >= 0) B.secrets.splice(i, 1); // die Schuld ist beglichen, das Geheimnis hat sich erledigt
}
// Stündlich: wer eine Ausrede benutzt hat und dem Belogenen dann munter über den Weg läuft, fliegt auf (Notlügen nur bei Nachtragenden)
export const stepGeheimnis = (state) => {
  const hour = Math.floor(state.t / 60);
  if (state.geheimHour === hour) return;
  state.geheimHour = hour;
  withX(state, () => {
    for (const x of state.npcs) {
      if (!x.lies?.length || x.action === 'sleep' || !x.arrived || !LEISURE.includes(x.action) || x.needs.energy < 40) continue;
      for (const lie of x.lies) {
        if (lie.found || lie.kind !== 'ausrede' || state.t - lie.t > SIGHT_WINDOW) continue;
        const L = npcNamed(state, lie.to);
        if (L && L.action !== 'sleep' && dist(L, x) < 70 && (!lie.weisse || (L.grudge ?? 1) > 1)) discover(state, x, lie, 'sight', x.lastActionEvent);
      }
    }
  });
};
// Nachts: ein Nachtragender, der im Gespräch erfährt, was der andere wirklich mag, merkt eine Notlüge über ein Geschenk
export function dailyLies(state) {
  for (const x of state.npcs) for (const lie of x.lies ?? []) {
    if (lie.found || lie.kind !== 'lob') continue;
    const L = npcNamed(state, lie.to), v = L && knownLike(L, x.name, lie.item);
    if (L && (L.grudge ?? 1) > 1 && v != null && v < 0.4) discover(state, x, lie, 'like', lie.eventId);
  }
}
// Spott (talk-recht.js): wer behauptet hatte, x zu mögen, und vor Zeugen über x spottet, fliegt bei dem auf, dem er es gesagt hat
export function onMock(state, S, L) {
  for (const lie of S.lies) {
    if (lie.found || lie.kind !== 'meinung' || lie.about !== L.name) continue;
    const T = npcNamed(state, lie.to);
    if (T && T !== L && T.action !== 'sleep' && dist(T, S) < 90) discover(state, S, lie, 'mock', S.lastActionEvent);
  }
}
