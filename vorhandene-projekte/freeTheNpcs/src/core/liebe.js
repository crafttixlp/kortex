// Zuneigung wird Liebe: eine vierte Beziehungsfacette `love` (0..100) auf dem Beziehungsrecord, einseitig wie die anderen.
// Sie wächst nur zwischen Erwachsenen, die nicht verwandt sind, und nur bei hoher Zuneigung, Vertrauen und Vertrautheit.
// Rein; Zufall nur über withX. Importiert bewusst weder sim.js noch plans.js (plans.js zieht dieses Modul herein).
import { peekRelation, getRelation, compatibility } from './relations.js';
import { erwachsen, verwandt, DAY, lebenStat, nameOf } from './leben.js';

export const LIEBE = { AFF: 50, TRUST: 45, FAM: 60, ASK: 60, WISH: 25, GUT_MIN: 2, FADE_DAYS: 3 };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const loveOf = (n, o) => peekRelation(n.rel, nameOf(o)).love ?? 0;
export function canLove(state, a, b) { return a !== b && erwachsen(a) && erwachsen(b) && !verwandt(state, a, b); }
// Voraussetzung für Wachstum: hohe Zuneigung, Vertrauen und Vertrautheit (aus Sicht von a)
export function loveEligible(state, a, b) {
  const r = peekRelation(a.rel, b.name);
  return canLove(state, a, b) && r.affection >= LIEBE.AFF && r.trust >= LIEBE.TRUST && r.familiarity >= LIEBE.FAM;
}
const setLove = (a, b, v) => { getRelation(a.rel, b.name).love = clamp(v, 0, 100); };

// Eine gute gemeinsame Erfahrung (Treffen, Geschenk, Anvertrauen): Liebe wächst langsam und passt zum Charakter; je mehr schon da ist, desto zäher.
export function loveGrow(state, a, b, amount) {
  if (!loveEligible(state, a, b)) return 0;
  const l = a.liebe, before = loveOf(a, b), fit = 0.5 + compatibility(a, b);
  l.gut[b.name] = Math.min(20, (l.gut[b.name] ?? 0) + 1);
  const gain = amount * fit * (1 - before / 130);
  setLove(a, b, before + gain);
  return gain;
}
// Verrat, aufgeflogene Lüge, versetzt werden: die Liebe sinkt
export function loveHit(state, a, b, amount) {
  const before = loveOf(a, b);
  if (before <= 0) return 0;
  setLove(a, b, before - amount);
  return before - loveOf(a, b);
}

// Nach einem Plan: gemeinsame Erfahrungen nähren die Liebe, Enttäuschungen kosten sie (aufgerufen aus planning.js)
export function liebeEffects(state, p, ev, owner, other) {
  if (ev === 'treffen') { const k = p.zuZweit ? 5 : 3; loveGrow(state, owner, other, k); loveGrow(state, other, owner, k); }
  if (ev === 'geschenk') { loveGrow(state, other, owner, 3); loveGrow(state, owner, other, 1.5); }
}
export function liebeNoShow(state, gone, waiter) { loveHit(state, waiter, gone, 10); }
export function liebeAbsage(state, owner, other) { loveHit(state, owner, other, 1.5); }

// Im Gespräch anvertrauen (Gefühle, Klagen) oder sticheln: wer sich öffnet, rückt näher
export function liebeAfterTalk(state, rec, a, b) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const heard = rec.turns.some((t) => t.speaker === y.name && (t.topic?.kind === 'gefuehl' || t.intent === 'klagen' || t.intent === 'kompliment'));
    if (heard) loveGrow(state, x, y, 1.2);
    if (rec.turns.some((t) => t.speaker === y.name && t.intent === 'spott')) loveHit(state, x, y, 3);
  }
}

