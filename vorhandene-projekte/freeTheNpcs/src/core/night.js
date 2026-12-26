// Einmal pro Nacht: Erinnerungen, Lehren, Hobbys und Beziehungen verändern sich über Nacht.
import { lebhaft, LEBHAFT } from './dorfleben.js';
import { decay, condense } from './memory.js';
import { fadeLessons } from './learning.js';
import { nightlyInfluence } from './influence.js';
import { activity, fadeHobbies } from './hobbies.js';
import { drift } from './relations.js';
import { hobbyDropped } from './hobbyplay.js';
import { noteStageChange } from './social.js';
import { checkGoal, pickGoal } from './inner.js';
import { PLAYER, emitInfluence } from './util.js';
import { ageItems } from './village.js';
import { traumen } from './traum.js';
import { menschNacht } from './menschlich.js';
import { gehirnNacht } from './gehirn/index.js';
import { rauschNacht } from './rausch.js';

// Einmal pro Nacht: Erinnerungen verblassen und verdichten sich, Beziehungen ohne Kontakt kühlen ab.
// Wer leicht vergibt, vergisst schneller. Wer nachtragend ist, behält länger.
export function nightly(state, n) {
  const forgive = n.forgive || 1;
  decay(n.mem, 1, forgive / (n.grudge || 1));
  condense(n.mem, state.t);
  fadeLessons(n, 1);
  ageItems(n, state.t);
  const note = nightlyInfluence(state, n);
  if (note) emitInfluence(state, { type: 'vorbild', actor: n.name, about: note.about, reason: note.reason, text: `${n.name} nimmt sich ${note.about} zum Vorbild` });
  const lost = fadeHobbies(state, n);
  if (lost) hobbyDropped(state, n, activity(lost));
  for (const c of drift(n.rel, 1, state.t, { forgive, fade: lebhaft(state) ? LEBHAFT.fade : 1 })) {
    if (state.t - (n.rel[c.other].lastContact ?? -Infinity) < 3 * 1440) continue; // nur melden, wenn man sich wirklich aus den Augen verlor
    noteStageChange(state, n, c.other, { changed: true, after: c.after }, `hatte lange wenig mit ${c.other === PLAYER ? 'dir' : c.other} zu tun`);
  }
  checkGoal(state, n); // Gefühle klingen stündlich ab (inner.js), Ziele prüft die Nacht
  pickGoal(state, n, state.npcs);
  traumen(state, n); // aus Gefühlen und Erinnerungen des Tages
  menschNacht(state, n); // Rückblick auf Entscheidungen, Selbstbild am Abend, Erinnerung driftet
  gehirnNacht(state, n); // Wiederholung im Schlaf, Vergessen, Beschneiden, Eigenständigkeit (gehirn/)
  rauschNacht(state, n); // der Kater nach einem schweren Abend
}
