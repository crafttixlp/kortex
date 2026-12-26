// Gesundheit: Wert, Krankheit, Erschöpfung, Ansteckung und Pflege durch Freunde und Familie.
// Rein; Zufall nur über den zweiten Strom (withX). Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd, pick } from './rng.js';
import { withX, npcNamed } from './util.js';
import { HOMES, hourOf, dist } from './world.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { teach } from './lessons.js';
import { lessonWeight } from './learning.js';
import { DAY, isKind, erwachsen, verwandt } from './leben.js';
import { flow } from './economy.js';
import { eingelebt, streu } from './beruf-katalog.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const KRANKHEITEN = [{ art: 'Erkältung', schwere: 1, tage: 2.5 }, { art: 'Grippe', schwere: 2, tage: 4 }, { art: 'Fieber', schwere: 3, tage: 6 }];
export const ERSCHOEPFT_AB = 45, MUEDE_AB = 35, PFLEGE_AFFECTION = 30, PFLEGE_MIN = 40, ILL_BASE = 0.017, CONTACT_P = 0.04;
export const gstat = (state, key, n = 1) => { const st = (state.gesundStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };

// ---------- Zustand ----------
export function initGesundheitVillager(state, n) {
  n.gesund ??= { wert: Math.round(68 + 24 * streu(n.name, "gesund")), krank: null, erschoepft: 0 };
  n.pflegeBei ??= null; n.pflegeAt ??= {}; n.pflegeMin ??= 0;
}
export const initGesundheit = (state) => { state.gesundStats ??= {}; withX(state, () => state.npcs.forEach((n) => initGesundheitVillager(state, n))); };

export const istKrank = (n) => !!n.gesund?.krank;
export const kranke = (state) => state.npcs.filter(istKrank);
const maxKrank = (state) => Math.max(1, Math.floor(state.npcs.length / 3)); // höchstens ein Drittel zugleich: der Rest ist gerade widerstandsfähig
// Wie sehr Krankheit und schwache Gesundheit die Leistung bei der Arbeit senken
export const leistung = (n) => (n.gesund?.krank ? 0.5 : (n.gesund?.erschoepft ?? 0) >= ERSCHOEPFT_AB ? 0.8 : 1);
// Faktor auf die Sterbewahrscheinlichkeit im Alter (abschied.js): nur mild
export const gesundFaktor = (n) => clamp(1 + (n.gesund?.krank ? 0.15 * n.gesund.krank.schwere : 0) + (60 - (n.gesund?.wert ?? 60)) / 200, 0.85, 1.5);

// ---------- Erkranken und Gesunden ----------
function erkranken(state, n, { why, cause = null, von = null, ueber = false, art = null }) {
  const g = n.gesund, k = art ?? pick(state, KRANKHEITEN.slice(0, g.wert < 50 || g.erschoepft > 60 ? 3 : 2));
  g.krank = { seit: state.t, art: k.art, schwere: k.schwere, rest: k.tage + rnd(state, -0.5, 1.5), pflege: 0, pfleger: null, event: null };
  g.krank.event = emit(state, { type: 'krank', actor: n.name, about: von, cause, reason: why, text: `${n.name} ist krank: ${k.art}` });
  gstat(state, 'krank'); if (von) gstat(state, 'ansteckung');
  stir(n, 'angst', 8, { why: `ist krank (${k.art})`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: von ? [von] : [], kind: 'krank', feeling: -25, importance: 5, event: g.krank.event, text: `Ich war krank: ${k.art}.` });
  if (ueber) {
    gstat(state, 'ueberarbeitet');
    teach(state, n, { kind: 'ueberarbeitung', key: 'arbeit', good: true }, 'ist durch Überarbeitung krank geworden', g.krank.event);
  }
  return g.krank.event;
}
function genesen(state, n) {
  const g = n.gesund, k = g.krank, p = k.pfleger ? npcNamed(state, k.pfleger) : null;
  const helper = k.pflege > 0 ? ` dank der Pflege durch ${k.lastPfleger ?? 'andere'}` : '';
  const id = emit(state, { type: 'gesund', actor: n.name, cause: k.event, reason: `hat die Krankheit (${k.art}) nach ${Math.max(1, Math.round((state.t - k.seit) / DAY))} Tagen überstanden${helper}`, text: `${n.name} ist wieder gesund` });
  g.krank = null; g.wert = clamp(g.wert + 6, 0, 100); gstat(state, 'gesund');
  if (p) endePflege(p);
  stir(n, 'freude', 15, { why: 'ist wieder gesund', t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'gesund', feeling: 30, importance: 4, event: id, text: 'Ich bin wieder gesund.' });
  return id;
}

// ---------- Stündlich: Erschöpfung, Ansteckung, Pflegewunsch ----------
export const stepGesundheit = (state) => {
  const hr = Math.floor(state.t / 60);
  if (state.gesundStunde === hr) return;
  state.gesundStunde = hr;
  withX(state, () => stunde(state));
};
function stunde(state) {
  const h = hourOf(state.t), cap = eingelebt(state) ? maxKrank(state) : 0; // vor dem Einleben wird niemand krank
  let sick = kranke(state).length;
  for (const n of state.npcs) {
    const g = n.gesund; if (!g) continue;
    const asleep = n.action === 'sleep' && n.arrived, working = n.action === 'work' && n.arrived && !isKind(n);
    if (cap) g.erschoepft = clamp(g.erschoepft + (asleep ? -3 : working ? 5 : -0.6) + (n.needs.energy < 20 ? 1.5 : 0) - (g.krank && !asleep ? 1 : 0), 0, 100);
    if (g.erschoepft >= ERSCHOEPFT_AB && !g.warn && eingelebt(state)) {
      g.warn = true; gstat(state, 'erschoepft');
      g.erschoepftEvent = emit(state, { type: 'erschoepft', actor: n.name, cause: n.lastActionEvent, reason: `hat zu lange gearbeitet und zu wenig geruht (Erschöpfung ${Math.round(g.erschoepft)})`, text: `${n.name} ist völlig erschöpft` });
      stir(n, 'trauer', 10, { why: 'ist völlig erschöpft', t: state.t });
    } else if (g.erschoepft < 50) g.warn = false;
    if (g.erschoepft >= ERSCHOEPFT_AB && !g.krank && sick < cap && rnd(state, 0, 1) < 0.12) { erkranken(state, n, { why: `ist völlig erschöpft und hat sich übernommen (Erschöpfung ${Math.round(g.erschoepft)})`, cause: g.erschoepftEvent ?? null, ueber: true, art: KRANKHEITEN[1] }); sick++; }
  }
  for (const s of state.npcs.filter(istKrank)) { // Ansteckung: im Gespräch oder beim Pflegen
    for (const o of state.npcs) {
      if (o === s || o.gesund?.krank || isKind(o) || sick >= cap) continue;
      const talk = state.t - (o.lastTalk?.[s.name] ?? -Infinity) < 60 && dist(o, s) < 90, nursing = o.pflegeBei === s.name && o.action === 'pflege' && o.arrived;
      if (!talk && !nursing) continue;
      const weak = 1 + clamp((60 - o.gesund.wert) / 100, 0, 0.5) + o.gesund.erschoepft / 200;
      if (rnd(state, 0, 1) < CONTACT_P * weak * (nursing ? 0.6 : 1)) { erkranken(state, o, { why: `hat sich bei ${s.name} angesteckt`, cause: s.gesund.krank.event, von: s.name }); sick++; }
    }
  }
  if (h >= 8 && h < 19) for (const s of state.npcs.filter(istKrank)) pflegeWunsch(state, s);
  for (const n of state.npcs) if (n.pflegeBei && (!gueltig(state, n) || h < 8 || h >= 21)) abbrechen(state, n);
}

// ---------- Pflege: Freunde und Familie besuchen Kranke ----------
const gueltig = (state, n) => { const p = npcNamed(state, n.pflegeBei); return !!p?.gesund?.krank && !n.gesund?.krank; };
export function endePflege(n) {
  n.pflegeBei = null; n.pflegeMin = 0;
  if (n.action === 'pflege') { n.action = 'wander'; n.target = null; n.arrived = false; n.lock = 0; }
}
function abbrechen(state, n) { const p = npcNamed(state, n.pflegeBei); if (p?.gesund?.krank?.pfleger === n.name) p.gesund.krank.pfleger = null; endePflege(n); }
// Wer als Pfleger in Frage kommt und wie gern
export function pflegeLust(state, n, p) {
  if (n === p || isKind(n) || !erwachsen(n) || n.gesund?.krank || n.pflegeBei || n.needs.energy < 40 || n.needs.hunger < 45) return null;
  if (state.t - (n.pflegeAt?.[p.name] ?? -Infinity) < 20 * 60) return null;
  const r = peekRelation(n.rel, p.name), fam = verwandt(state, n, p);
  if (r.affection < (fam ? PFLEGE_AFFECTION - 12 : PFLEGE_AFFECTION)) return null;
  return r.affection + (fam ? 25 : 0) + 0.3 * r.trust + (n.w?.social ?? 1) * 5;
}
function pflegeWunsch(state, p) {
  const k = p.gesund.krank;
  if (k.pfleger || rnd(state, 0, 1) > 0.3) return;
  let best = null;
  for (const n of state.npcs) { const v = pflegeLust(state, n, p); if (v != null && (!best || v > best.v)) best = { n, v }; }
  if (!best) return;
  const n = best.n; n.pflegeBei = p.name; n.pflegeHome = p.home; n.pflegeMin = 0; k.pfleger = n.name;
}
// Jede Spielminute, solange der Pfleger beim Kranken ist (kein Zufall)
export function pflegeStep(state, n, dm) {
  const p = npcNamed(state, n.pflegeBei);
  if (!p || !gueltig(state, n)) return abbrechen(state, n);
  n.pflegeMin = (n.pflegeMin || 0) + dm;
  if (n.pflegeMin < PFLEGE_MIN) return;
  const k = p.gesund.krank, fam = verwandt(state, n, p), aff = peekRelation(n.rel, p.name).affection;
  const id = emit(state, { type: 'pflege', actor: n.name, about: p.name, cause: k.event, reason: fam ? `gehört zur Familie von ${p.name} und kümmert sich um die kranke Person` : `mag ${p.name} (Zuneigung ${Math.round(aff)}) und will der kranken Person beistehen`, text: `${n.name} pflegt ${p.name}` });
  k.rest = Math.max(0.5, k.rest - 1); k.pflege++; k.lastPfleger = n.name; k.pfleger = null; p.gesund.wert = clamp(p.gesund.wert + 2, 0, 100);
  n.pflegeAt[p.name] = state.t; gstat(state, 'pflege');
  adjust(p.rel, n.name, { affection: 6, trust: 3, familiarity: 2 }, state.t); adjust(n.rel, p.name, { affection: 2, trust: 1, familiarity: 2 }, state.t);
  stir(p, 'dankbarkeit', 35, { about: n.name, why: `wurde von ${n.name} gepflegt`, t: state.t }); stir(n, 'freude', 10, { about: p.name, why: `hat ${p.name} geholfen`, t: state.t }); feel(n, 6, `hat ${p.name} gepflegt`, state.t); feel(p, 5, `wurde von ${n.name} gepflegt`, state.t);
  addEpisode(p.mem, { t: state.t, who: [n.name], kind: 'pflege', feeling: 45, dim: 'grosszuegig', event: id, text: `${n.name} hat sich um mich gekümmert, als ich krank war.` }); // davon wird im Dorf erzählt: so wächst der Ruf
  addEpisode(n.mem, { t: state.t, who: [p.name], kind: 'pflege', feeling: 20, importance: 5, event: id, text: `Ich habe ${p.name} in der Krankheit gepflegt.` });
  endePflege(n);
}
// Nutzenwert fürs Pflegen und Verschiebungen durch Krankheit und Erschöpfung (verändert s direkt, siehe actions.js)
export function gesundheitBias(state, n, s) {
  const g = n.gesund; if (!g || !eingelebt(state)) return;
  if (g.krank) {
    for (const k of ['work', 'social', 'relax', 'hobby']) if (s[k] > 0) s[k] *= k === 'work' ? 0.45 : 0.6; // wer krank ist, bleibt eher zu Hause
    s.sleep = (s.sleep ?? 0) + (0.25 + 0.1 * g.krank.schwere) * clamp(n.needs.hunger / 40, 0, 1); // wer Hunger hat, isst trotzdem
  } else if (g.erschoepft >= MUEDE_AB) { s.sleep = (s.sleep ?? 0) + 0.15; if (s.work > 0) s.work *= 0.8; }
  const l = lessonWeight(n, 'ueberarbeitung', 'arbeit');
  if (l && s.work > 0) s.work = Math.max(0, s.work - 0.2 * l); // wer sich einmal übernommen hat, geht es ruhiger an
  if (n.pflegeBei && gueltig(state, n) && n.needs.hunger > 35 && n.needs.energy > 25) s.pflege = 1.15; // erst essen und ausruhen, dann pflegen
}
export const gesundheitSicht = (n) => (n.gesund?.krank ? `krank: ${n.gesund.krank.art}` : n.gesund?.erschoepft >= MUEDE_AB ? 'erschöpft' : (n.gesund?.wert ?? 80) < 50 ? 'angeschlagen' : 'gesund');
export const pflegeHome = (n) => HOMES[n.pflegeHome ?? n.home]; // der Ort der Handlung "pflegen": das Haus des Kranken

// ---------- Jede Nacht: Gesundheit, Krankheit, Genesung ----------
export const gesundheitDaily = (state) => withX(state, () => {
  const cap = eingelebt(state) ? maxKrank(state) : 0;
  let sick = kranke(state).length;
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) {
    const g = n.gesund; if (!g) continue;
    if (g.krank) {
      const k = g.krank; k.rest -= 1; if (n.money < 3) flow(state, n, 4); // kleines Krankengeld der Gemeinde, damit niemand krank mittellos bleibt
      g.wert = clamp(g.wert - 1.2 * k.schwere, 5, 100);
      if (k.rest <= 0) { genesen(state, n); sick--; }
      continue;
    }
    const target = 86 - Math.max(0, (n.age ?? 30) - 55) * 0.8 - g.erschoepft * 0.15 - (n.needs.hunger < 25 ? 8 : 0);
    g.wert = clamp(g.wert + clamp((target - g.wert) * 0.1, -3, 3), 5, 100);
    const risk = ILL_BASE * clamp(1 + (70 - g.wert) / 50, 0.4, 3) * (1 + g.erschoepft / 100 + Math.max(0, (n.age ?? 30) - 55) / 40);
    if (!isKind(n) && sick < cap && rnd(state, 0, 1) < risk) { erkranken(state, n, { why: g.wert < 60 ? `ist geschwächt (Gesundheit ${Math.round(g.wert)}) und hat sich etwas eingefangen` : 'hat sich etwas eingefangen' }); sick++; }
  }
  for (const n of state.npcs) if (n.pflegeBei && !gueltig(state, n)) abbrechen(state, n);
});

// Zeilen fürs Inspektor-Fenster und den Bericht
export function describeGesundheit(state, n) {
  const g = n.gesund; if (!g) return ['Keine Angaben.'];
  const out = [`Gesundheit ${Math.round(g.wert)}, Erschöpfung ${Math.round(g.erschoepft)} (${gesundheitSicht(n)})`];
  if (g.krank) out.push(`${g.krank.art} seit Tag ${Math.floor(g.krank.seit / DAY) + 1}${g.krank.pflege ? `, ${g.krank.pflege}x gepflegt` : ''}`);
  if (n.pflegeBei) out.push(`Will ${n.pflegeBei} pflegen.`);
  return out;
}
