// Macken und Gewohnheiten (13b), was zu den Marotten (marotten.js: Tics mit kleiner Wirkung) und zur losen Tagesroutine (inner.js: habits) fehlt:
// 1. Feste Gewohnheit zu fester Zeit: wer um dieselbe Stunde seit Wochen dasselbe tut (Park, Marktplatz, Hobby), hat sie fest (n.fein.gw, höchstens 2).
// 2. Andere bemerken sie (wer zur selben Zeit am selben Ort ist) und finden sie liebenswert oder lästig; im Gespräch kann man sie ansprechen (fein-talk.js).
// 3. Bleibt sie aus, vermisst sie ein Bemerker, der gerade dort ist (kleine Einsamkeit, eine Frage im nächsten Gespräch).
// 4. Stammplatz: wer ein Lieblingsding hat (dinge-nutzung.js) und es von jemand anderem besetzt findet, sagt es dem Besetzer (kleiner Ärger, kleine Abkühlung).
// Alles läuft alle 30 Spielminuten aus dem Zustand heraus; Zufall nur über festen Hash. Jedes Ereignis hat Akteur, Grund und Ursache.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation, compatibility } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { hourOf, dist } from './world.js';
import { dingeAn } from './welt-basis.js';
import { findeDing } from './dinge-basis.js';
import { lieblingsding } from './dinge-nutzung.js';
import { feinZustand, feinStat, zufall01, fn, sortiert, tagVon, npcByName } from './fein-basis.js';

export const MAX_GW = 2, MAX_KENNT = 6, GW_NEU_P = 0.25, STAMM_PAUSE = 3 * 1440, STAMM_P = 0.15;
// Gewohnheiten gibt es nur für Freizeit am gemeinsamen Ort: Handlung -> Ort (Wortlaut), Tätigkeit (Infinitiv mit zu)
export const GW_ART = { relax: { ort: 'im Park', tun: 'im Park zu sitzen' }, social: { ort: 'am Marktplatz', tun: 'am Marktplatz zu plaudern' }, hobby: { ort: 'beim Hobby', tun: 'dem Hobby nachzugehen' } };
const uhr = (h) => `${h} Uhr`;

export const gewohnheiten = (n) => n.fein?.gw ?? [];
export const gwVon = (state, name) => npcByName(state, name)?.fein?.gw ?? [];

// Einmal pro Nacht: wer eine feste Stunde hat, die er seit Wochen gleich verbringt, bekommt dafür eine Gewohnheit
export function gewohnheitDaily(state) {
  if (!feinZustand(state)) return;
  const tag = tagVon(state);
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || n.reise) continue;
    const c = fn(n); c.gw ??= [];
    if (c.gw.length >= MAX_GW || zufall01('gw-neu', n.name, tag) >= GW_NEU_P) continue;
    let best = null;
    for (let h = 6; h <= 21; h++) {
      const s = n.habits?.[h]; if (!s || c.gw.some((g) => g.h === h)) continue;
      let sum = 0, top = null; for (const k in s) { sum += s[k]; if (!top || s[k] > s[top]) top = k; }
      if (!GW_ART[top] || sum < 0.5 || s[top] / sum < 0.7) continue;
      const v = s[top] / sum + sum / 10 + zufall01('gw-h', n.name, h) / 100; // kleine feste Streuung, damit nicht immer die früheste Stunde gewinnt
      if (!best || v > best.v) best = { h, akt: top, v, anteil: Math.round(100 * s[top] / sum) };
    }
    if (!best) continue;
    const ev = emit(state, { type: 'gewohnheit', actor: n.name, cause: n.lastActionEvent ?? null, reason: `ist um ${uhr(best.h)} seit Wochen fast immer ${GW_ART[best.akt].ort} (${best.anteil} % der Tage) und hält an der Gewohnheit fest`, text: `${n.name} hat eine feste Gewohnheit: um ${uhr(best.h)} ${GW_ART[best.akt].tun}` });
    c.gw.push({ h: best.h, akt: best.akt, seit: Math.round(state.t), ev, tag: -1, ok: -1, n: 0, fehl: 0, kennt: [] });
    feinStat(state, 'gewohnheit');
  }
}

