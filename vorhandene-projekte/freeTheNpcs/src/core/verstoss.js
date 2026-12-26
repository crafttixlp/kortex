// Befolgen, Verstoßen und Folgen. Ein Verstoß wird nur festgehalten, wenn jemand ihn sieht (wach, innerhalb von 90 Pixeln) oder selbst darunter leidet.
// Zeugen entscheiden nach ihren Zahlen: übersehen, ermahnen, weitererzählen oder der Dorfstimme melden. Die Dorfstimme verhängt höchstens, was die Regel nennt:
// eine Buße von 3 bis 8 € für die Kasse oder eine Entschuldigung. Keine Gefängnisse, keine Gewalt. Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { dist, hourOf, HOMES } from './world.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { spreadRuf } from './village.js';
import { flow, debtsOf, canAfford } from './economy.js';
import { npcNamed, say, withX } from './util.js';
import { stimmeOf, machtStat } from './macht.js';
import { rauschNoShow } from './rausch.js';
import { ruleKind, DAY, activeRule, activeRules, regeltreue, treueWord, note, rechtStat, proposalsDaily, unstick } from './recht.js';
import { eigenStunde, eigenBias } from './recht-eigen.js';

const SEE = 90, AMOUNT_MIN = 3, AMOUNT_MAX = 8, OWE_LIFE = 10 * DAY;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ACT = ['eat', 'work', 'social', 'relax'];
const bestTrust = (state, n, skip) => state.npcs.filter((x) => x !== n && !skip.includes(x.name)).sort((a, b) => peekRelation(n.rel, b.name).trust - peekRelation(n.rel, a.name).trust)[0] ?? null;
const label = (state, kind) => ruleKind(state, kind).label;

// ---------- Verstoß festhalten ----------
// kind: Regelart; harmed: wer direkt darunter leidet; reason: der wahre Beweggrund des Täters; near=false: nur der Geschädigte zählt (Schulden)
export function recordViolation(state, { kind, offender, harmed = null, reason, cause = null, near = true }) {
  const rule = activeRule(state, kind), r = state.recht;
  if (!rule || offender.name === harmed?.name) return null;
  const wit = near ? state.npcs.filter((x) => x !== offender && x !== harmed && x.action !== 'sleep' && dist(x, offender) < SEE).map((x) => x.name) : [];
  if (!harmed && !wit.length) return null; // niemand sieht es, niemand leidet darunter: kein Verstoß im Dorf
  const eventId = emit(state, { type: 'verstoss', actor: offender.name, about: harmed?.name ?? wit[0], cause: cause ?? rule.eventId ?? null, reason, text: `${offender.name} verstößt gegen die Regel „${label(state, kind)}“` });
  const c = { id: ++r.seq, rule: rule.id, kind, offender: offender.name, harmed: harmed?.name ?? null, witnesses: wit, eventId, t: state.t, status: 'offen', reportedBy: null };
  r.cases.push(c); if (r.cases.length > 40) r.cases.shift();
  offender.recht.broke++; rechtStat(state, 'verstoesse');
  for (const w of [harmed, ...wit.map((x) => npcNamed(state, x))].filter(Boolean)) react(state, c, w);
  return c;
}

