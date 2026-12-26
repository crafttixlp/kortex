// Entdecken mit Sprachmodell (freiwillig): Das Modell gibt einer selbst gefundenen Entdeckung einen schöneren Namen und eine
// kurze Deutung. Es ändert nur Wortlaut (Wort, Geschlecht, Deutung), nie Zahlen; was entdeckt wird, entscheidet allein der Kern.
import { benenneUm } from '../core/entdecken/wort.js';
import { bereich } from '../core/entdecken/schicht.js';

export const ENTDECKEN_SYSTEM = [
  'Du hilfst einem Bewohner eines kleinen deutschen Dorfes, etwas selbst Entdecktes zu benennen.',
  'Der Bewohner hat etwas wiederholt erlebt und darin eine eigene Sache erkannt. Finde dafür EIN neues deutsches Wort, wie es ein Mensch aus dem Dorf prägen würde: bildhaft, kurz, kein vorhandenes Alltagswort, kein Fremdwort.',
  'Antworte NUR mit einem JSON-Objekt, ohne Text davor oder danach und ohne Code-Zäune.',
  'Felder: name (ein einziges Wort, großer Anfangsbuchstabe, 3 bis 24 Buchstaben, nur Buchstaben), geschlecht (m, f oder n), deutung (ein Satz, höchstens 120 Zeichen, was es für den Bewohner bedeutet, ohne die Wörter er, sie, ihn, ihm, ihr, ihnen, sein und ihre Formen).',
].join('\n');
export function lageText(state, kon) {
  const B = bereich(kon.bereich), gut = kon.wert > 0.15 ? 'tut gut' : kon.wert < -0.15 ? 'tut nicht gut' : 'ist weder gut noch schlecht';
  return `${kon.erfinder} hat eine eigene ${B?.art ?? 'Sache'} entdeckt. Merkmale: ${kon.bedeutung}. Das ${gut}. Bisheriges Wort: ${kon.wort}. Schon vergeben (nicht verwenden): ${Object.values(state.entdeckungen ?? {}).map((k) => k.wort).slice(0, 30).join(', ')}.`;
}
export function leseName(text) {
  const m = String(text ?? '').match(/\{[\s\S]*\}/); if (!m) return null;
  try { const o = JSON.parse(m[0]); return o && typeof o === 'object' ? o : null; } catch { return null; }
}
// Das nächste Konzept, das noch kein Modell benannt hat (das am besten bekannte zuerst)
export const naechstesUnbenannt = (state) => Object.values(state.entdeckungen ?? {}).filter((k) => !k.modell).sort((a, b) => Object.keys(b.kenner).length - Object.keys(a.kenner).length || a.t - b.t)[0] ?? null;
// Geschlechtliche Pronomen (auch gebeugt) als ganze Wörter, gleich ob groß oder klein und was drumherum steht („Sie.“, „er,“); lieber eine Deutung zu viel verwerfen
export const PRONOMEN = /(?<![\p{L}])(er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|ihres|ihnen|sein|seine|seinen|seinem|seiner|seines)(?![\p{L}])/iu;
export async function benenneMitModell({ state, kon, provider, maxTokens = 120, timeout = 12000 } = {}) {
  if (!provider || typeof provider.complete !== 'function') return { ok: false, grund: 'kein-anbieter' };
  if (!kon || state.settings?.entdecken !== 'an') return { ok: false, grund: 'nichts' };
  kon.modell = true; // nur ein Versuch je Entdeckung: vor dem Aufruf markiert, damit auch Fehler und Zeitüberschreitung nicht neu versucht werden
  let timer, r;
  try { r = await Promise.race([provider.complete({ system: ENTDECKEN_SYSTEM, prompt: lageText(state, kon), maxTokens }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('Zeitüberschreitung')), timeout); })]); }
  catch (e) { return { ok: false, grund: e?.message === 'Zeitüberschreitung' ? 'zeit' : 'kein-anbieter' }; } finally { clearTimeout(timer); }
  const o = leseName(r?.text); if (!o) return { ok: false, grund: 'unlesbar' };
  if (!benenneUm(state, kon, o.name, o.geschlecht)) return { ok: false, grund: 'ungueltig' };
  const d = String(o.deutung ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (d && !PRONOMEN.test(d)) kon.deutung = d;
  return { ok: true, kon, inputTokens: r?.inputTokens || 0, outputTokens: r?.outputTokens || 0 };
}
