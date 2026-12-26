// Lebensgeschichte: wird bei Bedarf nur aus dem wirklichen Zustand eines Bewohners erzählt; diese Zeilen selbst werden nicht gespeichert
// (abschied.js legt für Verstorbene allerdings Biografiezeilen im Eintrag in state.verstorbene ab).
import { dayNo } from './world.js';
import { stageOf } from './relations.js';
import { levelOf, activity } from './hobbies.js';
import { strongest, lessonText } from './learning.js';
import { ITEM_TEXT } from './village.js';
import { dominantFeeling, feelingWord, goalText } from './inner.js';
import { paarOf } from './paar.js';
import { phase, PHASE_LABEL } from './leben.js';
import { rauschLebenslauf } from './rausch-text.js';

const MAX_LINES = 12;
const quote = (s) => `„${s}“`;

// Gibt { lines } zurück: zuerst der Charakter, dann Datiertes in zeitlicher Reihenfolge, dann der heutige Stand.
export function biography(state, n) {
  const dated = [], now = [], add = (list, p, text, t = null) => list.push({ p, t, text }); // p = Wichtigkeit beim Kürzen
  // Beziehungen: wann aus Bekannten Freunde (oder Feinde) wurden
  const REL = { freund: 'befreundet', 'enger-freund': 'eng befreundet', feindschaft: 'verfeindet' };
  for (const [other, r] of Object.entries(n.rel ?? {})) {
    const st = stageOf(r), ms = [...r.milestones].reverse().find((m) => m.to === st);
    if (!REL[st]) continue;
    if (ms) add(dated, 5, `Seit Tag ${dayNo(ms.t)} mit ${other} ${REL[st]}.`, ms.t); else add(now, 5, `Mit ${other} ${REL[st]}.`);
  }
  // Familie: Paar, Kinder, Eltern und Verluste
  const pair = paarOf(state, n.name);
  if (pair) add(dated, 5, `Seit Tag ${dayNo(pair.since)} mit ${pair.a === n.name ? pair.b : pair.a} ein Paar.`, pair.since);
  for (const k of n.kinder ?? []) { const g = (state.chronik ?? []).find((e) => e.type === 'geburt' && e.about === k); add(g ? dated : now, 5, g ? `Tag ${dayNo(g.t)}: Kind ${k} ist geboren.` : `Kind ${k}.`, g?.t); }
  if (n.eltern?.length) add(now, 3, `Kind von ${n.eltern.join(' und ')}.`);
  for (const v of state.verstorbene ?? []) if (v.rels?.[n.name] && (v.rels[n.name].affection >= 50 || v.partner === n.name || v.kinder.includes(n.name) || n.kinder?.includes(v.name))) add(dated, 4, `Tag ${dayNo(v.t)}: ${v.name} ist gestorben.`, v.t);
  if (n.age != null && phase(n) !== 'erwachsen') add(now, 2, `Ist ${n.age} Jahre alt (${PHASE_LABEL[phase(n)]}).`);
  // Ziele
  for (const d of n.goalsDone ?? []) add(dated, 4, `Tag ${dayNo(d.t)}: Ziel ${d.outcome} – ${d.text}.`, d.t);
  if (n.goal) add(dated, 4, `Seit Tag ${dayNo(n.goal.since)} das Ziel: ${goalText(n.goal)}.`, n.goal.since);
  // Hobby und Vorbild
  const r = n.hobby && n.hobbies?.[n.hobby];
  if (r) add(now, 4, `Das Hobby ist ${activity(n.hobby).label}, Stufe: ${levelOf(r.skill).label}.`);
  if (n.vorbild) { if (n.vorbildAt != null) add(dated, 3, `Seit Tag ${dayNo(n.vorbildAt)} ist ${n.vorbild} das Vorbild.`, n.vorbildAt); else add(now, 3, `Vorbild ist ${n.vorbild}.`); }
  for (const m of n.gehirn?.meil ?? []) add(dated, m.k === 'wesen' ? 4 : 3, `Tag ${dayNo(m.t)}: ${m.text}`, m.t); // Meilensteine des lernenden Gehirns (Wesenswandel wiegt mehr)
  for (const w of n.selbst?.wandel ?? []) add(dated, 4, `Tag ${dayNo(w.t)}: Selbstbild gewandelt, früher ${quote(w.von)}, jetzt ${quote(w.zu)}`, w.t); // selbstbild.js
  for (const x of rauschLebenslauf(n)) add(dated, 5, x.text, x.t); // Rauschmittel: Gewohnheit und der Weg heraus (rausch-text.js)
  // Lehren
  for (const l of strongest(n, 2)) add(now, 3, `Gelernt: ${quote(lessonText(l))}`);
  // Schönster Moment und größte Enttäuschung (auch verblasste Erinnerungen zählen)
  const eps = (n.mem?.episodes ?? []).filter((e) => e.kind !== 'tagesnotiz'), by = (s) => [...eps].sort((a, b) => s * (b.feeling - a.feeling) || a.t - b.t)[0];
  const best = by(1), worst = by(-1);
  if (best && best.feeling >= 30) add(dated, 4, `Schönster Moment (Tag ${dayNo(best.t)}): ${quote(best.text)}`, best.t);
  if (worst && worst.feeling <= -30) add(dated, 4, `Größte Enttäuschung (Tag ${dayNo(worst.t)}): ${quote(worst.text)}`, worst.t);
  // Geschenke: gemachte aus den Erinnerungen, erhaltene aus dem Besitz
  const given = [...new Set(eps.filter((e) => e.kind === 'geschenk' && e.text.startsWith('Ich habe')).map((e) => e.who[0]))];
  if (given.length) add(now, 2, `Hat ${given.join(' und ')} etwas geschenkt.`);
  for (const it of (n.items ?? []).filter((i) => i.from !== n.name)) add(dated, 3, `Tag ${dayNo(it.t)}: ${ITEM_TEXT[it.name] ?? it.name} von ${it.from} bekommen.`, it.t);
  // Aus der Dorfchronik: das jüngste Fest, die jüngste Ruf-Änderung und der jüngste Tausch, an denen n beteiligt war (Datum und Wortlaut stehen dort fest)
  const mine = (state.chronik ?? []).filter((e) => e.actor === n.name || e.about === n.name || e.who?.includes(n.name));
  for (const [type, p] of [['fest', 4], ['ruf', 4], ['tausch', 2]]) { const e = mine.filter((x) => x.type === type).at(-1); if (e) add(dated, p, `Tag ${dayNo(e.t)}: ${e.text}.`, e.t); }
  if (dominantFeeling(n)) add(now, 5, `${n.name} ${feelingWord(n)}.`);
  // Kürzen nach Wichtigkeit, dann ordnen: Charakter, Datiertes nach Zeit, Heutiges
  const keep = (xs, k) => xs.sort((a, b) => b.p - a.p || (b.t ?? 0) - (a.t ?? 0)).slice(0, k); // bei gleicher Wichtigkeit das Jüngere
  const room = MAX_LINES - 1, all = keep([...dated, ...now], room), pick = new Set(all);
  const lines = [`Charakter: ${n.trait}.`,
    ...dated.filter((x) => pick.has(x)).sort((a, b) => a.t - b.t).map((x) => x.text),
    ...now.filter((x) => pick.has(x)).map((x) => x.text)];
  return { lines };
}