// Was ein Zeuge (oder der Geschädigte) tut: Zahlen entscheiden, ein wenig Zufall für Gleichstand
export function reactionScores(state, c, w) {
  const r = peekRelation(w.rel, c.offender), harmed = w.name === c.harmed, treue = regeltreue(state, w, c.kind), aff = r.affection / 100;
  const stimme = stimmeOf(state), tratsch = (w.attitudes?.tratsch ?? 0) / 100;
  return {
    ignorieren: 0.15 + 0.9 * Math.max(0, aff) + 0.3 * (1 - treue) - (harmed ? 0.5 : 0),
    ermahnen: 0.2 + 0.5 * treue + (harmed ? 0.3 : 0) - 0.5 * Math.max(0, -aff) + 0.1 * (r.familiarity / 100),
    erzaehlen: 0.1 + 0.6 * Math.max(0, tratsch) + 0.5 * Math.max(0, -aff) + (harmed ? 0.15 : 0),
    melden: stimme && stimme !== w.name ? 0.05 + 0.5 * treue * (peekRelation(w.rel, stimme).trust / 100) + (harmed ? 0.2 : 0) - 0.3 * Math.max(0, aff) : -1,
  };
}
function react(state, c, w) {
  const off = npcNamed(state, c.offender), kind = c.kind, harmed = w.name === c.harmed, stimme = stimmeOf(state);
  if (stimme === w.name) { c.reportedBy ??= w.name; rechtStat(state, 'gemeldet'); return; } // die Dorfstimme sieht es selbst
  const sc = reactionScores(state, c, w);
  const j = Object.fromEntries(Object.keys(sc).map((k) => [k, sc[k] + rnd(state, 0, 0.05)])), act = Object.keys(j).reduce((m, k) => (j[k] > j[m] ? k : m));
  const mem = (text, feeling) => addEpisode(w.mem, { t: state.t, who: [off.name], kind: 'verstoss', feeling, event: c.eventId, dim: 'verlaesslich', text });
  if (act === 'ignorieren') { rechtStat(state, 'ignoriert'); mem(`${off.name} hat gegen die Regel „${label(state, kind)}“ verstoßen, aber ich habe nichts gesagt.`, -5); return; }
  if (act === 'ermahnen') {
    const id = emit(state, { type: 'ermahnung', actor: w.name, about: off.name, cause: c.eventId, reason: `hat den Verstoß gegen „${label(state, kind)}“ ${harmed ? 'am eigenen Leib erlebt' : 'gesehen'} und spricht ${off.name} darauf an`, text: `${w.name} ermahnt ${off.name}: „${label(state, kind)}“` });
    say(w, `${off.name}, das gehört sich nicht.`, state, { akt: 'ermahnen', an: off.name }); rechtStat(state, 'ermahnungen');
    off.recht.mod[kind] = clamp((off.recht.mod[kind] ?? 0) + 0.06, -0.2, 0.2);
    if (peekRelation(off.rel, w.name).affection < 20 || (off.grudge ?? 1) > 1) { stir(off, 'aerger', 15, { about: w.name, why: `wurde von ${w.name} ermahnt`, t: state.t }); adjust(off.rel, w.name, { affection: -2 }, state.t); }
    addEpisode(off.mem, { t: state.t, who: [w.name], kind: 'ermahnung', feeling: -10, event: id, text: `${w.name} hat mich wegen der Regel „${label(state, kind)}“ ermahnt.` });
    mem(`Ich habe ${off.name} wegen der Regel „${label(state, kind)}“ ermahnt.`, 5); return;
  }
  if (act === 'erzaehlen') {
    const l = bestTrust(state, w, [off.name]);
    if (!l) { rechtStat(state, 'ignoriert'); return; }
    spreadRuf(state, { teller: w.name, listener: l.name, about: off.name, dim: 'verlaesslich', sign: -1 }, c.eventId); rechtStat(state, 'weitererzaehlt');
    addEpisode(l.mem, { t: state.t, who: [off.name, w.name], kind: 'verstoss', feeling: -10, source: w.name, event: c.eventId, dim: 'verlaesslich', text: `${w.name} hat erzählt, dass ${off.name} gegen die Regel „${label(state, kind)}“ verstoßen hat.` });
    mem(`Ich habe ${l.name} erzählt, dass ${off.name} gegen die Regel „${label(state, kind)}“ verstoßen hat.`, 0); return;
  }
  c.reportedBy ??= w.name; rechtStat(state, 'gemeldet');
  mem(`Ich habe ${off.name} wegen der Regel „${label(state, kind)}“ der Dorfstimme gemeldet.`, 0);
}

