// Menschlicher, Teil 3b, Unvollkommenheit im Gespräch: gelegentlich sprechen sich Bewohner versprechen und verbessern sich, verlieren den Faden,
// vergessen ein Wort und fragen nach, wiederholen sich („Habe ich dir das schon erzählt?“) oder verstehen sich falsch (im nächsten Zug geklärt).
// Selten (höchstens jede 12. Äußerung), je nach Müdigkeit, Rausch, Alter und Aufregung. Reiner Wortlaut plus höchstens ein Klärungszug mit
// antwort: true. Keine Zahlenwirkung und kein Zufallsstrom: die Entscheidung fällt über einen Hash, der nicht vom Text abhängt, damit
// 'reich' und 'einfach' dieselben Zahlen (und denselben Zähler) ergeben.
import { h32 } from './sprache/zufall.js';
import { gesamt } from './rausch-daten.js';
import { an, stat, sub } from './m3-basis.js';

export const MIN_ABSTAND = 12, MAX_LAENGE = 225;
// Nur gewöhnliche Themen: bei Themen mit eigener Antwortzeile (Sorge, Geheimnis, Frage) bleibt alles, wie es ist
const ERLAUBT = ['allgemein', 'ort', 'hobby', 'person', 'gefuehl', 'beduerfnis', 'erinnerung', 'haltung'];
const ARTEN = [['versprecher', 0.3], ['faden', 0.2], ['vergessen', 0.2], ['wiederholen', 0.15], ['missverstaendnis', 0.15]];
const FUELL = ['äh', 'nein', 'Verzeihung'];

// Wahrscheinlichkeit für diese Äußerung: Müdigkeit, Rausch, Alter, Aufregung
export function patzerP(n) {
  const e = n.needs?.energy ?? 100, age = n.age ?? 30, f = n.feelings ?? {}, auf = (f.angst ?? 0) + (f.freude ?? 0) + (f.aerger ?? 0) + (f.eifersucht ?? 0);
  return 0.04 + (e < 20 ? 0.1 : e < 35 ? 0.06 : 0) + (gesamt(n) > 0.25 ? 0.08 : 0) + (age >= 75 ? 0.06 : age >= 60 ? 0.04 : age < 12 ? 0.03 : 0) + (auf >= 45 ? 0.04 : 0);
}
const art = (u) => { let x = u; for (const [k, w] of ARTEN) { if ((x -= w) < 0) return k; } return 'versprecher'; };
const zerlege = (w) => { const m = /^(.*?)([.,!?…:;]*)$/.exec(w); return [m[1], m[2]]; };
const verdreht = (w) => { const i = Math.max(1, (w.length >> 1) - 1), c = [...w]; [c[i], c[i + 1]] = [c[i + 1], c[i]]; return c.join(''); };

function umbau(kind, text, sp, li, h) {
  const w = text.split(' ');
  if (kind === 'versprecher') {
    const i = w.findIndex((x, k) => k > 0 && /^[a-zäöüß]{5,}[.,!?]*$/.test(x)); if (i < 0) return null;
    const [wort, p] = zerlege(w[i]);
    w[i] = `${verdreht(wort)}, ${FUELL[h % FUELL.length]}, ${wort}${p}`; return { text: w.join(' ') };
  }
  const mitName = text.includes(sp) || text.includes(li); // Namen bleiben als Anrede, wo sie stehen: beim Zerschneiden des Satzes ließe sich das nicht halten
  if (kind === 'faden') {
    if (w.length < 8 || mitName) return null;
    const c = Math.floor(w.length * 0.55), [kopf] = zerlege(w.slice(0, c).join(' '));
    return { text: `${kopf} … ach, was wollte ich gerade sagen?`, klaerung: { speaker: sp, listener: li, text: `Ach ja: ${w.slice(c).join(' ')}`, reason: 'hatte den Faden verloren und setzt neu an' } };
  }
  if (kind === 'vergessen') {
    const [wort, p] = zerlege(w.at(-1)); if (w.length < 3 || mitName || !/^[A-Za-zÄÖÜäöüß]{4,}$/.test(wort)) return null;
    return { text: `${w.slice(0, -1).join(' ')} … wie hieß das noch gleich?`, klaerung: { speaker: sp, listener: li, text: `Ach ja, ${wort}${p === '?' ? '?' : '!'}`, reason: 'war das Wort entfallen und hat es wiedergefunden' } };
  }
  if (kind === 'wiederholen') return { text: `${text} Habe ich dir das schon erzählt?` };
  if (kind === 'missverstaendnis') {
    const i = w.findIndex((x, k) => k > 0 && /^[a-zäöüß]{5,}[.,!?]*$/.test(x)); if (i < 0) return null;
    return { text, klaerung: { speaker: li, listener: sp, text: `Wie bitte, „${verdreht(zerlege(w[i])[0])}“? Ach so, ich habe dich falsch verstanden.`, reason: 'hat sich verhört und die Sache gleich geklärt' } };
  }
  return null;
}

