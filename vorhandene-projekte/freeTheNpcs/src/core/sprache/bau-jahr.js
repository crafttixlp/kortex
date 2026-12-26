import { wissenTeile, wissenReaktion } from './bau-wissen.js';
import { lebenTeile, lebenReaktion } from './bau-leben.js';
import { feinTeile, feinReaktion } from './bau-fein.js';
import { v2Teile, v2Reaktion } from './bau-v2.js';
import { v3Teile, v3Reaktion } from './bau-v3.js';
import { erwTeile, erwReaktion } from './bau-erw.js';
import { tiefTeile, tiefReaktion } from './bau-tief.js';
import { weltlaufTeile, weltlaufReaktion } from './bau-selbst.js';
import { v1Teile, v1Reaktion } from './bau-v1.js';
import { zusTeile, zusReaktion } from './bau-zus.js';
import { stimmenTeile, stimmenReaktion } from './bau-stimmen.js';
// Satzbau für den Jahreslauf (wie bau-welt.js: Listen von Fassungen je Satz). Keine Zufallszahlen, keine Pronomen für Bewohner.
const JETZT = [
  [['Endlich wird es wieder grün.', 'Der Frühling ist da, überall wächst etwas.'], ['Das ist meine liebste Jahreszeit.', 'Ich mag es, wenn alles neu beginnt.'], ['Es wird Zeit, dass es wärmer wird.', 'Nach dem Winter tut das Licht gut.']],
  [['Die Tage sind jetzt herrlich lang.', 'Im Sommer hält man es draußen bis in den Abend aus.'], ['Der Sommer ist meine liebste Zeit.', 'Ich könnte den ganzen Tag draußen sein.'], ['Nur die Hitze mag ich nicht immer.', 'Für mich dürfte es etwas kühler sein.']],
  [['Es wird früher dunkel, der Herbst ist da.', 'Das Obst ist reif, der Herbst ist da.'], ['Der Herbst ist meine liebste Zeit.', 'Ich mag die Ernte und die klaren Abende.'], ['Jetzt muss man an den Winter denken.', 'Bald wächst draußen nichts mehr.']],
  [['Es ist kalt geworden, der Winter ist da.', 'Draußen wächst jetzt kaum noch etwas.'], ['Ich mag den Winter, wenn es still wird.', 'Im Winter rücken alle näher zusammen.'], ['Hoffentlich geht der Winter schnell vorbei.', 'Ohne Holz und Vorrat wäre das Wetter kaum zu ertragen.']],
];
export function jahrTeile(f) {
  switch (f.art) {
    case 'jahreszeit': return f.sub === 'freude'
      ? [[`Ich freue mich auf ${f.was}.`, `Ich zähle schon die Tage bis ${f.dat}.`], ['Das ist meine liebste Jahreszeit.', 'Darauf warte ich jedes Jahr.']]
      : [JETZT[f.z][0], f.lieb ? JETZT[f.z][1] : JETZT[f.z][2]];
    case 'vorrat': return f.sub === 'froh'
      ? [['Mein Vorrat ist gut gefüllt.', 'Ich habe genug für die kalten Tage zurückgelegt.'], ['Das beruhigt mich.', 'Damit kann der Winter kommen.']]
      : [['Ich mache mir Sorgen um den Winter.', 'Mein Vorrat reicht nicht weit.'], [f.e < 1 ? 'Ich habe fast nichts mehr im Haus.' : 'Ich habe nur noch wenig im Haus.'], ['Nächstes Jahr sorge ich früher vor.', 'Ich sollte mehr Holz und Essen zurücklegen.']];
    case 'feiertag': return f.sub === 'vorschlag'
      ? [[`Ich möchte ${f.anlass} feiern: ${f.name}.`, `Wie wäre es mit einem Fest für ${f.anlass}?`], ['Kommst du dazu?', 'Es wäre schön, wenn du dabei wärst.']]
      : f.sub === 'vor' ? [[`Bald ist ${f.name}.`, `Bald feiern wir wieder ${f.name}.`], [`Ich freue mich darauf, ${f.anlass} zu feiern.`, 'Das ist einer der schönsten Tage im Jahr.']]
        : [[`Wir haben ${f.name} gefeiert.`, `Das war ${f.name}, und es war schön.`], ['Das machen wir nächstes Jahr wieder.', f.urheber ? `Die Idee kam von ${f.urheber}.` : 'Ich denke gern daran zurück.']];
    case 'baustelle': return f.sub === 'bau'
      ? [[`Wir bauen gerade: ${f.name}.`, `Im Dorf entsteht ${f.name}.`], [`Es ist schon zu ${f.pct} Prozent fertig.`, 'Es geht Tag für Tag voran.'], ['Hilfst du mit?', 'Schau doch mal vorbei.']]
      : f.sub === 'fertig' ? [[`${f.name} ist fertig geworden.`, `${f.name} steht jetzt im Dorf.`], ['Darauf bin ich stolz.', 'Das haben wir gemeinsam geschafft.']]
        : [[`${f.name} ist leider nicht fertig geworden.`, `Mit ${f.name} hat es nicht geklappt.`], ['Das ärgert mich noch.', 'Vielleicht klappt es ein andermal.']];
    default: return wissenTeile(f) ?? lebenTeile(f) ?? feinTeile(f) ?? v2Teile(f) ?? stimmenTeile(f) ?? v1Teile(f) ?? zusTeile(f) ?? v3Teile(f) ?? erwTeile(f) ?? weltlaufTeile(f) ?? tiefTeile(f);
  }
}
const R = (art, s) => (s ? { art, s: [s] } : null);
// Reaktion des Zuhörers; undefined, wenn das Thema nicht von hier ist
export function jahrReaktion(prev, K) {
  const f = prev?.fakten?.[0]; if (!f) return undefined;
  const w = (slot, l) => K.w(slot, l, K.g?.reakt ?? null);
  switch (f.art) {
    case 'jahreszeit': return R('erwidern', w('re-jz', ['Ja, das merke ich auch.', 'Die Zeit vergeht schnell.', 'Das sehe ich genauso.']));
    case 'vorrat': return R('beistehen', w(`re-vo-${f.sub}`, f.sub === 'froh' ? ['Das freut mich für dich.', 'Gut so, dann kann nichts schiefgehen.'] : ['Das kann ich verstehen.', 'Zusammen kommen wir schon durch den Winter.', 'Ich halte die Augen offen.']));
    case 'feiertag': return R('freuen', w('re-ft', ['Da komme ich gern.', 'Das wird bestimmt schön.', 'Darauf freue ich mich auch.']));
    case 'baustelle': return R(f.sub === 'gescheitert' ? 'beistehen' : 'erwidern', w(`re-bs-${f.sub}`, f.sub === 'gescheitert' ? ['Das tut mir leid.', 'Versucht es doch noch einmal.'] : ['Ich schaue vorbei.', 'Das wird sicher gut.', 'Gute Arbeit.']));
    default: { const r = wissenReaktion(prev, K); if (r !== undefined) return r; const l = lebenReaktion(prev, K); if (l !== undefined) return l; const fr = feinReaktion(prev, K); if (fr !== undefined) return fr; const v2 = v2Reaktion(prev, K); if (v2 !== undefined) return v2; const sr = stimmenReaktion(prev, K); if (sr !== undefined) return sr; const v1r = v1Reaktion(prev, K); if (v1r !== undefined) return v1r; const v3r = v3Reaktion(prev, K); if (v3r !== undefined) return v3r; const er = erwReaktion(prev, K); if (er !== undefined) return er; const tr = tiefReaktion(prev, K); if (tr !== undefined) return tr; const zr = zusReaktion(prev, K); return zr !== undefined ? zr : weltlaufReaktion(prev, K); }
  }
}
