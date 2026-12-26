// Können durch Vormachen: Der Spieler (oder ein Bewohner) macht einen Ablauf vor, etwa einen Wasser-Eimer-Sprung oder ein Bauwerk.
// Ein Ablauf ist eine offene Folge von Schritten { tat, ziel?, wann?, ort?: [dx, dy, dz], nach?: Millisekunden }; der Kern kennt
// weder die Taten noch die Ziele vorab. Der Zuschauer behält anfangs nur einen Teil (je nach Übung im Zusehen), sieht beim nächsten
// Vormachen mehr, übt selbst, scheitert, wird genauer (Zeitgefühl) und kann es schließlich. Wer es gut kann, zeigt es anderen und
// wandelt es ab (kürzen, zwei Abläufe verbinden): so erweitern Bewohner ihr Können selbst. Ohne Zufall (Ausgang per Hash, wenn
// keine Ansicht den Versuch wirklich ausführt). Zustand: state.koennen = { [id]: Ablauf }, n.entd.kann = { [id]: Stand }.
import { emit, URHEBER_SPIELER as DU } from '../events.js';
import { addEpisode } from '../memory.js';
import { peekRelation, adjust } from '../relations.js';
import { stir } from '../inner.js';
import { h32 } from '../sprache/zufall.js';
import { entdeckenAn } from './schicht.js';
import { prägeWort } from './wort.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), R2 = (v) => Math.round(v * 100) / 100 + 0;
export const KOENNEN = { maxSchritte: 64, maxJe: 8, maxDorf: 60, kannAb: 0.7, meisterAb: 0.9, uebePause: 180, zeigePause: 720 };
const sauber = (s, max = 24) => String(s ?? '').replace(/[^\p{L}\p{N}_ :-]/gu, '').trim().slice(0, max);
function schrittSauber(s) {
  const tat = sauber(s?.tat, 20).toLowerCase(); if (!tat) return null;
  const r = { tat };
  if (s.ziel) r.ziel = sauber(s.ziel, 40).toLowerCase();
  if (s.wann) r.wann = sauber(s.wann, 40);
  if (Array.isArray(s.ort) && s.ort.length >= 2 && s.ort.every((v) => Number.isFinite(+v))) r.ort = s.ort.slice(0, 3).map((v) => Math.round(+v * 10) / 10);
  if (Number.isFinite(+s.nach)) r.nach = clamp(Math.round(+s.nach), 0, 600000);
  if (s.genau) r.genau = true; // dieser Schritt braucht genaues Timing
  return r;
}
const alle = (state) => (state.koennen ??= {});
const stand = (n) => ((n.entd ??= { w: null, b: {} }).kann ??= {});
const zuseh = (n) => R2(1 - Math.exp(-((n.entd?.zuseh ?? 0)) / 12)); // Übung im Zusehen: 0..1

