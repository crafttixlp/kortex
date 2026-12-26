// Vorhaben über mehrere Tage (nur mit Eigensinn, g.es === 1; ohne den Schalter entsteht kein Feld und nichts ändert sich).
// Bisher denkt das Gehirn nur einen Schritt voraus. Hier nimmt sich ein Bewohner im Schlaf aus eigener Erfahrung etwas für die
// nächsten Tage vor: Geld sparen (wenn es knapp war), mit einer vertrauten Person Freundschaft schließen (wenn die Begegnungen
// guttaten), eine eigene Tätigkeit meistern (wenn sie besonders guttut, g.eh), öfter unter Leute oder mehr Ruhe (aus eigenen Regeln
// und Begriffen). Jedes Vorhaben hat eine Messgröße mit Start- und Zielwert, eine Frist (5 bis 15 Tage) und passende Handlungen,
// die bei der Wahl einen kleinen, gedeckelten Zuschlag bekommen (lernen.js, im Nullsummen-Umordnen, in Not gedämpft).
// Jede Nacht wird der Fortschritt gemessen: erreicht → Ereignis, Stolz und Erinnerung (wirkt über das Wohlbefinden aufs Lernen);
// Frist verpasst → noch einmal ansetzen (wenn schon halb geschafft) oder aufgeben. Wer an einer Art wiederholt scheitert, wählt sie
// seltener. Kein Zufall: die Wahl ist deterministisch aus dem Erlebten.
// g.vh = { l: [Vorhaben, höchstens 2], f: { Art: Fehlschläge 0..5 }, ok, aus, k: knappe Nächte 0..10, a: [Anteil Plaudern, Anteil Ausruhen] in % (null, bis gemessen), t }
// Vorhaben = { k: Art, p: Person oder Tätigkeit, s: Start, z: Ziel, w: jetzt, t: Beginn, b: Frist, r: 0/1 neu angesetzt, c: [Treffer, Handlungen], ev }
import { emit } from '../events.js';
import { addEpisode } from '../memory.js';
import { stir } from '../inner.js';
import { peekRelation, stageOf } from '../relations.js';
import { activity } from '../hobbies.js';
import { AKT, M } from './erleben.js';
import { wertung, zahl, profil } from './begriffe.js';

const DAY = 1440, MAX = 2, PAUSE = 2 * DAY, MIN_N = 50, FEHL_MAX = 5;
export const VH_W = 0.04, VH_CAP = 0.06, VH_TAT = 0.05; // Zuschlag je passender Handlung, Deckel je Handlung, Zuschlag für die eigene Tätigkeit (eigentat.js)
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const SOC = AKT.indexOf('social'), REL = AKT.indexOf('relax');
// Profil eines Begriffs (Reihenfolge PROFIL in erleben.js): 11 allein, 12 unter Leuten, 13..15 die drei Vertrauten
const P_ALLEIN = 11, P_LEUTE = 12, P_PERSON = 13;

const tatName = (id) => activity(id)?.label ?? id;
const tatSkill = (n, id) => n.hobbies?.[id]?.skill ?? n.erfinden?.kann?.[id]?.skill ?? null;
export const ART = {
  geld: { akt: ['work'], name: () => 'Geld sparen', vor: (v) => `Geld zu sparen (von ${v.s} € auf ${v.z} €)`, mass: (n) => Math.round(n.money ?? 0) },
  freund: { akt: ['social'], name: (v) => `mit ${v.p} befreundet werden`, vor: (v) => `mit ${v.p} Freundschaft zu schließen`, mass: (n, v) => Math.round(peekRelation(n.rel, v.p).affection) },
  tat: { akt: ['hobby'], name: (v) => `${tatName(v.p)} meistern`, vor: (v) => `bei ${tatName(v.p)} besser zu werden (Können ${v.s} → ${v.z})`, mass: (n, v) => Math.round(tatSkill(n, v.p) ?? 0) },
  leute: { akt: ['social'], name: () => 'mehr unter Leute', vor: (v) => `öfter unter Leute zu gehen (${v.s} % → ${v.z} % der Zeit beim Plaudern)`, mass: (n, v) => anteil(v) },
  ruhe: { akt: ['relax'], name: () => 'mehr Ruhe', vor: (v) => `sich mehr Ruhe zu gönnen (${v.s} % → ${v.z} % der Zeit beim Ausruhen)`, mass: (n, v) => anteil(v) },
};
const anteil = (v) => (v.c?.[1] ? Math.round((100 * v.c[0]) / v.c[1]) : v.s);
export const vorhabenName = (v) => ART[v.k].name(v);

