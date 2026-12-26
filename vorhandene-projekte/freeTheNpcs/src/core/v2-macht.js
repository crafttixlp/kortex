// Vertiefung: Macht (14c). Schon da: Amt der Dorfstimme, Wahl, Dorfkasse, Missbrauch und sein Auffliegen (macht.js, wahl.js, amt.js), Amtszeiten in state.macht.history, Chronik.
// Neu: Amtsstil (der Charakter prägt die Amtsführung), Dorfrat mit drei Sitzen und Bündnissen, die brechen können, stille Macht ohne Amt, Skandal (das Dorf debattiert,
// ob zurückzutreten ist), Protest Unzufriedener, die Ämtergeschichte als Text. Einmal pro Nacht, Zufall nur über festen Hash; jedes Ereignis mit Akteur, Grund und Ursache.
// Bewusst kein Mehrheitszwang für Beschlüsse: der Rat berät und bindet Zuneigung und Vertrauen, die Entscheidung bleibt bei der Dorfstimme (siehe Bericht).
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { feel, standing } from './influence.js';
import { dissatisfied } from './macht.js';
import { closeTerm } from './amt.js';
import { erwachsen } from './leben.js';
import { v2Stat, zufall01, clamp, nv, npcByName, sortiert, tagVon, hat, DAY } from './v2-basis.js';

export const STIL = { streng: 'streng', grosszuegig: 'großzügig', eigennuetzig: 'eigennützig', ausgleichend: 'ausgleichend' };
export const RAT_SITZE = 3, PROTEST_MIN = 3, PROTEST_PAUSE = 12;
const aff = (a, b) => peekRelation(a.rel, b.name).affection;

export function amtsstilVon(n) {
  if ((n.attitudes?.geben ?? 0) < -10 && n.money < 25) return 'eigennuetzig';
  if ((n.grudge ?? 1) >= 1.3 || (n.w?.work ?? 1) >= 1.4) return 'streng';
  if ((n.forgive ?? 1) >= 1.5 || (n.attitudes?.geben ?? 0) >= 30) return 'grosszuegig';
  return 'ausgleichend';
}
const stilleWert = (state, n) => {
  const andere = state.npcs.filter((o) => o !== n && erwachsen(o)), kennt = andere.filter((o) => peekRelation(n.rel, o.name).familiarity >= 30).length;
  const gefallen = andere.reduce((s, o) => s + (nv(o).schuld?.[n.name] || 0), 0);
  return kennt * 10 + gefallen * 6 + 20 * standing(state, n);
};

