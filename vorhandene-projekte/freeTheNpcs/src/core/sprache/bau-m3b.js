// Satzbau für Menschlicher Teil 3b: Freundeskreis, Außenseiter, eigene Lieder, Neugier, Rückblick, dazu die Reaktionen darauf.
// Wie bau-m3.js: Listen von Fassungen je Satz; keine Zufallszahlen, keine Pronomen für Bewohner (er, sie, ihn, ihr).
import { FRAGE, antwortAuf } from '../m3-neugier.js';
import { weltTeile, weltReaktion } from './bau-welt.js';

const liste = (namen) => (namen.length > 1 ? `${namen.slice(0, -1).join(', ')} und ${namen.at(-1)}` : namen[0]);

export function m3bTeile(f) {
  switch (f.art) {
    case 'kreis': return f.k === 'andere' && f.x ? [
      [`${f.x} gehört nicht so recht zu uns.`, `${f.x} steht ein bisschen am Rand.`],
      f.warm ? [`Vielleicht sollten wir ${f.x} mal einladen.`, `Wir sollten ${f.x} mehr einbeziehen.`] : ['Wir bleiben wohl lieber unter uns.', 'Bei uns passt es eben so, wie es ist.']] : [
      ['Ich bin froh, dass wir zusammenhalten.', 'Bei uns passt es einfach.', 'Wir sind ein gutes Team.'],
      f.namen?.length ? [`Mit ${liste(f.namen)} verstehe ich mich einfach gut.`, `${liste(f.namen)} gehört ja auch zu uns.`] : null,
      f.wir >= 60 ? ['Ohne euch wäre es nur halb so schön.', 'Auf unseren Kreis lasse ich nichts kommen.'] : null];
    case 'aussen': return f.ton === 'vorsichtig'
      ? [['Ich weiß nicht, ob ich störe.', 'Ich halte mich lieber im Hintergrund.'], ['Ich gehöre nirgends so richtig dazu.', 'Bei den anderen gibt es Kreise, bei mir nicht.']]
      : [['Ich brauche die anderen sowieso nicht.', 'Ich komme auch gut allein zurecht.'], ['Mich fragt ja doch keiner.', 'Soll doch jeder einen Kreis haben, ich nicht.']];
    case 'lied': return [['Ich habe ein Lied gemacht.', 'Hör mal, ein Lied von mir.'], [`So geht es: ${f.text}`]];
    case 'neugier': return [(f.k === 'nachhaken' ? FRAGE.nachhaken(f.hobby) : FRAGE[f.k] ?? FRAGE.neuigkeit)];
    case 'rueckblick': return [['Wenn ich so zurückschaue, hat sich viel verändert.', 'Ich merke gerade, wie sehr ich mich verändert habe.', 'Manchmal denke ich an früher.'], [f.saetze[0]], f.saetze[1] ? [f.saetze[1]] : null];
    default: return weltTeile(f);
  }
}

const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers (Sprachkern); undefined, wenn das Thema nicht von hier ist
export function m3bReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'kreis': return f.k === 'andere' ? R('nachdenken', w('re-m3b-ka', ['Vielleicht hast du recht.', 'Darüber habe ich noch nie nachgedacht.', 'Man sollte niemanden ausschließen.'])) : R('erwidern', w('re-m3b-kw', ['Ja, das spüre ich auch.', 'Bei uns passt es wirklich.', 'Das sehe ich genauso.']));
    case 'aussen': return R('beistehen', w('re-m3b-au', ['Das tut mir leid. Komm doch gern mal dazu.', 'So darf es nicht bleiben. Du kannst gern mitkommen.', 'Ich merke, dass du dich zurückziehst. Komm doch einfach mit.']));
    case 'lied': return R('freuen', w('re-m3b-li', ['Das ist schön geworden.', 'Danke, das hat mich berührt.', 'Das Lied gefällt mir.']));
    case 'neugier': { const a = antwortAuf(K.state, K.li, K.sp, { sub: f.k, hobby: prev.fakten[0].ref?.typ === 'hobby' ? prev.fakten[0].ref.id : null }); return a ? R('antwort', w(`re-m3b-ng-${f.k}`, [a.text])) : R('ausweichen', w('re-m3b-ng-0', ['Da fällt mir gerade nichts ein.', 'Dazu gibt es nicht viel zu sagen.'])); }
    case 'rueckblick': return R('verstehen', w('re-m3b-rb', ['Das kann ich gut nachvollziehen.', 'Man verändert sich eben.', 'Das merkt man dir an.']));
    default: return weltReaktion(prev, K);
  }
}
