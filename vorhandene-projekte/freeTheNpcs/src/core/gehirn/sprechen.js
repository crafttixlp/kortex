// Sprechen lernen: Wie ein Bewohner redet, entwickelt sich aus eigener Erfahrung. Nach jeder Zeile zählt, wie das Gegenüber
// wirklich reagiert hat (Beziehungswirkung aus talk.js, ob es antwortet, ob das Gespräch weitergeht); daraus werden Vorlieben
// für Fassungen, Einleitungen, Partikel, Redensarten und Themen, auch je Gegenüber. Wörter und Wendungen gemochter Leute
// werden übernommen, Kinder bauen ihren Wortschatz aus dem Gehörten auf. Grenze: nur Wortlaut und Inhaltswahl, nie eine
// Zahl der Simulation (alles liegt in state.sprache.lern, gezogen wird nur per Hash).
import { sprachLernAn, gehirnGesagt } from './sprache.js';
import { hoere, benutzt, pflege, bekannteWoerter } from './woerter.js';
import { profil } from '../sprache/profil.js';

const OB = ['st-sig', 'st-fuell', 'st-tag', 'st-mar', 'st-an'], MAX_P = 50, MAX_PAAR = 14, MAX_VOK = 260;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), R2 = (v) => Math.round(v * 100) / 100 + 0;
export const lern = (state) => (state.sprache.lern ??= {});
const prefOf = (state, key) => ((lern(state).p ??= {})[key] ??= {});
const paar = (a, b) => `${a}>${b}`;

// ---------- Vorlieben in der Wahl (aus kontext.js und fuehrung.js) ----------
// Gewicht einer Fassung: exp(gelernte Vorliebe beim Sprecher + halbe Vorliebe beim Gegenüber)
export function fassungGewicht(state, sp, li, key) {
  if (!sprachLernAn(state)) return 1;
  const p = lern(state).p; if (!p) return 1;
  return Math.exp(clamp((p[sp.name]?.[key] ?? 0) + 0.5 * (p[paar(sp.name, li.name)]?.[key] ?? 0), -2, 2));
}
// Wahrscheinlichkeit einer Stilentscheidung (Einleitung, Partikel, Redensart, Anrede), gelernt verschoben
export const obFaktor = (state, sp, li, slot) => (OB.includes(slot) ? fassungGewicht(state, sp, li, `o:${slot}`) : 1);
export const istLernSlot = (slot) => OB.includes(slot);
// Themen: gelernte Vorliebe für die Art des Inhalts, dazu was gerade im Arbeitsraum des Gehirns liegt
export function themaGewicht(state, sp, li, thema, fakt) {
  let w = fassungGewicht(state, sp, li, `t:${String(thema).split(':')[0]}`);
  const ws = state.settings?.gehirn === 'lernend' ? sp.gehirn?.ws ?? [] : [];
  for (const it of ws) {
    if (it.a === 'person' && (fakt?.wer === it.k || fakt?.about === it.k || fakt?.name === it.k)) w *= 2;
    else if (it.a === 'tun' && ((it.k === 'hobby' && fakt?.art === 'hobby') || (it.k === 'work' && fakt?.art === 'beruf'))) w *= 2;
    else if (it.a === 'gefuehl' && fakt?.art === 'gefuehl' && fakt.f === it.k) w *= 2;
    else if ((it.a === 'gedanke' || it.a === 'staunen') && fakt?.art === 'gehirn') w *= 1.6;
  }
  return w;
}

// ---------- Übernommene Wendungen ----------
const woerter = (state, name) => ((lern(state).w ??= {})[name] ??= {});
// Eigene Wendungen eines Sprechers (ohne das persönliche Lieblingswort) und was er schon übernommen hat
export function wendungen(state, n) {
  const P = profil(n, state), eigen = [...P.fueller.slice(1), ...P.marotten];
  const ueb = Object.entries(lern(state).w?.[n.name] ?? {}).filter(([, x]) => x.s >= 0.5).map(([k]) => k);
  return { eigen, ueb, alle: [...new Set([...eigen, ...ueb])] };
}
// Für den Stil (kontext.js): das Profil mit übernommenen Füllwörtern und Redensarten
export function mitGelerntem(state, n, P) {
  if (!sprachLernAn(state) || !lern(state).w?.[n.name]) return P;
  const ueb = Object.entries(lern(state).w[n.name]).filter(([, x]) => x.s >= 0.5);
  const fu = ueb.filter(([k]) => !/[.!?]$/.test(k)).map(([k]) => k), ma = ueb.filter(([k]) => /[.!?]$/.test(k)).map(([k]) => k);
  if (!fu.length && !ma.length) return P;
  return { ...P, fueller: [...P.fueller, ...fu.filter((x) => !P.fueller.includes(x))], marotten: [...P.marotten, ...ma.filter((x) => !P.marotten.includes(x))] };
}
const mag = (li, sp) => { const a = li.rel?.[sp.name]?.affection ?? 0; return a >= 20 || li.vorbild === sp.name || (li.eltern ?? []).includes(sp.name) ? Math.max(a, 25) / 100 : 0; };
const kind = (n) => (n.age ?? 30) < 14;

