// Das Amt der Dorfstimme: Dorfkasse, Hilfe, Versprechen, Missbrauch und sein Auffliegen, Ende der Amtszeit.
// Alles geschieht aus eigenen Zahlen der Beteiligten; das Geld bleibt im Dorf (Beiträge gehen über flow() aus den Börsen, die Kasse liegt daneben).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { attitudeBias, feel, standing } from './influence.js';
import { stir } from './inner.js';
import { teach } from './lessons.js';
import { flow, wealthWord } from './economy.js';
import { spreadRuf } from './village.js';
import { npcNamed, withX, MEAL_COST } from './util.js';
import { DAY, machtStat } from './macht.js';
import { maybeSecret } from './geheimnis.js';
import { noteGriff } from './verstoss.js';
import { activeRule } from './recht.js';
import { abgabeFaktor } from './dorf-wirkung.js';

export const CONTRIB_MIN = 2, CONTRIB_MAX = 5, PROPOSE_PAUSE = 8 * DAY, KASSE_LOW = 25, HELP = 11, HELP_MIN_SCORE = 0.3, GRIFF_P = 0.12, GRIFF_PAUSE = 20 * DAY;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---------- Kasse: Fest und Hilfe sind die einzigen Ausgaben ----------
export const kasseFor = (state, n, cost) => state.macht?.stimme === n.name && state.macht.kasse >= cost;
export function payKasse(state, n, cost) { // Fest aus der Kasse; die Beiträge verließen die Börsen schon beim Einzahlen
  const m = state.macht; m.kasse -= cost; m.soll -= cost; machtStat(state, 'kasseFest');
  return withX(state, () => checkKasse(state, n));
}

// Wer eingezahlt hat und beim Bezahlen sieht, dass weniger drin ist als erwartet, deckt es vielleicht auf (Neugier entscheidet).
// Der Fehlbetrag gehört dem, der genommen hat (g.by), nicht dem, der gerade das Amt hält; lebt der Nehmende nicht mehr im Dorf, wird nur der Fehlbetrag festgestellt.
function checkKasse(state, stimme) {
  const m = state.macht, g = m.griff, missing = Math.round(m.soll - m.kasse);
  if (!g || g.known || missing < 1) return null;
  const thief = g.by == null ? stimme : npcNamed(state, g.by) ?? null; // ältere Spielstände ohne by: wie bisher der Amtsinhaber
  for (const name of Object.keys(m.contrib)) {
    const v = npcNamed(state, name);
    if (!v || name === thief?.name || rnd(state, 0, 1) >= (activeRule(state, 'kasse-offen') ? 1.1 : 0.2 + (v.curious ? 0.4 : 0) + 0.2 * clamp(1 - (thief ? peekRelation(v.rel, thief.name).trust : 50) / 100, 0, 1))) continue; // gilt „Offene Kasse“, merkt es jeder Einzahler
    g.known = true; machtStat(state, 'aufgedeckt');
    const id = emit(state, { type: 'aufgedeckt', actor: name, about: thief?.name ?? null, cause: g.eventId, reason: `hat selbst in die Kasse eingezahlt und sieht, dass dort ${missing} € weniger liegen als erwartet`, text: `${name} deckt auf: In der Dorfkasse fehlen ${missing} €` });
    if (!thief) { addEpisode(v.mem, { t: state.t, who: [], kind: 'griff', feeling: -30, event: id, text: `Aus der Dorfkasse fehlen ${missing} €.` }); noteGriff(state, null, id); return id; }
    addEpisode(v.mem, { t: state.t, who: [thief.name], kind: 'griff', feeling: -55, dim: 'verlaesslich', event: id, text: `Aus der Dorfkasse fehlen ${missing} €, und ${thief.name} war ${thief === stimme ? '' : 'damals '}dafür zuständig.` });
    stir(v, 'aerger', 55, { about: thief.name, why: 'hat entdeckt, dass Geld aus der Dorfkasse fehlt', t: state.t });
    for (const o of state.npcs) { // wer eingezahlt hat, fühlt sich betrogen; alle hören davon
      if (o.name === name || o === thief) continue;
      spreadRuf(state, { teller: name, listener: o.name, about: thief.name, dim: 'verlaesslich', sign: -1 }, id);
      if (m.contrib[o.name]) adjust(o.rel, thief.name, { affection: -6, trust: -12 }, state.t);
    }
    adjust(v.rel, thief.name, { affection: -8, trust: -20 }, state.t); noteGriff(state, thief.name, id);
    return id;
  }
  return null;
}

