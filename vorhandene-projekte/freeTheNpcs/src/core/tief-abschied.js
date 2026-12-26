// Tiefe des Erlebens (Etappe 16): Abschied von dir. Das Vermissen und Wiedersehen (m3-zeit.js: Abwesenheit, Kühlung, Gespräch bei der Rückkehr) gab es schon. Neu ist die Abfrage
// „wie steht das Dorf zu deiner Abwesenheit“: je Bewohner die Stufe (bemerkt, vermisst, fragt nach, verblasst), die Kernerinnerungen, die bleiben, wer den Platz neu besetzt hat,
// und wie jeder bei deiner Rückkehr nach Charakter und Nähe reagieren würde (Freude, Vorwurf oder Verlegenheit). Dazu fragen Bewohner, die dich mögen, einander nach dir.
// Alles Lesen, ohne Oberfläche und ohne Zufall; nur das Nachfragen untereinander ist ein Ereignis (Akteur, Grund, Ursache), selten und mit Sperrzeit.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { isKind } from './leben.js';
import { h, tn, tagVon, sortiert, lebendig, merke, tiefStat, STELL, DAY, DU } from './tief-basis.js';

const A = STELL.abschied;
export const tageOhneDich = (state, n) => (n.m3?.duKontakt == null ? null : Math.floor((state.t - n.m3.duKontakt) / DAY));
export function stufe(tage) {
  if (tage == null || tage < A.bemerkt) return null;
  return tage >= A.verblasst ? 'verblasst' : tage >= A.nachfragen ? 'fragt-nach' : tage >= A.vermisst ? 'vermisst' : 'bemerkt';
}
const aff = (n) => peekRelation(n.rel, DU);
// Kernerinnerungen an dich: die wichtigsten Erlebnisse mit dir (nur Text, ohne Pronomen im Satz zu erzwingen)
export function kern(n, max = 3) {
  return (n.mem?.episodes ?? []).filter((e) => (e.who ?? []).includes(DU) || /\bDu\b/.test(e.text ?? '')).sort((a, b) => (b.importance - a.importance) || (a.id - b.id)).slice(0, max).map((e) => ({ text: `${e.text}`.slice(0, 90), tag: Math.floor(e.t / DAY) }));
}
// Rückkehr nach Charakter und Beziehung (Vorhersage aus Zahlen, kein Zufall)
export function rueckkehr(state, n) {
  const t = tageOhneDich(state, n) ?? 0, r = aff(n);
  if (t < A.vermisst) return { reaktion: 'unbefangen', grund: 'war nicht lange weg' };
  if ((n.grudge ?? 1) >= 1.3 && t >= A.nachfragen && r.affection < 60) return { reaktion: 'vorwurf', grund: 'trägt eine lange Abwesenheit nach' };
  if (r.familiarity < 30 || t >= A.verblasst) return { reaktion: 'verlegenheit', grund: t >= A.verblasst ? 'die Erinnerung ist verblasst' : 'kennt dich noch nicht gut' };
  return { reaktion: 'freude', grund: 'mag dich und hat dich vermisst' };
}
// Einmal pro Nacht: Bewohner, die dich mögen und länger nichts von dir gesehen haben, fragen einander nach dir
export function abschiedNacht(state) {
  const V = state.tief, tag = tagVon(state);
  const mogen = sortiert(state).filter((n) => lebendig(n) && !isKind(n) && aff(n).affection >= A.nachNaehe && (tageOhneDich(state, n) ?? 0) >= A.vermisst);
  if (mogen.length < 2) return;
  for (const a of mogen) {
    const c = tn(a); if (tag - (c.nfT ?? -99) < A.nachPause || h(state, 'nachfr', tag, a.name) >= A.nachPro) continue;
    const b = mogen.find((o) => o !== a && peekRelation(a.rel, o.name).familiarity >= 15); if (!b) continue;
    c.nfT = tag; const t = tageOhneDich(state, a);
    const id = emit(state, { type: 'tief-fragt-nach', actor: a.name, about: b.name, cause: a.lastActionEvent ?? null, reason: `hat dich seit ${t} Tagen nicht gesehen und fragt ${b.name}, ob jemand weiß, wo du bleibst`, text: `${a.name} fragt ${b.name} nach dir` });
    adjust(a.rel, b.name, { familiarity: 0.4, affection: 0.3 }, state.t); adjust(b.rel, a.name, { familiarity: 0.4, affection: 0.3 }, state.t);
    merke(state, V.nachfrage, { ev: id, wer: a.name, bei: b.name, tag, tage: t }); tiefStat(state, 'nachgefragt');
  }
}
// Abfrage (nur lesen)
export function abschied(state) {
  const l = sortiert(state).filter((n) => lebendig(n) && !isKind(n) && n.m3?.duKontakt != null);
  const bew = l.map((n) => { const t = tageOhneDich(state, n), s = stufe(t); return { bewohner: n.name, tageOhneDich: t, stufe: s, zuneigung: Math.round(aff(n).affection), kern: s === 'verblasst' ? kern(n) : s ? kern(n, 1) : [], platzNeu: s === 'verblasst' ? Object.keys(n.rel ?? {}).filter((k) => k !== DU && n.rel[k].affection >= 25).length >= 2 : false, rueckkehr: rueckkehr(state, n) }; });
  const seit = state.t - 5 * DAY, weiter = state.events.filter((e) => e.t > seit && e.actor !== DU && e.actor !== 'Natur').length;
  const lange = Math.max(0, ...bew.map((b) => b.tageOhneDich ?? 0));
  return { bewohner: bew, laengsteAbwesenheit: lange, nachgefragt: (state.tief?.nachfrage ?? []).map((x) => ({ ev: x.ev, wer: x.wer, bei: x.bei, tag: x.tag, tage: x.tage })), dorfLebtWeiter: { ereignisseInFuenfTagen: weiter, hinweis: 'Das Dorf braucht dich nicht, es lebt weiter; was du angestoßen hast, wirkt fort.' } };
}
