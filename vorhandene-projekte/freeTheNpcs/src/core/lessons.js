// Lernen aus Erfahrung: Eine Erfahrung wird zur Lehre.
import { emit } from './events.js';
import { learn, lessonText, wrongTellers } from './learning.js';
import { nudge } from './influence.js';
import { stir } from './inner.js';
import { PLAYER } from './util.js';

// ---------- Lernen ----------
// Eine Erfahrung wird zur Lehre. Nur Neues oder Umgekehrtes kommt ins Protokoll; cool = höchstens einmal am Tag je Art.
export function teach(state, n, spec, reason, cause = null, cool = false) {
  if (cool) {
    if (state.t - (n.lessonCool?.[spec.kind] ?? -Infinity) < 1440) return null;
    (n.lessonCool ??= {})[spec.kind] = state.t;
  }
  const r = learn(n, { ...spec, t: state.t, source: cause });
  if (!r.isNew && !r.flipped) return r;
  const person = ['verlass', 'korb', 'tratsch', 'fremder', 'handel', 'schulden', 'versprechen', 'verschwiegen', 'ehrlich'].includes(spec.kind) ? spec.key : null;
  emit(state, { type: 'lektion', actor: n.name, about: person, reason, text: `${n.name} lernt: ${lessonText(r.lesson)}`, cause });
  return r;
}

// Selbst Erlebtes gegen Gehörtes halten: wer Falsches über x erzählt hat, gilt als unzuverlässig.
export function experience(state, n, about, good, cause) {
  for (const teller of wrongTellers(n, about, good, state.t)) {
    nudge(n, 'tratsch', -5);
    stir(n, 'aerger', 30, { about: teller, why: `hat erlebt, dass ${teller} Falsches erzählt hat`, t: state.t });
    teach(state, n, { kind: 'tratsch', key: teller, good: false }, `hat selbst erlebt, dass ${teller} über ${about === PLAYER ? 'dich' : about} Falsches erzählt hat`, cause);
  }
}
