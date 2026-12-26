// Fehlbare Erinnerung: Jede Episode behält ihren wahren Kern (text, wahr, event) und bekommt daneben eine Fassung (ep.fassung),
// die mit der Zeit und mit jedem Erzählen abdriftet: Einzelheiten verblassen, Gefühle färben, die eigene Rolle wächst, Ähnliches verschwimmt.
// Die Fassung ändert nie Gefühl, Beziehungen oder Tatsachen (Schulden, Regeln, Familie); sie ist nur das, was erzählt wird.
// Rein; Zufall nur über withX.
import { rnd } from './rng.js';
import { emit } from './events.js';
import { adjust } from './relations.js';
import { addEpisode, feelingAbout } from './memory.js';
import { withX, say } from './util.js';
import { selbstZug } from './selbstbild.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const SKIP = ['tagesnotiz', 'traum', 'gespraech'], STREIT_D = 2.5, STREIT_PAUSE = 2 * DAY;
export const initErinnern = (state) => { state.erinnernStats ??= { drift: 0, erzaehlt: 0, streit: 0, korrektur: 0, vermischt: 0 }; state.npcs.forEach((n) => gedaechtnisOf(state, n)); };
// Merkfähigkeit 0..1 (hoch = gutes Gedächtnis); wer sie noch nicht hat (Zugezogene, alte Stände), bekommt sie aus dem zweiten Strom
export const gedaechtnisOf = (state, n) => (n.gedaechtnis ??= withX(state, () => Math.round(rnd(state, 0.15, 0.95) * 100) / 100));
export const frischFassung = () => ({ vergessen: [], tOff: 0, farbe: 0, rolle: 0, stil: null, mix: null, var: 0, erz: 0 });
export function fassungOf(ep) { ep.wahr ??= ep.text; return (ep.fassung ??= frischFassung()); }
// Wie weit eine Fassung von der Wahrheit entfernt ist
export const abweichung = (f) => f.vergessen.length + Math.min(3, Math.abs(f.tOff) * 0.5) + Math.abs(f.farbe) + f.rolle + (f.mix != null ? 1.5 : 0);
const diff = (a, b) => [...a.vergessen, ...b.vergessen].filter((x) => a.vergessen.includes(x) !== b.vergessen.includes(x)).length + Math.min(3, Math.abs(a.tOff - b.tOff) * 0.5) + Math.abs(a.farbe - b.farbe) + Math.abs(a.rolle - b.rolle) + ((a.mix != null) !== (b.mix != null) ? 1.5 : 0);

// Charakter: stolz macht die eigene Rolle größer, ängstlich macht es schlimmer
const stolzWert = (n) => clamp(0.2 + Math.max(0, (n.w?.work ?? 1) - 1) * 0.5 + (n.feelings?.stolz ?? 0) / 150, 0, 1);
const angstWert = (n) => clamp(0.15 + (n.feelings?.angst ?? 0) / 120 + Math.max(0, (n.grudge ?? 1) - 1) * 0.4 + (n.curious ? 0 : 0.1), 0, 1);

const INTENS = { 1: ['Es war richtig schön.', 'Es war einer der schönsten Momente.', 'So schön war es selten.'], '-1': ['Es war unangenehm.', 'Es war schlimmer, als es klingt.', 'Es war furchtbar, ich denke nur ungern daran.'] };
const MILD = { 1: ['Eigentlich war es gar nicht so schlimm.', 'Es war am Ende eigentlich gut.'], '-1': ['So schön war es am Ende nicht.', 'Es war ein bisschen enttäuschend.'] };
const ROLLE = { stolz: ['Dabei habe ich das meiste getan.', 'Ohne mich wäre es nichts geworden.', 'Es hing ganz an mir.'], angst: ['Ich hatte Sorge, dass es schiefgeht.', 'Ich hatte große Angst, dass es schiefgeht.', 'Ich dachte, jetzt geht alles schief.'] };
const WANN = [['Weißt du noch,', 'Das war'], ['Damals,', 'da war'], ['Ich erinnere mich, das war', 'Das war']];