// Aufruf aus converse(): gibt { text, klaerung } zurück (text unverändert, wenn nichts geschieht). turn: Nummer der Äußerung im Gespräch.
export function patzer(state, sp, li, intent, topic, text, turn) {
  if (!an(state)) return { text, klaerung: null };
  const P = (state.m3.ps ??= { n: 0, l: -MIN_ABSTAND }); P.n++;
  if (P.n - P.l < MIN_ABSTAND || !ERLAUBT.includes(topic?.kind ?? 'allgemein') || ['abschied', 'gruss', 'entschuldigung', 'werben'].includes(intent) || typeof text !== 'string') return { text, klaerung: null };
  const h = h32('patzer', state.seed ?? 0, sp.name, li.name, state.t, turn, P.n), u = (h % 100000) / 100000;
  if (u >= patzerP(sp)) return { text, klaerung: null };
  P.l = P.n;
  let kind = art((h32('art', h) % 100000) / 100000);
  if (kind === 'wiederholen' && !((sp.age ?? 30) >= 45 || (sp.needs?.energy ?? 100) < 30)) kind = 'versprecher';
  if (kind === 'wiederholen' && sp.lastMet?.[li.name] == null) kind = 'versprecher';
  stat(state, 'patzer'); sub(state, 'patzerArt', kind);
  if (state.settings?.sprache === 'einfach') return { text, klaerung: null, kind }; // „einfach“ bleibt bei den alten Satzbausteinen: gezählt wird gleich, der Wortlaut bleibt glatt
  let r = umbau(kind, text, sp.name, li.name, h);
  if (!r || r.text.length > MAX_LAENGE || (r.klaerung && r.klaerung.text.length > MAX_LAENGE)) r = ersatz(kind, text, sp.name, li.name);
  return { text: r.text, klaerung: r.klaerung ?? null, kind };
}
// Passt der gewählte Patzer nicht auf den Wortlaut (kein langes Wort, Namen im Satz, zu lang), entfällt nur die Textform. Ob ein Klärungszug
// folgt, wer ihn spricht und warum, hängt allein an der Art: sonst hinge die Gestalt des Gesprächs (rec.turns) am Text, und Sprechenlernen
// an oder aus ergäbe verschiedene Spielstände.
const KLAER = {
  faden: (sp, li) => ({ speaker: sp, listener: li, text: 'Wo war ich stehen geblieben? Ach ja, genau das wollte ich sagen.', reason: 'hatte den Faden verloren und setzt neu an' }),
  vergessen: (sp, li) => ({ speaker: sp, listener: li, text: 'Mir lag eben ein Wort auf der Zunge, jetzt ist es wieder da.', reason: 'war das Wort entfallen und hat es wiedergefunden' }),
  missverstaendnis: (sp, li) => ({ speaker: li, listener: sp, text: 'Wie bitte? Ach so, jetzt habe ich dich verstanden.', reason: 'hat sich verhört und die Sache gleich geklärt' }),
};
function ersatz(kind, text, sp, li) { return { text, klaerung: KLAER[kind]?.(sp, li) ?? null }; }
