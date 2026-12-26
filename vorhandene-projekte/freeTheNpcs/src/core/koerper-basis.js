// Körpergefühl (n.koerper): rohe Signale je 0..1: kaelte, naesse, schmerz, licht (0 dunkel, 1 hell), laerm, enge, dazu waerme.
// Im Kern abgeleitet aus Wetter, Tageszeit, drinnen oder draußen, Kleidung, Krankheit, Gedränge und lauten Ereignissen; von außen
// (Minecraft) überschreibbar, solange die Meldung frisch ist (30 Spielminuten). Dazu höchstens 6 freie Zusatzsignale x_<name> im ganzen
// Dorf, die der Kern nicht kennt; die Entdeckungs-Schicht (Bereich "empfindung") erkennt und benennt sie selbst.
// Die Signale sind die Rohstoffe; Wirkung auf Verhalten steht in koerper-wirkung.js, Erinnerung in koerper-ort.js.
import { hourOf } from './world.js';
import { wetterArt } from './tagesform.js';
import { lebt, drinnen, clamp, R2 } from './welt-basis.js';
import { FRISCH } from './sinne.js';
import { kaelteZuschlag, lichtGrenzen } from './jahr-zeit.js';
import { feuerKalt } from './natur-feuer.js';

export const FELDER = ['kaelte', 'naesse', 'schmerz', 'licht', 'laerm', 'enge', 'waerme'];
export const MAX_ZUSATZ = 6;
const KAELTE = { sonnig: 0.05, bewoelkt: 0.15, regen: 0.35, sturm: 0.5, nebel: 0.35 }, NAESSE = { regen: 0.85, sturm: 0.6, nebel: 0.25 };
const LICHT = { sonnig: 1, bewoelkt: 0.75, regen: 0.55, sturm: 0.45, nebel: 0.5 };
const WARM_KLEIDUNG = /mantel|jacke|decke|schal|mütze|pulli/i;
export const NAH = 60;

// Wie stark wärmt eine Quelle (Ding mit 'waermen') in der Nähe: 0..1
export function waermeQuelle(state, n) {
  let best = 0;
  for (const d of state.dinge ?? []) if (d.kann.includes('waermen') && !feuerKalt(state, d)) best = Math.max(best, 1 - Math.hypot(d.x - n.x, d.y - n.y) / 70);
  return clamp(best, 0, 1);
}
export const leuteNah = (state, n, r = NAH) => state.npcs.filter((o) => o !== n && lebt(o) && Math.hypot(o.x - n.x, o.y - n.y) < r).length + (state.player && !state.du?.away && Math.hypot(state.player.x - n.x, state.player.y - n.y) < r ? 1 : 0);

// Ziele der Signale aus der Lage (ohne Außenmeldung)
export function ziele(state, n) {
  const art = wetterArt(state), h = hourOf(state.t), drin = drinnen(n), [auf, unter] = lichtGrenzen(state), nacht = h < auf || h >= unter, daemmer = !nacht && (h < auf + 1 || h >= unter - 2);
  const kleid = (n.items ?? []).some((i) => WARM_KLEIDUNG.test(i?.name ?? i));
  const quelle = waermeQuelle(state, n);
  const kaelte = clamp(((KAELTE[art] ?? 0.15) + (nacht ? 0.2 : 0) + kaelteZuschlag(state)) * (drin ? 0.25 : 1) - 0.25 * kleid - 0.55 * quelle, 0, 1);
  const naesse = drin ? 0 : (NAESSE[art] ?? 0);
  let licht = drin ? (n.action === 'sleep' ? 0.05 : nacht ? 0.45 : 0.6) : nacht ? (art === 'sonnig' ? 0.12 : 0.05) : daemmer ? 0.35 : (LICHT[art] ?? 0.75);
  licht = clamp(licht + 0.3 * quelle * (nacht || daemmer ? 1 : 0), 0, 1);
  const nahe = leuteNah(state, n), nahe50 = leuteNah(state, n, 50);
  let laut = 0; for (const s of n.sinne?.gehoert ?? []) laut = Math.max(laut, s.laut * 0.9);
  const laerm = clamp(Math.max(laut, nahe * 0.1), 0, 1), enge = clamp((nahe50 - 2) / 3, 0, 1);
  const krank = n.gesund?.krank ? 0.25 + 0.2 * (n.gesund.krank.schwere ?? 1) : 0;
  return { kaelte, naesse, licht, laerm, enge, krank, quelle, drin, nacht };
}

// Eine Runde (alle 5 Spielminuten): Signale gleiten zu ihren Zielen (Kälte und Nässe langsam, Schmerz klingt ab), Außenmeldungen gehen vor
export function koerperTick(state, n) {
  const K = (n.koerper ??= {}), z = ziele(state, n), A = K.a && state.t - K.a.t < FRISCH ? K.a : null;
  if (K.a && !A) delete K.a;
  const gleite = (alt, ziel, auf, ab) => R2((alt ?? ziel) + (ziel - (alt ?? ziel)) * (ziel > (alt ?? ziel) ? auf : ab));
  K.kaelte = A?.kaelte ?? gleite(K.kaelte, z.kaelte, 0.35, 0.3);
  K.naesse = A?.naesse ?? gleite(K.naesse, z.naesse, 0.4, 0.15 * (1 + z.quelle * 2));
  K.licht = A?.licht ?? R2(z.licht); K.laerm = A?.laerm ?? gleite(K.laerm, z.laerm, 0.6, 0.4); K.enge = A?.enge ?? R2(z.enge);
  K.schmerz = R2(Math.max(Math.max(0, (K.schmerz ?? 0) * 0.92 - 0.005), z.krank)); // Außen gemeldeter Schmerz wirkt über koerperMelde
  K.waerme = A?.waerme ?? R2(clamp(0.5 - K.kaelte * 0.5 + z.quelle * 0.5 + (z.drin ? 0.15 : 0), 0, 1));
  for (const k of Object.keys(K)) if (k.startsWith('x_') && !(A && k in A)) delete K[k];
  if (A) for (const k of Object.keys(A)) if (k.startsWith('x_')) K[k] = A[k];
  return z;
}

// Meldung von außen prüfen: { kaelte?, naesse?, schmerz?, licht?, laerm?, enge?, waerme?, x_<name>? }, alles 0..1. Gibt [werte, fehlertext] zurück.
const ZUSATZ_OK = /^x_[a-z][a-z0-9_]{0,15}$/;
export function pruefeKoerper(state, m) {
  const w = {}; let any = false;
  for (const [k, v] of Object.entries(m)) {
    if (k === 'typ' || k === 'wer') continue;
    if (!FELDER.includes(k) && !ZUSATZ_OK.test(k)) return [null, `Unbekanntes Feld "${k.slice(0, 30)}": erlaubt sind ${FELDER.join(', ')} und x_<name> (Kleinbuchstaben, Ziffern, _, höchstens 16 Zeichen).`];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) return [null, `${k} muss eine Zahl von 0 bis 1 sein.`];
    w[k] = R2(v); any = true;
  }
  if (!any) return [null, 'koerper braucht mindestens ein Signal.'];
  const neu = Object.keys(w).filter((k) => k.startsWith('x_') && !(state.koerperX ?? []).includes(k));
  if ((state.koerperX ?? []).length + neu.length > MAX_ZUSATZ) return [null, `Zu viele Zusatzsignale im Dorf (höchstens ${MAX_ZUSATZ}).`];
  return [w, null];
}
