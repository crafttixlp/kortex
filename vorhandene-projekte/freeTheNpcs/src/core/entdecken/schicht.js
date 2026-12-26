// Entdeckungs-Schicht: eine gemeinsame Mechanik, mit der Bewohner in JEDER Kernfunktion selbst neue Kategorien finden.
// Ablauf je Bereich und Bewohner: rohe Erfahrung (Merkmalsvektor 0..1) → nächste eigene Häufung suchen (Prototyp, online gelernt)
// oder eine neue anlegen → wiederholt sich eine Häufung oft und stabil genug, wird sie ein eigenes Konzept mit selbst geprägtem
// Wort und gelernter Wertung (Ereignis 'entdeckung') → später wiedererkannt (wirkt je nach Bereich: Gefühle, Wahl der Handlung oder nur Wort und Bedeutung; siehe docs/ENTDECKEN.md)
// → im Gespräch erklärt (teilen.js) → Dorfgut, wenn mehr als die Hälfte der Erwachsenen es kennt; ungenutztes wird vergessen.
// Rein und ohne Zufall (Wörter per Hash). Zustand nur bei settings.entdecken === 'an':
//   n.entd = { w: Wohl-Mittel, b: { [bereich]: { k: [Häufung], nr } } }
//   state.entdeckungen = { [id]: Konzept }  (Konzept: bereich, wort, bedeutung, p, wert, erfinder, kenner { name: { s, t, eigen } }, ...)
import { emit } from '../events.js';
import { addEpisode } from '../memory.js';
import { prägeWort } from './wort.js';

export const entdeckenAn = (state) => state.settings?.entdecken === 'an';
const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), R2 = (v) => Math.round(v * 100) / 100 + 0;
export const GRENZEN = { haeufungen: 6, konzepteJe: 4, nah: 0.2, wieder: 0.24, minN: 6, ruheTage: 1, vergessenTage: 30, unbestaetigtTage: 12, speicher: 5800 };

// ---- Bereiche ---------------------------------------------------------------------------------------------------------
// Ein Bereich beschreibt eine Kernfunktion. Pflicht: id, merkmale(state, n) → { x: Zahlen 0..1 } oder null (nichts Auffälliges),
// namen: Wort je Merkmal (für die Bedeutung), frag: Wortstamm je Merkmal (für das geprägte Wort).
// Freiwillig: art (Nomen für Texte, z. B. 'Empfindung'), wertung(state, n, x) → -1..1 (sonst: Wohl gegen eigenes Mittel),
// minN, nah, wieder (Abstände), bemerkt(x) → bool, erkannt(state, n, kon, nahe) (Wirkung beim Wiedererkennen),
// wahl(state, n, kon, scores) (Verschiebung der Nutzenwerte), nacht(state, n), satz(kon) (wie man es erklärt), takt: 'stunde' | 'wechsel'.
const BEREICHE = new Map();
export function registriereBereich(b) {
  if (!b?.id || typeof b.merkmale !== 'function' || !Array.isArray(b.namen)) throw new Error('registriereBereich: id, merkmale und namen nötig');
  BEREICHE.set(b.id, { takt: 'stunde', art: 'Sache', g: 'f', frag: b.namen, ...b });
  return b.id;
}
export const bereiche = () => [...BEREICHE.values()];
export const bereich = (id) => BEREICHE.get(id);

