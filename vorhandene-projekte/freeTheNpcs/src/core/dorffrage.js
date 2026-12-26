// Dorffragen: Ein Bewohner mit einem eigenen Grund stellt dem Dorf eine Frage (höchstens eine zugleich). Jeder Erwachsene bildet eine Haltung
// (-1..1) aus eigenem Nutzen, Werten und der Haltung seiner Freunde; Gespräche verschieben sie (talk-dorf.js). Nach einigen Tagen stimmt das Dorf
// ab (alle Erwachsenen per Zettel, wer sich nicht entscheiden kann, enthält sich). Ein Ja ändert state.dorf (siehe dorf-wirkung.js).
// Rein; Zufall nur über withX. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { FRAGEN, FRAGE_KEYS, spend } from './dorf-fragen.js';
import { gehirnFrage } from './gehirn/index.js';

export const DAY = 1440, DISKUSSION_TAGE = 4, PAUSE_TAGE = 5, KEY_PAUSE = 30 * DAY, VOTE_HOUR = 19, START_TAG = 2, WISH_MIN = 0.3, RAISE_P = 0.6, LEAN = 0.1, FRIENDS = 0.35, MAX_SHIFT = 0.5;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const emptyDorf = () => ({ park: 0, markt: false, abgabe: 0, ruhe: false, fest: false, festAt: null, festBy: null, frage: null, lastEnd: null, rejected: {}, history: [], seq: 0 });
export function initDorf(state) { state.dorf ??= emptyDorf(); state.dorfStats ??= {}; state.npcs.forEach((n) => { n.dorf ??= null; }); }
export const dorfStat = (state, key, n = 1) => { const st = (state.dorfStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const openFrage = (state) => state.dorf?.frage ?? null;
const adults = (state) => state.npcs.filter(erwachsen);

// ---------- Haltung ----------
const baseOf = (state, n, key) => { const Q = FRAGEN[key], [a, sign] = Q.att; return clamp(0.7 * Q.nutzen(state, n) + 0.3 * sign * (n.attitudes?.[a] ?? 0) / 100, -1, 1); };
// Haltung aus eigenem Grundwert, dem Mittel der Freunde (nach Zuneigung gewichtet), Gehörtem und beim Fragenden etwas Eifer
function friendsMean(state, n, f) {
  let s = 0, w = 0;
  for (const o of adults(state)) {
    if (o === n || o.dorf?.id !== f.id) continue;
    const a = Math.max(0, peekRelation(n.rel, o.name).affection) / 100;
    s += a * o.dorf.base; w += a;
  }
  return w ? s / w : 0;
}
export function updateStances(state) {
  const f = openFrage(state);
  if (!f) return;
  for (const n of adults(state)) { if (n.dorf?.id !== f.id) n.dorf = { id: f.id, base: 0, st: 0, shift: 0, told: {} }; n.dorf.base = baseOf(state, n, f.key); }
  for (const n of adults(state)) n.dorf.st = clamp(n.dorf.base + FRIENDS * friendsMean(state, n, f) + n.dorf.shift + (n.name === f.by ? 0.3 : 0), -1, 1);
}
export const stanceOf = (state, n) => (openFrage(state) && n.dorf?.id === state.dorf.frage.id ? n.dorf.st : null);
export const stanceWord = (v) => (v >= 0.5 ? 'klar dafür' : v > LEAN ? 'eher dafür' : v >= -LEAN ? 'unentschieden' : v > -0.5 ? 'eher dagegen' : 'klar dagegen');
// Ein Gespräch verschiebt die Haltung des Zuhörers zum Sprecher hin (Vertrauen und Zuneigung zählen); gibt die Verschiebung zurück
export function persuadeFrage(state, S, L) {
  const f = openFrage(state);
  if (!f || S.dorf?.id !== f.id || L.dorf?.id !== f.id) return 0;
  const r = peekRelation(L.rel, S.name), n = L.dorf.told[S.name] ?? 0;
  const power = clamp(0.3 + 0.4 * r.trust / 100 + 0.3 * Math.max(0, r.affection) / 100, 0, 1) * 0.5 ** n;
  const d = clamp(0.35 * (S.dorf.st - L.dorf.st) * power, -0.2, 0.2);
  L.dorf.told[S.name] = n + 1;
  L.dorf.shift = clamp(L.dorf.shift + d, -MAX_SHIFT, MAX_SHIFT);
  L.dorf.st = clamp(L.dorf.st + d, -1, 1);
  dorfStat(state, 'geworben');
  return d;
}

// ---------- Stellen der Frage ----------
function raise(state) {
  const d = state.dorf; let best = null;
  for (const n of adults(state)) for (const key of FRAGE_KEYS) {
    const Q = FRAGEN[key];
    if (!Q.possible(state) || state.t - (d.rejected[key] ?? -Infinity) < KEY_PAUSE) continue;
    const b = Q.nutzen(state, n) + gehirnFrage(state, n, key);
    if (b >= WISH_MIN && (!best || b > best.b)) best = { n, key, b };
  }
  if (!best || rnd(state, 0, 1) >= RAISE_P) return;
  const { n, key } = best, Q = FRAGEN[key], day = Math.floor(state.t / DAY);
  const f = { id: ++d.seq, key, by: n.name, since: state.t, voteAt: (day + DISKUSSION_TAGE) * DAY + VOTE_HOUR * 60, eventId: null };
  f.eventId = emit(state, { type: 'dorffrage', actor: n.name, cause: n.lastActionEvent ?? null, reason: `${Q.why(state, n)} und stellt dem Dorf die Frage`, text: `${n.name} fragt das Dorf: ${Q.frage}` });
  d.frage = f; dorfStat(state, 'gefragt');
  addEpisode(n.mem, { t: state.t, who: [], kind: 'dorffrage', feeling: 10, event: f.eventId, text: `Ich habe dem Dorf eine Frage gestellt: ${Q.frage}` });
  updateStances(state);
}

// ---------- Abstimmen ----------
export function abstimmen(state) {
  const d = state.dorf, f = d.frage, Q = FRAGEN[f.key];
  updateStances(state);
  const voters = adults(state), yes = voters.filter((n) => n.dorf.st > LEAN), no = voters.filter((n) => n.dorf.st < -LEAN);
  const passed = yes.length > no.length && yes.length >= 2;
  const effect = passed ? Q.apply(state, f) : null;
  const counts = `${yes.length} von ${voters.length} Erwachsenen stimmten dafür, ${no.length} dagegen`;
  const id = emit(state, { type: 'dorffrage-ergebnis', actor: f.by, cause: f.eventId, reason: `hat die Frage „${Q.label}“ gestellt, und ${counts}`,
    text: passed ? `Das Dorf beschließt (${yes.length}:${no.length}): ${Q.beschluss}${effect ? `. ${effect}` : ''}` : `Das Dorf lehnt ab (${yes.length}:${no.length}): ${Q.label}` });
  d.history.push({ key: f.key, by: f.by, t: state.t, yes: yes.length, no: no.length, passed, event: id });
  if (d.history.length > 20) d.history.shift();
  if (!passed) d.rejected[f.key] = state.t;
  d.frage = null; d.lastEnd = state.t;
  dorfStat(state, 'abgestimmt'); dorfStat(state, passed ? 'angenommen' : 'abgelehnt');
  for (const v of voters) {
    const win = passed ? v.dorf.st > LEAN : v.dorf.st < -LEAN, lose = passed ? v.dorf.st < -LEAN : v.dorf.st > LEAN;
    addEpisode(v.mem, { t: state.t, who: [f.by], kind: 'dorffrage', feeling: win ? 8 : lose ? -8 : 0, event: id, text: `Das Dorf hat über „${Q.label}“ abgestimmt: ${passed ? 'angenommen' : 'abgelehnt'}.` });
    if (lose) { feel(v, -3, 'wurde bei einer Dorffrage überstimmt', state.t); if (Math.abs(v.dorf.st) >= 0.5) stir(v, 'aerger', 8, { about: f.by, why: 'wurde bei einer Dorffrage überstimmt', t: state.t }); }
    v.dorf = null;
  }
  return id;
}

// ---------- Dorffest ----------
function dorffest(state) {
  const d = state.dorf, J = state.jahrTage ?? 24, guests = adults(state), paid = spend(state);
  d.festAt += J;
  const by = state.npcs.find((n) => n.name === d.festBy) ?? guests[0];
  if (!by) return;
  const id = emit(state, { type: 'dorffest', actor: by.name, reason: 'hat sich ein jährliches Dorffest gewünscht, und das Dorf hat es beschlossen', text: `Das Dorffest findet statt: ${guests.length} Bewohner feiern zusammen${paid ? `, ${paid} € aus der Dorfkasse` : ''}` });
  for (const n of guests) {
    n.needs.fun = Math.min(100, n.needs.fun + 20); n.needs.social = Math.min(100, n.needs.social + 25);
    feel(n, 8, 'hat beim Dorffest gefeiert', state.t); stir(n, 'freude', 30, { about: null, why: 'hat beim Dorffest gefeiert', t: state.t });
    addEpisode(n.mem, { t: state.t, who: guests.filter((x) => x !== n).map((x) => x.name), kind: 'dorffest', feeling: 30, importance: 6, event: id, text: 'Beim Dorffest haben alle zusammen gefeiert.' });
    for (const o of guests) if (o !== n) adjust(n.rel, o.name, { familiarity: 1, affection: 0.5 }, state.t);
  }
  dorfStat(state, 'dorffeste');
}

export const dorfDaily = (state) => withX(state, () => {
  const d = state.dorf, day = Math.floor(state.t / DAY);
  if (!d) return;
  if (d.fest && d.festAt != null && day >= d.festAt) dorffest(state);
  if (d.frage) { updateStances(state); return; }
  if (day >= START_TAG && (d.lastEnd == null || state.t - d.lastEnd >= PAUSE_TAGE * DAY)) raise(state);
});
// Jede Spielminute: ist die Zeit der Abstimmung da?
export const stepDorf = (state) => { const f = state.dorf?.frage; if (f && state.t >= f.voteAt) withX(state, () => abstimmen(state)); };

// ---------- Anzeige ----------
export function describeDorffrage(state, n) {
  const f = openFrage(state), s = stanceOf(state, n), Q = f && FRAGEN[f.key];
  if (!f) return ['Zurzeit ist keine Dorffrage offen.'];
  return [`Offene Frage: ${Q.frage} (gestellt von ${f.by})`, s == null ? 'Hat sich noch keine Meinung gebildet.' : `Haltung: ${stanceWord(s)} (${s.toFixed(2)})`];
}
// Dorf: was beschlossen wurde und was gerade offen ist
export function dorfLines(state) {
  const d = state.dorf, f = openFrage(state), out = [];
  if (!d) return out;
  if (f) out.push(`Offene Frage: ${FRAGEN[f.key].frage} (von ${f.by}, Abstimmung am ${Math.floor(f.voteAt / DAY) + 1}. Tag)`);
  const wirkt = [d.park ? `Park Stufe ${d.park}` : null, d.markt ? 'Markttag' : null, d.abgabe ? (d.abgabe > 0 ? 'höhere Beiträge' : 'niedrigere Beiträge') : null, d.ruhe ? 'Abendruhe' : null, d.fest ? 'jährliches Dorffest' : null].filter(Boolean);
  out.push(wirkt.length ? `Beschlossen: ${wirkt.join(', ')}` : 'Noch nichts beschlossen.');
  return out;
}
