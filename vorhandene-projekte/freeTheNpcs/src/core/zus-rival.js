// Freundschaftliche Rivalitäten (14a), aufbauend auf den Wettbewerben (wettbewerb.js: knapp Verlierer bekommen n.fein.rival; diese werden hier übernommen, nicht doppelt gebaut).
// Eine Rivalität entsteht, wenn zwei Erwachsene im selben Hobby ähnlich viel können (Abstand höchstens 10, beide ab 25) und beide ehrgeizig sind. Solange die Zuneigung
// nicht sinkt, bleibt sie freundschaftlich: Ansporn (beide üben etwas mehr), Sticheleien am gemeinsamen Ort, Respekt nach einem guten Wettkampf. Sinkt die Zuneigung
// unter null, wird daraus Missgunst (Sticheln kränkt, Siege werden nicht gegönnt). Sehr gute Zuneigung versöhnt wieder; verschiedenes Können beendet sie.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { ehrgeiz } from './macht.js';
import { activity } from './hobbies.js';
import { dist } from './world.js';
import { zusZustand, zusStat, zufall01, clamp, aff, tagVon, npcByName, sortiert, da, MAX_RIVALEN, DAY } from './zus-basis.js';
import { erwachsen } from './leben.js';

export const RIVAL_P = 0.08, MIN_KOENNEN = 25, MAX_ABSTAND = 10, ENDE_ABSTAND = 25, EHRGEIZ_AB = 0.45, STICHEL_PAUSE = 2 * DAY, STICHEL_P = 0.05, ANSPORN = 0.3;
const skill = (n, art) => n.hobbies?.[art]?.skill ?? 0;
export const rivalOf = (state, name) => (state.zus?.rivalen ?? []).find((r) => r.a === name || r.b === name) ?? null;
export const rivaleVon = (state, name) => { const r = rivalOf(state, name); return r ? (r.a === name ? r.b : r.a) : null; };
const label = (art) => activity(art)?.label ?? art;