// ---- Hilfen -------------------------------------------------------------------------------------------------------------
const alsText = (v) => v.map((z) => Math.round(z * 100)).join(',');
const ZAHLEN = new Map(); // Text → Zahlen (nur Rechenhilfe, nicht im Spielstand; die Felder nie verändern)
export function alsZahlen(s) {
  if (!s) return [];
  let z = ZAHLEN.get(s); if (z) return z;
  if (ZAHLEN.size > 2000) ZAHLEN.clear();
  z = s.split(',').map((v) => +v / 100); ZAHLEN.set(s, z); return z;
}
export function abstand(a, b) { // mittlerer quadratischer Abstand, 0..1
  const L = Math.max(a.length, b.length); if (!L) return 1;
  let s = 0; for (let i = 0; i < L; i++) { const d = (a[i] ?? 0) - (b[i] ?? 0); s += d * d; }
  return Math.sqrt(s / L);
}
const lebendig = (state) => state.npcs; // tot/dead setzt der Kern nirgends: Gestorbene verlassen state.npcs
export const konzepte = (state) => (state.entdeckungen ??= {});
// „eigen“ heißt: selbst erlebt (selbst entdeckt oder mit eigener Häufung wiedererkannt). Der Deckel konzepteJe zählt nur das, und jeder
// Weg, der eigen setzt, fragt vorher eigenFrei (sonst bleibt es bei „nur gehört“).
export const eigeneZahl = (state, n, id) => { let z = 0; for (const k of Object.values(konzepte(state))) if (k.bereich === id && k.kenner[n.name]?.eigen) z++; return z; };
export const eigenFrei = (state, n, id) => eigeneZahl(state, n, id) < (BEREICHE.get(id)?.max ?? GRENZEN.konzepteJe);
const speicher = (n) => (n.entd ??= { w: null, b: {} });
const fach = (n, id) => (speicher(n).b[id] ??= { k: [], nr: 0, u: 0 });
// ---- Selbst besser werden --------------------------------------------------------------------------------------------
// Schärfe eines Bewohners in einem Bereich (0..1): wächst mit Übung (F.u). Anfänger nehmen grob wahr (Merkmale in groben Stufen)
// und werfen Ähnliches zusammen; Geübte unterscheiden fein, sodass aus einer groben Kategorie später mehrere feine werden.
export const schaerfe = (n, id) => { const u = n.entd?.b?.[id]?.u ?? 0; return R2(1 - Math.exp(-u / 80)); };
const stufe = (sch) => (sch < 0.25 ? 0.5 : sch < 0.6 ? 0.25 : 0.1);
const grob = (x, sch) => { const q = stufe(sch); return x.map((v) => R2(Math.round(v / q) * q)); };
// Eigene Wege: Wie geht ein Bewohner mit Unbekanntem um? Er probiert Wege aus und merkt sich, welcher ihm am meisten bringt
// (Auswahl ohne Zufall: der Weg mit dem besten Mittel plus Neugier-Zuschlag für selten Probiertes). Der bewährte Weg lässt die
// Schärfe schneller wachsen. Bereiche dürfen eigene Wege angeben (B.wege), sonst gelten diese.
export const WEGE = ['genau hinsehen', 'ausprobieren', 'vergleichen', 'jemanden fragen', 'abwarten und beobachten'];
function waehleWeg(n, B, F) {
  const W = B.wege ?? WEGE; F.w ??= { k: W.map(() => 0), r: W.map(() => 0) };
  let best = 0, bv = -Infinity; const ges = F.w.k.reduce((a, b) => a + b, 0) + 1;
  for (let i = 0; i < W.length; i++) { const v = (F.w.k[i] ? F.w.r[i] / 100 : 0.5) + Math.sqrt(Math.log(ges + 1) / (F.w.k[i] + 1)) * 0.5; if (v > bv) { bv = v; best = i; } }
  return best;
}
function lohneWeg(F, i, lohn) { F.w.k[i] = Math.min(999, F.w.k[i] + 1); F.w.r[i] = Math.round(F.w.r[i] + (lohn * 100 - F.w.r[i]) / Math.min(20, F.w.k[i])); }
export function besterWeg(n, id) {
  const B = BEREICHE.get(id), F = n.entd?.b?.[id]; if (!B || !F?.w) return null;
  let best = -1; for (let i = 0; i < F.w.k.length; i++) if (F.w.k[i] >= 3 && (best < 0 || F.w.r[i] > F.w.r[best])) best = i;
  return best < 0 ? null : (B.wege ?? WEGE)[best];
}
// Wohl als grobe Zahl aus vorhandenen Feldern (ohne Gehirn): Laune, Bedürfnisse, Kummer
export function wohlJetzt(n) {
  const nd = n.needs ?? {}; let bed = 0; for (const k of ['hunger', 'energy', 'social', 'fun']) bed += (nd[k] ?? 50) / 100;
  let kummer = 0; for (const f of ['aerger', 'trauer', 'einsamkeit', 'angst']) kummer += n.feelings?.[f] ?? 0;
  return clamp((n.mood ?? 0) / 100 * 0.5 + (bed / 4 - 0.5) + (n.feelings?.freude ?? 0) / 200 - Math.min(150, kummer) / 300, -1.5, 1.5);
}
// Wertung: wie viel besser oder schlechter als sonst es diesem Bewohner gerade geht
function wertJetzt(state, n, B, x) {
  if (B.wertung) return clamp(B.wertung(state, n, x), -1, 1);
  const s = speicher(n), w = wohlJetzt(n); s.w ??= w;
  const v = clamp((w - s.w) * 2.5, -1, 1); s.w = R2(s.w * 0.97 + w * 0.03);
  return v;
}
// Die vorherrschenden Merkmale eines Prototyps (für Bedeutung und Wort)
const namenVon = (state, B) => B.namenVon?.(state) ?? B.namen, fragVon = (state, B) => B.fragVon?.(state) ?? B.frag;
export function vorherrschend(B, p, max = 3) {
  return p.map((v, i) => [v, i]).filter(([v]) => v >= 0.45).sort((a, b) => b[0] - a[0]).slice(0, max).map(([, i]) => i);
}
export function bedeutungVon(B, p, state = null) {
  const top = vorherrschend(B, p); if (!top.length) return null;
  const N = namenVon(state, B), t = top.map((i) => N[i]).filter(Boolean); if (!t.length) return null;
  return t.length > 1 ? `${t.slice(0, -1).join(', ')} und ${t.at(-1)}` : t[0];
}

