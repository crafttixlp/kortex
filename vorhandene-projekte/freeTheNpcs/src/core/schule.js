// Schule: Ein Bewohner mit viel Können oder Lebenserfahrung bietet von sich aus Unterricht an. Schüler sind die Kinder und Jugendlichen
// (sonst, was der Zustand hergibt: die Unerfahrensten, die selbst lernen wollen). Unterricht gibt ein Stück Können im Hobby des Lehrers
// und ein Stück Dorfwissen (W.kennt). W.schule: { lehrer, schueler: [Namen], seit, ev, tage, n } oder null.
import { emit } from './events.js';
import { adjust } from './relations.js';
import { feel } from './influence.js';
import { lernFaktor, phase, lehreFaktor } from './leben.js';
import { wissenZustand, wstat, zufall01, clamp, lebt, erwachsen, npcOf, liste, DAY } from './wissen-basis.js';
import { dorfFakten, faktText, lerneDorf, hobbyLabel, kennt } from './buch.js';

const MAX_SCHUELER = 4;
const besterSkill = (n) => Object.entries(n.hobbies ?? {}).filter(([, r]) => r.tries > 0).map(([id, r]) => ({ id, skill: r.skill })).sort((a, b) => b.skill - a.skill || (a.id < b.id ? -1 : 1))[0] ?? null;
const gesund = (n) => !n.gesund?.krank;
const lehrbar = (state, W, n) => lebt(n) && erwachsen(n) && !n.reise && gesund(n) && ((besterSkill(n)?.skill ?? 0) >= 45 || phase(n) === 'alt' || W.buecher.some((b) => b.urheber === n.name));

// Wer lernen darf: erst die Jüngeren, sonst die Unerfahrensten, die selbst Lust haben
function schuelerFuer(state, W, l) {
  const jung = state.npcs.filter((o) => o !== l && lebt(o) && !erwachsen(o) && (o.age ?? 30) >= 6).sort((a, b) => a.age - b.age || a.id - b.id);
  if (jung.length) return jung.slice(0, MAX_SCHUELER);
  return state.npcs.filter((o) => o !== l && lebt(o) && erwachsen(o) && (o.curious || (o.attitudes?.fremde ?? 0) >= 30) && (besterSkill(o)?.skill ?? 0) < 30).sort((a, b) => (besterSkill(a)?.skill ?? 0) - (besterSkill(b)?.skill ?? 0) || a.id - b.id).slice(0, 2);
}
export function schuleTag(state, W, T) {
  const S = W.schule;
  if (S) return unterricht(state, W, S, T);
  let best = null;
  for (const n of state.npcs) {
    if (!lehrbar(state, W, n) || (n.w?.social ?? 1) < 0.7 && !n.curious) continue;
    const a = 0.2 + ((besterSkill(n)?.skill ?? 0) - 45) / 55 * 0.4 + (phase(n) === 'alt' ? 0.15 : 0) + (n.curious ? 0.1 : 0) + 0.1 * ((n.w?.social ?? 1) - 1);
    if (zufall01('schule', n.name, T) < a * 0.08 && (!best || a > best.a)) best = { n, a };
  }
  if (!best) return;
  const l = best.n, sch = schuelerFuer(state, W, l); if (!sch.length) return;
  const kinder = sch.every((o) => !erwachsen(o)), b = besterSkill(l);
  const ev = emit(state, { type: 'schule-eroeffnet', actor: l.name, about: sch[0].name, cause: l.lastActionEvent ?? null, reason: kinder ? `will, dass ${liste(sch.map((o) => o.name))} früh etwas lernen, und gibt weiter, was bekannt ist` : `will ${liste(sch.map((o) => o.name))}, die noch wenig können, etwas beibringen${b ? ` (${hobbyLabel(b.id)})` : ''}`, text: `${l.name} bietet Unterricht an: ${liste(sch.map((o) => o.name))} gehen in die Schule` });
  W.schule = { lehrer: l.name, schueler: sch.map((o) => o.name), seit: Math.round(state.t), ev, tage: 0, n: 0 };
  wstat(state, 'schulen');
}
function beenden(state, W, S, grund) {
  const l = npcOf(state, S.lehrer), a = l ?? npcOf(state, S.schueler.find((x) => npcOf(state, x)) ?? '');
  if (a) emit(state, { type: 'schule-ende', actor: a.name, cause: S.ev, reason: grund, text: `Die Schule von ${S.lehrer} endet` });
  W.schule = null;
}
function unterricht(state, W, S, T) {
  const l = npcOf(state, S.lehrer); S.schueler = S.schueler.filter((x) => npcOf(state, x));
  if (!l || !S.schueler.length) return beenden(state, W, S, !l ? `${S.lehrer} ist nicht mehr da` : 'die Schüler sind nicht mehr da');
  const b = besterSkill(l);
  if (S.tage >= 30 && S.schueler.every((x) => (besterSkill(npcOf(state, x))?.skill ?? 0) >= (b?.skill ?? 0) - 10 && erwachsen(npcOf(state, x)))) return beenden(state, W, S, 'die Schüler können nun fast so viel wie der Lehrer');
  S.tage++;
  if (l.reise || !gesund(l) || zufall01('unterricht', l.name, T) >= 0.35) return;
  const da = S.schueler.map((x) => npcOf(state, x)).filter((o) => o && !o.reise && gesund(o)); if (!da.length) return;
  const fakten = dorfFakten(state), thema = [];
  for (const o of da) {
    if (b && b.skill >= 45) {
      const r = (o.hobbies[b.id] ??= { tries: 0, liking: 0, skill: 0, xp: 0, last: null, first: null });
      r.skill = clamp(r.skill + Math.max(0, Math.min(3 * lernFaktor(o) * lehreFaktor(l) * (1 - r.skill / 100), b.skill - 5 - r.skill)), 0, 100);
    }
    const f = fakten.find((x) => !kennt(W, o.name).includes(x.key));
    if (f && lerneDorf(W, o.name, f.key) && !thema.includes(faktText(f))) thema.push(faktText(f));
    adjust(o.rel, l.name, { trust: 1, familiarity: 1.5, affection: 0.5 }, state.t); adjust(l.rel, o.name, { affection: 0.5, familiarity: 1 }, state.t); feel(o, 1, `war in der Schule von ${l.name}`, state.t);
  }
  S.n++; wstat(state, 'unterricht');
  emit(state, { type: 'unterricht', actor: l.name, about: da[0].name, cause: S.ev, reason: `will ${b && b.skill >= 45 ? `${hobbyLabel(b.id)} und ` : ''}Dorfwissen an ${liste(da.map((o) => o.name))} weitergeben`, text: `${l.name} unterrichtet ${liste(da.map((o) => o.name))}${thema.length ? `: ${thema[0]}` : b && b.skill >= 45 ? `: ${hobbyLabel(b.id)}` : ''}` });
}
