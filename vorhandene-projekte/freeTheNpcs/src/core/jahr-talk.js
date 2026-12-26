// Gesprächsstoff aus dem Jahreslauf: Jahreszeit und Vorfreude, Vorrat und Sorge vor dem Winter, Feiertag (Vorschlag, Vorfreude, Rückblick), Baustelle.
// Aus m3-talk2.js aufgerufen (mx3 läuft dann schon). Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand.
import { adjust, peekRelation } from './relations.js';
import { DAY } from './m3-basis.js';
import { jahrAn, zeitInfo, zufall01 } from './jahr-basis.js';
import { vorfreude } from './jahr-zeit.js';
import { bevorstehend, jungGefeiert } from './jahr-feiertag.js';
import { baustelle, bauten } from './bau-werk-plan.js';
import { teile } from './natur-ernte.js';

export const JAHR_KINDS = ['jahreszeit', 'vorrat', 'feiertag', 'baustelle'];
export const JAHR_PAUSE = 2 * DAY; // eine Sperrzeit je Sprecher (n.jahrT, eine Zahl), höchstens ein solches Thema in zwei Tagen (sonst verdrängt es andere Gesprächsthemen)
// Letzter fertiger oder gescheiterter Bau, an dem n beteiligt war und der höchstens drei Tage her ist
export const jungerBau = (state, n) => (state.t - (state.jahr?.bauEnde ?? -Infinity) < 3 * DAY ? bauten(state).filter((d) => d.erbauer?.includes(n.name)).at(-1) ?? null : null);

export function jahrChoice(state, S, L, intent, a) {
  if (!jahrAn(state) || !['plaudern', 'frage', 'klagen'].includes(intent) || state.t - (S.jahrT ?? -Infinity) < JAHR_PAUSE) return null;
  const p = (k, f) => zufall01('jahrthema', S.name, L.name, k, Math.floor(state.t / 30)) < f, ln = L.name, Z = zeitInfo(state), J = state.jahr, V = S.vorrat, B = baustelle(state), jb = jungerBau(state, S);
  if (Z.z >= 2 && V && V.e < 2 && (V.s > 0 || Z.z === 3) && intent !== 'frage' && p('v', 0.35)) return { intent, topic: { kind: 'vorrat', sub: 'sorge' }, reason: `macht sich Sorgen, ob der Vorrat durch den Winter reicht, und wollte es ${ln} sagen` };
  if (jb && p('bf', 0.4)) return { intent, topic: { kind: 'baustelle', sub: jb.zustand ? 'gescheitert' : 'fertig' }, reason: jb.zustand ? `ärgert sich noch, dass ${jb.name} nicht fertig wurde, und wollte es ${ln} erzählen` : `ist stolz auf ${jb.name} und wollte ${ln} davon erzählen` };
  if (B && B.st !== 'wunsch' && B.h.includes(S.name) && !B.h.includes(ln) && p('b', 0.3)) return { intent, topic: { kind: 'baustelle', sub: 'bau' }, reason: `baut gerade mit und wollte ${ln} davon erzählen` };
  if (J?.vorschlag?.urheber === S.name && p('fv', 0.5)) return { intent, topic: { kind: 'feiertag', sub: 'vorschlag' }, reason: `möchte einen Feiertag feiern und wollte ${ln} dafür gewinnen` };
  const f = bevorstehend(state).find((x) => x.f.mit.includes(S.name)), r = jungGefeiert(state).find((x) => x.mit.includes(S.name));
  if (f && p('fb', 0.25)) return { intent, topic: { kind: 'feiertag', sub: 'vor', id: f.f.key }, reason: `freut sich auf ${f.f.name} und wollte mit ${ln} darüber reden` };
  if (r && p('fr', 0.25)) return { intent, topic: { kind: 'feiertag', sub: 'rueck', id: r.key }, reason: `denkt gern an ${r.name} zurück und wollte mit ${ln} darüber reden` };
  if (V?.e >= 5 && p('vf', 0.12)) return { intent, topic: { kind: 'vorrat', sub: 'froh' }, reason: `hat reichlich Vorrat gesammelt und wollte ${ln} davon erzählen` };
  if (vorfreude(state, S) && p('fr', 0.15)) return { intent, topic: { kind: 'jahreszeit', sub: 'freude' }, reason: `freut sich auf die nächste Jahreszeit und wollte ${ln} davon erzählen` };
  if (p('j', 0.04)) return { intent, topic: { kind: 'jahreszeit', sub: 'jetzt' }, reason: `spürt die Jahreszeit und wollte mit ${ln} darüber reden` };
  return null;
}
export const jahrSummary = (t) => ({
  jahreszeit: t.topic.sub === 'freude' ? `${t.listener} erzählt, worauf sich ${t.speaker} freut` : `mit ${t.listener} über die Jahreszeit geredet`,
  vorrat: t.topic.sub === 'sorge' ? `${t.listener} die Sorge vor dem Winter anvertraut` : `${t.listener} vom gefüllten Vorrat erzählt`,
  feiertag: { vorschlag: `${t.listener} für einen Feiertag gewinnen wollen`, vor: `${t.listener} von der Vorfreude auf einen Feiertag erzählt`, rueck: `mit ${t.listener} auf einen Feiertag zurückgeblickt` }[t.topic.sub],
  baustelle: t.topic.sub === 'bau' ? `${t.listener} von der Baustelle erzählt` : t.topic.sub === 'fertig' ? `${t.listener} vom fertigen Bauwerk erzählt` : `${t.listener} vom unfertigen Bauwerk erzählt`,
}[t.topic.kind]);

// Nach dem Gespräch: wer die Sorge hört und selbst genug hat, gibt vielleicht etwas ab (Ursache: das Gesprächsereignis)
export function jahrDanach(state, S, L, t, cause) {
  S.jahrT = Math.round(state.t); const tp = t.topic;
  adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t);
  if (tp.kind === 'vorrat' && tp.sub === 'sorge' && L.vorrat?.e >= 3 && peekRelation(L.rel, S.name).affection >= 15 && zufall01('talkgeben', L.name, S.name, zeitInfo(state).tag) < 0.6) teile(state, L, S, cause);
}
