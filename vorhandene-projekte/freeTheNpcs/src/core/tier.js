// Tiere: Hund oder Katze mit einfachen Bedürfnissen (Hunger, Beachtung) und Zuneigung. Ein Bewohner nimmt ein Tier auf, weil er es will
// (einsam oder tierlieb), füttert es, geht mit ihm im Park spazieren (dort trifft man andere) und gibt es nicht auf, wenn der Halter stirbt.
// Rein; Zufall nur über den zweiten Strom (withX). Importiert bewusst nicht sim.js.
import { emit } from './events.js';
import { rnd, pick } from './rng.js';
import { withX, npcNamed } from './util.js';
import { HOMES, hourOf, dayOf, dist, PLACES } from './world.js';
import { adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { flow } from './economy.js';
import { DAY, isKind, erwachsen } from './leben.js';
import { eingelebt, streu } from './beruf-katalog.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const TIERE = {
  Hund: { namen: ['Bello', 'Struppi', 'Rex', 'Fiete', 'Luna', 'Waldi', 'Aska', 'Bruno'], artikel: 'einen Hund', hunger: 2.5, beachtung: 3 },
  Katze: { namen: ['Mimi', 'Minka', 'Fussel', 'Tigger', 'Schnurri', 'Mohrle', 'Pünktchen', 'Kater Karl'], artikel: 'eine Katze', hunger: 2, beachtung: 1.2 },
};
export const MAX_TIERE = 3, TIER_PAUSE = 12 * DAY, WUNSCH_MIN = 0.45, WUNSCH_P = 0.08, FUTTER_KOSTEN = 0.5, UEBERNAHME_MIN = 30;
export const tstat = (state, key, n = 1) => { const st = (state.tierStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };
export const tierVon = (state, n) => (state.tiere ?? []).find((t) => t.halter === n.name) ?? null;

// ---------- Zustand ----------
export function initTierVillager(state, n) { n.tierliebe ??= Math.round((0.1 + 0.9 * streu(n.name, "tier")) * 100) / 100; }
export function initTier(state) { state.tiere ??= []; state.tierStats ??= {}; state.tierSeq ??= 0; withX(state, () => state.npcs.forEach((n) => initTierVillager(state, n))); }

// ---------- Aufnahme: aus Einsamkeit oder Tierliebe ----------
export function tierWunsch(state, n) {
  if (!erwachsen(n) || isKind(n) || tierVon(state, n) || n.money < 30 || (n.needs.social < 0 && n.needs.fun < 0)) return null;
  const einsam = clamp((55 - n.needs.social) / 55, 0, 1) * 0.5 + (n.feelings?.einsamkeit ?? 0) / 200, liebe = n.tierliebe ?? 0.3;
  const v = 0.55 * liebe + 0.7 * einsam;
  if (v < WUNSCH_MIN) return null;
  return { v, reason: einsam >= 0.3 && einsam * 0.7 >= liebe * 0.4 ? `fühlt sich oft allein (Kontakte ${Math.round(n.needs.social)}) und will Gesellschaft im Haus` : 'liebt Tiere und will ein Tier bei sich haben' };
}
function aufnehmen(state, n, w) {
  const strolch = state.tiere.find((t) => !t.halter);
  let t = strolch;
  if (!t) {
    const art = (n.w?.relax ?? 1) + (n.w?.social ?? 1) >= 2.2 || rnd(state, 0, 1) < 0.4 ? 'Hund' : 'Katze', used = new Set(state.tiere.map((x) => x.name)), frei = TIERE[art].namen.filter((x) => !used.has(x));
    t = { id: ++state.tierSeq, art, name: frei.length ? pick(state, frei) : `${art} ${state.tierSeq}`, halter: null, hunger: 70, beachtung: 60, zuneigung: {}, pos: { x: Math.round(n.x), y: Math.round(n.y) }, seit: state.t };
    state.tiere.push(t);
  }
  t.halter = n.name; t.zuneigung[n.name] = Math.max(t.zuneigung[n.name] ?? 0, 40); t.seit = state.t;
  const id = emit(state, { type: 'tier-aufnahme', actor: n.name, cause: n.lastActionEvent, reason: w.reason, text: `${n.name} nimmt ${strolch ? 'das Streunertier' : TIERE[t.art].artikel} auf: ${t.name}` });
  t.aufnahmeEvent = id; state.leben ??= {}; state.leben.lastTier = state.t; tstat(state, 'aufnahme');
  stir(n, 'freude', 25, { why: `hat ${t.name} aufgenommen`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [], kind: 'tier', feeling: 40, importance: 6, event: id, text: `Ich habe ${t.name} aufgenommen.` });
  return id;
}

// ---------- Stündlich: Bedürfnisse, Füttern, Spaziergang, Kontakte ----------
export const stepTier = (state) => {
  for (const t of state.tiere ?? []) { // jede Spielminute leicht nachgeführt: das Tier bleibt beim Halter
    const h = t.halter && npcNamed(state, t.halter);
    if (h) { const a = (state.t / 40 + t.id) % (2 * Math.PI); t.pos = { x: Math.round(h.x + 13 * Math.cos(a)), y: Math.round(h.y + 9 * Math.sin(a)) }; }
  }
  const hr = Math.floor(state.t / 60);
  if (state.tierStunde === hr) return;
  state.tierStunde = hr;
  withX(state, () => { for (const t of state.tiere ?? []) stunde(state, t); });
};
function stunde(state, t) {
  const n = t.halter && npcNamed(state, t.halter);
  if (!n) return;
  const d = TIERE[t.art];
  t.hunger = clamp(t.hunger - d.hunger, 0, 100); t.beachtung = clamp(t.beachtung - d.beachtung, 0, 100);
  const daheim = dist(n, HOMES[n.home].door) < 60 && n.arrived;
  if (daheim && t.hunger < 75 && n.money >= FUTTER_KOSTEN) { // füttern, kostet etwas Futter
    flow(state, n, -FUTTER_KOSTEN); t.hunger = 100; t.zuneigung[n.name] = clamp((t.zuneigung[n.name] ?? 0) + 2, 0, 100);
    tstat(state, 'gefuettert');
  }
  const imPark = n.arrived && (n.action === 'relax' || n.action === 'hobby') && n.x >= PLACES.park.x && n.x <= PLACES.park.x + PLACES.park.w && n.y >= PLACES.park.y && n.y <= PLACES.park.y + PLACES.park.h;
  if (imPark) spaziergang(state, t, n);
  else if (t.hunger < 20) { // vernachlässigt
    t.zuneigung[n.name] = clamp((t.zuneigung[n.name] ?? 0) - 1.5, 0, 100); tstat(state, 'vernachlaessigt');
    if (state.t - (t.hungerAt ?? -Infinity) > 2 * DAY) { t.hungerAt = state.t; emit(state, { type: 'tier-vernachlaessigt', actor: n.name, reason: `hat ${t.name} nicht rechtzeitig füttern können (Sattheit ${Math.round(t.hunger)})`, text: `${t.name} hungert bei ${n.name}` }); }
  }
}
function spaziergang(state, t, n) {
  t.beachtung = clamp(t.beachtung + 28, 0, 100); t.zuneigung[n.name] = clamp((t.zuneigung[n.name] ?? 0) + 1.5, 0, 100);
  tstat(state, 'gassi');
  const day = Math.floor(state.t / DAY);
  if (t.gassiTag == null || day - t.gassiTag >= 6) { t.gassiTag = day; // das Protokoll ist begrenzt: nur der erste Spaziergang einer Woche wird gemeldet
    emit(state, { type: 'tier-gassi', actor: n.name, cause: t.aufnahmeEvent ?? null, reason: `geht mit ${t.name} im Park spazieren, weil ${t.name} Auslauf braucht`, text: `${n.name} geht mit ${t.name} im Park spazieren` }); }
  for (const o of state.npcs) { // wer im Park in der Nähe ist, spricht den Halter auf das Tier an
    if (o === n || isKind(o) || !o.arrived || dist(o, n) > 70) continue;
    t.zuneigung[o.name] = clamp((t.zuneigung[o.name] ?? 0) + 1, 0, 100);
    adjust(o.rel, n.name, { familiarity: 1.5, affection: 0.6 }, state.t); adjust(n.rel, o.name, { familiarity: 1.5, affection: 0.6 }, state.t);
    tstat(state, 'begegnungen');
  }
}

// Verschiebung der Nutzenwerte: wer ein Tier hat, will tagsüber mit ihm in den Park (siehe actions.js)
export function tierBias(state, n, s) {
  const t = tierVon(state, n);
  if (!t) return;
  const h = hourOf(state.t), arbeit = dayOf(state.t) < 5 && h >= 8 && h < 16; // werktags geht man vor und nach der Arbeit, nicht währenddessen
  if (s.relax !== undefined && h >= 7 && h < 20 && !arbeit && t.beachtung < 60) s.relax += 0.5 * (0.12 + 0.12 * (1 - t.beachtung / 100)) * (t.art === 'Hund' ? 1.3 : 0.7);
}

// ---------- Jede Nacht: Aufnahme, Zuneigung, Übernahme ----------
export const tierDaily = (state) => withX(state, () => {
  for (const t of state.tiere) {
    const h = t.halter && npcNamed(state, t.halter);
    if (h) t.zuneigung[h.name] = clamp((t.zuneigung[h.name] ?? 0) + (t.hunger >= 40 && t.beachtung >= 30 ? 0.5 : -2), 0, 100);
    else if (t.halter) uebernahme(state, t);
    for (const k of Object.keys(t.zuneigung ?? {})) if (k !== 'Du' && !npcNamed(state, k)) delete t.zuneigung[k]; // Tote und Weggezogene vergessen
  }
  if (!eingelebt(state) || state.tiere.filter((t) => t.halter).length >= MAX_TIERE || state.t - (state.leben?.lastTier ?? -Infinity) < TIER_PAUSE) return;
  let best = null;
  for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) { const w = tierWunsch(state, n); if (w && (!best || w.v > best.w.v)) best = { n, w }; }
  if (best && rnd(state, 0, 1) < WUNSCH_P * (0.5 + best.w.v)) aufnehmen(state, best.n, best.w);
});
// Der Halter ist gestorben: wer das Tier mochte, nimmt es zu sich
function uebernahme(state, t) {
  const alt = t.halter, rec = (state.verstorbene ?? []).find((v) => v.name === alt);
  let best = null;
  for (const o of state.npcs) {
    if (!erwachsen(o) || tierVon(state, o)) continue;
    const v = (t.zuneigung[o.name] ?? 0) + 0.3 * Math.max(0, rec?.rels?.[o.name]?.affection ?? 0);
    if (v >= UEBERNAHME_MIN && (!best || v > best.v)) best = { o, v };
  }
  if (!best) { t.halter = null; return; } // niemand will es: das Tier streunt, bis jemand es aufnimmt
  const o = best.o; t.halter = o.name; t.zuneigung[o.name] = Math.max(t.zuneigung[o.name] ?? 0, 40);
  const id = emit(state, { type: 'tier-uebernahme', actor: o.name, about: alt, cause: rec?.eventId ?? null, reason: `mochte ${t.name} schon und will nicht, dass ${t.name} nach dem Tod von ${alt} allein bleibt`, text: `${o.name} übernimmt ${t.name} von ${alt}` });
  tstat(state, 'uebernahme'); stir(o, 'trauer', 5, { about: alt, why: `denkt bei ${t.name} an ${alt}`, t: state.t });
  addEpisode(o.mem, { t: state.t, who: [alt], kind: 'tier', feeling: 20, importance: 6, event: id, text: `Ich habe ${t.name} von ${alt} übernommen.` });
}

export function describeTier(state, n) {
  const t = tierVon(state, n);
  if (!t) return [n.tierliebe >= 0.7 ? 'Kein Tier, mag aber Tiere.' : 'Kein Tier.'];
  const hung = t.hunger < 25 ? 'hungrig' : t.hunger < 60 ? 'etwas hungrig' : 'satt', z = Math.round(t.zuneigung[n.name] ?? 0);
  return [`${t.art} ${t.name}: ${hung}, Zuneigung ${z}${t.beachtung < 30 ? ', will Auslauf' : ''}`];
}
