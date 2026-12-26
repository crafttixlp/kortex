// Vertiefung: Recht (14c). Schon da: Dorfregeln, Verstöße mit Zeugen, Ermahnung, Meldung, Buße und Entschuldigung (recht.js, verstoss.js, schlichtung.js), Wiedergutmachung (verstoss.js, gewissen.js).
// Neu: ungeschriebene Sitten (Grüßen, Vordrängeln: kostet kein Geld, aber Ansehen), zweite Chance nach verbüßter Buße (manche vergeben, andere nie), falscher Verdacht
// (ein Unschuldiger wird verdächtigt, Freunde entlasten ihn), Dorfgericht auf dem Marktplatz für Fälle mit mindestens zwei Zeugen und für Verdächtigungen (die Dorfstimme urteilt
// nach dem, was Zeugen wirklich gesehen haben). Das Gericht verhängt kein Geld und keine Strafe außer Ansehen. Einmal pro Nacht, Zufall nur über festen Hash.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { RUF_STEP } from './village.js';
import { erwachsen } from './leben.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, decke, hat, DAY } from './v2-basis.js';

export const SITTEN = { gruessen: 'nicht gegrüßt', vordraengeln: 'sich vorgedrängelt' };
const aff = (a, b) => peekRelation(a.rel, b.name).affection;
const ruf = (state, name, d) => { const r = state.ruf?.[name]; if (r) r.verlaesslich = clamp(r.verlaesslich + d, -100, 100); };
const rufFr = (state, name, d) => { const r = state.ruf?.[name]; if (r) r.freundlich = clamp(r.freundlich + d, -100, 100); };

