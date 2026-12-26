// Erfindungen: die gemeinsame Form für alles Neue, das Bewohner sich ausdenken (aus Bausteinen oder mit Sprachmodell).
// Reine Daten und Prüfung, ohne Zufall und ohne Zustand zu ändern; importiert nichts. Beschreibung: docs/ERFINDEN.md.
export const ERF_ARTEN = ['hobby', 'rezept', 'brauch', 'spiel', 'handwerk'];
export const ERF_ORTE = ['relax', 'social', 'eat', 'sleep', 'work']; // Park, Marktplatz, Bäckerei, zu Hause, Arbeitsort
export const ERF_ORT_TEXT = { relax: 'im Park', social: 'am Marktplatz', eat: 'in der Bäckerei', sleep: 'zu Hause', work: 'bei der Arbeit' };
export const ERF_WIRKUNG = { fun: [-4, 26], social: [-4, 14], energy: [-8, 6], hunger: [-6, 10] }; // je Stunde
export const ERF_SUMME_MAX = 34, ERF_NAME_MAX = 30, ERF_VERB_MAX = 50, ERF_GRUND_MAX = 120, ERF_PREIS = [2, 20];
// Geschlechtliche Pronomen samt gebeugter Formen, ganze Wörter, Groß/Klein egal („pflegt seinen Garten“, „hilft ihnen“)
export const PRONOMEN = 'er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|ihres|ihnen|sein|seine|seinen|seinem|seiner|seines';
export const PRONOMEN_RE = new RegExp(`(?<![\\p{L}])(${PRONOMEN})(?![\\p{L}])`, 'iu');
const VERBOTEN = /[<>{}$\[\]\\]|https?:|undefined|null/i, GENDER = PRONOMEN_RE;
const text = (v, max) => (typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= max && !VERBOTEN.test(v) ? v.trim() : null);

// Prüft und bereinigt eine rohe Erfindung. Gibt { ok: true, erf } oder { ok: false, fehler: [..] } zurück.
// erf: { art, name, verb, ort, solo, wirkung: { fun, social, energy, hunger }, ware: { name, preis } | null, grund }
export function pruefeErfindung(roh, { namenVergeben = [] } = {}) {
  const f = [], r = roh && typeof roh === 'object' ? roh : {};
  const art = ERF_ARTEN.includes(r.art) ? r.art : null; if (!art) f.push('art');
  const name = text(r.name, ERF_NAME_MAX); if (!name || GENDER.test(name)) f.push('name');
  else if (namenVergeben.some((x) => x.toLowerCase() === name.toLowerCase())) f.push('name vergeben');
  const verb = text(r.verb, ERF_VERB_MAX); if (!verb || GENDER.test(verb ?? '')) f.push('verb'); // dritte Person ohne Pronomen: „baut Flöße am Teich“
  const ort = ERF_ORTE.includes(r.ort) ? r.ort : null; if (!ort) f.push('ort');
  const wirkung = {}; let summe = 0;
  for (const [k, [lo, hi]] of Object.entries(ERF_WIRKUNG)) {
    const v = Number(r.wirkung?.[k] ?? 0);
    if (!Number.isFinite(v)) { f.push(`wirkung.${k}`); continue; }
    wirkung[k] = Math.round(Math.min(hi, Math.max(lo, v))); summe += Math.max(0, wirkung[k]);
  }
  if (summe > ERF_SUMME_MAX) { const q = ERF_SUMME_MAX / summe; for (const k of Object.keys(wirkung)) if (wirkung[k] > 0) wirkung[k] = Math.floor(wirkung[k] * q); } // zu stark: auf die Obergrenze stauchen
  if (!Object.values(wirkung).some((v) => v > 0)) f.push('wirkung ohne Nutzen');
  let ware = null;
  if (r.ware != null) { const wn = text(r.ware.name, 20), p = Number(r.ware.preis); if (!wn || !Number.isFinite(p)) f.push('ware'); else ware = { name: wn, preis: Math.round(Math.min(ERF_PREIS[1], Math.max(ERF_PREIS[0], p))) }; }
  const grund = r.grund == null ? null : text(String(r.grund), ERF_GRUND_MAX);
  if (grund && GENDER.test(grund)) f.push('grund');
  if (f.length) return { ok: false, fehler: f };
  return { ok: true, erf: { art, name, verb, ort, solo: r.solo !== false, wirkung, ware, grund } };
}