// ---- Speicherdeckel -----------------------------------------------------------------------------------------------------
// n.entd bleibt hart unter GRENZEN.speicher Bytes (als JSON): ist es voller, weichen zuerst die schwächsten ungenutzten Häufungen
// (wenig Erfahrungen, am längsten nicht erlebt), dann das am längsten nicht Gesehene aus der Welt, zuletzt Häufungen eigener
// Konzepte (das Konzept selbst bleibt bekannt). Was gerade eben erlebt wurde (t === jetzt), bleibt. Rein, ohne Zufall.
// Aufgerufen nach jeder Erfahrung und an allen Einstiegen, die n.entd sonst verändern (index.js).
export function deckeln(state, n) {
  const E = n?.entd; if (!E) return;
  let groesse = JSON.stringify(E).length;
  for (let runde = 0; groesse >= GRENZEN.speicher && runde < 200; runde++) {
    const alle = []; for (const F of Object.values(E.b ?? {})) for (const h of F.k) if (h.t !== state.t) alle.push({ F, h });
    const frei = alle.filter((x) => !x.h.kon).sort((a, b) => a.h.n - b.h.n || a.h.t - b.h.t)[0];
    const welt = Object.keys(E.welt ?? {}).filter((k) => E.welt[k].t !== state.t).sort((a, b) => E.welt[a].t - E.welt[b].t)[0];
    const eigen = alle.filter((x) => x.h.kon).sort((a, b) => a.h.t - b.h.t)[0];
    if (frei) frei.F.k.splice(frei.F.k.indexOf(frei.h), 1);
    else if (welt) delete E.welt[welt];
    else if (eigen) eigen.F.k.splice(eigen.F.k.indexOf(eigen.h), 1);
    else break;
    groesse = JSON.stringify(E).length;
  }
}