// Fehlende Namen werden zu "jemand"
function ohneNamen(text, namen) {
  let t = text;
  const L = '(?<![\\p{L}\\p{N}])', R = '(?![\\p{L}\\p{N}])'; // Wortgrenze, die auch nach „é“ greift
  for (const name of namen) {
    const x = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`${L}(mit|von|bei|zu|nach) ${x}${R}`, 'gu'), '$1 jemandem').replace(new RegExp(`^${x}${R}`, 'u'), 'Jemand').replace(new RegExp(`${L}${x}${R}`, 'gu'), 'jemand');
  }
  return t.replace(/\bjemand(, jemand)+\b/g, 'ein paar Leute').replace(/\bjemand und jemand\b/g, 'zwei Leute'); // nicht „jemand, jemand und …“
}
const wannWort = (tage) => (tage < 1.5 ? 'gestern' : tage <= 6 ? `vor ${Math.round(tage)} Tagen` : tage <= 25 ? (Math.round(tage / 7) === 1 ? 'vor etwa einer Woche' : `vor etwa ${Math.round(tage / 7)} Wochen`) : 'vor langer Zeit');
// Die Fassung als Satz (ohne Zufall): so wird erinnert und erzählt
export function fassungText(ep, t, rahmen = true) {
  const f = ep.fassung;
  if (!f) return ep.text;
  const tage = Math.max(0, (t - ep.t) / DAY + f.tOff), w = WANN[f.var % WANN.length];
  const wann = wannWort(tage);
  let text = `${rahmen ? `${w[0]} ${wann}` : wann[0].toUpperCase() + wann.slice(1)}: ${ohneNamen(ep.wahr ?? ep.text, f.vergessen)}`;
  if (f.farbe) { const s = Math.sign(ep.feeling) || Math.sign(f.farbe), same = Math.sign(f.farbe) === s, a = Math.abs(f.farbe); text += ` ${(same ? INTENS : MILD)[Math.sign(f.farbe)][Math.min(a, (same ? 3 : 2)) - 1]}`; }
  if (f.rolle && f.stil) text += ` ${ROLLE[f.stil][Math.min(3, f.rolle) - 1]}`;
  if (f.mix != null) text += ' (Das verschwimmt bei mir mit einer ähnlichen Sache.)';
  return text;
}
// Für den Inspektor: woran sich der Bewohner erinnert, und, falls es abweicht, was wirklich war
export const erinnerungsAnsicht = (ep, t) => ({ erinnert: fassungText(ep, t, false), wirklich: ep.fassung && abweichung(ep.fassung) >= 1 ? ep.wahr ?? ep.text : null });

// ---------- Abdriften: jede Nacht ----------
function schritt(state, n, ep, f, g) {
  const alter = (state.t - ep.t) / DAY, vivid = Math.abs(ep.feeling) / 100, zug = selbstZug(n, ep);
  const ersterWer = ep.who.find((w) => !f.vergessen.includes(w) && w !== 'Du');
  const wahl = [['zeit', 1], ['farbe', 0.8 + vivid], ['rolle', 0.5 * (zug >= 0 ? 1 : 0.2) + (zug > 0 ? 0.6 : 0) + 0.4 * Math.max(stolzWert(n), angstWert(n))], ['wer', ersterWer ? (0.5 + alter / 20) * (1.3 - vivid) * (zug < 0 ? 1.8 : 1) : 0], ['mix', alter > 3 ? 0.25 * (1 - g) : 0]];
  let x = rnd(state, 0, wahl.reduce((s, [, w]) => s + w, 0));
  const k = wahl.find(([, w]) => (x -= w) <= 0)?.[0] ?? 'zeit';
  const feel = ep.who.length ? Math.sign(feelingAbout(n.mem, ep.who[0])) : 0, richtung = zug < 0 ? -Math.sign(ep.feeling) : feel || Math.sign(ep.feeling);
  if (k === 'zeit') f.tOff = clamp(f.tOff + (rnd(state, 0, 1) < 0.5 ? -1 : 1) * (rnd(state, 0, 1) < 0.7 ? 1 : 2), -Math.max(2, alter * 0.5), Math.max(2, alter * 0.5));
  else if (k === 'farbe') f.farbe = clamp(f.farbe + (richtung || 1), -3, 3);
  else if (k === 'rolle') { f.rolle = Math.min(3, f.rolle + 1); f.stil = stolzWert(n) >= angstWert(n) ? 'stolz' : 'angst'; }
  else if (k === 'wer') { if (!ersterWer) return false; f.vergessen.push(ersterWer); }
  else { // Ähnliches verschwimmt: Zeit und Einzelheit stammen zum Teil vom anderen Erlebnis
    const other = n.mem.episodes.find((o) => o.id !== ep.id && o.kind === ep.kind && o.t !== ep.t && Math.abs(o.t - ep.t) > DAY && o.who.some((w) => ep.who.includes(w)) && !SKIP.includes(o.kind));
    if (!other) return false;
    f.mix = other.id; f.tOff = clamp(Math.round((other.t - ep.t) / DAY), -9, 9); state.erinnernStats.vermischt++;
  }
  return true;
}
export function erinnernNacht(state, n) {
  withX(state, () => {
    const g = gedaechtnisOf(state, n), st = state.erinnernStats ??= { drift: 0, erzaehlt: 0, streit: 0, korrektur: 0, vermischt: 0 };
    for (const ep of n.mem.episodes) {
      const alter = (state.t - ep.t) / DAY;
      if (SKIP.includes(ep.kind) || alter < 1) continue;
      const f = fassungOf(ep), p = (0.04 + 0.1 * (1 - g)) * (1 + Math.abs(ep.feeling) / 100) * Math.min(2, 0.5 + alter / 6);
      if (rnd(state, 0, 1) < p && schritt(state, n, ep, f, g)) st.drift++;
    }
  });
}

