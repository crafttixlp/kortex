// Satzbausteine für Kultur: Sprüche, Witze, Lieder und Bräuche. Platzhalter: {A} Erfinder, {X} eine echte Person aus dem Anlass, {f} das Gefühl,
// {h} das Hobby ({v} als Verb, {w} schönstes Stück, {k} Kostprobe), {l} eine Lehre. Bausteine mit {X} brauchen eine Person im Anlass. Keine Pronomen für Bewohner (Tests prüfen das).
import { pick } from './rng.js';

export const KINDS = {
  spruch: { label: 'Redewendung', art: 'eine Redewendung' },
  witz: { label: 'Witz', art: 'einen Witz' },
  lied: { label: 'Lied', art: 'ein Lied' },
  brauch: { label: 'Brauch', art: 'einen Brauch' },
};
export const FEEL_NOUN = { freude: 'Freude', trauer: 'Trauer', aerger: 'Ärger', angst: 'Angst', stolz: 'Stolz', einsamkeit: 'Einsamkeit', dankbarkeit: 'Dankbarkeit', eifersucht: 'Eifersucht' };
export const FEEL_WHY = { freude: 'ist bester Laune', trauer: 'ist traurig', aerger: 'ist ziemlich verärgert', angst: 'hat Angst gehabt', stolz: 'ist stolz auf sich', einsamkeit: 'fühlt sich einsam', dankbarkeit: 'ist dankbar', eifersucht: 'ist eifersüchtig' };
// Welche Art zu welchem Anlass passt (Gewichte)
export const KIND_WEIGHTS = { gefuehl: { spruch: 3, lied: 2, witz: 1 }, ereignis: { witz: 3, spruch: 2, brauch: 2 }, hobby: { lied: 3, brauch: 2, spruch: 1 }, lehre: { spruch: 3, brauch: 2 } };

const SPRUCH_FEEL = {
  aerger: ['Wer sich ärgert, dreht erst eine Runde um den Marktplatz.', 'Ärger ist wie {X} am Morgen: laut und schnell vorbei.'],
  trauer: ['Nach jedem Regen gibt es wieder Brot.', 'Trauer ist wie {X} im Park: wer geht, kommt auch wieder heim.'],
  freude: ['Freude teilt man wie Kuchen.', 'Wer lacht, hat schon halb gewonnen.'],
  angst: ['Hinter jedem Schreck wartet ein warmer Ofen.', 'Angst ist ein schlechter Wegweiser, das weiß auch {X}.'],
  stolz: ['Stolz kommt vor dem Kuchen.', 'Wer stolz ist, trägt den Kopf wie {X} den Korb.'],
  einsamkeit: ['Allein schmeckt selbst das beste Brot nur halb.', 'Gegen Einsamkeit hilft nur ein Gespräch, am besten mit {X}.'],
  dankbarkeit: ['Ein Danke wiegt mehr als ein Brot.', 'Dankbarkeit macht hell, das sieht man an {X}.'],
  eifersucht: ['Eifersucht sitzt mit am Tisch und zahlt nie.', 'Eifersucht ist wie Regen auf frischem Brot.'],
};
const T = {
  spruch: {
    ereignis: ['Das war wieder ein Tag wie mit {X}.', 'Erst reden, dann machen, so wie bei {X}.', 'Was heute geschieht, steht morgen in der Chronik.', 'So ist es eben in Kleinfeld: erst Staunen, dann Kuchen.'],
    hobby: ['Beim {h} vergisst man die Zeit.', 'Ohne {h} wäre Kleinfeld ärmer.', 'Wer gern {v}, dem wird nie langweilig.'],
    lehre: ['Merke dir: „{l}“', 'Alte Dorfweisheit: „{l}“'],
  },
  witz: {
    gefuehl: ['Sagt {f} zur Müdigkeit: „Gehen wir zu {X}!“ Sagt die Müdigkeit: „Nein, dort redet man nur.“', 'Warum ist {f} im Dorf so selten allein? Weil der Marktplatz immer Gesellschaft sucht.'],
    ereignis: ['Fragt {X}: „Wer hat das Brot gegessen?“ Antwortet der Marktplatz: „Ich war es nicht, ich stehe nur herum.“', 'Kommt ein Gerücht in die Bäckerei und bestellt nichts. Sagt der Bäcker: „Du bist doch schon überall gewesen.“', 'Was ist schneller als jedes Gerücht? Ein Gerücht, das {A} erzählt.'],
    hobby: ['Fragt jemand: „Wann hört {A} mit dem {h} auf?“ Antwort: „Wenn der Tag zu Ende ist. Dann fängt es im Traum wieder an.“'],
    lehre: ['Sagt die Lehre zum Dorf: „Ich komme immer zu spät.“ Sagt das Dorf: „Das macht nichts, wir sind es auch.“'],
  },
  lied: {
    gefuehl: ['La, la, la, heute singen wir von {f}, und der ganze Marktplatz singt mit.', 'Oh {f}, oh {f}, bleib nicht zu lang, sonst singt dir {X} noch ein Lied davon.'],
    ereignis: ['Hey, hey, was war das heute mit {X}, ein Tag, den man nie vergisst.', 'Ein Lied vom Tag, an dem alles anders kam, singt {A} auf dem Marktplatz.'],
    hobby: ['Beim {h} summt {A} eine Weise, die schon das ganze Dorf mitsummt.', 'Hoch das {h}, tief das Glas, in Kleinfeld macht es allen Spaß.'],
    lehre: ['Ein Lied für alle, die daraus lernen: „{l}“'],
  },
  brauch: {
    gefuehl: ['Wenn {f} im Dorf ist, gibt es einen Kuchen für alle, die zuhören.', 'Wer {f} spürt, klopft dreimal an die Bäckertür und lädt jemanden ein.'],
    ereignis: ['Wer etwas Besonderes erlebt, erzählt es als Erstes {X}.', 'Zum Gedenken an so einen Tag stellt man ein Licht ins Fenster.'],
    hobby: ['Wer gern {v}, bringt am Samstag {k} mit.', 'Wer gern {v}, zeigt zum Dorfjahr {w}.'],
    lehre: ['Wer etwas gelernt hat, sagt es beim Essen laut: „{l}“', 'Jede Lehre wird einmal im Dorf vorgelesen.'],
  },
};