// Alle 30 Spielminuten (aus feinStep): Gewohnheiten prüfen (zur vollen und zur halben Stunde), Stammplätze hüten
export function gewohnheitTakt(state) {
  const h = Math.floor(hourOf(state.t)), zweite = state.t % 60 >= 30, tag = tagVon(state);
  for (const n of sortiert(state)) {
    for (const g of [...gewohnheiten(n)]) { // die Gewohnheit zählt zur vollen Stunde (so entsteht sie, inner.js); wer zu spät kommt, hat bis halb Zeit
      if (g.h !== h) continue;
      if (!zweite) anwesend(state, n, g, tag);
      else if (g.tag === tag && g.ok !== tag) { if (dort(n, g)) anwesend(state, n, g, tag); else fehlt(state, n, g, tag); }
    }
    stammplatz(state, n);
  }
}
const dort = (n, g) => n.arrived && n.action === g.akt && !n.reise;
function anwesend(state, n, g, tag) {
  g.tag = tag;
  if (!dort(n, g)) return;
  g.ok = tag; g.n = Math.min(99, g.n + 1); if (g.fehl > 0 && g.n % 6 === 0) g.fehl--;
  for (const o of sortiert(state)) {
    if (o === n || g.kennt.includes(o.name) || g.kennt.length >= MAX_KENNT || !dort(o, g) || dist(o, n) > 130 || peekRelation(o.rel, n.name).familiarity < 15 || zufall01('gw-bemerkt', o.name, n.name, tag) >= 0.25) continue;
    bemerke(state, o, n, g);
  }
}
function bemerke(state, o, n, g) {
  g.kennt.push(o.name);
  const comp = compatibility(o, n), wert = comp >= 0.55 ? 1 : comp < 0.4 ? -1 : 0, urteil = wert > 0 ? 'findet das liebenswert' : wert < 0 ? 'findet das lästig' : 'nimmt es gelassen';
  if (wert) adjust(o.rel, n.name, { affection: wert * 1.2 }, state.t);
  adjust(o.rel, n.name, { familiarity: 1 }, state.t);
  const id = emit(state, { type: 'gewohnheit-bemerkt', actor: o.name, about: n.name, cause: g.ev, reason: `ist um ${uhr(g.h)} oft ${GW_ART[g.akt].ort} und hat bemerkt, dass ${n.name} dort jeden Tag ist, und ${urteil}`, text: `${o.name} bemerkt an ${n.name}: um ${uhr(g.h)} ${GW_ART[g.akt].tun}` });
  addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'gewohnheit', feeling: wert * 6, importance: 3, event: id, text: `${n.name} ist um ${uhr(g.h)} immer ${GW_ART[g.akt].ort}.` });
  feinStat(state, wert > 0 ? 'gwLieb' : wert < 0 ? 'gwLaestig' : 'gwEgal');
}
function fehlt(state, n, g, tag) {
  g.fehl = Math.min(99, g.fehl + 1); g.ok = -2; // -2: heute ausgeblieben (nur einmal zählen)
  if (g.fehl >= 8 && g.fehl > g.n) { // die Gewohnheit ist keine mehr
    n.fein.gw.splice(n.fein.gw.indexOf(g), 1);
    emit(state, { type: 'gewohnheit-aufgegeben', actor: n.name, cause: g.ev, reason: `ist um ${uhr(g.h)} ${g.fehl}-mal nicht mehr ${GW_ART[g.akt].ort} gewesen und hat die Gewohnheit abgelegt`, text: `${n.name} hat die Gewohnheit abgelegt: um ${uhr(g.h)} ${GW_ART[g.akt].tun}` });
    feinStat(state, 'gwAufgegeben'); return;
  }
  for (const name of g.kennt) {
    const o = npcByName(state, name), c = o && fn(o);
    if (!o || o.reise || !dort(o, g) || c.vm === tag || peekRelation(o.rel, n.name).affection < 20 || zufall01('gw-vermisst', o.name, n.name, tag) >= 0.5) continue;
    c.vm = tag; (c.fragt ??= {})[n.name] = Math.round(state.t);
    const id = emit(state, { type: 'gewohnheit-vermisst', actor: o.name, about: n.name, cause: g.ev, reason: `weiß, dass ${n.name} um ${uhr(g.h)} sonst ${GW_ART[g.akt].ort} ist, und sieht heute niemanden`, text: `${o.name} vermisst ${n.name}: um ${uhr(g.h)} war heute niemand da` });
    stir(o, 'einsamkeit', 5, { about: n.name, why: `${n.name} ist heute um ${uhr(g.h)} nicht gekommen, wie sonst`, t: state.t });
    addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'gewohnheit', feeling: -8, importance: 3, event: id, text: `${n.name} ist heute um ${uhr(g.h)} nicht ${GW_ART[g.akt].ort} gewesen, wie sonst.` });
    feinStat(state, 'gwVermisst');
  }
}

// Stammplatz: das Lieblingsding gehört dem, der es oft nutzt; wer es besetzt, bekommt es zu hören
function stammplatz(state, n) {
  if (!dingeAn(state) || n.reise || n.action === 'sleep' || n.nutzt) return;
  const l = lieblingsding(n); if (!l) return;
  const d = findeDing(state, l.id); if (!d || dist(n, d) > 160) return;
  const o = sortiert(state).find((x) => x !== n && x.nutzt?.id === d.id && x.nutzt.da);
  if (!o) return;
  const c = fn(n), sp = (c.sp ??= {});
  if (state.t - (sp[o.name] ?? -Infinity) < STAMM_PAUSE || zufall01('stamm', n.name, o.name, Math.floor(state.t / 30)) >= STAMM_P) return;
  sp[o.name] = Math.round(state.t);
  const id = emit(state, { type: 'stammplatz', actor: n.name, about: o.name, cause: n.lastActionEvent ?? null, reason: `nutzt ${d.name} schon ${l.n}-mal und mag es dort am liebsten, aber ${o.name} sitzt gerade dort`, text: `${n.name} sagt ${o.name}: ${d.name} ist der Stammplatz` });
  stir(n, 'aerger', 4, { about: o.name, why: `${o.name} sitzt am Stammplatz ${d.name}`, t: state.t });
  adjust(o.rel, n.name, { affection: -0.8 }, state.t);
  addEpisode(o.mem, { t: state.t, who: [n.name], kind: 'stammplatz', feeling: -6, importance: 3, event: id, text: `${n.name} hat mir gesagt, dass ${d.name} der Stammplatz ist.` });
  addEpisode(n.mem, { t: state.t, who: [o.name], kind: 'stammplatz', feeling: -4, importance: 3, event: id, text: `${o.name} saß an meinem Stammplatz ${d.name}.` });
  feinStat(state, 'stammplatz');
}

// Zeilen für den Inspektor
export const describeGewohnheit = (state, n) => [
  ...gewohnheiten(n).map((g) => `Gewohnheit: um ${uhr(g.h)} ${GW_ART[g.akt].tun} (${g.n} Tage gehalten${g.kennt.length ? `, bemerkt von ${g.kennt.join(', ')}` : ''})`),
  ...(n.fein?.fragt ? Object.keys(n.fein.fragt).map((w) => `Vermisst ${w} um die gewohnte Zeit`) : []),
];
