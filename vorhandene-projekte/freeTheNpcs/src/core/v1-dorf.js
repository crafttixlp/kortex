// Wissen im Dorf (14b): was zu hobbies.js (Können), wissen.js (Werke, Vorbilder) und sprache/spieler.js („Frag X, X kennt sich damit aus“, nur auf deine Frage) noch fehlte:
// 1. Wissen über Wissen: ein Bewohner merkt sich, wer sich womit auskennt („Frag Mara, die weiß alles übers Gärtnern“) und gibt es weiter.
// 2. Wissensgebiete (Wetter, Kräuter, Dorfgeschichte): Fachwissen wächst mit Erfahrung; wer viel weiß, wird um Rat gefragt.
// 3. Dorfgedächtnis: was viele erlebt haben (Fest, Tod, Feuer, Wettbewerb), wird zur gemeinsamen Geschichte und nach Jahren zur Legende, die sich beim Erzählen verändert.
// Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { activity } from './hobbies.js';
import { DAY, clamp, v1Stat, vn, decke, tagVon, sortiert, npcByName, jahrTage } from './v1-basis.js';

const label = (id) => activity(id)?.label ?? id;
const IM = { angeln: 'das Angeln', gaertnern: 'das Gärtnern', zeichnen: 'das Zeichnen', spazieren: 'das Spazieren', backen: 'das Backen', musizieren: 'das Musizieren', schach: 'das Schach', lesen: 'das Lesen' };
export const hobbyAkk = (id) => IM[id] ?? label(id);

// ---------- 1. Wissen über Wissen ----------
export const KENNT_AB = 40, KENNT_MAX = 6;
function kenntDaily(state, n) {
  const c = vn(n), K = (c.kennt ??= {});
  for (const o of state.npcs) {
    if (o === n || !erwachsen(o)) continue;
    const r = peekRelation(n.rel, o.name);
    const best = Object.entries(o.hobbies ?? {}).filter(([, h]) => (h.skill ?? 0) >= KENNT_AB).sort((a, b) => b[1].skill - a[1].skill)[0];
    if (best && r.familiarity >= 25 && r.lastContact != null && state.t - r.lastContact < 20 * DAY) K[o.name] = { was: best[0], skill: Math.round(best[1].skill), t: Math.round(state.t), von: K[o.name]?.von ?? null };
    else if (K[o.name] && !K[o.name].von && !best) delete K[o.name];
  }
  for (const k of Object.keys(K)) if (!npcByName(state, k)) delete K[k];
  const keep = Object.entries(K).sort((a, b) => b[1].skill - a[1].skill).slice(0, KENNT_MAX);
  c.kennt = Object.fromEntries(keep);
}
// Wen würde s dem Gegenüber l für id (oder irgendein Gebiet) empfehlen? { wer, was, skill } oder null
export function verweisFuer(state, S, L) {
  const K = S.v1?.kennt; if (!K) return null;
  let best = null;
  for (const [nm, k] of Object.entries(K)) {
    if (nm === L.name || !npcByName(state, nm)) continue;
    const lr = L.hobbies?.[k.was], lernt = !lr || (lr.skill ?? 0) < 25, kennt = L.v1?.kennt?.[nm]?.was === k.was;
    if (!lernt || kennt) continue;
    if (!best || k.skill > best.skill) best = { wer: nm, was: k.was, skill: k.skill };
  }
  return best;
}
export function verweisGesagt(state, S, L, wer, was) {
  const c = vn(L); (c.kennt ??= {})[wer] = { was, skill: S.v1?.kennt?.[wer]?.skill ?? 40, t: Math.round(state.t), von: S.name };
  adjust(L.rel, wer, { familiarity: 0.5 }, state.t); adjust(S.rel, L.name, { trust: 0.3 }, state.t); v1Stat(state, 'verweis');
}

// ---------- 2. Wissensgebiete ----------
export const GEBIETE = { wetter: { name: 'das Wetter', akk: 'das Wetter' }, kraeuter: { name: 'Kräuter', akk: 'Kräuter' }, dorf: { name: 'die Dorfgeschichte', akk: 'die Dorfgeschichte' } };
export const RAT_AB = 30, RAT_ABSTAND = 15;
function wissenDaily(state, n) {
  const w = (vn(n).wg ??= { wetter: 0, kraeuter: 0, dorf: 0 });
  w.wetter = clamp(w.wetter + 0.8 * (0.3 + (n.wetterfuehlig ?? 0.5)), 0, 100);
  w.kraeuter = clamp(w.kraeuter + (n.hobbies?.gaertnern?.skill ?? 0) / 50 + (n.beruf?.art === 'garten' ? 0.8 : 0), 0, 100);
  w.dorf = clamp(w.dorf + 0.4 + ((n.age ?? 30) >= 50 ? 0.4 : 0), 0, 100);
}
export const wissenWert = (n, g) => n.v1?.wg?.[g] ?? 0;
// Bei wem würde s Rat holen? Gebiet, in dem l (deutlich) mehr weiß
export function ratFuer(state, S, L) {
  let best = null;
  for (const g of Object.keys(GEBIETE)) {
    const lw = wissenWert(L, g), sw = wissenWert(S, g);
    if (lw >= RAT_AB && lw - sw >= RAT_ABSTAND && (!best || lw - sw > best.d)) best = { gebiet: g, wert: Math.round(lw), d: lw - sw };
  }
  return best;
}
export function ratGegeben(state, S, L, g) {
  const w = vn(S).wg ??= { wetter: 0, kraeuter: 0, dorf: 0 }; w[g] = clamp(w[g] + 2, 0, 100);
  stir(L, 'stolz', 3, { about: S.name, why: `${S.name} hat mich um Rat zu ${GEBIETE[g].akk} gefragt`, t: state.t });
  adjust(S.rel, L.name, { trust: 0.5, affection: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.5 }, state.t);
  vn(L).befragt = (L.v1.befragt ?? 0) + 1; v1Stat(state, 'ratGefragt');
}