// ---------- Nach jeder Zeile (aus sprache/index.js): der Hörer lernt, die Zeile merkt sich ihre Wahlen ----------
export function gehoert(state, sp, li, msg, text, K) {
  if (!sprachLernAn(state) || li.name === 'Du' || !li.rel) return;
  const L = lern(state);
  msg.lern = { k: [...K.used.map((u) => `v:${u}`), ...(K.obs ?? []).map((s) => `o:${s}`), `t:${String(msg.thema ?? 'allgemein').split(':')[0]}`], vor: R2(li.rel[sp.name]?.affection ?? 0) };
  const f = msg.fakten?.find((x) => x.art === 'gehirn') ?? null;
  gehirnGesagt(state, sp, li, f);
  if (f?.art === 'gehirn' && f.sub?.startsWith('wort')) {
    const w = state.sprache.neuwoerter?.[f.id];
    if (w) { const gemeinsam = Math.abs(sp.x - li.x) < 90 && Math.abs(sp.y - li.y) < 90 && !!f.passt; f.verstanden = hoere(state, sp, li, w, { erklaert: f.sub === 'wort-erklaeren', gemeinsam }); benutzt(state, sp, w); }
  }
  // Wendungen gemochter Sprecher übernehmen; selten gehörte verblassen
  const m = mag(li, sp), W = woerter(state, li.name), rate = kind(li) ? 1.5 : 0.5;
  for (const k of Object.keys(W)) { W[k].s = Math.round(W[k].s * 0.999 * 1000) / 1000; if (W[k].s < 0.05) delete W[k]; }
  if (m > 0) for (const e of wendungen(state, sp).alle) {
    if (!text.includes(e) && !text.toLowerCase().includes(`${e},`)) continue;
    if (profil(li, state).fueller.includes(e)) continue;
    const x = (W[e] ??= { s: 0, von: sp.name, t: state.t }); x.s = R2(Math.min(1.5, x.s + 0.2 * rate * (m + 0.3)));
    if (x.s >= 0.5 && !x.ab) { x.ab = state.t; ((L.spread ??= {})[e] ??= []).push(li.name); }
  }
  if (Object.keys(W).length > 12) { const sorted = Object.entries(W).sort((a, b) => a[1].s - b[1].s); for (const [k] of sorted.slice(0, sorted.length - 12)) delete W[k]; }
  // Kinder: der aktive Wortschatz wächst nur aus dem, was sie hören
  if (kind(li)) {
    const V = ((L.vok ??= {})[li.name] ??= []);
    (L.vok0 ??= {})[li.name] ??= state.t;
    for (const t of tokens(text)) if (!V.includes(t)) V.push(t);
    if (V.length > MAX_VOK) V.splice(0, V.length - MAX_VOK);
  } else if (L.vok?.[li.name]) { delete L.vok[li.name]; delete L.vok0?.[li.name]; }
  if (((L.n = (L.n ?? 0) + 1) % 300) === 0) pflege(state);
}
export const tokens = (text) => [...new Set(text.toLowerCase().replace(/[^a-zäöüß ]/g, ' ').split(/\s+/).filter((x) => x.length >= 3))];
// Kinder sprechen mit dem, was sie kennen: Anteil bekannter Wörter einer Zeile (1, wenn es nichts zu prüfen gibt)
export function bekanntAnteil(state, sp, text) {
  if (!sprachLernAn(state) || !kind(sp)) return 1;
  const V = lern(state).vok?.[sp.name]; if (!V) return 1;
  const t = tokens(text); return t.length ? t.filter((x) => V.includes(x)).length / t.length : 1;
}
export const kinderBudget = (state, sp, b) => (kind(sp) && sprachLernAn(state) ? Math.min(b, 80 + 5 * (sp.age ?? 0)) : b);

