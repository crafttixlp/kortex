// Rauschmittel im Dorf: die drei erfundenen Stoffe als Daten (nur Spielzahlen) und der Zustand je Bewohner.
// Reine Daten und kleine Rechnungen, ohne Zufall (der Start braucht keine Zufallszahlen: Neigung und Anfälligkeit stammen aus dem Namen).
import { streu } from './beruf-katalog.js';
import { erwachsen } from './leben.js';

export const DAY = 1440;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// preis = € je Dosis; staerke = Wirkung einer Dosis (0..1); abbau = Pegel pro Stunde; gewoehnung/sucht = wie schnell sich Toleranz und Abhängigkeit aufbauen;
// schaden = Last für die Gesundheit; ansehen = wie angesehen der Stoff im Dorf ist (0..1); ort = Handlung, bei der man ihn meist nimmt
export const MITTEL = {
  wein: { name: 'Dorfwein', kurz: 'Wein', preis: 4, staerke: 0.3, abbau: 0.22, gewoehnung: 0.03, sucht: 0.008, schaden: 0.04, ansehen: 0.85, ort: ['social'] },
  kraut: { name: 'Rauchkraut', kurz: 'Kraut', preis: 7, staerke: 0.4, abbau: 0.18, gewoehnung: 0.05, sucht: 0.08, schaden: 0.1, ansehen: 0.45, ort: ['relax', 'hobby'] },
  mondtau: { name: 'Mondtau', kurz: 'Mondtau', preis: 14, staerke: 0.8, abbau: 0.1, gewoehnung: 0.09, sucht: 0.18, schaden: 0.3, ansehen: 0.08, ort: ['relax', 'hobby'] },
};
export const IDS = Object.keys(MITTEL);
export const ABHAENGIG = 0.5, ENTZUG_AB = 0.3, SAUBER_TAGE = 21, EINSICHT_STOPP = 0.55, LAGER_MAX = 6;

export const an = (state) => state.settings?.rausch !== false;
export const rstat = (state, key, n = 1) => { const st = (state.rauschStats ??= {}); st[key] = (st[key] || 0) + n; return st[key]; };

// Zustand eines Bewohners; haltung je Stoff −1..1 (negativ: lehnt ab), neigung 0..1 (Lust auf Rausch überhaupt)
export function initRauschVillager(n) {
  if (n.rausch) return n.rausch;
  const neigung = streu(n.name, 'rausch-neigung'), c = n.curious ? 0.15 : 0;
  const nul = () => Object.fromEntries(IDS.map((m) => [m, 0]));
  n.rausch = {
    neigung, anfaellig: 0.5 + 0.8 * streu(n.name, 'rausch-anfaellig'),
    haltung: { wein: clamp((neigung - 0.15) * 2, -1, 1), kraut: clamp((neigung + c - 0.4) * 2.2, -1, 1), mondtau: clamp((neigung + c - 0.5) * 2.5, -1, 1) },
    pegel: nul(), gewoehnung: nul(), sucht: nul(), vorrat: nul(), lager: nul(), letzte: {}, heute: {}, erstes: {}, herstellt: {},
    entzug: null, sauber: null, stoppt: null, einsicht: 0, kater: null, tagMax: 0, fehl: 0, fehlStunden: 0, rueckfaelle: 0,
    kennt: {}, sorgeAt: {}, begleiter: null, begleitet: null, frei: [], suchtEvent: null, ereignisAt: {}, notableAt: [], konsumAt: [], laermNacht: null, lastEv: null,
  };
  return n.rausch;
}
export const rr = (n) => n.rausch ?? initRauschVillager(n);

// ---------- Abgeleitete Größen ----------
export const gesamt = (n) => clamp(IDS.reduce((s, m) => s + (n.rausch?.pegel?.[m] ?? 0), 0), 0, 1);
// Der Stoff, von dem jemand abhängig ist (der stärkste ab ABHAENGIG), sonst null
export function abhaengig(n) {
  let best = null;
  for (const m of IDS) { const s = n.rausch?.sucht?.[m] ?? 0; if (s >= ABHAENGIG && (!best || s > n.rausch.sucht[best])) best = m; }
  return best;
}
export const suechtige = (state) => state.npcs.filter((n) => erwachsen(n) && abhaengig(n));
// Höchstens ein Drittel der Erwachsenen ist zugleich abhängig: der Rest bleibt widerstandsfähig
export const maxSuechtig = (state) => Math.floor(state.npcs.filter(erwachsen).length / 3);
// Verlangen 0..1: Abhängigkeit, die nicht gerade gestillt ist; im Entzug am stärksten, mit der sauberen Zeit schwächer
export function verlangen(n) {
  const r = n.rausch; if (!r) return 0;
  let v = 0;
  for (const m of IDS) v = Math.max(v, (r.sucht[m] ?? 0) * (1 - 0.8 * (r.pegel[m] ?? 0)));
  const tage = r.sauber ? r.sauber.tage ?? 0 : 0;
  return clamp(v * (r.entzug ? 1.3 : 1) * (1 - 0.6 * clamp(tage / 45, 0, 1)), 0, 1);
}
export const hauptStoff = (r) => IDS.reduce((b, m) => ((r.letzte[m] ?? -Infinity) > (r.letzte[b] ?? -Infinity) ? m : b), IDS[0]); // der zuletzt genommene Stoff
export const verlangenStoff = (n) => { const s = n.rausch?.sucht ?? {}; return IDS.reduce((b, m) => (s[m] > (s[b] ?? 0) ? m : b), 'wein'); };

// Wörter statt Zahlen für Inspektor und Bericht
export const pegelWort = (p) => (p < 0.1 ? 'nüchtern' : p < 0.35 ? 'leicht angeheitert' : p < 0.65 ? 'berauscht' : 'schwer berauscht');
export const suchtWort = (s) => (s < 0.15 ? 'keine Bindung' : s < 0.3 ? 'ein Hang zur Gewohnheit' : s < ABHAENGIG ? 'eine starke Gewohnheit' : s < 0.75 ? 'abhängig' : 'schwer abhängig');
export const gewoehnungWort = (g) => (g < 0.1 ? 'kaum gewöhnt' : g < 0.35 ? 'etwas gewöhnt' : g < 0.65 ? 'deutlich gewöhnt' : 'stark gewöhnt');
