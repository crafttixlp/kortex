// Kleine deutsche Grammatik: Artikel und Fälle, Adjektivendungen, Präpositionen mit Verschmelzung,
// Verbformen (Präsens, Perfekt, Futur, Modalverben, trennbare Verben, Imperativ) und Wortstellung
// (Verbzweit, Verberst bei Fragen, Verbletzt im Nebensatz, Satzklammer, Verneinung). Rein, ohne Zustand.
import { NOMEN } from './lexikon.js';
import { VERBEN, VOLL, MODAL, ADJEKTIVE } from './lexikon-verben.js';

export const KASUS = { nom: 0, akk: 1, dat: 2, gen: 3 };
const ki = (k) => (typeof k === 'number' ? k : KASUS[k] ?? 0);

// ---------- Artikel ----------
const DEF = { m: ['der', 'den', 'dem', 'des'], f: ['die', 'die', 'der', 'der'], n: ['das', 'das', 'dem', 'des'], pl: ['die', 'die', 'den', 'der'] };
const DIES = { m: ['er', 'en', 'em', 'es'], f: ['e', 'e', 'er', 'er'], n: ['es', 'es', 'em', 'es'], pl: ['e', 'e', 'en', 'er'] };
const EIN = { m: ['', 'en', 'em', 'es'], f: ['e', 'e', 'er', 'er'], n: ['', '', 'em', 'es'], pl: ['e', 'e', 'en', 'er'] };
const POSS = { mein: 'mein', dein: 'dein', unser: 'unser', kein: 'kein', ein: 'ein' };
// Art des Artikels → Adjektivflexion
const TYP = { def: 'schwach', dies: 'schwach', ein: 'gemischt', kein: 'gemischt', mein: 'gemischt', dein: 'gemischt', unser: 'gemischt', none: 'stark' };

export function artikel(art, g, kasus, zahl = 'sg') {
  const k = ki(kasus), key = zahl === 'pl' ? 'pl' : g;
  if (art === 'def') return DEF[key][k];
  if (art === 'dies') return `dies${DIES[key][k]}`;
  if (POSS[art]) {
    if (art === 'ein' && zahl === 'pl') return '';
    const stamm = POSS[art], end = EIN[key][k];
    return stamm === 'unser' && end.startsWith('e') ? `unser${end}` : `${stamm}${end}`; // "unsere", "unserem"
  }
  return '';
}

// ---------- Substantive ----------
export function nomenForm(lemma, kasus, zahl = 'sg') {
  const n = NOMEN[lemma]; const k = ki(kasus);
  if (!n) return lemma;
  if (zahl === 'pl' && n.pl) return k === 2 && !/[ns]$/.test(n.pl) ? `${n.pl}n` : n.pl;
  if (n.obl) return k === 0 ? n.lemma : k === 3 ? n.gen : n.obl;
  return k === 3 ? n.gen : n.lemma;
}

// ---------- Adjektive ----------
const ADJ_END = {
  schwach: { m: ['e', 'en', 'en', 'en'], f: ['e', 'e', 'en', 'en'], n: ['e', 'e', 'en', 'en'], pl: ['en', 'en', 'en', 'en'] },
  gemischt: { m: ['er', 'en', 'en', 'en'], f: ['e', 'e', 'en', 'en'], n: ['es', 'es', 'en', 'en'], pl: ['en', 'en', 'en', 'en'] },
  stark: { m: ['er', 'en', 'em', 'en'], f: ['e', 'e', 'er', 'er'], n: ['es', 'es', 'em', 'en'], pl: ['e', 'e', 'en', 'er'] },
};
export function adjForm(adj, typ, g, kasus, zahl = 'sg') {
  const a = ADJEKTIVE[adj] ?? { stamm: adj, undekl: false };
  if (a.undekl) return a.stamm;
  const end = ADJ_END[typ][zahl === 'pl' ? 'pl' : g][ki(kasus)];
  return a.stamm.endsWith('e') && end.startsWith('e') ? a.stamm + end.slice(1) : a.stamm + end; // müde → müden
}

// Nominalgruppe: np('Teich', { kasus: 'dat', art: 'def', adj: 'alt' }) → "dem alten Teich"
export function np(lemma, { kasus = 'nom', art = 'def', zahl = 'sg', adj = null } = {}) {
  const n = NOMEN[lemma], g = n?.g ?? 'n', z = n && !n.pl ? 'sg' : zahl;
  const a = artikel(art, g, kasus, z);
  const typ = art === 'ein' && z === 'pl' ? 'stark' : TYP[art] ?? 'stark';
  const ad = adj ? adjForm(adj, typ, g, kasus, z) : null;
  return [a, ad, nomenForm(lemma, kasus, z)].filter(Boolean).join(' ');
}

