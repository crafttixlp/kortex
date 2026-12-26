// Menschlicher, Teil 3, Prägung durch Kindheit: Was ein Kind erlebt (Zuwendung, Streit im Haus, Armut, Verlust, Lob), wird gezählt;
// wer erwachsen wird, behält die stärkste Prägung. Start-Erwachsene bekommen eine plausible Prägung aus Wesen und Lebenslauf (ohne Zufall).
// Die Prägung färbt Verhalten und Gesprächsstoff nur leicht. Kein Zufall in diesem Modul.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { peekRelation } from './relations.js';
import { erwachsen, isKind, elternVon, payerOf } from './leben.js';
import { streu } from './beruf-katalog.js';
import { DAY, clamp, stat, sub } from './m3-basis.js';

export const ARTEN = ['zuwendung', 'streit', 'armut', 'verlust', 'lob'];
// Name der Prägung, Satz über die Kindheit (ohne Pronomen), Satz über das Heute
export const PRAEGUNG = {
  zuwendung: { name: 'geborgen', kindheit: 'bekam als Kind viel Zuwendung', ich: 'Bei uns zu Hause war immer jemand da, das hat mich geprägt.' },
  streit: { name: 'streitscheu', kindheit: 'erlebte als Kind viel Streit im Haus', ich: 'Bei uns wurde früher viel gestritten, seitdem gehe ich Streit lieber aus dem Weg.' },
  armut: { name: 'sparsam', kindheit: 'wuchs in knappen Verhältnissen auf', ich: 'Als Kind hatten wir wenig, seitdem lege ich lieber etwas zurück.' },
  verlust: { name: 'anhänglich', kindheit: 'verlor als Kind einen nahen Menschen', ich: 'Ich habe früh jemanden verloren, seitdem halte ich die Meinen fest.' },
  lob: { name: 'selbstsicher', kindheit: 'wurde als Kind oft gelobt', ich: 'Man hat mich als Kind oft gelobt, das gibt mir bis heute Halt.' },
};
// Schwellen je Tag (Zuwendung, Streit, Armut, Lob) bzw. in Summe (Verlust), ab denen etwas bleibt
const SCHWELLE = { zuwendung: 0.4, streit: 0.2, armut: 0.35, verlust: 20, lob: 0.06 };

export function initKindheit(n) { n.m3.kind ??= { tage: 0, zuwendung: 0, streit: 0, armut: 0, verlust: 0, lob: 0, tag: {} }; }

// Aus Wesen und Lebenslauf (Alter, Eigenschaften) abgeleitet: plausibel und deterministisch
export function ableiten(n) {
  const w = n.w ?? {}, tr = `${n.trait ?? ''}`, g = (n.grudge ?? 1) - 1, f = (n.forgive ?? 1) - 1, has = (t) => (tr.includes(t) ? 1 : 0), j = (k) => 0.35 * streu(n.name, `praegung-${k}`);
  const sc = {
    zuwendung: 1.2 * ((w.social ?? 1) - 1) + f + 0.5 * has('gesellig') + 0.4 * has('gutmütig') + 0.2 * has('verspielt') + j('zuwendung'),
    streit: 1.5 * g + 0.6 * has('grantig') + (w.social < 0.7 ? 0.3 : 0) + j('streit'),
    armut: ((w.eat ?? 1) - 1) + 0.5 * ((w.work ?? 1) - 1) + 0.5 * has('verfressen') + j('armut'),
    verlust: ((n.age ?? 30) - 30) / 40 + 0.5 * streu(n.name, 'verlust') + j('verlust') - 0.2,
    lob: 0.8 * ((w.work ?? 1) - 1) + 0.4 * has('fleißig') + (n.curious ? 0.2 : 0) + j('lob'),
  };
  const art = ARTEN.reduce((m, k) => (sc[k] > sc[m] ? k : m), 'zuwendung');
  return { art, staerke: Math.round(clamp(0.45 + 0.4 * streu(n.name, 'staerke') + 0.1 * clamp(sc[art], 0, 1), 0.3, 1) * 100) / 100, quelle: 'lebenslauf', t: null };
}