export function machtNacht(state) {
  const V = state.v2, m = state.macht, tag = tagVon(state); if (!m) return;
  V.evM ??= state.nextEventId;
  stille(state); amtsstil(state); rat(state, tag); skandal(state, tag); protest(state, tag);
  V.evM = state.nextEventId;
}
// Stille Macht: wer ohne Amt alle kennt und vielen einen Gefallen getan hat, hat Einfluss
function stille(state) {
  const V = state.v2; let best = null;
  for (const n of sortiert(state)) { if (!erwachsen(n) || n.name === state.macht.stimme) continue; const w = stilleWert(state, n); if (w >= 40 && (!best || w > best.w)) best = { n, w }; }
  const cur = V.stille && npcByName(state, V.stille), cw = cur && cur.name !== state.macht.stimme ? stilleWert(state, cur) : -1;
  if (best && best.n.name !== V.stille && (cw < 40 || best.w > cw + 10)) {
    V.stille = best.n.name; v2Stat(state, 'stilleMacht');
    emit(state, { type: 'stille-macht', actor: best.n.name, reason: 'kennt fast alle im Dorf und hat vielen einen Gefallen getan, darum hört man auf das eigene Wort, auch ohne Amt', text: `${best.n.name} hat im Dorf stille Macht` });
  } else if (!best) V.stille = null;
}
// Amtsstil: zu Beginn jeder Amtszeit zeigt sich, wie der Charakter das Amt führt
function amtsstil(state) {
  const V = state.v2, m = state.macht, s = m.stimme && npcByName(state, m.stimme); if (!s) return;
  const key = `${s.name}@${Math.round(m.since)}`; if (V.stil[key]) return;
  const st = amtsstilVon(s); V.stil[key] = st; decke_obj(V.stil, 8); v2Stat(state, `stil-${st}`);
  const was = { streng: 'achtet streng auf Regeln und Arbeit', grosszuegig: 'führt das Amt großzügig und drückt bei Kleinigkeiten ein Auge zu', eigennuetzig: 'denkt im Amt zuerst an den eigenen Vorteil', ausgleichend: 'sucht im Amt den Ausgleich zwischen den Seiten' }[st];
  emit(state, { type: 'amtsstil', actor: s.name, reason: `${was}, wie es zum Charakter passt`, text: `${s.name} führt das Amt ${STIL[st]}` });
}
const decke_obj = (o, max) => { const k = Object.keys(o); for (let i = 0; i < k.length - max; i++) delete o[k[i]]; };
// Dorfrat: drei Ratssitze neben der Dorfstimme; Bündnisse beruhen auf Versprechen und brechen mit dem Amt
function rat(state, tag) {
  const V = state.v2, m = state.macht, s = m.stimme && npcByName(state, m.stimme);
  if (V.rat.length && (!s || V.ratFuer !== `${s.name}@${Math.round(m.since)}`)) { // das Amt ist zu Ende: bricht die Dorfstimme das Versprechen, brechen Bündnisse
    const ende = m.history.at(-1); const schlecht = ende && /abgewählt|zurückgetreten/.test(ende.how);
    for (const r of V.rat) { const x = npcByName(state, r.name), a = npcByName(state, V.ratStimme); if (!x || !a || !schlecht || x.name === a.name) continue; adjust(x.rel, a.name, { trust: -4, affection: -2 }, state.t); v2Stat(state, 'buendnisGebrochen'); emit(state, { type: 'buendnis-gebrochen', actor: x.name, about: a.name, cause: r.ev, reason: `hatte ${a.name} im Rat unterstützt, und die Zusage der Dorfstimme ${ende.how === 'abgewählt' ? 'endete mit der Abwahl' : 'endete mit dem Rücktritt'}`, text: `${x.name} sieht das Bündnis mit ${a.name} als gebrochen an` }); }
    V.rat = []; V.ratFuer = null;
  }
  if (!s) return;
  const key = `${s.name}@${Math.round(m.since)}`;
  if (!V.rat.length && V.ratFuer == null && state.t - m.since >= 2 * DAY) {
    const kand = sortiert(state).filter((n) => erwachsen(n) && n !== s).map((n) => ({ n, w: stilleWert(state, n) + Math.max(0, aff(s, n)) / 4 + (n.macht?.support?.[s.name] ? 5 : 0) })).sort((a, b) => b.w - a.w).slice(0, RAT_SITZE);
    if (kand.length < 2) return;
    V.ratFuer = key; V.ratStimme = s.name;
    for (const k of kand) { const ev = emit(state, { type: 'rat-berufen', actor: s.name, about: k.n.name, reason: `holt ${k.n.name} in den Dorfrat, weil ${k.n.name} im Dorf viele kennt und Gewicht hat, und verspricht, vor Entscheidungen zuzuhören`, text: `${s.name} beruft ${k.n.name} in den Dorfrat` }); V.rat.push({ name: k.n.name, seit: Math.round(state.t), ev }); adjust(k.n.rel, s.name, { trust: 1.5 }, state.t); adjust(s.rel, k.n.name, { trust: 1 }, state.t); v2Stat(state, 'ratsSitz'); }
  }
  if (V.rat.length && tag - (V.ratT ?? -99) >= 6 && zufall01('v2-rat', key, tag) < 0.3) { // Absprache vor einer Entscheidung: Einigkeit stärkt das Vertrauen, Uneinigkeit nagt daran
    V.ratT = tag; const T = ['arbeit', 'geben', 'fremde'], t = T[Math.floor(zufall01('v2-rat-t', key, tag) * 3)];
    const mit = V.rat.map((r) => npcByName(state, r.name)).filter(Boolean); if (!mit.length) return;
    const dafuer = mit.filter((x) => Math.abs((x.attitudes?.[t] ?? 0) - (s.attitudes?.[t] ?? 0)) < 35), einig = dafuer.length * 2 > mit.length;
    for (const x of mit) adjust(x.rel, s.name, { trust: einig ? 0.8 : -0.8 }, state.t);
    v2Stat(state, einig ? 'ratEinig' : 'ratGespalten');
    emit(state, { type: einig ? 'rat-einig' : 'rat-gespalten', actor: s.name, about: mit[0].name, reason: `bespricht sich mit dem Dorfrat vor einer Entscheidung, ${einig ? 'und die Mehrheit sieht es ähnlich' : 'aber die Mehrheit im Rat sieht es anders'}`, text: einig ? `Der Dorfrat ist sich mit ${s.name} einig` : `Der Dorfrat ist mit ${s.name} uneins` });
  }
}
// Skandal: fliegt etwas auf, redet das Dorf darüber, ob die Dorfstimme zurücktreten muss
function skandal(state, tag) {
  const V = state.v2, m = state.macht;
  for (const e of state.events) if (e.id >= V.evM && e.type === 'aufgedeckt' && !V.skandal) V.skandal = { ev: e.id, stimme: e.about, tag, entdecker: e.actor, fertig: false };
  const k = V.skandal; if (!k) return;
  const s = npcByName(state, k.stimme);
  if (!k.debatte) {
    k.debatte = true; v2Stat(state, 'skandal');
    emit(state, { type: 'skandal', actor: k.entdecker, about: k.stimme, cause: k.ev, reason: `hat das Fehlen in der Dorfkasse aufgedeckt, und im Dorf wird darüber geredet, ob ${k.stimme} Dorfstimme bleiben kann`, text: `Das Dorf debattiert, ob ${k.stimme} zurücktreten muss` });
    return;
  }
  if (k.fertig || tag - k.tag < 2) { if (tag - k.tag > 20) V.skandal = null; return; }
  k.fertig = true;
  if (!s || m.stimme !== k.stimme) { V.skandal = null; return; }
  const wahl = state.npcs.filter((n) => n !== s && erwachsen(n)), fordern = wahl.filter((n) => aff(n, s) < 10 || (nv(n).werte?.[0] === 'ehrlichkeit' && aff(n, s) < 40)), anteil = fordern.length / Math.max(1, wahl.length);
  if (anteil < 0.5) { v2Stat(state, 'skandalAusgesessen'); V.skandal = null; return; }
  const stolz = (s.grudge ?? 1) >= 1.3 || hat(s, 'stolz');
  if (zufall01('v2-ruecktritt', s.name, k.ev) < clamp(anteil - (stolz ? 0.25 : 0), 0.2, 0.9)) {
    v2Stat(state, 'ruecktritt'); feel(s, -10, 'ist zurückgetreten', state.t);
    emit(state, { type: 'ruecktritt', actor: s.name, cause: k.ev, reason: `sieht, dass ${fordern.length} von ${wahl.length} im Dorf den Rücktritt wollen, und gibt das Amt ab`, text: `${s.name} tritt als Dorfstimme zurück` });
    closeTerm(state, 'zurückgetreten');
  } else {
    v2Stat(state, 'ruecktrittAbgelehnt'); stir(s, 'aerger', 15, { why: 'viele verlangen den Rücktritt', t: state.t });
    for (const n of fordern.slice(0, 4)) adjust(n.rel, s.name, { trust: -2 }, state.t);
    emit(state, { type: 'ruecktritt-abgelehnt', actor: s.name, cause: k.ev, reason: `bleibt trotz der Forderungen von ${fordern.length} im Dorf im Amt${stolz ? ' und will sich nichts sagen lassen' : ''}`, text: `${s.name} lehnt den Rücktritt ab` });
  }
  V.skandal = null;
}
// Protest: Unzufriedene tun sich zusammen und reden offen dagegen
function protest(state, tag) {
  const V = state.v2, m = state.macht, s = m.stimme && npcByName(state, m.stimme); if (!s || tag - (V.protestT ?? -99) < PROTEST_PAUSE) return;
  const un = sortiert(state).filter((n) => erwachsen(n) && !n.reise && dissatisfied(state, n));
  if (un.length < PROTEST_MIN || zufall01('v2-protest', s.name, tag) >= 0.25) return;
  V.protestT = tag; const lead = un.sort((a, b) => aff(a, s) - aff(b, s))[0];
  for (const n of un) { adjust(n.rel, s.name, { affection: -1 }, state.t); adjust(n.rel, lead.name, { trust: 1 }, state.t); }
  stir(s, 'aerger', 8, { about: lead.name, why: `${un.length} im Dorf reden offen gegen die Amtsführung`, t: state.t }); feel(s, -4, 'wird offen kritisiert', state.t); v2Stat(state, 'protest');
  emit(state, { type: 'protest', actor: lead.name, about: s.name, reason: `ist mit ${s.name} unzufrieden und hat ${un.length - 1} andere gefunden, die das genauso sehen, und alle reden offen dagegen`, text: `${lead.name} und ${un.length - 1} andere protestieren gegen die Dorfstimme` });
}
// Dorfgeschichte der Ämter als Text: wer wann regiert hat und wie es endete
export const amtsChronik = (state) => (state.macht?.history ?? []).map((h) => `${h.name}: Tag ${Math.floor(h.from / DAY) + 1} bis ${Math.floor(h.to / DAY) + 1} (${h.how}${h.votes != null ? `, ${h.votes} Stimmen` : ''})${state.v2?.stil?.[`${h.name}@${Math.round(h.from)}`] ? `, Stil ${STIL[state.v2.stil[`${h.name}@${Math.round(h.from)}`]]}` : ''}`);
export const describeMachtV2 = (state, n) => {
  const V = state.v2, out = [];
  if (V?.stille === n.name) out.push('Stille Macht: hört man im Dorf, auch ohne Amt');
  if (V?.rat?.some((r) => r.name === n.name)) out.push('Sitzt im Dorfrat');
  if (state.macht?.stimme === n.name && V?.stil) { const st = V.stil[`${n.name}@${Math.round(state.macht.since)}`]; if (st) out.push(`Amtsstil: ${STIL[st]}`); }
  return out;
};
