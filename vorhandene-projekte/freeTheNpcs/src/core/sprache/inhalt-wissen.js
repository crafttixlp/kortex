// Gesprächsinhalt für Wissen und Werke: Reisen ins Nachbardorf, Bücher, Kunstwerke, Vorbilder. Jeder Inhalt zeigt auf echten Zustand (state.wissen).
// Liest nur, verändert nichts, zieht keine Zufallszahlen. Arten beginnen mit „w-“, Belege haben den Typ „wlauf“.
import { wissenAn } from '../wissen-basis.js';
import { bewundert } from '../vorbild.js';
import { hobbyLabel, faktText } from '../buch.js';
import { lessonText } from '../learning.js';
import { werkWort } from '../werk.js';

export const WISSEN_THEMEN = ['reise', 'buch', 'werk', 'vorbild'];
const ref = (sub, id, npc) => ({ typ: 'wlauf', sub, id, npc });

export function wissenFakten(state, sp, li, topic) {
  const W = state.wissen; if (!wissenAn(state) || !W) return null;
  const wer = sp.name;
  switch (topic?.kind) {
    case 'reise': {
      const x = W.nach.find((n) => n.id === topic.id); if (!x) return null;
      return [{ art: 'w-reise', sub: x.art, s2: x.sub, host: x.host, beruf: x.beruf, ort: W.ort.name, ueber: x.ueber, wer, ref: ref('reise', x.id, wer) }];
    }
    case 'buch': {
      const b = W.buecher.find((x) => x.id === topic.id); if (!b) return null;
      const was = b.art === 'hobby' ? hobbyLabel(b.thema) : b.art === 'lektion' ? lessonText({ ...b.lehre, weight: b.lehre.good ? 1 : -1 }) : faktText(b.fakt);
      return [{ art: 'w-buch', sub: topic.sub === 'eigen' ? 'eigen' : 'gelesen', titel: b.titel, urheber: b.urheber, bart: b.art, was, wer, ref: ref('buch', b.id, wer) }];
    }
    case 'werk': {
      const w = W.werke.find((x) => x.id === topic.id); if (!w) return null;
      return [{ art: 'w-werk', sub: topic.sub, titel: w.titel, urheber: w.urheber, wart: w.art, wort: werkWort(w.art), wer, ref: ref('werk', w.id, wer) }];
    }
    case 'vorbild': {
      if (topic.sub === 'enttaeuscht') { const e = W.enttaeuscht[wer]; return e ? [{ art: 'w-vorbild', sub: 'enttaeuscht', wen: e.wen, grund: e.grund, wer, ref: ref('vorbild', null, wer) }] : null; }
      const v = bewundert(W, wer); return v ? [{ art: 'w-vorbild', sub: 'lob', wen: v.wen, grund: v.grund, wer, ref: ref('vorbild', null, wer) }] : null;
    }
    default: return null;
  }
}
// Beleg: zeigt der Verweis auf etwas, das es noch gibt?
export function wissenBeleg(state, r) {
  const W = state.wissen; if (!wissenAn(state) || !W) return null;
  switch (r.sub) {
    case 'reise': return W.nach.find((x) => x.id === r.id) ?? null;
    case 'buch': return W.buecher.find((x) => x.id === r.id) ?? null;
    case 'werk': return W.werke.find((x) => x.id === r.id) ?? null;
    case 'vorbild': return bewundert(W, r.npc) ?? W.enttaeuscht[r.npc] ?? null;
    default: return null;
  }
}
