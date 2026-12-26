// Lebensläufe, Grundlagen: Alter, Lebensabschnitte, Verwandtschaft, Heime und Wirkung des Alters auf Zahlen.
// Rein; Zufall nur über den zweiten Strom (withX). Importiert bewusst keines der Lebenslauf-Module (die ziehen dieses herein).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { withX, npcNamed } from './util.js';
import { HOMES } from './world.js';
import { peekRelation } from './relations.js';

export const DAY = 1440, JAHR_TAGE = 24, MAX_VILLAGERS = 12, MAX_BIRTH = 10, MIN_VILLAGERS = 4;
export const KIND_BIS = 14, JUGEND_BIS = 18, ALT_AB = 68, TOD_AB = 70;
export const PHASE_LABEL = { kind: 'Kind', jugend: 'Jugend', erwachsen: 'erwachsen', alt: 'im Alter' };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const phaseOf = (age) => (age < KIND_BIS ? 'kind' : age < JUGEND_BIS ? 'jugend' : age >= ALT_AB ? 'alt' : 'erwachsen');
export const phase = (n) => phaseOf(n.age ?? 30);
export const isKind = (n) => (n.age ?? 30) < KIND_BIS;
export const isJugend = (n) => phase(n) === 'jugend';
export const erwachsen = (n) => (n.age ?? 30) >= JUGEND_BIS; // darf wählen, lieben, Ämter und Geld verwalten
export const nameOf = (x) => (typeof x === 'string' ? x : x.name);
export const jahrTage = (state) => state.jahrTage ?? JAHR_TAGE;
export const lebenStat = (state, key, n = 1) => { const st = (state.lebenStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const dayOfState = (state) => Math.floor(state.t / DAY);

// ---------- Zustand ----------
export function initLebenVillager(n) {
  n.eltern ??= []; n.kinder ??= []; n.will ??= null; n.geburtstagFeier ??= null;
  n.liebe ??= { gut: {}, fast: {}, zeit: {}, frage: {} };
  n.liebe.gut ??= {}; n.liebe.fast ??= {}; n.liebe.zeit ??= {}; n.liebe.frage ??= {};
}
export function initLeben(state) {
  state.jahrTage ??= JAHR_TAGE; state.lebenStats ??= {}; state.paare ??= []; state.verstorbene ??= [];
  state.nextNpcId ??= Math.max(-1, ...state.npcs.map((n) => n.id ?? 0)) + 1;
  state.leben ??= { lastDeath: null, lastZuzug: null, zuzug: null, trauerfeiern: [] };
  state.npcs.forEach(initLebenVillager);
  assignAges(state);
}
// Startalter 22 bis 60; zwei Ältere (62 bis 67) sorgen dafür, dass im Lauf eines Dorflebens auch das Alter vorkommt. Als Letztes gezogen.
export function assignAges(state) {
  const todo = state.npcs.filter((n) => n.age == null);
  if (!todo.length) return;
  withX(state, () => {
    const J = jahrTage(state), fresh = todo.length === state.npcs.length && state.npcs.length >= 4;
    for (const n of todo) { n.age = Math.floor(rnd(state, 22, 61)); n.geburtstag = Math.floor(rnd(state, 0, J)); }
    if (fresh) {
      const a = Math.floor(rnd(state, 0, todo.length)); let b = Math.floor(rnd(state, 0, todo.length - 1)); if (b >= a) b++;
      for (const i of [a, b]) todo[i].age = Math.floor(rnd(state, 62, 68));
    }
  });
}

// ---------- Verwandtschaft ----------
export function verwandt(state, x, y) {
  const a = npcNamed(state, nameOf(x)), b = npcNamed(state, nameOf(y));
  if (!a || !b || a === b) return false;
  return (a.eltern ?? []).includes(b.name) || (b.eltern ?? []).includes(a.name) || (a.eltern ?? []).some((p) => (b.eltern ?? []).includes(p));
}
export const geschwister = (state, n) => state.npcs.filter((o) => o !== n && (o.eltern ?? []).some((p) => (n.eltern ?? []).includes(p)));
export const kinderVon = (state, n) => (n.kinder ?? []).map((k) => npcNamed(state, k)).filter(Boolean);
export const elternVon = (state, n) => (n.eltern ?? []).map((k) => npcNamed(state, k)).filter(Boolean);
// Nähe zu x für Trauer und Erbe: Verwandte zählen, Partner am meisten (siehe paar.js für die Paare)
export function kinship(state, n, x) {
  if (!verwandt(state, n, x)) return 0;
  return (n.eltern ?? []).includes(x.name) || (x.eltern ?? []).includes(n.name) ? 1 : 0.6;
}

// ---------- Heime ----------
export const residents = (state, home) => state.npcs.filter((n) => n.home === home);
export const freeHomes = (state) => HOMES.map((_, i) => i).filter((i) => !residents(state, i).length && state.leben?.zuzug?.home !== i && state.du?.home !== i); // dein Haus (du.js) ist belegt
export function homeName(state, home) { const r = residents(state, home); return r.length ? r[0].name : null; }

// ---------- Was wer planen darf ----------
// Kinder spielen nur mit Kindern oder Freunden der Eltern; Jugendliche haben kein Amt, keine Abstimmung, keine Geldgeschäfte.
const CIVIC = ['leihe', 'kandidatur', 'abstimmung', 'schlichtung', 'verkauf', 'tausch', 'fest', 'andacht', 'trauerfeier'];
export function planAllowed(state, n, o, kind) {
  if (isKind(n) || isKind(o)) {
    if (kind !== 'treffen' || !isKind(n)) return false;
    return isKind(o) || elternVon(state, n).some((p) => peekRelation(p.rel, o.name).affection >= 40);
  }
  if ((isJugend(n) || isJugend(o)) && CIVIC.includes(kind)) return false;
  return true;
}

// ---------- Wirkung des Alters auf Zahlen (alles kleine Verschiebungen) ----------
export const energyDecay = (n) => { const p = phase(n); return p === 'kind' ? 1.1 : 1; }; // Kinder werden schneller müde
export const workFactor = (n) => { const p = phase(n); return p === 'kind' ? 0 : p === 'jugend' ? 0.7 : p === 'alt' ? 0.8 : 1; }; // Nutzenwert fürs Arbeiten
export const wageFactor = (n) => (isJugend(n) ? 0.5 : 1); // kleine Jobs: halber Lohn
export const lernFaktor = (n) => { const p = phase(n); return p === 'kind' || p === 'jugend' ? 1.4 : p === 'alt' ? 0.85 : 1; }; // Jugend lernt Hobbys schneller
export const lehreFaktor = (n) => (phase(n) === 'alt' ? 1.3 : 1); // Ältere geben gern weiter
export const starrsinn = (n) => (phase(n) === 'alt' ? 0.15 : 0); // schwerer zu überzeugen
export const vergessenFaktor = (n) => 1 - clamp(((n.age ?? 30) - 30) / 80, 0, 0.5); // Lehren verblassen mit dem Alter langsamer

// ---------- Älterwerden: Natur, einmal pro Dorfjahr ----------
export function altern(state) {
  const J = jahrTage(state), day = dayOfState(state), out = [];
  for (const n of state.npcs) {
    if (day <= 0 || day % J !== (n.geburtstag ?? 0)) continue;
    const before = phase(n);
    n.age++;
    out.push({ n, before, after: phase(n) });
    const wants = (n.attitudes?.geselligkeit ?? 0) >= 30 && (n.mood ?? 0) >= -10 && erwachsen(n) && n.money >= 25; // wer gern feiert, lädt dazu ein (fest.js)
    if (wants) {
      n.geburtstagFeier = state.t;
      emit(state, { type: 'geburtstag', actor: n.name, reason: 'feiert gern und will zum Geburtstag Gäste um sich haben', text: `${n.name} wird ${n.age} Jahre alt` });
    }
  }
  return out;
}

// ---------- Kinder: Geld, Vorbild, Trotz ----------
// Wer die Mahlzeiten eines Kindes zahlt: der Elternteil mit dem meisten Geld, sonst der Erwachsene, den das Kind am liebsten hat
export function payerOf(state, n) {
  if (!isKind(n)) return n;
  const ps = elternVon(state, n);
  const pool = ps.length ? ps : state.npcs.filter((o) => erwachsen(o)).sort((x, y) => peekRelation(n.rel, y.name).affection - peekRelation(n.rel, x.name).affection).slice(0, 1);
  return [...pool].sort((a, b) => b.money - a.money)[0] ?? n;
}
export const moneyFor = (state, n) => payerOf(state, n).money;
// Kinder und Jugendliche reizt das Hobby der Eltern etwas mehr
export const hobbyVorbild = (state, n, id) => ((isKind(n) || isJugend(n)) && elternVon(state, n).some((p) => p.hobby === id) ? 0.1 : 0);
// Jugendliche stellen sich gegen den Rat der Eltern: Trotz statt Überzeugtwerden (nur wenn der Sprecher ein Elternteil ist)
export const rebelliert = (listener, speaker) => isJugend(listener) && (listener.eltern ?? []).includes(speaker.name);