// ---- Erfahrung aufnehmen ------------------------------------------------------------------------------------------------
// Nimmt eine Erfahrung im Bereich auf; gibt { haeufung, kon, neu } zurück (kon: wiedererkanntes oder neu gefundenes Konzept)
export function erfahre(state, n, id, xIn = null) {
  const r = erfahreRoh(state, n, id, xIn);
  if (n?.entd) deckeln(state, n);
  return r;
}
function erfahreRoh(state, n, id, xIn) {
  if (!entdeckenAn(state)) return null;
  const B = BEREICHE.get(id); if (!B) return null;
  const roh = xIn ?? B.merkmale(state, n); if (!roh) return null;
  const F = fach(n, id), sch = schaerfe(n, id);
  const fein = (roh.x ?? roh).map((v) => clamp(+v || 0, 0, 1)), x = grob(fein, sch);
  if (B.bemerkt ? !B.bemerkt(fein) : Math.max(...fein) < 0.35) return null;
  const v = wertJetzt(state, n, B, fein), nah = (B.nah ?? GRENZEN.nah) * (1.3 - 0.8 * sch);
  // Übung: jede Erfahrung schärft; der gewählte Weg wird danach belohnt, wie gut die Erfahrung einzuordnen war
  const weg = waehleWeg(n, B, F), vorher = F.k.length;
  let best = null, bd = Infinity;
  for (const h of F.k) { const d = abstand(x, alsZahlen(h.p)); if (d < bd) { bd = d; best = h; } }
  if (!best || bd > nah) {
    if (F.k.length >= GRENZEN.haeufungen) { // voll: die schwächste ungenutzte Häufung weicht
      const weg = F.k.filter((h) => !h.kon).sort((a, b) => a.n - b.n || a.t - b.t)[0]; if (!weg) return wiedererkennen(state, n, B, x, v);
      F.k.splice(F.k.indexOf(weg), 1);
    }
    best = { id: ++F.nr, p: alsText(x), n: 0, v: 0, s: 0, t: state.t, t0: state.t, kon: null }; F.k.push(best); bd = 0;
  }
  const eta = Math.max(0.08, 1 / (best.n + 1)), p = alsZahlen(best.p);
  best.p = alsText(p.map((z, i) => z + eta * ((x[i] ?? 0) - z)));
  best.v = R2(best.v + (v - best.v) / Math.min(10, best.n + 1)); best.s = R2(best.s * 0.8 + bd * 0.2);
  best.n = Math.min(999, best.n + 1); best.t = state.t;
  const lohn = clamp(1 - bd / Math.max(0.01, nah), 0, 1) * 0.6 + (F.k.length > vorher ? 0.4 : 0) + 0.1 * ((F.w.k[weg] + n.name.length + weg) % 3 === 0 ? 1 : 0);
  lohneWeg(F, weg, clamp(lohn, 0, 1)); F.u = Math.min(9999, R2(F.u + 0.6 + 0.8 * (F.w.r[weg] / 100)));
  const stufeVor = stufe(sch), stufeNach = stufe(schaerfe(n, id));
  if (stufeNach < stufeVor) geschaerft(state, n, B, weg);
  if (best.kon) { const kon = konzepte(state)[best.kon]; if (kon) { bestaetige(state, n, kon); B.erkannt?.(state, n, kon, 1 - bd); return { haeufung: best, kon, neu: false }; } best.kon = null; }
  const kon = pruefeEntdeckung(state, n, B, best);
  if (kon) return { haeufung: best, kon, neu: true };
  return wiedererkennen(state, n, B, x, v) ?? { haeufung: best, kon: null, neu: false };
}
// Ein gelerntes (erklärtes) Konzept ohne eigene Häufung: passt die Erfahrung dazu, erkennt der Bewohner es zum ersten Mal selbst
function wiedererkennen(state, n, B, x) {
  let best = null, bd = Infinity;
  for (const kon of Object.values(konzepte(state))) {
    if (kon.bereich !== B.id || !kon.kenner[n.name]) continue;
    const d = abstand(x, alsZahlen(kon.p)); if (d < bd) { bd = d; best = kon; }
  }
  if (!best || bd > (B.wieder ?? GRENZEN.wieder)) return null;
  const k = best.kenner[n.name], erst = !k.eigen && eigenFrei(state, n, B.id);
  bestaetige(state, n, best);
  if (erst) {
    k.eigen = true;
    const id = emit(state, { type: 'wiedererkannt', actor: n.name, cause: best.ev ?? null, reason: `erlebt selbst, was ${best.erfinder} mit „${best.wort}“ meint (${best.bedeutung})`,
      text: `${n.name} merkt: „Ach, das ist also ${artikelNom(best)} ${best.wort}!“` });
    addEpisode(n.mem, { t: state.t, kind: 'einsicht', feeling: Math.round(best.wert * 20), text: `Selbst erlebt, was „${best.wort}“ heißt: ${best.bedeutung}.`, event: id });
  }
  B.erkannt?.(state, n, best, 1 - bd);
  return { haeufung: null, kon: best, neu: false };
}
// „eine neue Empfindung“, „einen neuen Wert“, „ein neues Gefühl“ (Akkusativ) und „eigene/eigenen/eigenes“
const neuAkk = (B) => (B.g === 'm' ? `einen neuen ${B.art}` : B.g === 'n' ? `ein neues ${B.art}` : `eine neue ${B.art}`);
const eigenAkk = (B) => (B.g === 'm' ? `einen eigenen ${B.art}` : B.g === 'n' ? `ein eigenes ${B.art}` : `eine eigene ${B.art}`);
const eigenNom = (B) => (B.g === 'm' ? `Ein eigener ${B.art}` : B.g === 'n' ? `Ein eigenes ${B.art}` : `Eine eigene ${B.art}`);
const artikelNom = (kon) => ({ m: 'der', f: 'die', n: 'das' })[kon.g] ?? 'das';
export function bestaetige(state, n, kon) {
  const akt = (speicher(n).akt ??= []); if (!akt.includes(kon.id) && akt.length < 8) akt.push(kon.id);
  const k = (kon.kenner[n.name] ??= { s: 1, t: state.t, eigen: false });
  k.s = Math.min(9, R2(k.s + 0.3)); k.t = state.t; kon.nutzung = (kon.nutzung ?? 0) + 1; kon.letzt = state.t;
}