// Hobby als Verb ({v}), schönstes Stück ({w}) und Kostprobe ({k}), nach der Bezeichnung des Hobbys
const HV = { Angeln: 'angelt', Gärtnern: 'gärtnert', Zeichnen: 'zeichnet', Spazieren: 'spazieren geht', Backen: 'backt', Musizieren: 'musiziert', Schach: 'Schach spielt', Lesen: 'liest' };
const HW = { Angeln: 'den größten Fang', Gärtnern: 'die schönste Blume', Zeichnen: 'das schönste Bild', Spazieren: 'den schönsten Weg', Backen: 'den besten Kuchen', Musizieren: 'das schönste Lied', Schach: 'die beste Partie', Lesen: 'das liebste Buch' };
const HK = { Angeln: 'einen Fisch', Gärtnern: 'ein paar Blumen', Zeichnen: 'eine Zeichnung', Spazieren: 'einen schönen Stein vom Weg', Backen: 'ein Stück Kuchen', Musizieren: 'ein neues Lied', Schach: 'ein Schachrätsel', Lesen: 'ein gutes Buch' };
const fill = (s, d) => s.replace(/\{(\w)\}/g, (_, k) => ({ v: HV[d.h] ?? `${d.h ?? ''} macht`, w: HW[d.h] ?? 'das schönste Stück', k: HK[d.h] ?? 'eine Kostprobe' })[k] ?? d[k] ?? '');
// Wählt einen Baustein passend zu Art und Anlass; { A, X, f, h, l } sind die echten Angaben, X darf fehlen
export function makeText(state, kind, anlass, d, used = []) {
  const pool = kind === 'spruch' && anlass === 'gefuehl' ? SPRUCH_FEEL[d.feeling] : T[kind]?.[anlass] ?? [];
  const fresh = pool.filter((s) => !used.includes(fill(s, d))); // jeden Wortlaut gibt es nur einmal
  const ok = fresh.filter((s) => d.X || !s.includes('{X}'));
  const list = ok.length ? ok : fresh.filter((s) => !s.includes('{X}'));
  return list.length ? fill(pick(state, list), d) : null;
}