// Eine Erfahrung eines Kindes zählt (höchstens einmal je Art und Tag für die kleinen Punkte)
export function erlebt(state, n, art, punkte = 1, einmalProTag = true) {
  if (!n.m3 || erwachsen(n)) return;
  initKindheit(n);
  const k = n.m3.kind, tag = Math.floor(state.t / DAY);
  if (einmalProTag && k.tag[art] === tag) return;
  k.tag[art] = tag; k[art] += punkte; sub(state, 'kindheit', art);
}

// Jede Nacht für Kinder und Jugendliche: Wer war da, wer stritt, wie viel Geld hatte das Haus
export function kindheitDaily(state, c) {
  initKindheit(c);
  const k = c.m3.kind; k.tage++;
  const eltern = elternVon(state, c), tag = Math.floor(state.t / DAY);
  if (eltern.some((p) => p.home === c.home && peekRelation(c.rel, p.name).affection >= 30)) { k.zuwendung += 0.4; k.tag.zuwendungHaus = tag; }
  if ((eltern.length ? Math.max(...eltern.map((p) => p.money)) : payerOf(state, c).money) < 12) k.armut++; // das Geld im Haus der Eltern
  const [a, b] = eltern;
  if (a && b && ((a.m3?.groll?.[b.name]?.wert ?? 0) >= 25 || (b.m3?.groll?.[a.name]?.wert ?? 0) >= 25 || peekRelation(a.rel, b.name).affection < 0)) k.streit++;
  if (eltern.some((p) => (p.m3?.groll?.[c.name]?.wert ?? 0) >= 30) || (c.m3.groll && Object.keys(c.m3.groll).some((x) => eltern.some((p) => p.name === x)))) k.streit += 0.5;
}

// Ein naher Mensch ist gestorben (Kinder und Jugendliche, die dem Verstorbenen nahestanden)
export function verlustKind(state, c, nah) { if (!c.m3 || erwachsen(c) || nah < 40) return; initKindheit(c); c.m3.kind.verlust += nah / 2; sub(state, 'kindheit', 'verlust'); }

// Wer erwachsen wird (oder bei der ersten Prüfung ohne Prägung dasteht), behält die stärkste Prägung
export function festigen(state, n) {
  const m = n.m3; if (m.praegung !== undefined) return;
  if (!m.kind || m.kind.tage < 1) { m.praegung = ableiten(n); return; }
  const k = m.kind, rate = (a) => (a === 'verlust' ? k.verlust : k[a] / Math.max(1, k.tage));
  const art = ARTEN.filter((a) => rate(a) >= SCHWELLE[a]).sort((x, y) => rate(y) / SCHWELLE[y] - rate(x) / SCHWELLE[x])[0] ?? null;
  if (!art) { m.praegung = null; return; }
  const staerke = Math.round(clamp(0.4 + 0.3 * (rate(art) / SCHWELLE[art] - 1), 0.4, 1) * 100) / 100;
  m.praegung = { art, staerke, quelle: 'kindheit', t: state.t };
  const id = emit(state, { type: 'praegung', actor: n.name, reason: `${PRAEGUNG[art].kindheit} und behält das für das ganze Leben`, text: `${n.name} ist von der Kindheit geprägt: ${PRAEGUNG[art].name}` });
  m.praegung.event = id;
  addEpisode(n.mem, { t: state.t, who: [], kind: 'praegung', feeling: art === 'streit' || art === 'armut' || art === 'verlust' ? -10 : 15, importance: 5, event: id, text: PRAEGUNG[art].ich });
  stat(state, 'praegungen');
}

export const praegungOf = (n) => n.m3?.praegung ?? null;
export const staerkeOf = (n, art) => { const p = n.m3?.praegung; return p && p.art === art ? p.staerke : 0; };
export function praegungDaily(state, n) {
  if (!n.m3) return;
  if (isKind(n) || (n.age ?? 30) < 18) kindheitDaily(state, n);
  else festigen(state, n);
}

export function describePraegung(n) {
  const p = praegungOf(n);
  if (!p) return [n.m3?.kind && n.m3.praegung === undefined ? 'Noch in der Kindheit: Erlebnisse werden gesammelt.' : 'Keine besondere Prägung.'];
  const P = PRAEGUNG[p.art];
  return [`Prägung: ${P.name} (${Math.round(p.staerke * 100)} %, ${p.quelle === 'kindheit' ? 'aus der eigenen Kindheit' : 'aus Wesen und Lebenslauf abgeleitet'})`, P.ich];
}
