// Erfinden mit Sprachmodell: das Modell denkt sich für einen Bewohner etwas Neues aus und liefert es als JSON.
// Dieses Modul prüft streng (pruefeErfindung) und reicht das Ergebnis über `aufnehmen` weiter; state ändert es nie selbst.
import { ERF_ARTEN, ERF_ORTE, ERF_ORT_TEXT, ERF_WIRKUNG, ERF_SUMME_MAX, ERF_NAME_MAX, ERF_VERB_MAX, ERF_GRUND_MAX, ERF_PREIS, pruefeErfindung } from '../core/erfindung-form.js';
import { ACTIVITIES } from '../core/hobbies.js';

const STANDARD_NAMEN = ACTIVITIES.flatMap((a) => [a.id, a.label]);
const BEDARF = [['hunger', 'hungrig'], ['energy', 'müde'], ['social', 'einsam'], ['fun', 'gelangweilt']];

// Kurzer Lagetext über den Bewohner, nur aus vorhandenen Feldern, ohne geschlechtliche Pronomen.
export function lageText(state, npc) {
  const n = npc ?? {}, t = [];
  const trait = Array.isArray(n.trait) ? n.trait.join(', ') : n.trait;
  t.push(`${n.name ?? 'Ein Bewohner'}${n.age != null ? `, ${n.age} Jahre` : ''}${trait ? `, Wesen: ${trait}` : ''}.`);
  if (n.beruf?.name) t.push(`Beruf: ${n.beruf.name}.`);
  const kann = Object.keys(n.hobbies ?? {}).slice(0, 6);
  const tun = [n.hobby, ...kann].filter((x, i, a) => x && a.indexOf(x) === i);
  if (tun.length) t.push(`Tätigkeiten: ${tun.join(', ')}.`);
  if (n.needs && typeof n.needs === 'object') {
    const mangel = BEDARF.filter(([k]) => Number(n.needs[k]) < 40).map(([, w]) => w);
    t.push(mangel.length ? `Gerade: ${mangel.join(', ')}.` : 'Gerade: nichts drückt.');
  }
  if (n.goal?.kind) t.push(`Vorhaben: ${n.goal.kind}.`);
  if (Number.isFinite(n.money)) t.push(`Geld: ${Math.round(n.money)}.`);
  if (state?.wetter?.art) t.push(`Wetter: ${state.wetter.art}.`);
  const namen = (state?.erfindungen ?? []).map((e) => e?.name).filter(Boolean);
  if (namen.length) t.push(`Schon erfunden (nicht wiederholen): ${namen.join(', ')}.`);
  return t.join(' ').slice(0, 600);
}

const bereich = ([lo, hi]) => `${lo} bis ${hi}`;
export const ERFINDEN_SYSTEM = [
  'Du bist Einfallsgeber für einen Bewohner eines kleinen deutschen Dorfes mit Park samt Teich, Marktplatz, Bäckerei, Büro und Wohnhäusern.',
  'Die Welt ist schlicht und ländlich: keine Technik, keine Magie, keine Gewalt.',
  'Denke dir aus der Lage des Bewohners etwas völlig Neues aus, das er tun könnte.',
  'Antworte NUR mit einem einzigen JSON-Objekt, ohne Text davor oder danach und ohne Code-Zäune.',
  'Felder:',
  `- art: eine von ${ERF_ARTEN.join(', ')}`,
  `- name: neuer Name, ${ERF_NAME_MAX} Zeichen höchstens. Er darf nicht in der Liste vorhandener Namen stehen und kein gewöhnliches Hobby sein (Angeln, Gärtnern, Zeichnen, Spazieren, Backen, Musizieren, Schach, Lesen).`,
  `- verb: was der Bewohner tut, dritte Person ohne Pronomen (kein er, sie, ihn, ihm, ihr, sein), ${ERF_VERB_MAX} Zeichen höchstens, z. B. "baut Flöße am Teich"`,
  `- ort: einer von ${ERF_ORTE.map((o) => `${o} (${ERF_ORT_TEXT[o]})`).join(', ')}`,
  '- solo: true wenn allein, false wenn mit anderen',
  `- wirkung: Objekt je Stunde mit ganzen Zahlen ${Object.entries(ERF_WIRKUNG).map(([k, b]) => `${k} ${bereich(b)}`).join(', ')}; mindestens ein Wert größer als 0, Summe der positiven Werte höchstens ${ERF_SUMME_MAX}`,
  `- ware: null oder { "name": höchstens 20 Zeichen, "preis": ganze Zahl ${bereich(ERF_PREIS)} }; die Ware wird nur beschrieben (Name in Texten), sie wird im Dorf nicht gehandelt`,
  `- grund: kurze Begründung, ${ERF_GRUND_MAX} Zeichen höchstens`,
  'Beispiel:',
  JSON.stringify({ art: 'handwerk', name: 'Floßbau', verb: 'baut Flöße am Teich', ort: 'relax', solo: true, wirkung: { fun: 18, social: 2, energy: -4, hunger: -2 }, ware: { name: 'Kleines Floß', preis: 8 }, grund: 'Am Teich fehlt ein Boot, und Basteln macht Freude.' }),
].join('\n');