// Bei der Wahl (lernen.js, verschiebung): Zuschlag für Handlungen, die zu einem laufenden Vorhaben passen (höchstens VH_CAP)
export function vorhabenBias(g, k, x) {
  let v = 0;
  for (const h of g.vh.l) {
    if (!ART[h.k].akt.includes(k)) continue;
    v += VH_W;
    if (h.k === 'freund') { const s = g.slots.indexOf(h.p); if (s >= 0 && x[M.person + s] >= 0.5) v += VH_W; } // die Person ist gerade in der Nähe
  }
  return clamp(v, 0, VH_CAP);
}
// Für eigentat.js: die eigene Tätigkeit, die man meistern will, zieht etwas mehr
export const vorhabenTat = (g, id) => (g?.es && g.vh?.l.some((h) => h.k === 'tat' && h.p === id) ? VH_TAT : 0);

// Gute Erlebnisse mit einer Person in der letzten Woche (aus den eigenen Erinnerungen)
const guteMit = (state, n, p) => { let c = 0; for (const e of n.mem?.episodes ?? []) if (e.feeling > 0 && state.t - e.t < 7 * DAY && e.who?.includes(p) && e.who.length <= 2) c++; return c; };
// Begriffe mit klarer Wertung für eine Handlung (eigene Erfahrung): Begriff unter Leuten, in dem Plaudern guttat, und Ähnliches
function begriffSagt(g, i, pos, minProfil) {
  for (const c of g.beg) {
    if (c.n < 10 || profil(c)[pos] < minProfil) continue;
    if (zahl(c)[i] >= 4 && wertung(c)[i] >= 0.04) return true;
  }
  return false;
}
const regelSagt = (g, i) => g.regeln.some((r) => r.a === i && r.s > 0 && !r.von);