// Missbrauch: wenig Großzügigkeit und Geldnot, selten (nur an manchen Tagen, wenn die Zahlen passen)
export function griff(state, s) {
  const m = state.macht;
  if (m.kasse < 10 || (m.griff && state.t - m.griff.t < GRIFF_PAUSE) || (s.attitudes?.geben ?? 0) > -15 || !(s.money < 25 || wealthWord(state, s) === 'knapp bei Kasse') || rnd(state, 0, 1) >= GRIFF_P) return;
  const amount = Math.min(m.kasse, clamp(Math.round(m.kasse * 0.6), 5, 20));
  m.kasse -= amount; flow(state, s, amount); machtStat(state, 'griffe');
  const id = emit(state, { type: 'griff-in-die-kasse', actor: s.name, cause: m.termCause, reason: `hat nur ${Math.round(s.money - amount)} € und nimmt heimlich ${amount} € aus der Dorfkasse`, text: `${s.name} bedient sich heimlich an der Dorfkasse (${amount} €)` });
  m.griff = { t: state.t, amount: (m.griff?.amount ?? 0) + amount, eventId: id, known: false, by: s.name }; // by: wer genommen hat (der Fehlbetrag bleibt bei ihm, auch nach dem Amtswechsel)
  addEpisode(s.mem, { t: state.t, who: [], kind: 'griff', feeling: -25, event: id, text: `Ich habe ${amount} € aus der Dorfkasse genommen.` });
  maybeSecret(state, s, 'griff', { about: null, fact: `${s.name} hat ${amount} € aus der Dorfkasse genommen`, eventId: id });
}

// ---------- Beiträge ----------
// Jeder entscheidet für sich: Vertrauen in die Dorfstimme, Zuneigung, Großzügigkeit und Wohlstand.
export function contribution(state, v, s) {
  if (v.money < 25) return 0;
  const r = peekRelation(v.rel, s.name), w = v.money >= 100 ? 0.15 : v.money >= 50 ? 0.05 : -0.1;
  const score = 0.35 * clamp((r.trust - 30) / 70, -1, 1) + 0.25 * clamp(r.affection / 100, -1, 1) + 1.5 * attitudeBias(v, 'geben') + w;
  return r.trust >= 40 && score >= 0.1 ? Math.round(CONTRIB_MIN + (CONTRIB_MAX - CONTRIB_MIN) * clamp((score - 0.1) / 0.4, 0, 1)) : 0;
}
export function propose(state, s) {
  const m = state.macht;
  if (m.kasse >= KASSE_LOW || (m.proposeAt != null && state.t - m.proposeAt < PROPOSE_PAUSE) || rnd(state, 0, 1) >= 0.25 + 0.4 * standing(state, s)) return;
  m.proposeAt = state.t;
  const gave = [];
  for (const v of state.npcs) {
    const a = v === s ? 0 : Math.round(contribution(state, v, s) * abgabeFaktor(state)); // Dorffrage: Beiträge höher oder niedriger
    if (!a) continue;
    flow(state, v, -a); m.kasse += a; m.soll += a; m.contrib[v.name] = (m.contrib[v.name] ?? 0) + a; gave.push({ v, a });
    addEpisode(v.mem, { t: state.t, who: [s.name], kind: 'kasse', feeling: 5, text: `Ich habe ${a} € in die Dorfkasse gegeben.` });
  }
  const sum = gave.reduce((x, g) => x + g.a, 0);
  m.kasseEvent = emit(state, { type: 'dorfkasse', actor: s.name, cause: m.termCause, reason: `will etwas für Feste und für Bewohner in Not zurücklegen und bittet um freiwillige Beiträge (${m.kasse - sum} € in der Kasse)`,
    text: gave.length ? `${s.name} sammelt für die Dorfkasse: ${gave.length === 1 ? `${gave[0].v.name} gibt ${sum} €` : `${gave.length} geben zusammen ${sum} €`}` : `${s.name} bittet um Beiträge für die Dorfkasse, aber niemand gibt etwas` });
  machtStat(state, 'sammlungen'); machtStat(state, 'beitraege', sum);
}