// Ein Bewohner merkt selbst, dass er in einem Bereich genauer unterscheidet als früher
function geschaerft(state, n, B, weg) {
  const wie = (B.wege ?? WEGE)[weg], fein = stufe(schaerfe(n, B.id)) <= 0.1;
  const id = emit(state, { type: 'geschaerft', actor: n.name, cause: n.lastActionEvent ?? null, reason: `hat viel geübt und dabei gemerkt, dass „${wie}“ am meisten bringt`,
    text: `${n.name} unterscheidet ${B.mehrzahl ?? `${B.art}en`} jetzt ${fein ? 'viel feiner' : 'genauer'} als früher (eigener Weg: ${wie}).` });
  addEpisode(n.mem, { t: state.t, kind: 'einsicht', feeling: 15, text: `Ich erkenne ${B.mehrzahl ?? `${B.art}en`} jetzt ${fein ? 'viel feiner' : 'genauer'} als früher. Mir hilft: ${wie}.`, event: id });
}

// Wird eine stabile Häufung zu einem eigenen Konzept? Bedingungen: oft genug, über mehr als einen Tag, eng genug, mit Bedeutung
function pruefeEntdeckung(state, n, B, h) {
  if (h.n < (B.minN ?? GRENZEN.minN) || state.t - h.t0 < GRENZEN.ruheTage * DAY || h.s > (B.nah ?? GRENZEN.nah) * 1.1) return null;
  if (!eigenFrei(state, n, B.id)) return null;
  const p = alsZahlen(h.p), bedeutung = bedeutungVon(B, p, state); if (!bedeutung) return null;
  // Gibt es schon ein Konzept für dasselbe (nah genug), das dieser Bewohner kennt? Dann gehört die Häufung dazu
  for (const kon of Object.values(konzepte(state))) if (kon.bereich === B.id && abstand(p, alsZahlen(kon.p)) <= (B.wieder ?? GRENZEN.wieder) && kon.kenner[n.name]) {
    h.kon = kon.id; kon.kenner[n.name].eigen = true; bestaetige(state, n, kon); return null;
  }
  const top = vorherrschend(B, p), w = prägeWort(state, top.map((i) => fragVon(state, B)[i] ?? namenVon(state, B)[i]), `${n.name}:${B.id}:${h.id}`);
  if (!w) return null;
  const K = konzepte(state), nr = (state.entdeckungNr = (state.entdeckungNr ?? 0) + 1), id = `e${nr}`;
  const wert = R2(h.v), kon = { id, bereich: B.id, ...w, bedeutung, merk: top, p: h.p, wert, erfinder: n.name, t: state.t, kenner: { [n.name]: { s: 3, t: state.t, eigen: true } }, nutzung: 0, letzt: state.t, gemein: false, ev: null };
  K[id] = kon; h.kon = id;
  const gut = wert > 0.15 ? 'tut gut' : wert < -0.15 ? 'tut nicht gut' : 'ist eigen';
  kon.ev = emit(state, { type: 'entdeckung', actor: n.name, cause: n.lastActionEvent ?? null,
    reason: `hat ${h.n}-mal Ähnliches erlebt (${bedeutung}) und darin ${eigenAkk(B)} erkannt`,
    text: `${n.name} hat ${neuAkk(B)} entdeckt, von nun an „${kon.wort}“ genannt: ${bedeutung}. Das ${gut}.` });
  addEpisode(n.mem, { t: state.t, kind: 'einsicht', feeling: Math.round(wert * 30), importance: 60, text: `${eigenNom(B)} entdeckt: „${kon.wort}“ (${bedeutung}).`, event: kon.ev });
  B.entdeckt?.(state, n, kon);
  const st = (state.entdeckenStats ??= {}); st[B.id] = (st[B.id] ?? 0) + 1;
  return kon;
}