// Eine Schilderung zur Erinnerung ep: jedes Erzählen verändert die Fassung etwas (wer gut merkt, weniger)
export function erzaehle(state, n, ep, listener) {
  return withX(state, () => {
    const f = fassungOf(ep), g = gedaechtnisOf(state, n);
    f.erz++; state.erinnernStats.erzaehlt++;
    f.var = Math.floor(rnd(state, 0, 3));
    if (rnd(state, 0, 1) < 0.35 + 0.4 * (1 - g)) {
      const k = rnd(state, 0, 1), mag = ep.who.includes(listener.name) ? Math.sign(feelingAbout(n.mem, listener.name)) : 0;
      if (k < 0.4) f.farbe = clamp(f.farbe + (mag || Math.sign(ep.feeling) || 1), -3, 3);
      else if (k < 0.7) { f.rolle = Math.min(3, f.rolle + 1); f.stil = stolzWert(n) >= angstWert(n) ? 'stolz' : 'angst'; }
      else f.tOff = clamp(f.tOff + (rnd(state, 0, 1) < 0.5 ? -1 : 1), -9, 9);
      state.erinnernStats.drift++;
    }
    return { text: fassungText(ep, state.t), fas: JSON.parse(JSON.stringify(f)) };
  });
}

// Die Episode, die der Zuhörer vom selben Erlebnis hat (war er dabei?)
export function eigeneFassung(L, S, ep) {
  return L.mem.episodes.find((o) => o.source === 'selbst' && !SKIP.includes(o.kind) && ((ep.event != null && o.event === ep.event) || (o.kind === ep.kind && Math.abs(o.t - ep.t) <= 240 && o.who.includes(S.name))));
}
// Nach dem Erzählen: Der Zuhörer merkt sich das Erzählte; war er dabei, kann er widersprechen (Streit) oder berichtigen (Korrektur)
export function nachErzaehlen(state, S, L, topic, cause) {
  return withX(state, () => {
    const ep = S.mem.episodes.find((e) => e.id === topic.ep), st = state.erinnernStats;
    if (!ep) return;
    const key = `${S.name}:${ep.id}`, old = L.mem.episodes.find((e) => e.quelle === key);
    if (old) { old.text = `${S.name} hat erzählt: ${topic.text}`; old.wahr = old.text; old.t = state.t; }
    else { const h = addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'erinnerung', feeling: 0, importance: 2, source: S.name, certainty: 55, text: `${S.name} hat erzählt: ${topic.text}` }); h.quelle = key; h.wahr = h.text; }
    const mine = eigeneFassung(L, S, ep);
    if (!mine) { adjust(S.rel, L.name, { affection: 1 }, state.t); adjust(L.rel, S.name, { affection: 1 }, state.t); return; }
    const fm = fassungOf(mine), fs = topic.fas;
    if (diff(fs, fm) < STREIT_D) { adjust(S.rel, L.name, { affection: 1 }, state.t); adjust(L.rel, S.name, { affection: 1 }, state.t); return; }
    const treuer = abweichung(fm) + 1 <= abweichung(fs);
    if (treuer) { // der Zuhörer berichtigt: die Fassung des Erzählers rückt zur Wahrheit
      const f = fassungOf(ep);
      f.vergessen.pop(); f.farbe -= Math.sign(f.farbe); f.rolle = Math.max(0, f.rolle - 1); f.tOff = Math.round(f.tOff / 2); if (!f.rolle) f.stil = null; f.mix = null;
      st.korrektur++; say(L, 'So war das nicht!', state, { akt: 'berichtigen' });
    }
    if (state.t - (L.streitAt?.[S.name] ?? -Infinity) < STREIT_PAUSE || rnd(state, 0, 1) < 0.6) return;
    (L.streitAt ??= {})[S.name] = state.t; st.streit++;
    adjust(L.rel, S.name, { trust: -1, affection: -0.5 }, state.t); adjust(S.rel, L.name, { trust: -1.5 }, state.t);
    emit(state, { type: 'erinnerung-streit', actor: L.name, about: S.name, cause, reason: `widerspricht ${S.name}: „So war das nicht!“`, text: `${L.name} und ${S.name} sind uneins, wie ${treuer ? 'es' : 'das'} damals wirklich war` });
    for (const [x, o] of [[L, S], [S, L]]) addEpisode(x.mem, { t: state.t, who: [o.name], kind: 'erinnerung-streit', feeling: -8, importance: 3, text: `${o.name} und ich waren uns uneins, wie das damals war.` });
  });
}
