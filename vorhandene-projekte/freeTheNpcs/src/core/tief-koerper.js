// Tiefe des Erlebens (Etappe 16): Körper und Sinne, soweit es sie noch nicht gab. Sehen, Hören, Mithören (Zeugen), Körpergefühl (Kälte, Nässe, Lärm), Schlaf und Tagesform gab es schon
// (sinne.js, mithoeren.js, koerper*.js, tagesform.js). Hier kommen als reine Abfragen dazu: die körperlichen Grenzen (Kraft, Ausdauer, Geschick, mit Alter und Übung) und die
// Aufmerksamkeit (wer beschäftigt, müde oder in Gedanken ist, übersieht mehr; Neugierige bemerken mehr). Es sind Anzeigen aus vorhandenen Zahlen: sie ändern nichts am Verhalten,
// kein Zufall, kein Schreiben in den Zustand.
import { isKind } from './leben.js';
import { clamp, sortiert, lebendig } from './tief-basis.js';

const rund = (x) => Math.round(x);
// Kraft und Ausdauer folgen dem Alter (Gipfel um 30 beziehungsweise 25), Geschick wächst mit Übung (Hobbys, Beruf) und lässt erst im Alter nach
export function grenzen(n) {
  const a = n.age ?? 30, schaffen = n.w?.work ?? 1;
  const hobby = Math.max(0, ...Object.values(n.hobbies ?? {}).map((x) => x.skill ?? 0)), beruf = (n.beruf?.stufe ?? 0) * 8;
  const kind = a < 14 ? a / 14 : 1;
  return {
    kraft: rund(clamp((100 - Math.abs(a - 30) * 1.3 + (schaffen - 1) * 8) * kind, 5, 100)),
    ausdauer: rund(clamp((100 - Math.abs(a - 25) * 1.1 - (n.gesund?.krank ? 25 : 0)) * kind, 5, 100)),
    geschick: rund(clamp(30 + hobby * 0.6 + beruf + (a > 65 ? -(a - 65) * 1.2 : 0), 5, 100)),
  };
}
// Aufmerksamkeit 0..100 und die Gründe (müde, beschäftigt, in Gedanken, neugierig)
export function aufmerksamkeit(n) {
  let w = 60; const g = [];
  const energie = n.needs?.energy ?? 70, a = n.action;
  if (energie < 30) { w -= 18; g.push('müde'); }
  if (a === 'work' || a === 'hobby' || n.doing) { w -= 10; g.push('beschäftigt'); }
  if ((n.feelings?.trauer ?? 0) >= 25 || (n.feelings?.angst ?? 0) >= 25 || (n.feelings?.aerger ?? 0) >= 30) { w -= 12; g.push('in Gedanken'); }
  if (n.curious) { w += 15; g.push('neugierig'); }
  return { wert: rund(clamp(w, 5, 100)), gruende: g };
}
export const koerperListe = (state) => sortiert(state).filter((n) => lebendig(n) && !isKind(n)).map((n) => ({ bewohner: n.name, alter: n.age ?? 30, grenzen: grenzen(n), aufmerksamkeit: aufmerksamkeit(n), schlafmangelTage: n.m2?.schlecht ?? 0 }));
export const describeKoerperTiefe = (n) => { const g = grenzen(n), a = aufmerksamkeit(n); return [`Grenzen: Kraft ${g.kraft}, Ausdauer ${g.ausdauer}, Geschick ${g.geschick}; Aufmerksamkeit ${a.wert}${a.gruende.length ? ` (${a.gruende.join(', ')})` : ''}`]; };