// Kandidaten aus dem eigenen Erleben, je mit Gewicht (höher ist dringlicher) und Grund
function kandidaten(state, n, g) {
  const V = g.vh, o = [];
  if (V.k >= 3 && (n.money ?? 0) < 80) o.push({ k: 'geld', w: 0.5 + V.k / 20, grund: `war in den letzten Nächten knapp bei Kasse (jetzt ${Math.round(n.money ?? 0)} €)` });
  for (const p of g.slots) {
    if (!p) continue;
    const r = peekRelation(n.rel, p), st = stageOf(r); if (st === 'freund' || st === 'enger-freund' || st === 'feindschaft' || st === 'abneigung' || r.affection >= 90) continue;
    const gut = guteMit(state, n, p), beg = g.beg.some((c) => c.n >= 10 && profil(c)[P_PERSON + g.slots.indexOf(p)] >= 0.5 && wertung(c)[SOC] >= 0.03);
    if (gut >= 4 || beg) o.push({ k: 'freund', p, w: 0.4 + 0.04 * Math.min(5, gut) + (beg ? 0.05 : 0), grund: `die Begegnungen mit ${p} haben gutgetan (${gut} gute Erlebnisse in einer Woche)` });
  }
  for (const id of Object.keys(g.eh ?? {})) {
    const e = g.eh[id], sk = tatSkill(n, id); if (e.n < 3 || e.v < 8 || sk == null || sk >= 85 || !activity(id, state)) continue;
    o.push({ k: 'tat', p: id, w: 0.4 + e.v / 100, grund: `hat erlebt, dass ${tatName(id)} besonders guttut` });
  }
  const leute = regelSagt(g, SOC) || begriffSagt(g, SOC, P_LEUTE, 0.4), allein = g.beg.some((c) => c.n >= 10 && profil(c)[P_ALLEIN] >= 0.6 && c.v <= -0.03);
  if ((leute || allein) && V.a && V.a[0] < 30) o.push({ k: 'leute', w: 0.45, grund: leute ? 'hat für sich gemerkt, dass Plaudern unter Leuten guttut' : 'hat für sich gemerkt, dass es allein oft nicht gut geht' });
  if ((regelSagt(g, REL) || begriffSagt(g, REL, P_ALLEIN, 0.5)) && V.a && V.a[1] < 30) o.push({ k: 'ruhe', w: 0.45, grund: 'hat für sich gemerkt, dass Ruhe guttut' });
  for (const c of o) c.w -= 0.12 * (V.f[c.k] ?? 0); // wer daran schon öfter gescheitert ist, nimmt es sich seltener vor
  return o.filter((c) => c.w >= 0.4 && !V.l.some((h) => h.k === c.k));
}
// Messgröße, Ziel und Frist je Art
function ansetzen(state, n, g, c) {
  const V = g.vh, v = { k: c.k, p: c.p ?? null, s: 0, z: 0, w: 0, t: state.t, b: 0, r: 0 };
  let tage;
  if (c.k === 'geld') { v.s = ART.geld.mass(n); const gap = clamp(100 - v.s, 30, 60); v.z = v.s + gap; tage = clamp(Math.round(gap / 5), 5, 15); }
  else if (c.k === 'freund') { v.s = ART.freund.mass(n, v); v.z = Math.min(100, v.s + 10); tage = 12; }
  else if (c.k === 'tat') { v.s = ART.tat.mass(n, v); v.z = Math.min(95, v.s + Math.round(8 + 0.2 * (100 - v.s))); tage = 10; } // wer noch wenig kann, lernt schneller: das Ziel ist dann weiter
  else { v.s = V.a[c.k === 'leute' ? 0 : 1]; v.z = v.s + 5; v.c = [0, 0]; tage = c.k === 'leute' ? 7 : 6; }
  v.w = v.s; v.b = state.t + tage * DAY;
  v.ev = emit(state, { type: 'eigenes-vorhaben', actor: n.name, cause: n.lastActionEvent ?? null, reason: c.grund, text: `${n.name} nimmt sich vor, in den nächsten ${tage} Tagen ${ART[c.k].vor(v)}.` });
  addEpisode(n.mem, { t: state.t, kind: 'vorhaben', feeling: 5, importance: 3, who: c.k === 'freund' ? [c.p] : [], text: `Ich habe mir vorgenommen: ${vorhabenName(v)}.`, event: v.ev });
  V.l.push(v); V.t = state.t;
}

