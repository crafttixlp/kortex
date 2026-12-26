// Wörter, die auch am Satzanfang nach einer Einleitung groß bleiben, obwohl sie kein Name und nicht im Lexikon sind:
// Hobbys, Dinge, Tiernamen, selbst erfundene Wörter („Wie gesagt, Angeln macht mir Spaß“, nicht „angeln“)
const grossWoerter = (state) => [...Object.values(HOBBY).map((h) => h.nomen), ...(state.dinge ?? []).map((d) => String(d.name ?? '').split(' ')[0]), ...(state.tiere ?? []).map((t) => t.name), ...Object.values(state.sprache?.neuwoerter ?? {}).map((w) => w.wort)].filter((x) => typeof x === 'string' && x);
// Formulierungskontext und Abwechslungsgedächtnis je Sprecher (state.sprache.zuletzt): welche Fassungen zuletzt benutzt
// wurden und welche Zeilen in den letzten Tagen fielen. Auswahl nur per Hash, nie aus state.rng.
import { h32, anteil } from './zufall.js';
import { profil, lage } from './profil.js';
import { stageOf } from '../relations.js';
import { wann } from './zeit.js';
import { STAERKE, HOBBY } from './worte.js';
import { fassungGewicht, obFaktor, istLernSlot, mitGelerntem } from '../gehirn/sprechen.js';

const MAX_TEXTE = 50; // Wiederholungen zählen nur binnen 3 Tagen (index.js): höchstens etwa 30 Zeilen je Sprecher, ältere sind nutzlos
export function initSprache(state) {
  state.sprache ??= { nr: 0, zuletzt: {}, paare: {}, gehoert: {}, blasen: {} };
  state.spracheStats ??= { zeilen: 0, fallback: 0, wiederholt: 0, antworten: 0, bezug: 0, ohneBeleg: 0 };
  state.settings ??= {}; state.settings.sprache ??= 'reich';
}
export const reich = (state) => state.settings?.sprache !== 'einfach';
export const SPIELER = { name: 'Du', rel: {}, mem: { episodes: [], knowledge: [] }, needs: {}, feelings: {} };
// Hashes der einzelnen längeren Sätze einer Zeile: derselbe Satz soll vom selben Sprecher nicht binnen zwei Tagen wiederkehren
export const satzHashes = (text) => (typeof text === 'string' ? text.split(/(?<=[.!?])\s+/).map((x) => x.replace(/,\s*[A-ZÄÖÜ][a-zäöüß]+([.!?])$/, '$1')).filter((x) => x.length >= 22).map((x) => h32(x)) : []);
export const satzKuerzlich = (state, name, text) => {
  const hs = satzHashes(text); if (!hs.length) return false;
  const z = state.sprache?.zuletzt?.[name]; if (!z) return false;
  return z.texte.some((e) => state.t - e.t <= 2 * 1440 && e.s?.some((h) => hs.includes(h)));
};
export const zuletztOf = (state, name) => ((state.sprache.zuletzt[name] ??= { n: 0, ids: {}, texte: [] }));

// Formulierungskontext: Profil, Lage und ein Wähler, der kürzlich Gesagtes meidet
export function kontext(state, sp, li, ctx, salz) {
  const P = mitGelerntem(state, sp, profil(sp, state)), L = lage(state, sp, li, stageOf), z = zuletztOf(state, sp.name);
  const samen = h32(sp.name, li.name, state.t, z.n, salz, ctx.turn ?? 0);
  let k = 0;
  const K = { state, sp, li, P, L, where: ctx.where ?? null, du: li.name === 'Du', an: li.name === 'Du' ? null : li.name, g: ctx.gespraech ?? null, used: [], obs: [], namen: [...state.npcs.map((n) => n.name), 'Kleinfeld'], nomen: grossWoerter(state) };
  K.zahl = (slot) => anteil(samen, slot, k++);
  // Stilentscheidungen, die der Sprecher aus Reaktionen gelernt hat, sind verschoben (gehirn/sprechen.js)
  K.ob = (p, slot) => { if (!istLernSlot(slot)) return K.zahl(slot) < p; const ja = K.zahl(slot) < Math.min(0.95, p * obFaktor(state, sp, li, slot)); if (ja) K.obs.push(slot); return ja; };
  // Wahl aus einer Liste: unter den am längsten nicht benutzten Fassungen per Hash; ohne: Texte, die nicht in Frage kommen
  K.w = (slot, liste, ohne = null) => {
    if (!liste?.length) return '';
    const idx = liste.map((_, i) => i).filter((i) => !ohne?.includes(liste[i])).sort((a, b) => (z.ids[`${slot}|${a}`] ?? -1e9) - (z.ids[`${slot}|${b}`] ?? -1e9) || a - b);
    if (!idx.length) return '';
    // gewichtete Wahl per Hash: ohne gelernte Vorlieben sind alle Gewichte 1 (dieselbe Wahl wie früher)
    const pool = idx.slice(0, Math.max(1, Math.ceil(idx.length / 2))), gw = pool.map((j) => fassungGewicht(state, sp, li, `v:${slot}|${j}`)), sum = gw.reduce((a, b) => a + b, 0);
    let x = K.zahl(slot) * sum, q = 0; while (q < pool.length - 1 && (x -= gw[q]) >= 0) q++;
    const i = pool[q];
    K.used.push(`${slot}|${i}`);
    return liste[i];
  };
  K.wann = (t) => wann(state.t, t);
  K.ueber = (name, kasus = 'nom') => {
    if (name === li.name) return { nom: 'du', akk: 'dich', dat: 'dir' }[kasus];
    if (name === sp.name) return { nom: 'ich', akk: 'mich', dat: 'mir' }[kasus];
    if (name === 'Du') return { nom: 'der Neue im Dorf', akk: 'den Neuen im Dorf', dat: 'dem Neuen im Dorf' }[kasus];
    return name;
  };
  K.verst = (x) => (P.temp === 'knapp' ? (x > 0.6 ? 'ziemlich' : '') : x < 0.35 ? K.w('vs-k', STAERKE.klein) : x < 0.6 ? P.verstaerker : P.uebertreibt > 0.2 ? K.w('vs-g', STAERKE.gross) : P.verstaerker);
  K.pt = (p) => (K.ob(0.5, `pt-${p}`) ? p : '');
  return K;
}


// Nimmt eine Zeile an: Fassungen als benutzt vermerken, Text für die Wiederholungsprüfung merken
export function annehmen(state, sp, K, text) {
  const z = zuletztOf(state, sp.name);
  for (const id of K.used) z.ids[id] = z.n;
  z.n++; z.texte.push({ h: h32(text), t: state.t, s: satzHashes(text) });
  while (z.texte.length && state.t - z.texte[0].t > 3 * 1440) z.texte.shift();
  if (z.texte.length > MAX_TEXTE) z.texte.splice(0, z.texte.length - MAX_TEXTE);
  if (z.n % 50 === 0) for (const [id, v] of Object.entries(z.ids)) if (z.n - v > 400) delete z.ids[id];
}