// ---------- Folgen durch die Dorfstimme (einmal pro Nacht) ----------
export const sanctionChance = (state, stimme, off) => {
  const aff = peekRelation(stimme.rel, off.name).affection;
  return clamp(0.35 + 0.5 * regeltreue(state, stimme) - (aff >= 50 ? 0.15 + 0.4 * (aff - 50) / 50 : 0), 0.05, 0.95);
};
const refuse = (state, off, stimme, cause, reason) => {
  const id = emit(state, { type: 'weigerung', actor: off.name, about: stimme.name, cause, reason, text: `${off.name} weigert sich, der Dorfstimme ${stimme.name} zu folgen` });
  adjust(off.rel, stimme.name, { affection: -6, trust: -8 }, state.t); adjust(stimme.rel, off.name, { affection: -4, trust: -6 }, state.t);
  off.recht.refused++; state.recht.cool[off.name] = (state.recht.cool[off.name] ?? 0) + 1; (state.recht.coolAt ??= {})[off.name] = state.t; rechtStat(state, 'weigerungen'); // coolAt: Zeit der letzten Weigerung, damit cool nachts abklingt (recht.js)
  for (const l of state.npcs.filter((x) => x !== off && x !== stimme).sort((a, b) => peekRelation(b.rel, stimme.name).trust - peekRelation(a.rel, stimme.name).trust).slice(0, 2)) spreadRuf(state, { teller: stimme.name, listener: l.name, about: off.name, dim: 'verlaesslich', sign: -1 }, id);
  addEpisode(off.mem, { t: state.t, who: [stimme.name], kind: 'sanktion', feeling: -20, event: id, text: `Ich habe mich der Dorfstimme ${stimme.name} verweigert.` });
  return id;
};
function impose(state, c, stimme) {
  const off = npcNamed(state, c.offender), k = ruleKind(state, c.kind), rule = state.recht.rules.find((x) => x.id === c.rule), m = state.macht;
  if (!rule?.active) { c.status = 'erledigt'; return; } // die Regel gilt nicht mehr: keine Strafe
  const to = c.harmed ?? c.witnesses[0] ?? null, prior = state.recht.cases.filter((x) => x.offender === off.name && x.id < c.id).length;
  let amount = clamp(AMOUNT_MIN + prior, AMOUNT_MIN, AMOUNT_MAX), kind = k.sanction;
  if (kind === 'busse' && off.money < amount + 2) kind = to ? 'entschuldigung' : null; // wer nicht zahlen kann, entschuldigt sich
  if (!kind) { c.status = 'erlassen'; return; }
  c.status = 'sanktioniert'; rechtStat(state, 'sanktionen'); off.recht.sanc[rule.id] = (off.recht.sanc[rule.id] ?? 0) + 1;
  const sid = emit(state, { type: 'sanktion', actor: stimme.name, about: off.name, cause: c.eventId, reason: `hat vom Verstoß gegen „${k.label}“ erfahren und verlangt ${kind === 'busse' ? `${amount} € für die Dorfkasse` : `eine Entschuldigung bei ${to}`}`, text: `${stimme.name} verlangt von ${off.name} ${kind === 'busse' ? `${amount} € Buße` : `eine Entschuldigung bei ${to}`}` });
  const accept = clamp(0.35 + 0.5 * regeltreue(state, off, c.kind) + 0.2 * peekRelation(off.rel, stimme.name).affection / 100 + 0.1 * peekRelation(off.rel, stimme.name).trust / 100 - 0.3 * (off.feelings?.stolz ?? 0) / 100 - 0.2 * ((off.grudge ?? 1) - 1), 0.05, 0.95);
  if (rnd(state, 0, 1) >= accept) { refuse(state, off, stimme, sid, peekRelation(off.rel, stimme.name).affection < 0 ? `mag ${stimme.name} nicht und will sich nichts vorschreiben lassen` : 'hält die Forderung für übertrieben und beugt sich nicht'); return; }
  if (kind === 'busse') {
    flow(state, off, -amount); m.kasse += amount; m.soll += amount; rechtStat(state, 'bussen'); machtStat(state, 'beitraege', amount); // Bußen fließen wie Beiträge in die Kasse (Buchführung in macht.test.js)
    const id = emit(state, { type: 'busse', actor: off.name, about: stimme.name, cause: sid, reason: `hat gegen die Regel „${k.label}“ verstoßen und akzeptiert die Buße der Dorfstimme`, text: `${off.name} zahlt ${amount} € Buße in die Dorfkasse` });
    amends(state, off, stimme, c.kind, id);
  } else {
    off.recht.owes.push({ to, kind: 'regel', rule: c.kind, t: state.t, eventId: sid, by: stimme.name });
    addEpisode(off.mem, { t: state.t, who: [to], kind: 'sanktion', feeling: -15, event: sid, text: `Die Dorfstimme verlangt, dass ich mich bei ${to} entschuldige.` });
  }
}
// Wiedergutmachung angenommen: Regeltreue wächst, der Ruf erholt sich ein Stück
function amends(state, off, stimme, kind, cause) {
  off.recht.mod[kind] = clamp((off.recht.mod[kind] ?? 0) + 0.08, -0.2, 0.2);
  adjust(off.rel, stimme.name, { trust: 1 }, state.t);
  const l = bestTrust(state, stimme, [off.name]);
  if (l) spreadRuf(state, { teller: stimme.name, listener: l.name, about: off.name, dim: 'verlaesslich', sign: 1 }, cause);
}
// Die Dorfstimme lässt jemanden davonkommen: wer gemeldet hat und sieht, dass es ein Freund war, wird zornig (ungleiche Behandlung)
function letOff(state, c, stimme) {
  const off = npcNamed(state, c.offender), aff = peekRelation(stimme.rel, off.name).affection, rep = c.reportedBy && npcNamed(state, c.reportedBy);
  c.status = 'verschont'; rechtStat(state, 'verschont');
  if (aff < 50 || !rep || rep === off) return;
  rechtStat(state, 'ungleich');
  const id = emit(state, { type: 'ungleich', actor: rep.name, about: stimme.name, cause: c.eventId, reason: `hat ${off.name} wegen „${label(state, c.kind)}“ gemeldet und sieht, dass die Dorfstimme ${off.name} als Freund davonkommen lässt`, text: `${rep.name} wirft ${stimme.name} ungleiche Behandlung vor` });
  adjust(rep.rel, stimme.name, { affection: -6, trust: -10 }, state.t); stir(rep, 'aerger', 30, { about: stimme.name, why: 'sah, dass die Dorfstimme einen Freund davonkommen ließ', t: state.t });
  rep.macht.grievance = { against: stimme.name, t: state.t }; // fließt in die Unzufriedenheit mit der Dorfstimme ein (macht.js)
  for (const l of state.npcs.filter((x) => x !== rep && x !== stimme).sort((a, b) => peekRelation(rep.rel, b.name).trust - peekRelation(rep.rel, a.name).trust).slice(0, 2)) spreadRuf(state, { teller: rep.name, listener: l.name, about: stimme.name, dim: 'verlaesslich', sign: -1 }, id);
  addEpisode(rep.mem, { t: state.t, who: [stimme.name, off.name], kind: 'ungleich', feeling: -30, event: id, dim: 'verlaesslich', text: `Die Dorfstimme hat ${off.name} nicht belangt, weil sie befreundet sind.` });
}