export function rivalDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state);
  for (const r of [...Z.rivalen]) pflegen(state, Z, r);
  uebernehmen(state, Z);
  if (Z.rivalen.length >= MAX_RIVALEN) return;
  const arten = new Set(); for (const n of state.npcs) for (const art of Object.keys(n.hobbies ?? {})) if (activity(art)) arten.add(art);
  for (const art of [...arten].sort()) {
    const an = sortiert(state).filter((n) => erwachsen(n) && !n.reise && skill(n, art) >= MIN_KOENNEN && ehrgeiz(state, n) >= EHRGEIZ_AB && !rivalOf(state, n.name));
    for (let i = 0; i < an.length; i++) for (let j = i + 1; j < an.length; j++) {
      const a = an[i], b = an[j];
      if (Math.abs(skill(a, art) - skill(b, art)) > MAX_ABSTAND || aff(a, b) < -10 || aff(b, a) < -10 || zufall01('zus-riv', art, a.name, b.name, tag) >= RIVAL_P) continue;
      const first = ehrgeiz(state, a) >= ehrgeiz(state, b) ? a : b, other = first === a ? b : a;
      const ev = emit(state, { type: 'rivalitaet', actor: first.name, about: other.name, cause: first.lastActionEvent ?? null, reason: `kann ${label(art)} fast so gut wie ${other.name} (Können ${Math.round(skill(first, art))} gegen ${Math.round(skill(other, art))}), ist ehrgeizig und will sich messen, mag ${other.name} aber (Zuneigung ${Math.round(aff(first, other))})`, text: `${first.name} und ${other.name} messen sich freundschaftlich im ${label(art)}` });
      Z.rivalen.push({ id: ++Z.seq, a: first.name, b: other.name, art, seit: Math.round(state.t), ton: 'freundlich', ev, ev2: ev, last: null, resp: 40, wbSeen: 0 });
      stir(first, 'stolz', 4, { about: other.name, why: 'misst sich mit jemandem, der gleich gut ist', t: state.t }); stir(other, 'stolz', 4, { about: first.name, why: 'misst sich mit jemandem, der gleich gut ist', t: state.t });
      zusStat(state, 'rivalBeginn'); return;
    }
  }
}
// Rivalen aus Wettbewerben (n.fein.rival) übernehmen, ohne noch ein Ereignis zu erzeugen
function uebernehmen(state, Z) {
  for (const x of sortiert(state)) {
    const f = x.fein?.rival; if (!f || Z.rivalen.length >= MAX_RIVALEN || rivalOf(state, x.name) || rivalOf(state, f.name) || !npcByName(state, f.name)) continue;
    let ev = null; for (let i = state.events.length - 1; i >= 0 && ev == null; i--) { const e = state.events[i]; if (e.type === 'rivalitaet' && e.actor === x.name && e.about === f.name) ev = e.id; }
    Z.rivalen.push({ id: ++Z.seq, a: x.name, b: f.name, art: f.art, seit: Math.round(f.t ?? state.t), ton: Math.min(aff(x, npcByName(state, f.name)), aff(npcByName(state, f.name), x)) < 0 ? 'missgunst' : 'freundlich', ev, ev2: ev, last: null, resp: 30, wbSeen: 0, ausWb: true });
    zusStat(state, 'rivalUebernommen');
  }
}
function pflegen(state, Z, r) {
  const A = npcByName(state, r.a), B = npcByName(state, r.b);
  if (!A || !B || Math.abs(skill(A, r.art) - skill(B, r.art)) > ENDE_ABSTAND || skill(A, r.art) < 20 || skill(B, r.art) < 20) {
    if (A || B) { const w = A ?? B; r.ev2 = emit(state, { type: 'rivalitaet-ende', actor: w.name, about: (A ? B : A)?.name ?? null, cause: r.ev2 ?? r.ev, reason: `${A && B ? `ist im ${label(r.art)} nicht mehr gleich auf mit ${w === A ? B.name : A.name}` : 'hat keinen Rivalen mehr im Dorf'}, die Rivalität ist vorbei`, text: `Die Rivalität im ${label(r.art)} ist zu Ende` }); }
    Z.rivalen.splice(Z.rivalen.indexOf(r), 1); zusStat(state, 'rivalEnde'); return;
  }
  const m = Math.min(aff(A, B), aff(B, A));
  if (r.ton === 'freundlich') {
    if (m < 0) { // die Zuneigung sinkt: aus dem Ansporn wird Missgunst
      const grollt = aff(A, B) <= aff(B, A) ? A : B, o = grollt === A ? B : A;
      r.ev2 = emit(state, { type: 'rivalitaet-missgunst', actor: grollt.name, about: o.name, cause: r.ev2 ?? r.ev, reason: `mag ${o.name} nicht mehr (Zuneigung ${Math.round(aff(grollt, o))}) und gönnt den Erfolg im ${label(r.art)} nicht mehr`, text: `Die Rivalität von ${A.name} und ${B.name} im ${label(r.art)} wird zur Missgunst` });
      stir(grollt, 'eifersucht', 8, { about: o.name, why: `${o.name} ist im ${label(r.art)} so gut wie ich`, t: state.t });
      r.ton = 'missgunst'; zusStat(state, 'rivalMissgunst'); return;
    }
    for (const x of [A, B]) { const h = x.hobbies?.[r.art]; if (h && state.t - (h.last ?? -Infinity) < 14 * DAY) h.skill = clamp(h.skill + ANSPORN * (1 - h.skill / 100), 0, 100); } // Ansporn: der andere übt, also übe ich auch
    zusStat(state, 'rivalAnsporn');
  } else if (m >= 25) {
    r.ev2 = emit(state, { type: 'rivalitaet-versoehnt', actor: A.name, about: B.name, cause: r.ev2 ?? r.ev, reason: `mag ${B.name} wieder (Zuneigung ${Math.round(aff(A, B))}) und gönnt dem anderen den Erfolg im ${label(r.art)}`, text: `${A.name} und ${B.name} sind im ${label(r.art)} wieder freundschaftliche Rivalen` });
    r.ton = 'freundlich'; r.resp = Math.max(r.resp, 50); zusStat(state, 'rivalVersoehnt');
  }
  const w = state.fein?.wb;
  if (w?.status === 'fertig' && r.wbSeen !== w.id) { r.wbSeen = w.id; respekt(state, r, A, B, w); }
}
// Nach einem Wettbewerb, bei dem beide mitgemacht haben: Respekt (freundlich) oder Neid (Missgunst)
function respekt(state, r, A, B, w) {
  const pa = w.punkte?.find((p) => p[0] === A.name)?.[1], pb = w.punkte?.find((p) => p[0] === B.name)?.[1];
  if (pa == null || pb == null || pa === pb) return;
  const [sieg, verl] = pa > pb ? [A, B] : [B, A], ps = Math.max(pa, pb), pv = Math.min(pa, pb);
  const freundlich = r.ton === 'freundlich';
  r.ev2 = emit(state, { type: freundlich ? 'rivalitaet-respekt' : 'rivalitaet-neid', actor: verl.name, about: sieg.name, cause: w.ev2 ?? r.ev2 ?? r.ev, reason: freundlich ? `hat beim Wettbewerb ${pv} Punkte geholt gegen ${ps} von ${sieg.name} und erkennt an, dass es ein guter Wettkampf war` : `hat beim Wettbewerb ${pv} Punkte geholt gegen ${ps} von ${sieg.name} und gönnt dem anderen den Sieg nicht`, text: freundlich ? `${verl.name} zollt ${sieg.name} nach dem Wettkampf Respekt` : `${verl.name} gönnt ${sieg.name} den Sieg nicht` });
  if (freundlich) { adjust(verl.rel, sieg.name, { affection: 2, trust: 0.5 }, state.t); adjust(sieg.rel, verl.name, { affection: 1.2, familiarity: 1 }, state.t); r.resp = clamp(r.resp + 10, 0, 100); stir(sieg, 'freude', 6, { about: verl.name, why: `${verl.name} hat mir nach dem Wettkampf Respekt gezollt`, t: state.t }); }
  else { adjust(verl.rel, sieg.name, { affection: -1.5 }, state.t); stir(verl, 'eifersucht', 10, { about: sieg.name, why: `${sieg.name} hat gewonnen`, t: state.t }); }
  addEpisode(verl.mem, { t: state.t, who: [sieg.name], kind: 'rivalitaet', feeling: freundlich ? 8 : -12, importance: 4, event: r.ev2, text: freundlich ? `Nach dem Wettkampf habe ich ${sieg.name} Respekt gezollt.` : `Ich gönne ${sieg.name} den Sieg nicht.` });
  zusStat(state, freundlich ? 'rivalRespekt' : 'rivalNeid');
}