// ---- Takt, Wahl, Nacht --------------------------------------------------------------------------------------------------
// Stündlich: jeder Bewohner (auch ein schlafender) nimmt in jedem Stunden-Bereich eine Erfahrung auf
export function entdeckenStunde(state) {
  if (!entdeckenAn(state)) return;
  for (const n of lebendig(state)) { if (n.entd?.akt?.length) n.entd.akt = []; for (const B of BEREICHE.values()) if (B.takt === 'stunde') erfahreRoh(state, n, B.id, null); deckeln(state, n); }
}
// Beim Wechsel einer Handlung (actions.js): Bereiche mit takt 'wechsel' (z. B. Abläufe)
export function entdeckenWechsel(state, n, neu) {
  if (!entdeckenAn(state)) return;
  for (const B of BEREICHE.values()) if (B.takt === 'wechsel') erfahre(state, n, B.id, B.merkmale(state, n, neu));
}
// Vor der Wahl: Konzepte, die der Bewohner kennt, verschieben die Nutzenwerte (nur Bereiche mit wahl)
export function entdeckenWahl(state, n) {
  if (!entdeckenAn(state) || !n.scores || !n.entd) return;
  const vor = { ...n.scores };
  for (const id of n.entd.akt ?? []) { // was er in dieser Stunde wiedererkannt hat
    const kon = state.entdeckungen?.[id], k = kon?.kenner[n.name]; if (k) BEREICHE.get(kon.bereich)?.wahl?.(state, n, kon, n.scores, k);
  }
  for (const B of WAHL_IMMER()) B.wahlImmer(state, n, n.scores); // Bereiche mit eigenem Dauerzustand (z. B. entdeckte Bedürfnisse)
  // Not geht vor: bei Hunger < 25 darf nichts gegen das Essen wirken (nichts anderes hoch, Essen nicht runter), bei Energie < 30 ebenso fürs Schlafen
  const hu = n.needs?.hunger ?? 50, en = n.needs?.energy ?? 50;
  if (hu < 25 || en < 30) for (const k of Object.keys(n.scores)) {
    const d = n.scores[k] - (vor[k] ?? 0); if (!d) continue;
    if ((hu < 25 && (k === 'eat' ? d < 0 : d > 0)) || (en < 30 && (k === 'sleep' ? d < 0 : d > 0))) { if (vor[k] === undefined) delete n.scores[k]; else n.scores[k] = vor[k]; }
  }
}
let wahlImmer = null, wahlZahl = -1;
const WAHL_IMMER = () => { if (wahlZahl !== BEREICHE.size) { wahlZahl = BEREICHE.size; wahlImmer = [...BEREICHE.values()].filter((b) => b.wahlImmer); } return wahlImmer; };
// Nachts: Vergessen ungenutzter Häufungen und Konzepte, Dorfgut prüfen, Bereichs-Nacht
export function entdeckenNacht(state) {
  if (!entdeckenAn(state)) return;
  const K = konzepte(state), alle = lebendig(state), erw = alle.filter((o) => (o.age ?? 30) >= 14).map((o) => o.name);
  for (const n of alle) {
    for (const [id, F] of Object.entries(n.entd?.b ?? {})) F.k = F.k.filter((h) => h.kon || h.n >= 3 || state.t - h.t < 4 * DAY);
    for (const B of BEREICHE.values()) B.nacht?.(state, n);
  }
  for (const kon of Object.values(K)) {
    for (const [name, k] of Object.entries(kon.kenner)) {
      const alt = state.t - k.t, lebt = alle.some((o) => o.name === name);
      if (!lebt || (!k.eigen && alt > GRENZEN.unbestaetigtTage * DAY) || alt > GRENZEN.vergessenTage * DAY) {
        delete kon.kenner[name]; // vergessen: auch die eigene Häufung löst sich vom Konzept (sonst käme er später als „nur gehört“ zurück, auch als Erfinder)
        const wer = alle.find((o) => o.name === name); for (const F of Object.values(wer?.entd?.b ?? {})) for (const h of F.k) if (h.kon === kon.id) h.kon = null;
      }
      else if (alt > 3 * DAY) k.s = R2(Math.max(0.2, k.s - 0.1));
    }
    if (!Object.keys(kon.kenner).length) {
      for (const n of alle) for (const F of Object.values(n.entd?.b ?? {})) for (const h of F.k) if (h.kon === kon.id) h.kon = null;
      delete K[kon.id]; continue;
    }
    const zahl = erw.filter((x) => kon.kenner[x]).length;
    if (!kon.gemein && erw.length >= 3 && zahl > erw.length / 2) {
      kon.gemein = true;
      emit(state, { type: 'dorfwissen', actor: kon.erfinder, cause: kon.ev, reason: `${zahl} von ${erw.length} kennen „${kon.wort}“`, text: `„${kon.wort}“ ist jetzt ein Wort, das ganz Kleinfeld kennt: ${kon.bedeutung}.` });
    }
  }
}