// ---------- Hilfe: wer sich kein Essen leisten kann, bekommt aus der Kasse ----------
function hilfe(state, s) {
  const m = state.macht;
  if (m.kasse < HELP) return;
  for (const v of state.npcs) {
    if (v === s || v.money >= MEAL_COST || v.needs.hunger >= 35 || state.t - (s.macht.helpAt?.[v.name] ?? -Infinity) < 2 * DAY) continue;
    const score = 0.2 + 0.3 * clamp(peekRelation(s.rel, v.name).affection / 100, 0, 1) + 1.5 * attitudeBias(s, 'geben') + 0.2 * clamp(peekRelation(v.rel, s.name).trust / 100, 0, 1) + 0.2 * (m.kasse >= 2 * HELP ? 1 : 0);
    if (score < HELP_MIN_SCORE) continue;
    const had = Math.round(v.money);
    (s.macht.helpAt ??= {})[v.name] = state.t; m.kasse -= HELP; m.soll -= HELP; flow(state, v, HELP); machtStat(state, 'hilfen');
    const id = emit(state, { type: 'hilfe', actor: s.name, about: v.name, cause: m.kasseEvent ?? m.termCause, reason: `sieht, dass ${v.name} hungrig ist und sich mit ${had} € nichts zu essen kaufen kann, und hilft aus der Dorfkasse`, text: `${s.name} hilft ${v.name} mit ${HELP} € aus der Dorfkasse` });
    adjust(v.rel, s.name, { affection: 4, trust: 3 }, state.t); feel(v, 6, `hat von ${s.name} Hilfe aus der Dorfkasse bekommen`, state.t);
    stir(v, 'dankbarkeit', 40, { about: s.name, why: 'hat aus der Dorfkasse Hilfe bekommen', t: state.t });
    addEpisode(v.mem, { t: state.t, who: [s.name], kind: 'hilfe', feeling: 40, dim: 'grosszuegig', event: id, text: `${s.name} hat mir aus der Dorfkasse ${HELP} € gegeben, damit ich essen konnte.` });
    addEpisode(s.mem, { t: state.t, who: [v.name], kind: 'hilfe', feeling: 20, event: id, text: `Ich habe ${v.name} aus der Dorfkasse geholfen.` });
    return;
  }
}