// Entschuldigung im Gespräch (talk-recht.js): erfüllt, was verlangt wurde; Vergebung nach den Zahlen des Verletzten
export function fulfilOwe(state, off, to, cause) {
  const i = off.recht.owes.findIndex((o) => o.to === to.name);
  if (i < 0) return null;
  const o = off.recht.owes.splice(i, 1)[0], f = (to.forgive ?? 1) > 1 || peekRelation(to.rel, off.name).affection >= 50 ? 1 : (to.grudge ?? 1) > 1 ? 0.3 : 0.6;
  adjust(to.rel, off.name, { affection: 5 * f, trust: 5 * f }, state.t); adjust(off.rel, to.name, { familiarity: 1 }, state.t);
  const id = emit(state, { type: 'wiedergutmachung', actor: off.name, about: to.name, cause: o.eventId ?? cause, reason: o.kind === 'luege' ? `ist mit einer Lüge aufgeflogen und entschuldigt sich bei ${to.name}` : `hat gegen die Regel „${label(state, o.rule)}“ verstoßen und entschuldigt sich bei ${to.name}, wie es verlangt wurde`, text: `${off.name} entschuldigt sich bei ${to.name}` });
  if (o.kind === 'regel') { rechtStat(state, 'entschuldigungen'); const s = npcNamed(state, o.by); if (s) amends(state, off, s, o.rule, id); }
  addEpisode(to.mem, { t: state.t, who: [off.name], kind: 'entschuldigung', feeling: 10 * f, event: id, text: `${off.name} hat sich bei mir entschuldigt.` });
  return id;
}

