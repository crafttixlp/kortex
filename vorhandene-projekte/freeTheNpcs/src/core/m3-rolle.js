// Menschlicher, Teil 3, Rollen je nach Gegenüber: Ein Bewohner tritt anders auf, je nachdem, mit wem er spricht (Kind, Vorgesetzte oder Amt,
// enge Freunde, Fremde, Rivalen, Partner). Das ändert Ton, Offenheit und Themenwahl; es verschiebt die Gesprächsabsichten nur leicht.
// Kein Zufall in diesem Modul.
import { peekRelation, stageOf } from './relations.js';
import { isKind } from './leben.js';
import { partnerOf } from './paar.js';
import { stimmeOf } from './macht.js';
import { DU } from './m3-basis.js';
import { grollGegen } from './m3-groll.js';

export const ROLLEN = ['partner', 'kind', 'amt', 'rivale', 'freund', 'fremder', 'bekannter'];
export const ROLLE_WORT = { partner: 'dem Partner', kind: 'einem Kind', amt: 'Vorgesetzten oder dem Amt', rivale: 'einem Rivalen', freund: 'einem engen Freund', fremder: 'einem Fremden', bekannter: 'einem Bekannten' };
// Auftreten je Rolle (für den Inspektor)
export const AUFTRETEN = {
  partner: 'vertraut, offen, klagt auch einmal', kind: 'fürsorglich, lobt, klagt nie, tratscht nicht', amt: 'sachlich, höflich, hält mit Klagen und Spott zurück',
  rivale: 'spitz, kühl, lobt kaum', freund: 'offen, vertraut an, scherzt', fremder: 'zurückhaltend, fragt nach, klagt nicht', bekannter: 'ganz gewöhnlich',
};
// Faktor (mul) und Zuschlag (add) auf die Nutzenwerte der Gesprächsabsichten
const WIRKUNG = {
  partner: { klagen: [1, 0.08], kompliment: [1, 0.04], geruecht: [1.1, 0] },
  kind: { klagen: [0.25, 0], spott: [0, 0], kompliment: [1, 0.12], geruecht: [0.2, 0], frage: [1, 0.1], ueberzeugen: [1, 0.04] },
  amt: { klagen: [0.5, 0], spott: [0.3, 0], kompliment: [1, 0.05], geruecht: [0.6, 0], frage: [1, 0.05], ueberzeugen: [1, 0.04] },
  rivale: { spott: [1, 0.1], kompliment: [0.2, 0], klagen: [0.6, 0], plaudern: [0.7, 0], entschuldigung: [0.7, 0] },
  freund: { klagen: [1, 0.1], geruecht: [1.2, 0], spott: [0.7, 0], kompliment: [1, 0.03] },
  fremder: { plaudern: [0.85, 0], klagen: [0.7, 0], geruecht: [0.2, 0], frage: [1, 0.1], kompliment: [0.6, 0] },
  bekannter: {},
};

const vorgesetzt = (S, L) => !!S.beruf?.arbeitgeber && L.beruf?.arbeitgeber === S.beruf.arbeitgeber && (L.beruf.stufe ?? 0) > (S.beruf.stufe ?? 0);
// Welche Rolle spielt das Gegenüber L für den Sprecher S? (L kann auch du sein)
export function rolleVon(state, S, L) {
  const name = L.name, r = peekRelation(S.rel ?? {}, name), st = stageOf(r);
  if (name !== DU && partnerOf(state, S) === L) return 'partner';
  if (name !== DU && isKind(L) && !isKind(S)) return 'kind';
  if (stimmeOf(state) === name || (name === DU && state.du?.amt) || (name !== DU && vorgesetzt(S, L))) return 'amt';
  if (st === 'abneigung' || st === 'feindschaft' || (grollGegen(S, name)?.wert ?? 0) >= 40) return 'rivale';
  if (st === 'enger-freund') return 'freund';
  if (st === 'fremd' || r.familiarity < 15) return 'fremder';
  return 'bekannter';
}

// Verschiebt die Nutzenwerte s der Absichten für diese Rolle
export function rolleScores(state, S, L, s) {
  const w = WIRKUNG[rolleVon(state, S, L)];
  for (const k in w) if (s[k] > 0) s[k] = Math.max(0, s[k] * w[k][0] + (w[k][0] === 0 ? 0 : w[k][1]));
  return w;
}

export function describeRolle(state, n) {
  const out = [], r = rolleVon(state, n, { name: DU });
  out.push(`Zu dir: tritt auf wie bei ${ROLLE_WORT[r]} (${AUFTRETEN[r]}).`);
  const e = n.m3?.rolleLast;
  if (e) out.push(`Zuletzt gegenüber ${e.name}: ${ROLLE_WORT[e.rolle]}.`);
  return out;
}