// ---------- Versprechen ----------
// Zählt erst ab Amtsantritt (p.ab, sonst die Zusage p.t). Gehalten? fest: ein Fest der Dorfstimme mit dem Versprochenen; schulden: eine geglückte Schlichtung oder Hilfe für ihn; ruhe: erst am Ende (kein Fest im Park).
function kept(state, p) {
  if (p.what === 'fest') return state.events.some((e) => e.type === 'fest' && e.actor === p.by && e.t > (p.ab ?? p.t) && e.text.includes(p.to));
  if (p.what === 'schulden') return state.events.some((e) => (e.type === 'schlichtung' && e.actor === p.by && e.t > (p.ab ?? p.t) && e.text.includes(p.to) && /bringt|schließt/.test(e.text)) || (e.type === 'hilfe' && e.actor === p.by && e.about === p.to && e.t > (p.ab ?? p.t)));
  return false;
}
const occasion = (state, p) => { // gab es etwas, wofür das Versprechen galt?
  const to = npcNamed(state, p.to);
  if (p.what === 'fest') return true;
  if (p.what === 'schulden') return state.debts.some((d) => (d.from === p.to || d.to === p.to) && state.t > d.due) || state.npcs.some((o) => o !== to && peekRelation(to.rel, o.name).affection < -15 && peekRelation(o.rel, to.name).affection < -15);
  return false;
};
function outcome(state, p, good) {
  const s = npcNamed(state, p.by), v = npcNamed(state, p.to), WHAT = { fest: 'ein Fest', schulden: 'weniger Streit um Schulden', ruhe: 'Ruhe im Park' };
  p.status = good ? 'gehalten' : 'gebrochen'; machtStat(state, good ? 'gehalten' : 'gebrochen');
  const id = emit(state, { type: good ? 'versprechen-gehalten' : 'versprechen-gebrochen', actor: s.name, about: v.name, cause: p.eventId ?? null,
    reason: good ? `hat ${v.name} ${WHAT[p.what]} versprochen und hält das Wort` : `hat ${v.name} ${WHAT[p.what]} versprochen und es in der Amtszeit nicht eingelöst`,
    text: good ? `${s.name} hält das Versprechen an ${v.name}: ${WHAT[p.what]}` : `${s.name} bricht das Versprechen an ${v.name}: ${WHAT[p.what]}` });
  adjust(v.rel, s.name, good ? { trust: 3, affection: 1 } : { trust: -8, affection: -2 }, state.t);
  addEpisode(v.mem, { t: state.t, who: [s.name], kind: good ? 'versprechen-gehalten' : 'versprechen-gebrochen', feeling: good ? 35 : -45, dim: 'verlaesslich', event: id, text: good ? `${s.name} hat ein Versprechen an mich gehalten.` : `${s.name} hat ein Versprechen an mich nicht gehalten.` });
  if (!good) maybeSecret(state, s, 'gebrochenes-versprechen', { about: v.name, fact: `${s.name} hat ${v.name} ${WHAT[p.what]} versprochen und das Versprechen gebrochen`, eventId: id });
  teach(state, v, { kind: 'versprechen', key: s.name, good }, good ? `hat erlebt, dass ${s.name} ein Versprechen gehalten hat` : `hat erlebt, dass ${s.name} ein Versprechen nicht gehalten hat`, id);
}
export function settlePromises(state, name, final = false) {
  for (const p of state.macht.promises) {
    if (p.by !== name || p.status !== 'aktiv') continue;
    if (kept(state, p)) outcome(state, p, true);
    else if (final) {
      if (p.what === 'ruhe') outcome(state, p, !state.events.some((e) => e.type === 'fest' && e.actor === p.by && e.t > (p.ab ?? p.t) && /im Park/.test(e.text)));
      else if (occasion(state, p)) outcome(state, p, false);
      else p.status = 'verfallen'; // es gab nichts, wofür das Versprechen gebraucht wurde
    }
  }
  if (state.macht.promises.length > 40) state.macht.promises = state.macht.promises.filter((p) => p.status === 'aktiv' || p.status === 'offen').concat(state.macht.promises.filter((p) => p.status !== 'aktiv' && p.status !== 'offen').slice(-20));
}

// ---------- Amtszeit ----------
export function closeTerm(state, how) {
  const m = state.macht, s = m.stimme;
  if (!s) return;
  settlePromises(state, s, true);
  m.history.push({ name: s, from: m.since, to: state.t, how, votes: m.termVotes ?? null });
  if (m.history.length > 20) m.history.shift();
  m.stimme = null; m.since = null; m.termVotes = null;
}

export const machtDaily = (state) => withX(state, () => daily(state));
function daily(state) {
  const m = state.macht, s = m.stimme && npcNamed(state, m.stimme);
  if (!s) return;
  settlePromises(state, s.name);
  if (state.t - m.since >= m.term) {
    emit(state, { type: 'amtsende', actor: s.name, cause: m.termCause, reason: `hat das Amt ${Math.round(m.term / DAY)} Tage geführt`, text: `${s.name} ist nicht mehr Dorfstimme: Die Amtszeit von ${Math.round(m.term / DAY)} Tagen ist um` });
    machtStat(state, 'amtsende'); closeTerm(state, 'Amtszeit abgelaufen');
    return;
  }
  propose(state, s); griff(state, s);
}
export const machtHourly = (state) => withX(state, () => hourly(state));
function hourly(state) {
  const s = state.macht.stimme && npcNamed(state, state.macht.stimme);
  if (s) hilfe(state, s);
}
// Jede Spielminute (billig): einmal pro Stunde die stündlichen Dinge
export function stepMacht(state) {
  const m = state.macht, hour = Math.floor(state.t / 60);
  if (!m || m.lastHour === hour) return;
  m.lastHour = hour; machtHourly(state);
}