// ---------- 3. Dorfgedächtnis ----------
export const DORF_ARTEN = new Set(['fest', 'dorffest', 'tod', 'trauerfeier', 'feuer', 'geburt', 'wettbewerb', 'wettbewerb-ausgerichtet', 'erster-schnee']);
export const DORF_MAX = 12, DORF_ZEUGEN = 3, LEGENDE_JAHRE = 2, VAR_MAX = 4;
function dorfScan(state) {
  const D = state.v1.dorf, von = D.scan ?? 0; let max = von;
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]; if (e.id <= von) break; if (e.id > max) max = e.id;
    if (!DORF_ARTEN.has(e.type) || !e.text || D.ereignisse.some((x) => x.ev === e.id)) continue;
    const zeugen = state.npcs.filter((n) => n.mem?.episodes.some((p) => p.event === e.id)).length;
    if (zeugen < DORF_ZEUGEN) continue;
    D.ereignisse.push({ ev: e.id, art: e.type, t: Math.round(e.t), text: e.text, n: zeugen, var: 0, legende: false, akteur: e.actor });
    while (D.ereignisse.length > DORF_MAX) { const i = D.ereignisse.findIndex((x) => !x.legende); D.ereignisse.splice(i < 0 ? 0 : i, 1); }
    v1Stat(state, 'dorfGeschichte');
  }
  D.scan = max;
}
function legendeDaily(state) {
  const D = state.v1.dorf;
  for (const g of D.ereignisse) {
    if (g.legende || state.t - g.t < LEGENDE_JAHRE * jahrTage(state) * DAY) continue;
    g.legende = true; D.legenden++;
    emit(state, { type: 'legende-entstanden', actor: g.akteur ?? 'Natur', cause: g.ev, reason: `wird seit ${LEGENDE_JAHRE} Jahren im Dorf erzählt (${g.n} haben es miterlebt) und ist zur Legende geworden`, text: `Im Dorf wird eine Legende erzählt: ${g.text}` });
    v1Stat(state, 'legende');
  }
}
// Welche gemeinsame Geschichte kann s dem Gegenüber l erzählen? (Zeuge oder hat sie gehört) und ist sie l noch neu oder wird sie aufgefrischt
export function geschichteFuer(state, S, L) {
  const D = state.v1?.dorf?.ereignisse; if (!D?.length) return null;
  const kenntS = (g) => S.mem.episodes.some((p) => p.event === g.ev) || S.v1?.dorfKennt?.includes(g.ev);
  return [...D].reverse().find((g) => kenntS(g) && !(L.v1?.dorfKennt ?? []).includes(g.ev) && !L.mem.episodes.some((p) => p.event === g.ev)) ?? [...D].reverse().find((g) => g.legende && kenntS(g)) ?? null;
}
export function geschichteErzaehlt(state, S, L, ev) {
  const g = state.v1.dorf.ereignisse.find((x) => x.ev === ev); if (!g) return;
  if (g.legende) g.var = Math.min(VAR_MAX, g.var + 1); // die Legende ändert sich beim Erzählen
  const c = vn(L); (c.dorfKennt ??= []).push(ev); decke(c.dorfKennt, 12);
  const w = (c.wg ??= { wetter: 0, kraeuter: 0, dorf: 0 }); w.dorf = clamp(w.dorf + 1, 0, 100);
  adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); v1Stat(state, 'dorfErzaehlt');
}
export const geschichteById = (state, ev) => state.v1?.dorf?.ereignisse.find((x) => x.ev === ev) ?? null;

export function dorfDaily(state) {
  for (const n of sortiert(state)) { if (!erwachsen(n) || n.reise) continue; kenntDaily(state, n); wissenDaily(state, n); }
  dorfScan(state); legendeDaily(state);
}
export const describeDorf = (n) => {
  const c = n.v1 ?? {}, out = [];
  for (const [nm, k] of Object.entries(c.kennt ?? {})) out.push(`Weiß, dass ${nm} sich mit ${hobbyAkk(k.was)} auskennt`);
  for (const [g, v] of Object.entries(c.wg ?? {})) if (v >= RAT_AB) out.push(`Fachwissen über ${GEBIETE[g].akk}: ${Math.round(v)}`);
  return out;
};
void tagVon;