// ---------- Präpositionen ----------
const PRAEP = { mit: 'dat', von: 'dat', zu: 'dat', bei: 'dat', nach: 'dat', aus: 'dat', seit: 'dat', 'gegenüber': 'dat', für: 'akk', über: 'akk', ohne: 'akk', um: 'akk', gegen: 'akk', durch: 'akk', wegen: 'gen' };
const WECHSEL = ['an', 'in', 'auf', 'unter', 'vor', 'hinter', 'neben'];
const VERSCHMELZ = { 'an dem': 'am', 'in dem': 'im', 'zu dem': 'zum', 'zu der': 'zur', 'von dem': 'vom', 'bei dem': 'beim', 'in das': 'ins', 'an das': 'ans' };
// pp('in', 'Park', { ort: true }) → "im Park"; pp('in', 'Park', { richtung: true }) → "in den Park"
export function pp(praep, lemma, { art = 'def', adj = null, zahl = 'sg', richtung = false, kasus = null } = {}) {
  const k = kasus ?? (WECHSEL.includes(praep) ? (richtung ? 'akk' : 'dat') : PRAEP[praep] ?? 'dat');
  const gruppe = np(lemma, { kasus: k, art, adj, zahl });
  if (art === 'def' && !adj) {
    const [a, ...rest] = gruppe.split(' '), v = VERSCHMELZ[`${praep} ${a}`];
    if (v) return [v, ...rest].join(' ');
  }
  return `${praep} ${gruppe}`;
}

// ---------- Verben ----------
export const PERSON = { ich: 0, du: 1, er: 2, man: 2, es: 2, das: 2, wir: 3, ihr: 4, sie: 5 };
const UNTRENNBAR = /^(be|ver|er|ent|emp|ge|zer|miss)/;
const verb = (inf) => VERBEN[inf] ?? { inf, basis: inf, sep: null, duEr: null, pp: null, aux: 'haben' };
// Stamm und ob ein e eingeschoben wird (arbeitest, zeichnet)
function stamm(basis) {
  if (/[eu]ln$|ern$/.test(basis) || /eln$/.test(basis)) return { s: basis.slice(0, -1), e: false, el: basis.endsWith('ln') };
  const s = basis.slice(0, -2);
  return { s, e: /[dt]$/.test(s) || /([^lrhmnaeiouäöü]|ch)[mn]$/.test(s), zisch: /[sßzx]$/.test(s) };
}
// Präsensform des Grundverbs (ohne abgetrennte Vorsilbe)
export function praesens(inf, person) {
  const v = verb(inf), b = v.basis, p = typeof person === 'number' ? person : PERSON[person] ?? 2;
  if (VOLL[b]) return VOLL[b][p];
  const st = stamm(b);
  if (st.el !== undefined && /(ln|rn)$/.test(b)) { // angeln, feiern
    const ich = st.el ? `${st.s.slice(0, -2)}le` : `${st.s}e`;
    return [ich, `${st.s}st`, `${st.s}t`, b, `${st.s}t`, b][p];
  }
  if (v.duEr && (p === 1 || p === 2)) return v.duEr[p - 1];
  const e = st.e ? 'e' : '';
  return [`${st.s}e`, st.zisch ? `${st.s}${e}t` : `${st.s}${e}st`, `${st.s}${e}t`, b, `${st.s}${e}t`, b][p];
}
export function partizip(inf) {
  const v = verb(inf);
  if (v.pp) return v.pp;
  const b = v.basis, pre = v.sep ?? '';
  if (b.endsWith('ieren')) return `${pre}${b.slice(0, -2)}t`;
  const st = stamm(b), kern = `${st.s}${st.e ? 'e' : ''}t`;
  return UNTRENNBAR.test(b) ? `${pre}${kern}` : `${pre}ge${kern}`;
}
export const hilfsverb = (inf) => verb(inf).aux;
export const vorsilbe = (inf) => verb(inf).sep;
// Imperativ (du): "komm", "gib", "hör ... zu"
export function imperativ(inf) {
  const v = verb(inf), b = v.basis;
  if (b === 'sein') return 'sei';
  if (v.duEr && /i/.test(v.duEr[0]) && !/i/.test(b.slice(0, -2))) return /[sßzx]$/.test(b.slice(0, -2)) ? v.duEr[0].slice(0, -1) : v.duEr[0].slice(0, -2);
  const st = stamm(b);
  if (/(ln|rn)$/.test(b)) return st.el ? `${st.s.slice(0, -2)}le` : `${st.s}e`;
  return st.e ? `${st.s}e` : st.s;
}

