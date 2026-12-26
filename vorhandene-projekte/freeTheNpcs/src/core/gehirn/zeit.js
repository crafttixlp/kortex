// Zeitgefühl: gelernte Erwartung je Wochentag (wie gut taten die Tage bisher?), daraus Vorfreude oder Bangen auf morgen;
// Rückblick (früher öfter oder seltener unter Leuten) und Blick nach vorn (das eigene Ziel) im Gedankenstrom; Gewohnheiten von
// Vertrauten aus dem Personenmodell („Otto ist abends meist im Park“).
import { stir } from '../inner.js';
import { dayOf } from '../world.js';
import { AKT, AKT_BEI, ZEITEN } from './erleben.js';
import { personSage } from './welt.js';

const DAY = 1440, TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const R2 = (v) => Math.round(v * 100) / 100 + 0;

// Nach jeder Handlung (lernen.js): Erlebtes des Tages sammeln
export const tagSammeln = (g, r) => { const T = (g.tagR ??= [0, 0]); T[0] = R2(T[0] + r); T[1]++; };

// Nachts: Erwartung je Wochentag lernen, Vorfreude auf morgen, Rückblick
export function zeitNacht(state, n, g) {
  const tag = dayOf(state.t - 6 * 60), T = g.tagR ?? [0, 0], W = (g.wt ??= Array(7).fill(0)), K = (g.wk ??= Array(7).fill(0));
  if (T[1] >= 3) { const m = T[0] / T[1]; W[tag] = R2(K[tag] ? W[tag] * 0.7 + m * 0.3 : m); K[tag] = Math.min(9, K[tag] + 1); }
  g.tagR = [0, 0];
  const morgen = (dayOf(state.t + 6 * 60) + 0) % 7, gekannt = K.filter((k) => k >= 2).length;
  g.erw = null;
  if (K[morgen] >= 2 && gekannt >= 5) {
    const mitte = W.reduce((a, b, i) => a + (K[i] ? b : 0), 0) / K.filter(Boolean).length, d = W[morgen] - mitte;
    if (d >= 0.04) { g.erw = { t: state.t, tag: morgen, d: Math.round(d * 100), text: `Morgen ist ${TAGE[morgen]}. Darauf freue ich mich.` }; stir(n, 'freude', 3, { why: `freut sich auf den ${TAGE[morgen]}`, t: state.t }); }
    else if (d <= -0.04) { g.erw = { t: state.t, tag: morgen, d: Math.round(d * 100), text: `Morgen ist ${TAGE[morgen]}. Davor graut mir ein bisschen.` }; stir(n, 'angst', 2, { why: `bangt vor dem ${TAGE[morgen]}`, t: state.t }); }
  }
  rueckblick(state, n, g);
}
// Wöchentlich: wie oft unter Leuten? Ändert es sich deutlich, entsteht ein Gedanke über früher und jetzt
function rueckblick(state, n, g) {
  if (Math.floor(state.t / DAY) % 7) return;
  const anteil = Math.round(((g.wo?.[0] ?? 0) / Math.max(1, g.wo?.[1] ?? 0)) * 100);
  const alt = g.rb ?? null; g.rb = anteil; g.wo = [0, 0];
  if (alt == null || Math.abs(anteil - alt) < 10) { g.blick = null; return; }
  g.blick = { t: state.t, text: anteil > alt ? 'Früher war ich seltener unter Leuten als jetzt. Das tut mir gut.' : 'Früher war ich öfter unter Leuten. Ich sollte wieder mehr rausgehen.' };
}
// Wöchentlich gezählt (lernen.js): Handlungen gesamt und davon gesellige
export const wocheZaehlen = (g, a) => { const W = (g.wo ??= [0, 0]); W[1]++; if (AKT[a] === 'social') W[0]++; };
// Gedanke über die Gewohnheit eines Vertrauten (aus dem Personenmodell)
export function gewohnheitGedanke(g, zi) {
  for (const p of g.slots) {
    const pm = p && g.per[p]; if (!pm) continue;
    const s = personSage(pm, zi);
    if (s && s.p >= 0.6) return `${p} ist ${ZEITEN[zi]} meistens ${AKT_BEI[AKT[s.a]]}.`;
  }
  return null;
}