export const rechtDaily = (state) => withX(state, () => {
  proposalsDaily(state);
  const stimme = stimmeOf(state) && npcNamed(state, stimmeOf(state));
  for (const c of state.recht.cases) {
    if (c.status !== 'offen') continue;
    if (!activeRules(state).some((x) => x.id === c.rule)) { c.status = 'erledigt'; continue; } // die Regel wurde aufgehoben: der Fall wird still geschlossen, ohne Strafe
    if (state.t - c.t < 360) continue;
    if (!c.reportedBy || !stimme || stimme.name === c.offender) { if (state.t - c.t > 5 * DAY) c.status = 'ohne-folge'; continue; }
    if (rnd(state, 0, 1) < sanctionChance(state, stimme, npcNamed(state, c.offender))) impose(state, c, stimme); else letOff(state, c, stimme);
  }
  for (const n of state.npcs) for (const o of [...n.recht.owes]) { // verlangte Entschuldigungen, die nie kamen
    if (o.kind === 'regel' && !activeRule(state, o.rule)) { n.recht.owes.splice(n.recht.owes.indexOf(o), 1); continue; } // die Regel gilt nicht mehr: nichts mehr zu entschuldigen, keine Weigerung
    if (state.t - o.t < OWE_LIFE) continue;
    n.recht.owes.splice(n.recht.owes.indexOf(o), 1);
    const s = o.kind === 'regel' && npcNamed(state, o.by);
    if (s) refuse(state, n, s, o.eventId, `hat sich bei ${o.to} bis heute nicht entschuldigt, obwohl die Dorfstimme es verlangt hat`);
  }
});

// ---------- Einmal pro Spielstunde: nächtlicher Lärm am Marktplatz ----------
export const stepRecht = (state) => {
  const r = state.recht, hour = Math.floor(state.t / 60);
  if (!r || r.lastHour === hour) return;
  r.lastHour = hour;
  eigenStunde(state, recordViolation); // nur mit Eigensinn: Störungen merken, Verstöße gegen selbst erfundene Regeln
  const h = hourOf(state.t);
  if (h < 22 && h >= 6) return;
  withX(state, () => { unstick(state); night(state, Math.floor((state.t - 6 * 60) / DAY)); });
};
function night(state, key) {
  const noisy = state.npcs.filter((a) => a.arrived && (a.action === 'social' || (a.action === 'hobby' && a.doing === 'musizieren')));
  for (const a of noisy) {
    if (a.recht.noiseNight === key) continue;
    a.recht.noiseNight = key; note(a, 'nachtschwaermer', state.t, a.lastActionEvent);
    const sleepers = state.npcs.filter((x) => x !== a && x.action === 'sleep' && x.arrived && dist(HOMES[x.home].door, { x: 470, y: 295 }) < 230);
    for (const s of sleepers) if (s.recht.laermNight !== key) { s.recht.laermNight = key; note(s, 'laerm', state.t, a.lastActionEvent); }
    const hurt = sleepers.sort((x, y) => dist(x, a) - dist(y, a))[0];
    if (hurt) recordViolation(state, { kind: 'nachtruhe', offender: a, harmed: hurt, cause: a.lastActionEvent, reason: a.action === 'social' ? `sucht noch spät Gesellschaft am Marktplatz (Kontakte ${Math.round(a.needs.social)})` : 'macht noch spät Musik, weil es das Hobby gern tut' });
  }
}