// ---------- Wortstellung ----------
const REFL = { akk: ['mich', 'dich', 'sich', 'uns', 'euch', 'sich'], dat: ['mir', 'dir', 'sich', 'uns', 'euch', 'sich'] };
const personOf = (subj) => (typeof subj === 'string' ? (PERSON[subj] ?? 2) : subj?.person ?? 2);
const subjText = (subj) => (typeof subj === 'string' ? subj : subj?.text ?? '');

// Teilt das Verb nach Zeit und Modus in finite Form und rechte Satzklammer.
function verbteile(spec) {
  const p = personOf(spec.subj), inf = spec.verb, v = verb(inf);
  if (spec.modal) return { fin: praesens(spec.modal, p), rk: [spec.tempus === 'perf' ? `${partizip(inf)} ${VOLL[hilfsverb(inf)] ? hilfsverb(inf) : 'haben'}` : inf] };
  if (spec.tempus === 'perf') return { fin: praesens(hilfsverb(inf), p), rk: [partizip(inf)] };
  if (spec.tempus === 'fut') return { fin: praesens('werden', p), rk: [inf] };
  return { fin: praesens(inf, p), rk: v.sep ? [v.sep] : [], sep: v.sep };
}

// Baut einen Satz ohne Schlusszeichen. spec: { subj, verb, tempus, modal, refl, pron, partikel, adv, obj, eng, neg, art, vf, w, konj }
// art: 'aussage' (Verbzweit), 'frage' (Verberst), 'w' (W-Frage), 'neben' (Verbletzt, mit konj), 'imp' (Imperativ)
export function klausel(spec) {
  const art = spec.art ?? 'aussage', p = personOf(spec.subj), s = subjText(spec.subj);
  const { fin, rk, sep } = verbteile(spec);
  const refl = spec.refl ? [REFL[spec.refl === 'dat' ? 'dat' : 'akk'][p]] : [];
  const mitte = [...refl, ...(spec.pron ?? []), ...(spec.partikel ?? []), ...(spec.adv ?? []), ...(spec.obj ?? [])];
  const neg = spec.neg ? ['nicht'] : [], eng = spec.eng ?? [];
  if (art === 'imp') return [imperativ(spec.verb), ...mitte, ...neg, ...eng, ...rk].filter(Boolean).join(' ');
  if (art === 'neben') {
    const komplex = sep && !spec.modal && spec.tempus !== 'perf' && spec.tempus !== 'fut' ? [`${sep}${fin}`] : [...rk, fin];
    return [spec.konj, s, ...mitte, ...neg, ...eng, ...komplex].filter(Boolean).join(' ');
  }
  if (art === 'frage') return [fin, s, ...mitte, ...neg, ...eng, ...rk].filter(Boolean).join(' ');
  if (art === 'w') return [spec.w, fin, s, ...mitte, ...neg, ...eng, ...rk].filter(Boolean).join(' ');
  if (spec.vf) return [spec.vf, fin, s, ...mitte, ...neg, ...eng, ...rk].filter(Boolean).join(' ');
  return [s, fin, ...mitte, ...neg, ...eng, ...rk].filter(Boolean).join(' ');
}

// ---------- Satzzeichen ----------
export const gross = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
// Kleiner Anfang, außer bei Substantiven aus dem Lexikon und bekannten Namen
export const klein = (t, namen = []) => { const w = t?.split(/[\s,.!?:]/)[0] ?? ''; return !t || NOMEN[w] || namen.includes(w) ? t : t[0].toLowerCase() + t.slice(1); };
// Schließt einen Satz mit Zeichen ab, ohne ein vorhandenes zu doppeln
export function schluss(t, zeichen = '.') {
  const s = t.trim();
  return /[.!?…“"]$/.test(s) ? s : `${s}${zeichen}`;
}
export const satz = (t, zeichen = '.') => schluss(gross(t), zeichen);