// Alle 30 Spielminuten: wo beide sind, wird gestichelt
export function rivalTakt(state) {
  const Z = state.zus, halb = Math.floor(state.t / 30);
  for (const r of Z.rivalen) {
    const A = npcByName(state, r.a), B = npcByName(state, r.b);
    if (!A || !B || !da(A) || !da(B) || !A.arrived || !B.arrived || A.action !== B.action || A.action === 'sleep' || dist(A, B) > 130 || state.t - (r.last ?? -Infinity) < STICHEL_PAUSE || zufall01('zus-stich', r.id, halb) >= STICHEL_P) continue;
    const [x, y] = zufall01('zus-sw', r.id, halb) < 0.5 ? [A, B] : [B, A], fr = r.ton === 'freundlich';
    r.last = Math.round(state.t);
    r.ev2 = emit(state, { type: 'rivalitaet-stichelei', actor: x.name, about: y.name, cause: r.ev2 ?? r.ev, reason: fr ? `misst sich mit ${y.name} im ${label(r.art)}, mag ${y.name} und neckt freundschaftlich` : `gönnt ${y.name} den Erfolg im ${label(r.art)} nicht (Zuneigung ${Math.round(aff(x, y))}) und stichelt`, text: fr ? `${x.name} neckt ${y.name} wegen des ${label(r.art)}` : `${x.name} stichelt gegen ${y.name} wegen des ${label(r.art)}` });
    if (fr) { adjust(x.rel, y.name, { affection: 0.2, familiarity: 0.5 }, state.t); adjust(y.rel, x.name, { affection: 0.2, familiarity: 0.5 }, state.t); r.resp = clamp(r.resp + 1, 0, 100); }
    else { adjust(y.rel, x.name, { affection: -0.8 }, state.t); stir(y, 'aerger', 5, { about: x.name, why: `${x.name} stichelt gegen mich`, t: state.t }); stir(x, 'eifersucht', 3, { about: y.name, why: `${y.name} ist im ${label(r.art)} gut`, t: state.t }); }
    zusStat(state, fr ? 'stichelFreundlich' : 'stichelMissgunst');
  }
}
export const describeRival = (state, n) => { const r = rivalOf(state, n.name); return r ? [`Rivalität: ${rivaleVon(state, n.name)} im ${label(r.art)} (${r.ton === 'freundlich' ? 'freundschaftlich, Respekt' : 'Missgunst'} ${Math.round(r.resp)})`] : []; };

