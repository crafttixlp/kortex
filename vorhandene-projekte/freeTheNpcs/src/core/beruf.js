// Berufe und Karriere: Stellen, Zufriedenheit, Beförderung (und Neid), Kündigung, Stellensuche und Geschäftsgründung (Marktstand).
// Rein; Zufall nur über den zweiten Strom (withX). Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel, gen } from './influence.js';
import { flow, basePrice } from './economy.js';
import { likes, rufScore } from './village.js';
import { DAY, isKind, erwachsen } from './leben.js';
import { leistung, istKrank, MUEDE_AB } from './gesundheit.js';
import { BERUFE, STAENDE, NEED_STUNDEN, STELLEN_CAP, titelOf, berufLohn, helferKoennen, eingelebt, streu } from './beruf-katalog.js';
import { rauschGrund } from './rausch.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const GRUEND_KOSTEN = 30, GRUEND_GELD = 110, GRUEND_KOENNEN = 25, GRUEND_P = 0.05, MAX_STAENDE = 2, SUCHE_TAGE = 2, KUENDIGUNG_FEHL = 4, KUNDE_P = 0.45;
export const bstat = (state, key, n = 1) => { const st = (state.berufStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
// Lohn pro Stunde im Verhältnis zum Grundlohn (step.js)
export const lohnFaktor = (n) => berufLohn(n.beruf) * leistung(n);

// ---------- Stellen ----------
function stelle(state, n, art, stufe = 0) {
  const def = BERUFE[art];
  return { name: def.titel[stufe], art, stufe, seit: state.t, zufrieden: Math.round(55 + 15 * streu(n.name, "zufrieden")), arbeitgeber: def.arbeitgeber, eigenes: false, ort: def.ort, stunden: 0, fehl: 0 };
}
const beschaeftigte = (state, art, ausser) => state.npcs.filter((o) => o !== ausser && o.beruf?.art === art && !o.beruf.eigenes).length;
const frei = (state, art, n) => beschaeftigte(state, art, n) < BERUFE[art].platz;
// Anfangsstellen: alle beginnen als Aushilfe im Büro (wie bisher); andere Berufe ergeben sich später (Wechsel, Stellensuche)
export function initBeruf(state) {
  state.berufStats ??= {}; state.beruf ??= { letzte: {} };
  withX(state, () => { for (const n of state.npcs.filter((o) => erwachsen(o) && !o.beruf)) n.beruf = stelle(state, n, 'buero'); });
}
// Lebhaftes Dorfleben: Gleich zu Beginn sucht sich jeder Erwachsene die Stelle, die zu Neigung und Hobbys passt (Bäckerei, Gemeindegarten oder Büro),
// statt dass alle als Aushilfe im Büro anfangen. Ohne Zufallsstrom: Gleichstand entscheidet ein fester Streuwert. Einmal je Dorf (state.beruf.start).
export function startStellen(state) {
  state.beruf ??= { letzte: {} };
  if (state.beruf.start) return;
  state.beruf.start = true;
  const wahl = (n, art) => 0.3 + helferKoennen(n, { art, eigenes: false }) / 100 + (art === 'baeckerei' ? 0.3 * (n.w.eat - 1) + (n.hobbies?.backen ? 0.3 : 0) : 0)
    + (art === 'garten' ? 0.3 * (n.w.relax - 1) + (n.hobbies?.gaertnern ? 0.3 : 0) : 0) + (art === 'buero' ? 0.25 * (n.w.work - 1) : 0) + 0.15 * streu(n.name, `start-${art}`);
  const offen = state.npcs.filter((n) => n.beruf?.art === 'buero' && !n.beruf.eigenes && n.beruf.stufe === 0 && (n.beruf.stunden ?? 0) < 1);
  const paare = offen.flatMap((n) => ['baeckerei', 'garten'].map((art) => ({ n, art, v: wahl(n, art) - wahl(n, 'buero') }))).sort((a, b) => b.v - a.v);
  const fertig = new Set();
  for (const { n, art, v } of paare) {
    if (fertig.has(n) || !frei(state, art, n) || v < -0.2) continue;
    n.beruf = stelle(state, n, art); fertig.add(n);
    emit(state, { type: 'stelle', actor: n.name, reason: `arbeitet lieber ${art === 'baeckerei' ? 'in der Bäckerei' : 'im Gemeindegarten'} als im Büro`, text: `${n.name} fängt an: ${n.beruf.name}` });
  }
}
// Die passendste freie Stelle (nach Können und Neigung); wer gerade eine verlassen hat, meidet sie eine Weile
function suche(state, n) {
  let best = null;
  for (const art of Object.keys(BERUFE)) {
    if (!frei(state, art, n) || (n.beruf?.mied === art && state.t < (n.beruf.miedBis ?? 0))) continue;
    const probe = { art, eigenes: false }, v = 0.3 + helferKoennen(n, probe) / 100 + (art === 'baeckerei' ? 0.15 * (n.w.eat - 1) : 0) + (art === 'garten' ? 0.1 * (n.w.relax - 1) : 0) + rnd(state, 0, 0.1);
    if (!best || v > best.v) best = { art, v };
  }
  return best?.art ?? 'buero';
}

// ---------- Stündlich: Arbeitsstunden und Kundschaft am Stand ----------
export const stepBeruf = (state) => {
  const hr = Math.floor(state.t / 60);
  if (state.berufStunde === hr) return;
  state.berufStunde = hr;
  withX(state, () => { for (const n of state.npcs) { const b = n.beruf; if (b && n.action === 'work' && n.arrived && !isKind(n)) { b.stunden++; if (b.eigenes) kundschaft(state, n, b); } } });
};
function kundschaft(state, n, b) {
  b.kunden = (b.kunden ?? []).filter((t) => state.t - t < 7 * DAY);
  for (const o of state.npcs) {
    if (o === n || isKind(o) || !o.arrived || o.action !== 'social') continue; // wer am Marktplatz plaudert, kommt am Stand vorbei
    const price = Math.max(2, Math.round(basePrice({ name: b.ware, quality: 30 + helferKoennen(n, b) * 0.6 }) * 0.8));
    if (o.money < price + 25 || peekRelation(o.rel, n.name).affection < -10 || rnd(state, 0, 1) > KUNDE_P * likes(o, b.ware)) continue;
    o.money -= price; n.money += price; b.kunden.push(state.t); b.umsatz = (b.umsatz ?? 0) + price;
    bstat(state, 'kunden'); bstat(state, 'umsatz', price);
    adjust(o.rel, n.name, { affection: 0.6, familiarity: 1 }, state.t); adjust(n.rel, o.name, { affection: 0.4, familiarity: 1 }, state.t);
  }
}

// ---------- Jede Nacht ----------
export const berufDaily = (state) => withX(state, () => {
  const alle = [...state.npcs].filter((n) => erwachsen(n)).sort((a, b) => a.id - b.id);
  for (const n of alle) if (!n.beruf) { const art = suche(state, n); n.beruf = stelle(state, n, art); }
  const lohnMittel = alle.reduce((s, n) => s + berufLohn(n.beruf), 0) / Math.max(1, alle.length);
  for (const n of alle) { zufriedenheit(state, n, lohnMittel); stellensuche(state, n); }
  if (!eingelebt(state)) return; // vor dem Einleben bleibt jeder auf seiner Stelle
  for (const n of alle) kuendigung(state, n);
  for (const n of alle) wechsel(state, n);
  befoerderungen(state, alle);
  for (const n of alle) gruendung(state, n);
});

function zufriedenheit(state, n, lohnMittel) {
  const b = n.beruf;
  if (!b.art) return;
  const g = n.gesund, grund = [];
  let target = 52 + 25 * (helferKoennen(n, b) / 100) + 4 * b.stufe + clamp((n.mood ?? 0) / 10, -8, 8);
  if ((g?.erschoepft ?? 0) >= MUEDE_AB) { target -= 12; grund.push({ text: 'ist von der Arbeit erschöpft', cause: g.erschoepftEvent ?? null }); }
  if (berufLohn(b) < 0.9 * lohnMittel && !b.eigenes) { target -= 10; grund.push({ text: 'verdient weniger als die anderen im Dorf', cause: null }); }
  if (b.uebergangen && state.t - b.uebergangen < 20 * DAY) { target -= 12; grund.push({ text: 'wurde bei der Beförderung übergangen', cause: b.neidEvent ?? null }); }
  const feind = !b.eigenes && state.npcs.find((o) => o !== n && o.beruf?.arbeitgeber === b.arbeitgeber && peekRelation(n.rel, o.name).affection < -20);
  if (feind) { target -= 12; grund.push({ text: `versteht sich mit ${feind.name} im Betrieb nicht`, cause: null }); }
  const rg = rauschGrund(n);
  if (rg) { target -= 16; grund.push(rg); } // wer wegen des Rauschs oft fehlt, wird unzufrieden und bekommt Ärger (rausch.js)
  if (b.eigenes) { b.kunden = (b.kunden ?? []).filter((t) => state.t - t < 7 * DAY); const gut = b.kunden.length >= 3; target += gut ? 10 : -14; if (!gut && state.t - b.seit > 10 * DAY) grund.push({ text: 'hat zu wenig Kundschaft am Stand', cause: null }); }
  b.zufrieden = clamp(b.zufrieden + (target - b.zufrieden) * 0.12, 0, 100);
  b.fehl = b.zufrieden < 46 ? (b.fehl ?? 0) + 1 : 0;
  b.grund = grund[0] ?? null;
}

function kuendigung(state, n) {
  const b = n.beruf;
  if (!b.art || (b.fehl ?? 0) < KUENDIGUNG_FEHL || rnd(state, 0, 1) > 0.35) return;
  const grund = b.grund ?? { text: 'ist seit Tagen unzufrieden im Beruf', cause: null };
  const id = emit(state, { type: 'kuendigung', actor: n.name, cause: grund.cause ?? n.lastActionEvent, reason: `${grund.text} (Zufriedenheit ${Math.round(b.zufrieden)}) und hat genug`, text: b.eigenes ? `${n.name} gibt den ${b.name} auf` : `${n.name} kündigt als ${titelOf(b)}` });
  bstat(state, 'kuendigung');
  n.beruf = { name: 'ohne Stelle', art: null, stufe: 0, seit: state.t, zufrieden: 50, arbeitgeber: null, eigenes: false, ort: 'buero', stunden: 0, fehl: 0, mied: b.eigenes ? null : b.art, miedBis: state.t + 30 * DAY, kuendigung: id };
  stir(n, 'trauer', 10, { why: 'hat die Arbeit aufgegeben', t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'kuendigung', feeling: -20, importance: 6, event: id, text: `Ich habe als ${titelOf(b)} gekündigt.` });
}
function stellensuche(state, n) {
  const b = n.beruf;
  if (b.art || state.t - b.seit < SUCHE_TAGE * DAY) return;
  const art = suche(state, n), neu = stelle(state, n, art);
  const id = emit(state, { type: 'stelle', actor: n.name, cause: b.kuendigung ?? null, reason: `sucht seit ${Math.round((state.t - b.seit) / DAY)} Tagen Arbeit und hat bei ${neu.arbeitgeber} etwas gefunden`, text: `${n.name} fängt neu an: ${neu.name}` });
  n.beruf = neu; bstat(state, 'stelle');
  addEpisode(n.mem, { t: state.t, who: [], kind: 'stelle', feeling: 15, importance: 4, event: id, text: `Ich habe eine neue Arbeit gefunden: ${neu.name}.` });
}

// Berufswechsel: wer im Büro anfängt, aber backen oder gärtnern kann und mag, geht zur Bäckerei bzw. zum Gemeindegarten, wenn dort eine Stelle frei ist
function wechsel(state, n) {
  const b = n.beruf;
  if (!b.art || b.eigenes || b.art !== 'buero' || b.stufe > 1 || state.t - b.seit < 14 * DAY) return;
  let best = null;
  for (const art of ['baeckerei', 'garten']) {
    const id = BERUFE[art].helfer[0], r = n.hobbies?.[id];
    if (!r || r.skill < 25 || r.liking < 30 || !frei(state, art, n)) continue;
    if (!best || r.skill > best.skill) best = { art, skill: r.skill, id };
  }
  if (!best || rnd(state, 0, 1) > 0.08) return;
  const neu = stelle(state, n, best.art), alt = titelOf(b);
  const id = emit(state, { type: 'stelle', actor: n.name, cause: n.lastActionEvent, reason: `übt gern und ist geübt genug, und bei ${neu.arbeitgeber} ist eine Stelle frei`, text: `${n.name} wechselt vom Büro zu ${neu.arbeitgeber}: ${neu.name}` });
  n.beruf = neu; bstat(state, 'stelle'); bstat(state, 'wechsel');
  addEpisode(n.mem, { t: state.t, who: [], kind: 'stelle', feeling: 20, importance: 5, event: id, text: `Ich habe vom Büro (${alt}) zu ${neu.arbeitgeber} gewechselt.` });
}

// ---------- Beförderung: wer fleißig und geschickt ist, steigt auf; wer übergangen wird, ärgert sich ----------
function befoerderungen(state, alle) {
  const gruppen = new Map();
  for (const n of alle) if (n.beruf.art && !n.beruf.eigenes && n.beruf.stufe < 3) (gruppen.get(n.beruf.arbeitgeber) ?? gruppen.set(n.beruf.arbeitgeber, []).get(n.beruf.arbeitgeber)).push(n);
  const letzte = ((state.beruf ??= { letzte: {} }).letzte ??= {});
  for (const [ag, mitglieder] of [...gruppen].sort(([a], [b]) => a.localeCompare(b))) {
    if (state.t - (letzte[ag] ?? -Infinity) < 5 * DAY) continue;
    const reif = mitglieder.map((n) => {
      const b = n.beruf, k = helferKoennen(n, b) / 100, ratio = b.stunden / NEED_STUNDEN[b.stufe];
      const platz = state.npcs.filter((o) => o.beruf?.arbeitgeber === ag && o.beruf.stufe === b.stufe + 1).length < STELLEN_CAP[b.stufe + 1];
      return { n, k, ratio, ok: platz && ratio >= 1 - 0.25 * k && b.zufrieden >= 40 && state.t - b.seit >= 8 * DAY && !istKrank(n) };
    });
    const kandidaten = reif.filter((x) => x.ok).sort((a, b) => b.ratio + b.k * 0.4 + rufScore(state, b.n.name) / 400 - (a.ratio + a.k * 0.4 + rufScore(state, a.n.name) / 400) || a.n.id - b.n.id);
    if (!kandidaten.length) continue;
    const sieger = kandidaten[0];
    befoerdern(state, sieger.n, sieger);
    letzte[ag] = state.t;
    for (const x of reif) if (x.n !== sieger.n && x.n.beruf.stufe === sieger.n.beruf.stufe - 1 && x.ratio >= 0.8) neid(state, x.n, sieger.n);
  }
}
function befoerdern(state, n, x) {
  const b = n.beruf, alt = titelOf(b), std = Math.round(b.stunden);
  b.stufe++; b.name = titelOf(b); b.seit = state.t; b.stunden = 0; b.zufrieden = clamp(b.zufrieden + 12, 0, 100); b.beforderung = null;
  const id = emit(state, { type: 'befoerderung', actor: n.name, cause: n.goal?.kind === 'karriere' ? n.goal.eventId : n.lastActionEvent, reason: `hat in ${std} Stunden fleißig gearbeitet${x.k >= 0.25 ? ' und kann etwas' : ''} (vorher ${alt})`, text: `${n.name} wird befördert: ${b.name}` });
  b.beforderung = id; bstat(state, 'befoerderung');
  stir(n, 'stolz', 35, { why: `ist zum Posten ${b.name} aufgestiegen`, t: state.t }); stir(n, 'freude', 20, { why: 'wurde befördert', t: state.t }); feel(n, 10, 'wurde befördert', state.t);
  addEpisode(n.mem, { t: state.t, who: [], kind: 'befoerderung', feeling: 55, importance: 7, dim: 'tuechtig', event: id, text: `Ich wurde zum Posten ${b.name} befördert.` });
}
function neid(state, n, sieger) {
  const b = n.beruf;
  b.uebergangen = state.t; b.zufrieden = clamp(b.zufrieden - 8, 0, 100);
  b.neidEvent = emit(state, { type: 'neid', actor: n.name, about: sieger.name, cause: sieger.beruf.beforderung, reason: `wurde bei der Beförderung von ${sieger.name} übergangen`, text: `${n.name} ist neidisch auf ${gen(sieger.name)} Beförderung` });
  bstat(state, 'neid');
  stir(n, 'eifersucht', 22, { about: sieger.name, why: `wurde bei der Beförderung von ${sieger.name} übergangen`, t: state.t });
  adjust(n.rel, sieger.name, { affection: -2.5 }, state.t);
}

// ---------- Geschäftsgründung: Erspartes, Können und Ehrgeiz ergeben einen eigenen Stand am Marktplatz ----------
function gruendung(state, n) {
  const b = n.beruf;
  if (b.eigenes || !b.art || n.money < GRUEND_GELD || state.t - b.seit < 6 * DAY || state.npcs.filter((o) => o.beruf?.eigenes).length >= MAX_STAENDE) return;
  let best = null;
  for (const [hobby, def] of Object.entries(STAENDE)) {
    const r = n.hobbies?.[hobby];
    if (!r || r.skill < GRUEND_KOENNEN || r.liking < 20) continue;
    if (!best || r.skill > best.skill) best = { hobby, def, skill: r.skill };
  }
  const ehrgeiz = (n.w.work - 0.6) * 0.6 + ((n.attitudes?.arbeit ?? 0) / 100) * 0.4 + (n.goal?.kind === 'sparen' || n.goal?.kind === 'karriere' ? 0.2 : 0);
  if (!best || ehrgeiz <= 0.1 || rnd(state, 0, 1) > GRUEND_P * (0.4 + best.skill / 100) * clamp(ehrgeiz * 2, 0.3, 1.5)) return;
  const alt = titelOf(b);
  flow(state, n, -GRUEND_KOSTEN);
  const id = emit(state, { type: 'gruendung', actor: n.name, cause: n.goal?.eventId ?? n.lastActionEvent, reason: `hat ${Math.round(n.money + GRUEND_KOSTEN)} € gespart, ist geübt genug und will etwas Eigenes aufbauen`, text: `${n.name} gründet einen ${best.def.name} am Marktplatz (vorher ${alt})` });
  n.beruf = { name: best.def.name, art: 'stand', stufe: 0, seit: state.t, zufrieden: 65, arbeitgeber: null, eigenes: true, ort: 'platz', stunden: 0, fehl: 0, hobby: best.hobby, ware: best.def.ware, kunden: [], umsatz: 0, gruendung: id };
  bstat(state, 'gruendung');
  stir(n, 'stolz', 30, { why: `hat ${best.def.name} eröffnet`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'gruendung', feeling: 50, importance: 8, dim: 'tuechtig', event: id, text: `Ich habe einen ${best.def.name} gegründet.` });
}

// Zeilen fürs Inspektor-Fenster und den Bericht
export function describeBeruf(state, n) {
  const b = n.beruf;
  if (!b) return [isKind(n) ? 'Noch kein Beruf.' : 'Ohne Beruf.'];
  const z = b.zufrieden < 38 ? 'unzufrieden' : b.zufrieden < 60 ? 'geht so' : 'zufrieden';
  const out = [b.art ? `${titelOf(b)}${b.arbeitgeber ? ` (${b.arbeitgeber})` : ' (eigenes Geschäft)'}, seit Tag ${Math.floor(b.seit / DAY) + 1}, ${z}` : 'ohne Stelle, sucht Arbeit'];
  if (b.art && !b.eigenes && b.stufe < 3) out.push(`Aufstieg: ${Math.min(100, Math.round((b.stunden / NEED_STUNDEN[b.stufe]) * 100))} % der nötigen Arbeitszeit`);
  if (b.eigenes) out.push(`Kunden in 7 Tagen: ${(b.kunden ?? []).filter((t) => state.t - t < 7 * DAY).length}, Umsatz insgesamt ${Math.round(b.umsatz ?? 0)} €`);
  return out;
}