// ---------- Anschlüsse an die älteren Teile ----------
// Verabredung versäumt (planning.js): der Wartende merkt es sich; gilt die Regel, ist es ein Verstoß, unter dem der Wartende direkt leidet
export function afterNoShow(state, gone, waiter, cause, reason) {
  reason = rauschNoShow(gone, reason); // war es der Rausch oder der Entzug, steht das als Grund (rausch.js)
  note(waiter, 'verlass', state.t, cause); note(gone, 'verpasst', state.t, cause);
  withX(state, () => recordViolation(state, { kind: 'wort-halten', offender: gone, harmed: waiter, cause, reason }));
}
// Schuld überfällig (leihe.js): jeder, der den Verleiher gut kennt, merkt es; gilt die Regel, ist es ein Verstoß
export function onLateDebt(state, L, B, d) {
  for (const x of state.npcs) if (x === L || x === B || peekRelation(x.rel, L.name).familiarity >= 40) note(x, 'schuld', state.t, d.eventId);
  withX(state, () => recordViolation(state, { kind: 'schulden-frist', offender: B, harmed: L, cause: d.eventId, near: false, reason: canAfford(B, d) ? `hat mit ${Math.round(B.money)} € das Geld, zahlt ${L.name} die ${d.amount} € aber nicht zurück` : `hat nur ${Math.round(B.money)} € und kann ${L.name} die ${d.amount} € nicht zurückzahlen` }));
}
// Entdeckter Griff in die Kasse (amt.js): alle anderen erfahren davon
export function noteGriff(state, name, cause) { for (const x of state.npcs) if (x.name !== name) note(x, 'griff', state.t, cause); }
// Wer eine Entschuldigung schuldet, sucht den anderen auf (planning-Bonus, wie bei Schulden)
export function rechtPull(state, n) {
  for (const o of n.recht?.owes ?? []) { const x = npcNamed(state, o.to); if (x && x.arrived && ACT.includes(x.action)) return { name: x.name, action: x.action }; }
  return null;
}
// Regeln verschieben Nutzenwerte: Nachtruhe dämpft Plaudern und Musik nachts, die Schuldenfrist treibt zur Arbeit (Rückzahlung)
export function rechtBias(state, n, k, h) {
  if (!state.recht?.rules.length) return 0;
  let v = 0;
  if ((h >= 22 || h < 6) && activeRule(state, 'nachtruhe') && (k === 'social' || (k === 'hobby' && (n.doing ?? n.hobbyPick) === 'musizieren'))) v -= 0.25 * regeltreue(state, n, 'nachtruhe');
  v += eigenBias(state, n, k, h, (kind) => regeltreue(state, n, kind)); // nur mit Eigensinn
  if (k === 'work' && activeRule(state, 'schulden-frist') && debtsOf(state, n.name, 'to').length) v += 0.12 * regeltreue(state, n, 'schulden-frist');
  return v;
}
// Zeilen fürs Inspektor-Fenster
export function describeRecht(state, n) {
  const sanc = Object.values(n.recht?.sanc ?? {}).reduce((a, b) => a + b, 0), out = [`Regeln und Gewissen: ${treueWord(regeltreue(state, n))}`];
  out.push(sanc || n.recht?.refused ? `Belangt: ${sanc}-mal${n.recht.refused ? `, davon ${n.recht.refused}-mal verweigert` : ''}` : 'Noch nie belangt.');
  for (const o of n.recht?.owes ?? []) out.push(`Schuldet ${o.to} eine Entschuldigung.`);
  return out;
}
export const ruleLines = (state) => activeRules(state).map((r) => `Regel: ${ruleKind(state, r.kind).beschluss} (seit Tag ${Math.floor(r.since / DAY) + 1}, ${r.votes})`);
