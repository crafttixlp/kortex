// Tiefe des Erlebens (Etappe 16): gemeinsame Kleinigkeiten. Das Paket vertieft, wie Bewohner Rhythmus, Gedanken, Tabus, Einsamkeit, Kunst und Abschied im Dorf
// verarbeiten: als nachvollziehbare Mechanismen aus Ursachen. Es behauptet kein Erleben und kein Bewusstsein; Bewohner dürfen Fragen stellen und über sich nachdenken.
// Schalter state.settings.tiefe: 'an' (Standard, auch wenn der Schlüssel fehlt) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück, legt nichts an und zieht
// keinen Zufall; der Standard wird nie in die Einstellungen geschrieben. Beginn erst nach Tag 76 (TIEF_START).
// Zufall nie aus dem Haupt-Strom: fester Hash mit der Startzahl (h) oder er() (eigener Strom state.tief.rng).
import { fnv, zufall01, clamp, R2 } from './welt-basis.js';
import { STELL } from './tief-stell.js';
import { findEvent } from './events.js';

export { zufall01, clamp, R2, STELL };
export const DAY = 1440;
export const TIEF_START = STELL.start * DAY + 7 * 60; // nach genau 76 Tagen Laufzeit ist noch nichts passiert
export const TIEF_SALZ = fnv('tief-basis');
export const DU = 'Du';

export const tiefAn = (state) => state.settings?.tiefe !== 'aus';
export const tiefAktiv = (state) => tiefAn(state) && state.t > TIEF_START;
// Einstellung anlegen (ohne Zufall, schreibt bewusst nichts): ganz am Ende von createState und im Ladeschritt „< 35“
export function initTiefe(state) { state.settings ??= {}; }
const neu = (state) => ({ rng: ((state.seed ?? 1) ^ TIEF_SALZ) >>> 0, st: {}, bekannt: state.npcs.map((n) => n.name), nacht: [], anpass: [], haltungen: [], schulen: [], tabu: [], schmerz: {}, ein: [], hilfe: [], deutung: [], kunstT: state.t, wendungen: {}, wandel: [], nachfrage: [] });
export function tiefZustand(state) { // der Zustand des Pakets (entsteht beim ersten Gebrauch nach Tag 76)
  if (!tiefAktiv(state)) return null;
  return (state.tief ??= neu(state));
}
export function er(state) { // eigener Zufallsstrom (0..1)
  const F = state.tief; F.rng = (F.rng + 0x6d2b79f5) >>> 0;
  let t = F.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const h = (state, ...teile) => zufall01('tief', state.seed ?? 1, ...teile); // fester Hash mit der Startzahl: in jedem Dorf anders, nie aus dem Haupt-Strom
export function tiefStat(state, key, n = 1) { const st = (state.tief.st ??= {}); st[key] = (st[key] || 0) + n; return st[key]; }
export const tagVon = (state) => Math.floor(state.t / DAY);
export const npcByName = (state, name) => state.npcs.find((n) => n.name === name) ?? null;
export const sortiert = (state) => [...state.npcs].sort((a, b) => a.id - b.id);
export const tn = (n) => (n.tief ??= {});
export const decke = (liste, max) => { while (liste.length > max) liste.shift(); return liste; };
export const PRONOMEN = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|seine|seinen|seinem|seiner|sein)\b/i;
// Ereignis vor dem Kürzen des Protokolls (events.js, höchstens 2000) bewahren; nur für seltene Ereignisse, deren Schutz beim Verdrängen aus der Liste wieder fällt
export function bewahre(state, id, an = true) { const ev = findEvent(state, id); if (ev) { if (an) ev.keep = true; else delete ev.keep; } }
// Eintrag mit Ereignis (e.ev) in eine gedeckelte Liste legen: das Ereignis wird bewahrt, solange der Eintrag in der Liste steht; fällt er heraus, fällt auch der Schutz
export function merke(state, liste, e, max = STELL.verlauf) {
  liste.push(e); if (e.ev != null) bewahre(state, e.ev);
  while (liste.length > max) { const o = liste.shift(); if (o.ev != null) bewahre(state, o.ev, false); }
  return e;
}
export const lebendig =(n) => !n.tot && !n.dead && !n.reise;