// Nach der Wirkung einer Zeile (talk.js): wie hat sich die Zuneigung des Hörers verändert?
export function sprachEcho(state, sp, li, g) {
  const m = g?.turns?.at(-1);
  if (!sprachLernAn(state) || !m?.lern || m.sprecher !== sp.name) return;
  m.lern.nach = R2(li.rel?.[sp.name]?.affection ?? 0);
}
// Am Gesprächsende (fuehrung.js): jede Zeile bekommt ihre Reaktion, die benutzten Wahlen werden danach verschoben
export function sprachLernen(state, g) {
  if (!sprachLernAn(state) || !g?.turns?.length) return;
  g.turns.forEach((m, i) => {
    if (!m.lern || m.lern.nach == null) return;
    const next = g.turns[i + 1], antwortet = next && next.sprecher === m.adressat;
    const r = clamp((m.lern.nach - m.lern.vor) / 3, -1, 1) * 0.6 + (antwortet ? (next.bezug ? 0.25 : 0.1) : m.akt === 'verabschieden' ? 0 : -0.1) - (next?.bezug?.art === 'wortfrage' ? 0.1 : 0);
    verschiebe(state, m.sprecher, m.lern.k, r, 0.2, MAX_P);
    verschiebe(state, paar(m.sprecher, m.adressat), m.lern.k, r, 0.35, MAX_PAAR);
  });
}
function verschiebe(state, key, keys, r, lr, max) {
  const p = prefOf(state, key), m = p._m ?? 0, a = r - m;
  p._m = R2(m + 0.05 * a);
  for (const k of keys) p[k] = R2(clamp((p[k] ?? 0) + lr * a, -2, 2));
  const all = Object.keys(p); if (all.length <= max + 8) return; // erst ab einigen zu viel aufräumen, dann auf max
  const ks = all.filter((k) => k !== '_m');
  if (ks.length > max) for (const k of ks.sort((x, y) => Math.abs(p[x]) - Math.abs(p[y])).slice(0, ks.length - max)) delete p[k];
}

// ---------- Für Inspektor, Bericht und Tests ----------
export function idiolekt(state, n) { return new Set([...wendungen(state, n).alle, ...bekannteWoerter(state, n.name).map((w) => w.wort)]); }
export function aehnlich(state, a, b) { const A = idiolekt(state, a), B = idiolekt(state, b); let s = 0; for (const x of A) if (B.has(x)) s++; return A.size + B.size ? s / (A.size + B.size - s) : 0; }
export function spracheZeilen(state, n) {
  if (!sprachLernAn(state)) return [];
  const L = state.sprache?.lern ?? {}, out = [], ueb = Object.entries(L.w?.[n.name] ?? {}).filter(([, x]) => x.s >= 0.5);
  const V = L.vok?.[n.name];
  out.push(`Sprache: ${V ? `${V.length} Wörter im aktiven Wortschatz` : 'erwachsener Wortschatz'}, ${ueb.length} übernommene Wendungen${ueb.length ? ` (${ueb.slice(0, 3).map(([k, x]) => `„${k}“ von ${x.von}`).join(', ')})` : ''}`);
  const p = L.p ?? {}, gut = [];
  for (const [k, v] of Object.entries(p)) if (k.startsWith(`${n.name}>`)) for (const [x, y] of Object.entries(v)) if (x.startsWith('t:') && Math.abs(y) >= 0.3) gut.push(`${x.slice(2)} bei ${k.split('>')[1]} ${y > 0 ? 'kommt an' : 'kommt nicht an'}`);
  if (gut.length) out.push(`Was ankommt: ${gut.slice(0, 3).join(', ')}`);
  const ws = bekannteWoerter(state, n.name);
  if (ws.length) out.push(`Eigene Wörter: ${ws.slice(0, 4).map((w) => `„${w.wort}“ (${w.eigen?.[n.name]?.[0] ?? w.bedeutung}, von ${w.erfinder})`).join(', ')}`);
  return out;
}
const mittel = (x) => (x.length ? x.reduce((p, q) => p + q, 0) / x.length : 0);
// Ähnlichkeit der Redeweise: Freunde (Zuneigung ab 40) gegen Fremde (unter 10), Jaccard über Wendungen und Wörter
export function idiolektVergleich(state) {
  const fr = [], fe = [];
  for (const a of state.npcs) for (const b of state.npcs) {
    if (a === b) continue; const x = a.rel?.[b.name]?.affection ?? 0;
    if (x >= 40) fr.push(aehnlich(state, a, b)); else if (x < 10) fe.push(aehnlich(state, a, b));
  }
  return { freunde: mittel(fr), fremde: mittel(fe), nf: fr.length, ne: fe.length };
}
// Zeilen für tools/report.js
export function sprachBericht(state) {
  if (!sprachLernAn(state)) return ['  Ausgeschaltet.'];
  const L = state.sprache?.lern ?? {}, out = [], tag = (t) => Math.floor(t / 1440) + 1;
  for (const [k, V] of Object.entries(L.vok ?? {})) { const t0 = L.vok0?.[k] ?? 0, d = Math.max(1, (state.t - t0) / 1440); out.push(`  Kind ${k}: ${V.length} Wörter aus Gehörtem seit Tag ${tag(t0)} (${(V.length / d).toFixed(1)} pro Tag)`); }
  const sp = Object.entries(L.spread ?? {}).sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  for (const [e, wer] of sp) out.push(`  Wendung „${e}“ übernommen von ${wer.length}: ${wer.join(', ')}`);
  for (const e of state.sprache?.gemeingut ?? []) out.push(`  Tag ${tag(e.t)}: ${e.text}`);
  const v = idiolektVergleich(state);
  out.push(`  Redeweise ähnlich: Freunde ${v.freunde.toFixed(3)} (${v.nf} Paare), Fremde ${v.fremde.toFixed(3)} (${v.ne} Paare)`);
  return out;
}