// Nachts (schlaf.js, vor dem Selbstbild, solange g.tagA noch den Tag zählt): messen, urteilen, vielleicht Neues vornehmen
export function vorhabenNacht(state, n, g) {
  if (!g.es) return;
  const V = (g.vh ??= { l: [], f: {}, ok: 0, aus: 0, k: 0, a: null, t: -1e9 });
  // Erfahrung des Tages: knapp bei Kasse? Wie viel Zeit beim Plaudern, beim Ausruhen?
  V.k = clamp(V.k + ((n.money ?? 0) < 60 ? 2 : -1), 0, 10);
  const sum = g.tagA.reduce((a, b) => a + b, 0);
  if (sum >= 3) { const heute = [SOC, REL].map((i) => Math.round((100 * g.tagA[i]) / sum)); V.a = V.a ? V.a.map((v, j) => Math.round(v * 0.8 + heute[j] * 0.2)) : heute; } // gleitender Anteil, beim ersten Mal der Tag selbst
  for (const v of [...V.l]) pruefen(state, n, g, v, sum);
  if (V.l.length >= MAX || g.n < MIN_N || state.t - V.t < PAUSE) return;
  const c = kandidaten(state, n, g).sort((a, b) => b.w - a.w || (a.k < b.k ? -1 : a.k > b.k ? 1 : 0))[0];
  if (c) ansetzen(state, n, g, c);
}
function pruefen(state, n, g, v, sum) {
  const V = g.vh;
  if ((v.k === 'freund' && !state.npcs.some((o) => o.name === v.p)) || (v.k === 'tat' && tatSkill(n, v.p) == null)) { V.l.splice(V.l.indexOf(v), 1); return; } // Person fort oder Tätigkeit vergessen: still vorbei
  if (v.c && sum >= 1) { const i = v.k === 'leute' ? SOC : REL; v.c[0] = Math.min(9999, v.c[0] + g.tagA[i]); v.c[1] = Math.min(9999, v.c[1] + sum); }
  v.w = ART[v.k].mass(n, v);
  const tage = Math.max(1, Math.round((state.t - v.t) / DAY)), name = vorhabenName(v);
  if (v.w >= v.z && (!v.c || tage >= 3)) { // geschafft
    V.l.splice(V.l.indexOf(v), 1); V.ok = Math.min(999, V.ok + 1); V.f[v.k] = Math.max(0, (V.f[v.k] ?? 0) - 1);
    const id = emit(state, { type: 'eigenes-vorhaben', actor: n.name, cause: v.ev ?? null, reason: `hat das eigene Ziel nach ${tage} Tagen erreicht (${v.s} → ${v.w}, Ziel ${v.z})`, text: `${n.name} hat das Vorhaben „${name}“ geschafft.` });
    // Belohnung über vorhandene Lernwege: Stolz zählt ins Wohlbefinden (das Netz lernt daraus), die Erinnerung stimmt bei Entscheidungen mit
    stir(n, 'stolz', 10, { why: `hat das Vorhaben „${name}“ geschafft`, t: state.t });
    addEpisode(n.mem, { t: state.t, kind: 'vorhaben', feeling: 20, importance: 5, who: v.k === 'freund' ? [v.p] : [], text: `Ich habe es geschafft: ${name}. Das hatte ich mir selbst vorgenommen.`, event: id });
    if (v.k === 'tat' && g.eh?.[v.p]) g.eh[v.p].v = Math.min(100, g.eh[v.p].v + 5);
    g.log.push({ t: state.t, text: `Vorhaben geschafft: ${name}.` });
    return;
  }
  if (state.t < v.b) return;
  const teil = v.z > v.s ? (v.w - v.s) / (v.z - v.s) : 0;
  if (teil >= 0.5 && !v.r) { // halb geschafft: noch einmal ansetzen
    const mehr = Math.max(3, Math.round((v.b - v.t) / DAY / 2)); v.r = 1; v.b = state.t + mehr * DAY;
    v.ev = emit(state, { type: 'eigenes-vorhaben', actor: n.name, cause: v.ev ?? null, reason: `ist auf halbem Weg (${Math.round(teil * 100)} %, ${v.s} → ${v.w}, Ziel ${v.z})`, text: `${n.name} setzt das Vorhaben „${name}“ noch einmal an (weitere ${mehr} Tage).` });
    return;
  }
  V.l.splice(V.l.indexOf(v), 1); V.aus = Math.min(999, V.aus + 1); V.f[v.k] = Math.min(FEHL_MAX, (V.f[v.k] ?? 0) + 1); V.t = state.t; // erst nach einer Pause etwas Neues
  const id = emit(state, { type: 'eigenes-vorhaben', actor: n.name, cause: v.ev ?? null, reason: `die Frist ist um und das Ziel nicht erreicht (${Math.max(0, Math.round(teil * 100))} %, ${v.s} → ${v.w}, Ziel ${v.z})`, text: `${n.name} gibt das Vorhaben „${name}“ auf.` });
  addEpisode(n.mem, { t: state.t, kind: 'vorhaben', feeling: -8, importance: 3, who: v.k === 'freund' ? [v.p] : [], text: `Das Vorhaben „${name}“ habe ich nicht geschafft.`, event: id });
  g.log.push({ t: state.t, text: `Vorhaben aufgegeben: ${name}.` });
}

// Für den Bericht und den Inspektor
export const vorhabenText = (state, v) => `„${vorhabenName(v)}“ (${v.w} von ${v.s} → ${v.z}, noch ${Math.max(0, Math.ceil((v.b - state.t) / DAY))} Tage)`;
export function vorhabenZeilen(state, g) {
  if (!g?.es || !g.vh) return [];
  const o = g.vh.l.map((v) => `Vorhaben: ${vorhabenText(state, v)}`);
  if (g.vh.ok || g.vh.aus) o.push(`Vorhaben bisher: ${g.vh.ok} geschafft, ${g.vh.aus} aufgegeben`);
  return o;
}