// ---- Lesen ------------------------------------------------------------------------------------------------------------
// Was ein Bewohner kennt. Je Bewohner und Zeitpunkt einmal gesucht und dann je Bereich gemerkt (nur Rechenhilfe, gilt für ein state.t)
const KENNT = new WeakMap();
export function kenntKonzepte(state, n, bereichId = null) {
  const K = state.entdeckungen; if (!K) return [];
  let c = KENNT.get(n);
  if (!c || c.t !== state.t || c.K !== K || c.zahl !== (state.entdeckungNr ?? 0)) {
    const alle = []; for (const id in K) if (K[id].kenner[n.name]) alle.push(K[id]);
    c = { t: state.t, K, zahl: state.entdeckungNr ?? 0, alle, je: {} }; KENNT.set(n, c);
  }
  if (!bereichId) return c.alle.filter((k) => k.kenner[n.name]);
  return (c.je[bereichId] ??= c.alle.filter((k) => k.bereich === bereichId)).filter((k) => k.kenner[n.name]);
}
// Die (höchstens vier) stärksten selbst erlebten Konzepte eines Bereichs, die auf die Wahl wirken dürfen: nach |Wertung| mal Stärke,
// bei Gleichstand nach Anlegereihenfolge (stabil). Nur Gehörtes (eigen: false) wirkt nie.
const nummer = (k) => +String(k.id).replace(/\D/g, '') || 0;
export function wirkendeKonzepte(state, n, bereichId, max = 4) {
  const w = (k) => Math.abs(k.wert ?? 0) * k.kenner[n.name].s;
  return kenntKonzepte(state, n, bereichId).filter((k) => k.kenner[n.name].eigen).sort((a, b) => w(b) - w(a) || nummer(a) - nummer(b)).slice(0, max);
}
export function describeEntdecken(state, n) {
  return kenntKonzepte(state, n).sort((a, b) => b.kenner[n.name].s - a.kenner[n.name].s).slice(0, 6).map((k) => {
    const B = BEREICHE.get(k.bereich), von = k.erfinder === n.name ? 'selbst entdeckt' : `von ${k.erfinder}${k.kenner[n.name].eigen ? ', selbst erlebt' : ', nur gehört'}`;
    return `${B?.art ?? 'Sache'} „${k.wort}“: ${k.bedeutung}${k.deutung ? ` – ${k.deutung}` : ''} (${von}${k.gemein ? ', Dorfwissen' : ''})`;
  });
}
// Für Brücke, Godot und Minecraft: was ein Bewohner entdeckt hat, als schlichte Daten
export const entdeckenDaten = (state, n) => kenntKonzepte(state, n).map((k) => ({ id: k.id, bereich: k.bereich, wort: k.wort, bedeutung: k.bedeutung, wert: k.wert, erfinder: k.erfinder, eigen: !!k.kenner[n.name].eigen, gemein: k.gemein, ...(k.deutung ? { deutung: k.deutung } : {}) }));