// Legt einen Ablauf an (oder findet denselben wieder)
function ablauf(state, name, schritte, urheber) {
  const S = (schritte ?? []).map(schrittSauber).filter(Boolean).slice(0, KOENNEN.maxSchritte); if (!S.length) return null;
  const K = alle(state), sig = h32(JSON.stringify(S.map((s) => [s.tat, s.ziel ?? '', s.ort ?? '']))).toString(36);
  const da = Object.values(K).find((k) => k.sig === sig); if (da) return da;
  if (Object.keys(K).length >= KOENNEN.maxDorf) { // das älteste, das keiner mehr kann, weicht
    const frei = Object.values(K).filter((k) => !state.npcs.some((n) => n.entd?.kann?.[k.id])).sort((a, b) => a.t - b.t)[0]; if (!frei) return null; delete K[frei.id];
  }
  const id = `k${(state.koennenNr = (state.koennenNr ?? 0) + 1)}`;
  return (K[id] = { id, name: sauber(name, 28) || `Ablauf ${id}`, schritte: S, sig, urheber, t: state.t, genau: S.some((s) => s.genau) });
}
// Jemand sieht zu: behält je nach Übung im Zusehen und Zahl der Vorführungen einen Teil der Schritte
function siehtZu(state, n, k, von) {
  const K = stand(n);
  if (!K[k.id] && Object.keys(K).length >= KOENNEN.maxJe) { const weg = Object.keys(K).sort((a, b) => K[a].k - K[b].k || K[a].t - K[b].t)[0]; if (K[weg].k >= KOENNEN.kannAb) return null; delete K[weg]; }
  const S = (K[k.id] ??= { von, gesehen: 0, weiss: 0, versuche: 0, erfolge: 0, k: 0, zeit: 0, t: state.t });
  S.gesehen = Math.min(99, S.gesehen + 1); S.t = state.t;
  const anteil = clamp(0.35 + 0.45 * zuseh(n) + 0.25 * (S.gesehen - 1), 0, 1);
  S.weiss = Math.max(S.weiss, Math.min(k.schritte.length, Math.max(1, Math.ceil(k.schritte.length * anteil))));
  n.entd.zuseh = Math.min(999, (n.entd.zuseh ?? 0) + 1);
  return S;
}
// Der Spieler macht etwas vor: was = { name, schritte: [...] }
export function spielerMachtVor(state, n, was) {
  if (!entdeckenAn(state) || !n) return null;
  const k = ablauf(state, was?.name, was?.schritte, DU); if (!k) return null;
  if (peekRelation(n.rel, DU).affection < -30) { // wer dich nicht ausstehen kann, schaut weg
    emit(state, { type: 'vorgemacht', actor: DU, about: n.name, reason: 'wollte dem Bewohner etwas beibringen', text: `Du machst ${n.name} „${k.name}“ vor, aber ${n.name} schaut weg.` });
    return { ablauf: k, stand: null };
  }
  const S = siehtZu(state, n, k, DU); if (!S) return { ablauf: k, stand: null };
  adjust(n.rel, DU, 1, state.t);
  const ganz = S.weiss >= k.schritte.length;
  const id = emit(state, { type: 'vorgemacht', actor: DU, about: n.name, reason: 'wollte dem Bewohner etwas beibringen',
    text: `Du machst ${n.name} „${k.name}“ vor. ${n.name} hat ${ganz ? 'alle Schritte verstanden' : `${S.weiss} von ${k.schritte.length} Schritten behalten`} und will es selbst versuchen.` });
  addEpisode(n.mem, { t: state.t, who: [DU], kind: 'gelernt', feeling: 8, source: DU, text: `Du hast mir „${k.name}“ vorgemacht (${S.weiss} von ${k.schritte.length} Schritten behalten).`, event: id });
  S.ev = id; n.entd.will = k.id;
  return { ablauf: k, stand: S, ereignis: id };
}
// Was will dieser Bewohner als Nächstes üben? Für Ansichten (Minecraft, Godot): Schritte, die er kennt, und wie genau sein
// Zeitgefühl ist (streuung in Millisekunden: so weit darf die Ansicht genaue Schritte verfehlen lassen).
export function naechsterVersuch(state, n) {
  const id = n.entd?.will, k = state.koennen?.[id], S = n.entd?.kann?.[id]; if (!k || !S) return null;
  return { id, name: k.name, schritte: k.schritte.slice(0, S.weiss), vollstaendig: S.weiss >= k.schritte.length, streuung: Math.round(400 * (1 - S.zeit)), koennen: S.k };
}
// Ein Versuch: Die Ansicht meldet den echten Ausgang (erfolg: true/false, optional abweichung in ms); ohne Meldung rechnet der Kern.
export function versuche(state, n, id, ausgang = null) {
  if (!entdeckenAn(state)) return null;
  const k = state.koennen?.[id], S = n.entd?.kann?.[id]; if (!k || !S) return null;
  S.versuche = Math.min(9999, S.versuche + 1); S.t = state.t; S.geuebt = state.t;
  let erfolg;
  if (ausgang && typeof ausgang.erfolg === 'boolean') erfolg = ausgang.erfolg;
  else { // gerechnet: wer nicht alle Schritte kennt, scheitert; sonst je nach Können und (bei genauen Abläufen) Zeitgefühl
    const chance = S.weiss < k.schritte.length ? 0 : clamp(0.15 + 0.8 * S.k, 0, 0.97) * (k.genau ? 0.35 + 0.65 * S.zeit : 1);
    erfolg = (h32(n.name, id, S.versuche) % 1000) / 1000 < chance;
  }
  const vorher = S.k;
  // Lernen aus dem Versuch: Erfolg festigt, Scheitern lehrt auch (weniger); das Zeitgefühl wächst mit jedem Versuch genauer Abläufe
  S.k = R2(clamp(S.k + (erfolg ? 0.09 : 0.035) * (1 - S.k) * (S.weiss >= k.schritte.length ? 1 : 0.4), 0, 1));
  if (k.genau) S.zeit = R2(clamp(S.zeit + (erfolg ? 0.1 : 0.05) * (1 - S.zeit), 0, 1)); else S.zeit = 1;
  if (ausgang && Number.isFinite(+ausgang.abweichung)) S.zeit = R2(clamp(S.zeit * 0.7 + 0.3 * (1 - clamp(Math.abs(+ausgang.abweichung) / 400, 0, 1)), 0, 1));
  if (erfolg) { S.erfolge = Math.min(9999, S.erfolge + 1); stir(n, 'stolz', S.erfolge === 1 ? 12 : 2, { about: k.name, why: `„${k.name}“ ist gelungen`, t: state.t }); }
  else if (S.weiss < k.schritte.length && S.versuche % 3 === 0 && S.gesehen < 9) S.weiss = Math.min(k.schritte.length, S.weiss + 1); // durch Probieren findet er fehlende Schritte selbst heraus
  let ereignis = null;
  if (erfolg && S.erfolge === 1) ereignis = emit(state, { type: 'gelungen', actor: n.name, cause: S.ev ?? null, reason: `hat „${k.name}“ ${S.versuche}-mal versucht`, text: `${n.name} ist „${k.name}“ zum ersten Mal gelungen, nach ${S.versuche} ${S.versuche === 1 ? 'Versuch' : 'Versuchen'}.` });
  else if (vorher < KOENNEN.kannAb && S.k >= KOENNEN.kannAb) {
    ereignis = emit(state, { type: 'gekonnt', actor: n.name, cause: S.ev ?? null, reason: `hat „${k.name}“ ${S.versuche}-mal geübt (${S.erfolge}-mal gelungen)`, text: `${n.name} kann jetzt „${k.name}“ sicher.` });
    addEpisode(n.mem, { t: state.t, kind: 'einsicht', feeling: 25, importance: 60, text: `Ich kann jetzt „${k.name}“. Gelernt von ${S.von === DU ? 'dir' : S.von}.`, event: ereignis });
  } else if (!erfolg && S.versuche === 1) ereignis = emit(state, { type: 'misslungen', actor: n.name, cause: S.ev ?? null, reason: `kennt ${S.weiss} von ${k.schritte.length} Schritten und hat noch keine Übung`, text: `${n.name} versucht „${k.name}“ und scheitert. ${n.name} will es wieder versuchen.` });
  if (S.k >= KOENNEN.meisterAb && n.entd.will === id) n.entd.will = null;
  return { erfolg, stand: S, ereignis };
}
// Stündlich: wer etwas noch nicht kann und gerade Muße hat, übt (gerechnet, falls keine Ansicht übt: settings.haende !== 'ansicht')
export function koennenStunde(state) {
  if (!entdeckenAn(state) || !state.koennen) return;
  for (const n of state.npcs) {
    const K = n.entd?.kann; if (!K) continue;
    if (!n.entd.will || !K[n.entd.will]) n.entd.will = Object.keys(K).filter((id) => state.koennen[id] && K[id].k < KOENNEN.meisterAb).sort((a, b) => K[b].t - K[a].t)[0] ?? null;
    const id = n.entd.will; if (!id || state.settings?.haende === 'ansicht') continue;
    if (!['hobby', 'relax', 'wander'].includes(n.action) || state.t - (K[id].geuebt ?? -1e9) < KOENNEN.uebePause) continue;
    versuche(state, n, id);
  }
}
// Im Gespräch: wer etwas kann, macht es einem Zugeneigten vor; ein Meister wandelt sein Können ab
export function koennenGespraech(state, a, b) {
  if (!entdeckenAn(state) || !state.koennen) return;
  for (const [sp, li] of [[a, b], [b, a]]) {
    const K = sp.entd?.kann; if (!K || state.t - (sp.entd.gezeigt ?? -1e9) < KOENNEN.zeigePause) continue;
    if (peekRelation(sp.rel, li.name).affection < 10 || (li.age ?? 30) < 6) continue;
    const id = Object.keys(K).filter((x) => state.koennen[x] && K[x].k >= KOENNEN.kannAb && (li.entd?.kann?.[x]?.weiss ?? 0) < state.koennen[x].schritte.length).sort((x, y) => K[y].k - K[x].k || (x < y ? -1 : 1))[0];
    if (!id) continue;
    const k = state.koennen[id], S = siehtZu(state, li, k, sp.name); if (!S) continue;
    sp.entd.gezeigt = state.t;
    const ev = emit(state, { type: 'vorgemacht', actor: sp.name, about: li.name, cause: K[id].ev ?? null, reason: `kann „${k.name}“ gut und wollte es ${li.name} zeigen`,
      text: `${sp.name} macht ${li.name} „${k.name}“ vor. ${li.name} hat ${S.weiss} von ${k.schritte.length} Schritten behalten.` });
    S.ev = ev; (li.entd.will ??= id);
    return;
  }
}
// Nachts: Meister erweitern ihr Können selbst (zwei Abläufe verbinden oder einen kürzen); lange Ungeübtes verblasst
export function koennenNacht(state) {
  if (!entdeckenAn(state) || !state.koennen) return;
  for (const n of state.npcs) {
    const K = n.entd?.kann; if (!K) continue;
    for (const [id, S] of Object.entries(K)) {
      if (!state.koennen[id]) { delete K[id]; continue; }
      const alt = state.t - S.t; if (alt > 20 * 1440) { S.k = R2(Math.max(0, S.k - 0.03)); if (S.k === 0 && S.versuche === 0) delete K[id]; }
    }
    const gut = Object.keys(K).filter((id) => K[id].k >= KOENNEN.meisterAb && !K[id].erweitert).sort();
    if (!gut.length || Object.keys(K).length >= KOENNEN.maxJe) continue;
    const a = state.koennen[gut[0]], b = gut[1] ? state.koennen[gut[1]] : null;
    const schritte = b ? [...a.schritte, ...b.schritte].slice(0, KOENNEN.maxSchritte) : a.schritte.length > 3 ? a.schritte.filter((s, i) => i === 0 || s.genau || s.tat !== a.schritte[i - 1].tat || s.ziel !== a.schritte[i - 1].ziel) : null;
    K[gut[0]].erweitert = true; if (b) K[gut[1]].erweitert = true;
    if (!schritte || schritte.length === a.schritte.length && !b) continue;
    const w = prägeWort(state, [a.name.split(' ')[0], b ? b.name.split(' ')[0] : 'Kurz'], `${n.name}:${a.id}`); if (!w) continue;
    const neu = ablauf(state, w.wort, schritte, n.name); if (!neu || K[neu.id]) continue;
    K[neu.id] = { von: n.name, gesehen: 0, weiss: neu.schritte.length, versuche: 0, erfolge: 0, k: 0.3, zeit: K[gut[0]].zeit, t: state.t, eigen: true };
    K[neu.id].ev = emit(state, { type: 'erweitert', actor: n.name, cause: K[gut[0]].ev ?? null, reason: b ? `kann „${a.name}“ und „${b.name}“ sehr gut und hat beides verbunden` : `kann „${a.name}“ sehr gut und hat Überflüssiges weggelassen`,
      text: `${n.name} hat sich etwas Eigenes ausgedacht: „${neu.name}“ (${b ? `erst ${a.name}, dann ${b.name}` : `eine kürzere Art von ${a.name}`}).` });
    n.entd.will = neu.id;
  }
}
export function koennenDaten(state, n) {
  return Object.entries(n.entd?.kann ?? {}).filter(([id]) => state.koennen?.[id]).map(([id, S]) => ({ id, name: state.koennen[id].name, von: S.von, schritte: state.koennen[id].schritte.length, kennt: S.weiss, koennen: S.k, zeitgefuehl: S.zeit, versuche: S.versuche, erfolge: S.erfolge, eigen: !!S.eigen }));
}
export const describeKoennen = (state, n) => koennenDaten(state, n).map((k) => `„${k.name}“: ${k.koennen >= KOENNEN.kannAb ? 'kann es' : k.versuche ? 'übt noch' : 'nur gesehen'} (${k.kennt}/${k.schritte} Schritte, ${k.erfolge} von ${k.versuche} Versuchen gelungen, ${k.eigen ? 'selbst ausgedacht' : `von ${k.von === DU ? 'dir' : k.von}`})`);