// Wunsch zu werben: ein Treffen zu zweit (Park). { strength, reason, plan } oder null. Der andere antwortet nach eigenen Zahlen wie immer.
export function liebeWish(state, n, o, days = 0) {
  if (!canLove(state, n, o)) return null;
  const love = loveOf(n, o);
  if (love < LIEBE.WISH) return null;
  const lonely = (200 - n.needs.social - n.needs.fun) / 200;
  const partner = (state.paare ?? []).some((p) => (p.a === n.name && p.b === o.name) || (p.b === n.name && p.a === o.name));
  return {
    strength: 0.4 + 0.45 * clamp(love / 100, 0, 1) + 0.2 * lonely + 0.12 * Math.min(1, days / 5),
    reason: partner ? `ist mit ${o.name} zusammen und will Zeit zu zweit` : `hat ${o.name} sehr gern und will Zeit zu zweit`,
    plan: { zuZweit: true, place: 'relax' },
  };
}
// Geschenke aus Zuneigung: wer verliebt ist, schenkt eher
export function liebeGeschenk(state, n, o, w) {
  if (!w || !canLove(state, n, o) || loveOf(n, o) < 40) return w;
  return { ...w, strength: w.strength + 0.15, reason: `hat ${o.name} sehr gern und möchte eine Freude machen` };
}

// Einmal pro Nacht: ohne Kontakt kühlt Liebe ab, gute Zeit nährt sie, Enttäuschungen im Vertrauen kosten sie
export function liebeDaily(state) {
  for (const a of state.npcs) {
    for (const f of ['prev', 'gut', 'fast', 'frage']) for (const k of Object.keys(a.liebe[f] ?? {})) if (k !== 'Du' && !state.npcs.some((o) => o.name === k)) delete a.liebe[f][k]; // Tabellen zu Gegangenen aufräumen
    const prev = (a.liebe.prev ??= {});
    for (const b of state.npcs) {
      if (a === b) continue;
      const r = peekRelation(a.rel, b.name), love = r.love ?? 0, was = prev[b.name];
      prev[b.name] = { trust: r.trust, affection: r.affection };
      if (was && was.trust - r.trust >= 15 && love > 0) loveHit(state, a, b, (was.trust - r.trust) * 0.6); // Verrat oder Lüge
      if (love <= 0 && !loveEligible(state, a, b)) continue;
      const partner = (state.paare ?? []).some((p) => (p.a === a.name && p.b === b.name) || (p.b === a.name && p.a === b.name));
      const contact = state.t - (r.lastContact ?? -Infinity) < 1.5 * DAY, fast = (a.liebe.fast[b.name] ?? 0) > state.t;
      if (!canLove(state, a, b)) { loveHit(state, a, b, love); continue; } // Verwandte: keine Liebe
      if (contact && loveEligible(state, a, b) && (a.liebe.gut[b.name] ?? 0) >= LIEBE.GUT_MIN) loveGrow(state, a, b, 0.6);
      else if (state.t - (r.lastContact ?? -Infinity) > LIEBE.FADE_DAYS * DAY) loveHit(state, a, b, (partner ? 0.15 : 0.6) * (fast ? 3 : 1));
      else if (fast) loveHit(state, a, b, 0.8);
      if (r.affection < 20 && love > 0) loveHit(state, a, b, partner ? 0.5 : 1.5); // wer sich entfremdet, liebt weniger
    }
  }
  // einseitige Liebe: einmal je Richtung gezählt
  for (const a of state.npcs) for (const b of state.npcs) {
    if (a === b || loveOf(a, b) < 50 || loveOf(b, a) >= 30 || a.liebe.einseitig?.[b.name]) continue;
    (a.liebe.einseitig ??= {})[b.name] = state.t; lebenStat(state, 'einseitig');
  }
}
export const loveWord = (state, n, o) => {
  const l = loveOf(n, o);
  if ((state.paare ?? []).some((p) => [p.a, p.b].includes(n.name) && [p.a, p.b].includes(o.name))) return 'Paar';
  return l >= 50 ? 'verliebt' : l >= 25 ? 'angetan' : null;
};