// Holt das erste ausgewogene {...} aus der Antwort; Objekt oder null. Kein eval.
export function leseErfindung(text) {
  const s = String(text ?? '');
  for (let a = s.indexOf('{'); a !== -1; a = s.indexOf('{', a + 1)) {
    let tiefe = 0, imText = false, esc = false;
    for (let i = a; i < s.length; i++) {
      const c = s[i];
      if (imText) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') imText = false; continue; }
      if (c === '"') imText = true;
      else if (c === '{') tiefe++;
      else if (c === '}' && --tiefe === 0) {
        try { const o = JSON.parse(s.slice(a, i + 1)); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch { /* nächster Anfang */ }
        break;
      }
    }
  }
  return null;
}

export async function erfindeMitModell({ state, npc, provider, aufnehmen, versuche = 2, maxTokens = 300, timeout = 12000 } = {}) {
  if (!provider || typeof provider.complete !== 'function') return { ok: false, grund: 'kein-anbieter' };
  let inputTokens = 0, outputTokens = 0, hinweis = '', letzt = { grund: 'unlesbar' };
  const namenVergeben = [...(state?.erfindungen ?? []).map((e) => e?.name).filter(Boolean), ...STANDARD_NAMEN];
  for (let v = 1; v <= Math.max(1, versuche); v++) {
    const prompt = `${lageText(state, npc)}\n\nDenke dir etwas Neues für diesen Bewohner aus.${hinweis}`;
    let timer, r;
    try {
      r = await Promise.race([provider.complete({ system: ERFINDEN_SYSTEM, prompt, maxTokens }), new Promise((_, no) => { timer = setTimeout(() => no(new Error('Zeitüberschreitung')), timeout); })]);
    } catch (e) {
      return { ok: false, grund: e?.message === 'Zeitüberschreitung' ? 'zeit' : 'kein-anbieter', fehler: [String(e?.message ?? e)], inputTokens, outputTokens }; // bis dahin verbrauchte Tokens zählen mit
    } finally { clearTimeout(timer); }
    inputTokens += r?.inputTokens || 0; outputTokens += r?.outputTokens || 0;
    if (state?.npcs && !state.npcs.includes(npc)) return { ok: false, grund: 'weg', fehler: ['Bewohner nicht mehr im Dorf'], inputTokens, outputTokens }; // während der Anfrage gestorben oder gegangen
    const roh = leseErfindung(r?.text);
    if (!roh) { letzt = { grund: 'unlesbar' }; hinweis = '\n\nDie letzte Antwort war kein lesbares JSON-Objekt. Antworte nur mit einem JSON-Objekt.'; continue; }
    const p = pruefeErfindung(roh, { namenVergeben });
    if (!p.ok) { letzt = { grund: 'ungueltig', fehler: p.fehler }; hinweis = `\n\nDie letzte Antwort war fehlerhaft. Fehler: ${p.fehler.join(', ')}. Mache es richtig und halte dich an die Regeln.`; continue; }
    let res;
    try { res = aufnehmen ? aufnehmen(state, npc, p.erf, { quelle: 'modell' }) : { ok: true, erf: p.erf }; } catch (e) { res = { ok: false, fehler: [String(e?.message ?? e)] }; }
    if (res?.ok === false) return { ok: false, grund: 'abgelehnt', fehler: res.fehler, inputTokens, outputTokens };
    return { ok: true, erf: res?.erf ?? p.erf, versuche: v, inputTokens, outputTokens };
  }
  return { ok: false, ...letzt, inputTokens, outputTokens };
}

// Kostenbremse: höchstens proTag Modell-Erfindungen je Dorftag.
export function erfindenBudget({ proTag = 3 } = {}) {
  let tag = null, n = 0;
  const gleich = (t) => { if (t !== tag) { tag = t; n = 0; } };
  return { darf: (t) => (t === tag ? n : 0) < proTag, zaehle(t) { gleich(t); n++; }, stand: () => ({ tag, genutzt: n, proTag }) };
}