export function rechtNacht(state) {
  const V = state.v2, tag = tagVon(state); V.evR ??= state.nextEventId;
  for (const e of state.events) if (e.id >= V.evR) {
    if (e.type === 'busse') (V.zc ??= []).push({ name: e.actor, t: Math.round(e.t), ev: e.id, fertig: false });
    else if (e.type === 'verstoss') verdacht(state, e, tag);
  }
  V.evR = state.nextEventId; decke(V.zc ??= [], 8);
  sitten(state, tag); zweiteChance(state, tag); entlasten(state, tag); gericht(state, tag);
}
// Ungeschriebene Sitten: wer schlecht gelaunt oder gereizt ist, grüßt nicht oder drängelt; das kostet Ansehen, kein Geld
function sitten(state, tag) {
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.reise || tag - (nv(n).sitteT ?? -99) < 8) continue;
    const reizbar = (n.mood ?? 0) < -20 || (nv(n).stress ?? 0) >= 60 || hat(n, 'grantig');
    if (!reizbar || zufall01('v2-sitte', n.name, tag) >= 0.03) continue;
    const w = sortiert(state).filter((x) => x !== n && erwachsen(x) && !x.reise).sort((a, b) => zufall01('v2-sitte-w', n.name, a.name, tag) - zufall01('v2-sitte-w', n.name, b.name, tag))[0]; if (!w) continue;
    const art = zufall01('v2-sitte-a', n.name, tag) < 0.5 ? 'gruessen' : 'vordraengeln'; nv(n).sitteT = tag; v2Stat(state, 'sitte');
    rufFr(state, n.name, -2); adjust(w.rel, n.name, { affection: -0.6 }, state.t);
    const id = emit(state, { type: 'sitte-verletzt', actor: n.name, about: w.name, reason: `ist ${(n.mood ?? 0) < -20 ? 'schlecht gelaunt' : 'gereizt'} und hat ${w.name} ${SITTEN[art]}`, text: `${n.name} hat ${w.name} ${SITTEN[art]}` });
    if ((w.grudge ?? 1) >= 1.2 || zufall01('v2-sitte-m', w.name, tag) < 0.3) { v2Stat(state, 'sitteErmahnt'); emit(state, { type: 'sitte-ermahnt', actor: w.name, about: n.name, cause: id, reason: `fand es unhöflich, ${SITTEN[art]} zu werden, und sagt ${n.name} das`, text: `${w.name} sagt ${n.name}, dass sich das nicht gehört` }); }
  }
}
// Zweite Chance: nach der Buße erholt sich der Ruf langsam; manche vergeben, andere nie
function zweiteChance(state, tag) {
  for (const z of state.v2.zc) {
    if (z.fertig || state.t - z.t < 10 * DAY) continue;
    z.fertig = true; const off = npcByName(state, z.name); if (!off) continue;
    ruf(state, off.name, RUF_STEP);
    const w = sortiert(state).filter((x) => x !== off && erwachsen(x) && aff(x, off) < 10 && (((x.forgive ?? 1) >= 1.5) || zufall01('v2-zc', x.name, off.name, z.ev) < 0.25))[0];
    const nie = sortiert(state).filter((x) => x !== off && erwachsen(x) && aff(x, off) < 10 && (x.grudge ?? 1) >= 1.5).length;
    if (nie) v2Stat(state, 'vergibtNie');
    if (!w) continue;
    adjust(w.rel, off.name, { affection: 4, trust: 3 }, state.t); v2Stat(state, 'zweiteChance');
    emit(state, { type: 'zweite-chance', actor: w.name, about: off.name, cause: z.ev, reason: `hat gesehen, dass ${off.name} die Buße gezahlt hat und seither unauffällig ist, und gibt ${off.name} eine zweite Chance`, text: `${w.name} gibt ${off.name} eine zweite Chance` });
  }
}
// Falscher Verdacht: nach einem Verstoß hält ein Zeuge den Falschen für den Täter (den, den er am wenigsten mag)
function verdacht(state, e, tag) {
  const V = state.v2, off = npcByName(state, e.actor); if (!off || V.verdacht.filter((x) => x.status === 'offen').length >= 2 || zufall01('v2-vd', e.id) >= 0.3) return;
  const w = sortiert(state).find((x) => x !== off && erwachsen(x) && x.name !== e.about && zufall01('v2-vd-w', e.id, x.name) < 0.4); if (!w) return;
  const y = sortiert(state).filter((x) => x !== off && x !== w && x.name !== e.about && erwachsen(x)).sort((a, b) => aff(w, a) - aff(w, b))[0]; if (!y || aff(w, y) > 10) return;
  const id = emit(state, { type: 'verdacht', actor: w.name, about: y.name, cause: e.id, reason: `hat vom Regelbruch gehört, mag ${y.name} nicht besonders und hält ${y.name} für den Täter, obwohl es niemand gesehen hat`, text: `${w.name} verdächtigt ${y.name} zu Unrecht` });
  adjust(w.rel, y.name, { trust: -3, affection: -1 }, state.t); ruf(state, y.name, -Math.round(RUF_STEP / 2)); stir(y, 'aerger', 12, { about: w.name, why: `${w.name} verdächtigt mich zu Unrecht`, t: state.t });
  V.verdacht.push({ id, opfer: y.name, von: w.name, ev: e.id, t: Math.round(state.t), status: 'offen' }); decke(V.verdacht, 8); v2Stat(state, 'verdacht');
}
// Ihn zu entlasten ist eine Aufgabe für Freunde
function entlasten(state, tag) {
  for (const v of state.v2.verdacht) {
    if (v.status !== 'offen' || state.t - v.t < DAY) continue;
    const y = npcByName(state, v.opfer), f = y && sortiert(state).filter((x) => x !== y && x.name !== v.von && erwachsen(x) && aff(x, y) >= 40 && zufall01('v2-ent', x.name, v.id, tag) < 0.25)[0];
    if (!f) continue;
    v.status = 'entlastet'; const w = npcByName(state, v.von); ruf(state, y.name, Math.round(RUF_STEP / 2)); if (w) adjust(w.rel, y.name, { trust: 2 }, state.t); v2Stat(state, 'entlastet');
    emit(state, { type: 'entlastet', actor: f.name, about: y.name, cause: v.id, reason: `kennt ${y.name} gut und weiß, dass ${y.name} unschuldig ist, und sagt das offen`, text: `${f.name} entlastet ${y.name}` });
  }
}
// Dorfgericht auf dem Marktplatz: Zeugen sagen aus, was sie wirklich gesehen haben; die Dorfstimme urteilt, höchstens über das Ansehen
function gericht(state, tag) {
  const V = state.v2, st = state.macht?.stimme && npcByName(state, state.macht.stimme); if (!st || tag - (V.gerichtT ?? -99) < 10) return;
  const fall = (state.recht?.cases ?? []).find((c) => !c.v2 && c.witnesses.length >= 2 && state.t - c.t >= DAY && state.t - c.t < 6 * DAY && c.offender !== st.name);
  if (fall) {
    fall.v2 = true; V.gerichtT = tag; const off = npcByName(state, fall.offender); if (!off) return;
    const zeugen = fall.witnesses.map((x) => npcByName(state, x)).filter(Boolean), dagegen = zeugen.filter((z) => aff(z, off) >= 60 && zufall01('v2-gz', z.name, fall.id) < 0.5).length, gesehen = zeugen.length - dagegen;
    const schuldig = gesehen >= 2; v2Stat(state, schuldig ? 'gerichtSchuldig' : 'gerichtFrei');
    if (schuldig) { ruf(state, off.name, -RUF_STEP); for (const z of zeugen.slice(0, 3)) adjust(z.rel, off.name, { trust: -1 }, state.t); feel(off, -4, 'wurde vor dem Dorf schuldig gesprochen', state.t); }
    emit(state, { type: 'dorfgericht', actor: st.name, about: off.name, cause: fall.eventId, reason: `lädt ${zeugen.length} Zeugen auf den Marktplatz, ${gesehen} berichten, was zu sehen war${dagegen ? `, ${dagegen} schweigen lieber, weil ${off.name} ein enger Freund ist` : ''}`, text: schuldig ? `Das Dorfgericht spricht ${off.name} schuldig` : `Das Dorfgericht spricht ${off.name} mangels Zeugen frei` });
    return;
  }
  const v = V.verdacht.find((x) => x.status === 'offen' && state.t - x.t >= 3 * DAY); if (!v) return;
  const y = npcByName(state, v.opfer); if (!y || y === st) return;
  v.status = 'freigesprochen'; V.gerichtT = tag; ruf(state, y.name, Math.round(RUF_STEP / 2)); v2Stat(state, 'freispruch');
  emit(state, { type: 'freispruch', actor: st.name, about: y.name, cause: v.id, reason: `hat gehört, dass es keinen Zeugen gegen ${y.name} gibt, und spricht ${y.name} vor dem Dorf frei`, text: `${st.name} spricht ${y.name} auf dem Marktplatz frei` });
}
export const describeRechtV2 = (state, n) => {
  const out = [], v = (state.v2?.verdacht ?? []).find((x) => x.opfer === n.name && x.status === 'offen'); if (v) out.push(`Wird zu Unrecht verdächtigt (von ${v.von})`);
  return out;
};
void DAY;
