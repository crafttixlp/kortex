// Charakterwandel über Jahre: Prägende Erlebnisse verschieben Charaktergewichte dauerhaft, in kleinen Schritten, pro Spieljahr gedeckelt.
// Wer oft betrogen wurde (Lüge, gebrochenes Versprechen, Diebstahl), wird misstrauischer (Haltung „Offenheit für Fremde“ sinkt, Nachtragen steigt);
// wer viel Hilfe erfuhr (Hilfe, Geschenk, Beistand von anderen), wird großzügiger (Haltung „Großzügigkeit“ steigt, Vergeben fällt leichter).
// Abstimmung mit m3-wandel.js: Dort wandert nur die Haltung „Geselligkeit“ (und Hobby, Freundschaft) nach dem Monatsrückblick, und die Haltung kehrt über den
// Anker wieder zurück. Hier wandern nur fremde, geben, grudge und forgive, und zwar die Ausgangswerte (attitudes0) mit, damit es bleibt. Nichts wirkt doppelt.
// Zufall: keiner. Wirkt nur über Haltungen und Charakterzahlen, die der Rest der Welt ohnehin liest.
import { emit } from './events.js';
import { nudge } from './influence.js';
import { erwachsen } from './leben.js';
import { llZustand, llStat, clamp, spieljahr, sortiert } from './leben-basis.js';

export const SCHRITT_BIS = 3, ATT_SCHRITT = 1, CHAR_SCHRITT = 0.02, ATT_GESAMT = 12, CHAR_GESAMT = 0.3, SCHWELLE = { mis: 2, gro: 8 }, LOG_MAX = 5;
export const JAHR_ATT_MAX = SCHRITT_BIS * ATT_SCHRITT, JAHR_CHAR_MAX = SCHRITT_BIS * CHAR_SCHRITT; // Deckel je Spieljahr
const BETRUG = ['luege', 'diebstahl', 'versprechen-gebrochen'], HILFE = ['hilfe', 'geschenk', 'beistand'];
const betrug = (e) => BETRUG.includes(e.kind) && e.feeling <= -25;
const hilfe = (e) => HILFE.includes(e.kind) && e.feeling >= 30 && !/^Ich /.test(e.text);

const ZIEL = {
  mis: { art: 'misstrauen', att: 'fremde', ad: -ATT_SCHRITT, cf: 'grudge', cd: CHAR_SCHRITT, ein: (n, k) => `wurde ${k} Mal enttäuscht und betrogen und traut Fremden weniger`, text: (n) => `${n} ist misstrauischer geworden` },
  gro: { art: 'grosszuegigkeit', att: 'geben', ad: ATT_SCHRITT, cf: 'forgive', cd: CHAR_SCHRITT, ein: (n, k) => `hat ${k} Mal viel Hilfe erfahren und gibt selbst lieber weiter`, text: (n) => `${n} ist großzügiger geworden` },
};

export function wandelLangDaily(state) {
  const L = llZustand(state); if (!L) return;
  const jahr = spieljahr(state);
  for (const n of sortiert(state)) {
    if (!erwachsen(n) || !n.attitudes) continue;
    const c = (n.ll ??= {});
    if (c.z == null) c.z = Math.max(0, ...n.mem.episodes.map((e) => e.id)); // beim ersten Blick zählt nur, was ab jetzt geschieht
    const neu = n.mem.episodes.filter((e) => e.id > c.z && e.source === 'selbst');
    if (neu.length) c.z = Math.max(c.z, ...neu.map((e) => e.id));
    const z = (c.cnt ??= { mis: 0, gro: 0, evm: null, evg: null });
    for (const e of neu) { if (betrug(e)) { z.mis++; z.evm = e.event ?? z.evm; } else if (hilfe(e)) { z.gro++; z.evg = e.event ?? z.evg; } }
    if (c.j !== jahr) { c.j = jahr; c.u = { mis: 0, gro: 0 }; } // neues Spieljahr: der Deckel beginnt von vorn
    for (const k of ['mis', 'gro']) if (z[k] >= SCHWELLE[k]) schritt(state, n, c, k, z);
  }
}
function schritt(state, n, c, k, z) {
  const Z = ZIEL[k], d = (c.d ??= { mis: 0, gro: 0 });
  if (c.u[k] >= SCHRITT_BIS || d[k] >= ATT_GESAMT / ATT_SCHRITT) { z[k] = Math.min(z[k], SCHWELLE[k] - 1); return; } // gedeckelt: der Wandel wartet nicht auf, er bleibt klein
  const anz = z[k]; z[k] -= SCHWELLE[k]; c.u[k]++; d[k]++;
  nudge(n, Z.att, Z.ad); n.attitudes0 ??= { ...n.attitudes }; n.attitudes0[Z.att] = clamp((n.attitudes0[Z.att] ?? 0) + Z.ad, -100, 100);
  n[Z.cf] = Math.round(clamp((n[Z.cf] ?? 1) + Z.cd, 0.8, 2) * 100) / 100;
  const cause = k === 'mis' ? z.evm : z.evg;
  const ev = emit(state, { type: 'charakterwandel', actor: n.name, cause: cause ?? null, reason: Z.ein(n, anz), text: Z.text(n.name) });
  (c.w ??= []).push({ t: Math.round(state.t), art: Z.art, ev }); if (c.w.length > LOG_MAX) c.w.shift();
  llStat(state, k === 'mis' ? 'misstrauen' : 'grosszuegigkeit');
}
export const describeWandelLang = (state, n) => (n.ll?.w ?? []).map((x) => `Charakterwandel (${x.art}) am Tag ${Math.floor(x.t / 1440) + 1}`);
