// Die Stimme: formuliert fertige Sätze um und ordnet Freitext einer Absicht zu. Der Kern läuft auch ohne sie.
import { understand } from '../core/understand.js';
import { PRONOMEN } from '../core/erfindung-form.js';

const TIMEOUT = 8000, MAX_LEN = 160, CACHE_MAX = 500;
const LEVELS = ['ohne', 'sparsam', 'voll', 'erzaehlerisch']; // 14d: die vierte Stellung gibt zusätzlich die erzählerischen Extras frei (Tagebücher, Chronik, Lieder, Legenden in der Nachtruhe, gebündelt)
// Inhaltsgrenzen: stehen in den festen Regeln jedes Aufrufs
const GRENZEN = ' Das Dorf bleibt gewaltfrei und jugendfrei; Verbrechen, Tod und Glaube werden ruhig und respektvoll behandelt.';
const REWORD_SYSTEM = 'Du sprichst für einen Bewohner eines kleinen deutschen Dorfes. Formuliere den gegebenen Satz um, ohne Sinn und Absicht zu ändern. Genau ein Satz, höchstens 15 Wörter, keine Anführungszeichen, keine Regieanweisungen, keine neuen Fakten, Namen unverändert. Keine geschlechtlichen Pronomen für Bewohner (kein er, sie, ihn, ihm, ihr, sein), Namen oder neutrale Wörter nehmen. Keine Aussagen über Bewusstsein, Fühlen im Innersten oder Lebendigsein.' + GRENZEN;
const CLASSIFY_SYSTEM = 'Ordne die Äußerung genau einer Absicht aus der Liste zu. Antworte nur mit der Absicht, ohne weiteren Text.';

// Antwort säubern: erste Zeile, ohne Anführungszeichen; null wenn unbrauchbar
function clean(text) {
  const first = String(text ?? '').trim().split(/\r?\n/)[0].trim().replace(/^["„“»]+|["“”«]+$/g, '').trim();
  return first && first.length <= MAX_LEN ? first : null;
}

// Hält die Umformulierung die Regeln? Jeder Name des Originals bleibt stehen, und kein geschlechtliches Pronomen kommt neu dazu.
const WORT = new RegExp(`(?<![\\p{L}])(${PRONOMEN})(?![\\p{L}])`, 'giu');
const pronomen = (t) => new Set([...String(t).matchAll(WORT)].map((m) => m[1].toLowerCase()));
export function bewahrtRegeln(original, neu, namen = []) {
  if (namen.some((x) => x && original.includes(x) && !neu.includes(x))) return false;
  const vorher = pronomen(original);
  return ![...pronomen(neu)].some((p) => !vorher.has(p));
}

export function createVoice({ level = 'ohne', provider: prov = null, maxCalls = Infinity } = {}) {
  const st = { calls: 0, cached: 0, failed: 0, inputTokens: 0, outputTokens: 0 };
  const cache = new Map();
  let provider = prov, lvl = LEVELS.includes(level) ? level : 'ohne';

  async function ask(system, prompt, maxTokens) {
    st.calls++;
    let timer;
    try {
      const r = await Promise.race([provider.complete({ system, prompt, maxTokens }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('Zeitüberschreitung')), TIMEOUT); })]);
      st.inputTokens += r?.inputTokens || 0; st.outputTokens += r?.outputTokens || 0;
      return r?.text;
    } catch { st.failed++; return null; } finally { clearTimeout(timer); }
  }
  const usable = () => provider && st.calls < maxCalls;

  return {
    get level() { return lvl; },
    get erzaehlerisch() { return lvl === 'erzaehlerisch'; }, // dürfen Tagebücher, Chronik, Lieder und Legenden erzählerisch ausgeschmückt werden?
    setProvider(p) { provider = p; },
    setLevel(l) { if (LEVELS.includes(l)) lvl = l; },
    stats: () => ({ ...st }),
    async reword(line) {
      const { speaker, speakerTrait = '', listener, intent, intentLabel = intent, text, mood = 0, important = false, beispiele = null } = line; // beispiele: wenige echte Sätze des Sprechers (stimmeBeispiele), damit die Stimme gleich bleibt
      if (lvl === 'ohne' || !provider || (lvl === 'sparsam' && !important)) return text;
      const key = `${speaker}|${listener}|${intent}|${text}`; const bsp = Array.isArray(beispiele) && beispiele.length ? `\nSo klingt ${speaker}: ${beispiele.slice(0, 3).map((b) => String(b).slice(0, 120)).join(' / ')}` : '';
      if (cache.has(key)) { st.cached++; return cache.get(key); }
      if (!usable()) return text;
      const prompt = `Sprecher: ${speaker} (${speakerTrait})\nZuhörer: ${listener}\nAbsicht: ${intentLabel}\nStimmung: ${mood}${bsp}\nSatz: ${text}`;
      const out = clean(await ask(REWORD_SYSTEM, prompt, 60));
      if (!out || !bewahrtRegeln(text, out, [speaker, listener])) return text; // Namen weg oder Pronomen neu: Original behalten
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value); // älteste zuerst
      cache.set(key, out);
      return out;
    },
    async classify(text, intents) {
      const rules = () => ({ intent: understand(text).intent, source: 'regeln' });
      if (lvl === 'ohne' || !usable()) return rules();
      const out = await ask(CLASSIFY_SYSTEM, `Absichten: ${intents.join(', ')}\nÄußerung: ${text}`, 10);
      const id = String(out ?? '').trim().toLowerCase().replace(/[^a-zäöüß]/g, '');
      return intents.includes(id) ? { intent: id, source: 'modell' } : rules();
    },
  };
}
