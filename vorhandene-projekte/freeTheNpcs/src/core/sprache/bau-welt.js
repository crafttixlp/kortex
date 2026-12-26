import { jahrTeile, jahrReaktion } from './bau-jahr.js';
import { artikel } from './grammatik.js';
// Satzbau für Dinge, Sehen und Hören, Körpergefühl (wie bau-m3b.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
const KOERPER = {
  kalt: [['Mir ist furchtbar kalt.', 'Ich friere schon die ganze Zeit.'], ['Ich suche ein Feuer zum Aufwärmen.', 'Ich brauche dringend etwas Warmes.']],
  schmerz: [['Mir tut etwas weh.', 'Ich habe Schmerzen.'], ['Ich passe heute besser auf mich auf.', 'Ich gehe es heute ruhig an.']],
  dunkel: [['Im Dunkeln ist mir mulmig.', 'Die Dunkelheit macht mir zu schaffen.'], ['Ich gehe lieber nicht allein hinaus.', 'Mit Licht und Gesellschaft ginge es besser.']],
  laut: [['Es ist mir gerade zu laut und zu eng.', 'Hier ist mir zu viel los.'], ['Ich brauche etwas Ruhe.', 'Ich ziehe mich gleich zurück.']],
};
// Geschlecht eines Dings aus Art oder Name (Dinge ohne Artikel im Namen: „Feuerstelle“); unbekannt: null
const GENUS = [[/bank$|stelle$|orgel$|kiste$|truhe$|lampe$|laterne$|uhr$/, 'f'], [/tisch$|brunnen$|ofen$|ball$|stuhl$|baum$|turm$|weg$|teich$|garten$|schrank$/, 'm'], [/beet$|feuer$|haus$|bett$|tor$|regal$|klavier$|rad$/, 'n']];
const genusVon = (f) => GENUS.find(([re]) => re.test(String(f.dart ?? '').toLowerCase()) || re.test(String(f.name ?? '').toLowerCase()))?.[1] ?? null;
// Ding mit Artikel in den vier Formen; ohne bekanntes Geschlecht als „das Ding „Name““
function dingForm(f) {
  const g = genusVon(f), n = f.name;
  if (!g) { const x = `Ding „${n}“`; return { nom: `das ${x}`, akk: `das ${x}`, dat: `dem ${x}`, zu: `zu dem ${x}` }; }
  const a = (k) => `${artikel('def', g, k)} ${n}`, dat = a('dat');
  return { nom: a('nom'), akk: a('akk'), dat, zu: { m: 'zum', n: 'zum', f: 'zur' }[g] + ` ${n}` };
}
const WIRKUNG = { sitzen: ['Dort kann ich gut ausruhen.', 'Dort sitze ich gern in Ruhe.'], ruhen: ['Dort kann ich gut ausruhen.', 'Dort komme ich zur Ruhe.'], waermen: ['Dort wird mir schön warm.', 'Dort wärme ich mich gern auf.'], spielen: ['Das macht mir einfach Spaß.', 'Dabei vergesse ich die Zeit.'], trinken: ['Dort tut ein Schluck frisches Wasser gut.', 'Dort erfrische ich mich gern.'], anschauen: ['Dort kann ich gut abschalten.', 'Dort schaue ich gern eine Weile zu.'], musizieren: ['Dabei kann ich gut abschalten.', 'Dabei gehen mir die Sorgen aus dem Kopf.'], arbeiten: ['Dort geht mir die Arbeit leicht von der Hand.', 'Dort kann ich in Ruhe arbeiten.'], nehmen: ['Das tut mir einfach gut.', 'Ich habe es gern in der Nähe.'] };
export function weltTeile(f) {
  switch (f.art) {
    case 'ding': { const d = dingForm(f), W = WIRKUNG[(f.kann ?? [])[0]] ?? ['Dort kann ich gut abschalten.', 'Das tut mir einfach gut.'];
      return [f.lieb ? [`${d.akk[0].toUpperCase()}${d.akk.slice(1)} mag ich am liebsten.`, `Am liebsten gehe ich ${d.zu}.`] : [`Ich habe ${d.akk} ausprobiert.`, `Mit ${d.dat} habe ich schon Erfahrung.`], f.gut ? W : ['Es war nicht so mein Ding.', 'Ich weiß noch nicht, ob es mir liegt.']]; }
    case 'platz': return [[`Am wohlsten fühle ich mich ${f.text}.`, `Mein Lieblingsplatz ist ${f.text}.`], ['Dort komme ich zur Ruhe.', 'Dort geht es mir einfach gut.']];
    case 'koerper': return KOERPER[f.k] ?? null;
    case 'gehoert': return f.mit ? [[`Ich habe euch vorhin ${f.verb} hören.`], ['Das ging mir ziemlich nahe.', 'Das wollte ich ansprechen.']]
      : [[`Ich habe vorhin ${f.nomen} gehört${f.about ? ` zwischen ${f.wer} und ${f.about}` : f.wer ? ` bei ${f.wer}` : ''}.`, `Ich habe vorhin etwas mitbekommen: ${f.nomen}${f.wer ? ` bei ${f.wer}` : ''}.`], ['Man hat es weit gehört.', 'Ich weiß nicht, was los war.']];
    default: return jahrTeile(f);
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function weltReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'ding': return R('erwidern', w('re-welt-di', ['Das probiere ich auch einmal aus.', 'Da sollte ich öfter hingehen.', 'Das klingt gut.']));
    case 'platz': return R('erwidern', w('re-welt-pl', ['Dort mag ich es auch.', 'Das kann ich verstehen.', 'Das ist wirklich ein schöner Platz.']));
    case 'koerper': return R('beistehen', w(`re-welt-ko-${f.k}`, f.k === 'kalt' ? ['Komm, wärm dich auf.', 'Geh ans Feuer, das hilft.'] : f.k === 'schmerz' ? ['Pass gut auf dich auf.', 'Ruh dich aus.'] : f.k === 'dunkel' ? ['Ich begleite dich gern.', 'Mit mir zusammen ist es nicht so schlimm.'] : ['Dann lass uns woanders hingehen.', 'Das kann ich verstehen.']));
    case 'gehoert': return R('nachdenken', w('re-welt-ge', ['Das habe ich auch gehört.', 'Hoffentlich wird es wieder gut.', 'Da sollte man sich nicht einmischen.']));
    default: return jahrReaktion(prev, K);
  }
}
