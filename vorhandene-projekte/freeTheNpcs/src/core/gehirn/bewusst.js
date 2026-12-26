// Bausteine, wie Theorien des Bewusstseins sie nennen, als Mechanismen mit Wirkung (kein Beweis für Erleben):
// Aufmerksamkeit (begrenzter Arbeitsraum), Gedankenstrom, Metakognition (Verlässlichkeit je Bereich) und Gefühle über Gefühle.
import { dist, hourOf } from '../world.js';
import { peekRelation } from '../relations.js';
import { relieve } from '../inner.js';
import { AKT, AKT_NOM, AKT_BEI, NEEDS, zeitIndex, merkmale } from './erleben.js';
import { zufall, vorwaerts } from './netz.js';
import { teile, profil, wertung, zahl } from './begriffe.js';
import { personSage, personLerne, neuePerson } from './welt.js';
import { gefuehlSehen, personFarbe } from './gefuehl.js';
import { spielerNeugier } from './spielerbild.js';
import { gewohnheitGedanke } from './zeit.js';
import { nimmtWahr } from '../sinne.js';

const NAH = 90, R2 = (v) => Math.round(v * 100) / 100 + 0;
const urg = (v) => 1 - Math.min(100, Math.max(0, v)) / 100;
const ADJ = { freude: 'froh', trauer: 'traurig', aerger: 'verärgert', angst: 'ängstlich', stolz: 'stolz', einsamkeit: 'einsam', dankbarkeit: 'dankbar', eifersucht: 'eifersüchtig' };
const BEDARF = { hunger: 'Ich habe Hunger.', energy: 'Ich bin müde.', social: 'Mir fehlt Gesellschaft.', fun: 'Mir ist langweilig.' };

// ---------- Metakognition: je Bereich die angegebene Sicherheit p und ob es stimmte (gleitende Mittel) ----------
export const BEREICHE = ['handeln', 'koerper', 'andere', 'ich', 'erinnerung'];
export function notiere(g, bereich, p, treffer) {
  const m = (g.mk[bereich] ??= [0.5, 0.5, 0]);
  m[0] = Math.round((m[0] * 0.96 + p * 0.04) * 1000) / 1000; m[1] = Math.round((m[1] * 0.96 + (treffer ? 1 : 0) * 0.04) * 1000) / 1000; m[2] = Math.min(9999, m[2] + 1);
}
export const sicherheit = (g, bereich) => (g.mk[bereich]?.[2] >= 10 ? g.mk[bereich][1] : 0.5);
// Wie gut angegebene Sicherheit und tatsächliche Trefferquote zusammenpassen (1 = perfekt)
export function kalibrierung(g) {
  const ms = BEREICHE.map((b) => g.mk[b]).filter((m) => m && m[2] >= 20);
  return ms.length ? 1 - ms.reduce((s, m) => s + Math.abs(m[0] - m[1]), 0) / ms.length : 0;
}

// ---------- Aufmerksamkeit: was alles bemerkt werden könnte, wetteifert um 3 bis 4 Plätze ----------
export const BLICK = 20; // Minuten zwischen zwei Blicken (im Schlaf das Dreifache)
const TUN = ['hobby', 'work', 'relax', 'social', 'eat', 'pflege'];
export function wahrnehmen(state, n, g) {
  if (state.t - (g.tw ?? -99) < (n.arrived && n.action === 'sleep' ? 3 * BLICK : BLICK)) return; // alle zwanzig Minuten, im Schlaf seltener
  const nah = state.npcs.filter((o) => o !== n && Math.abs(o.x - n.x) < NAH && Math.abs(o.y - n.y) < NAH && dist(n, o) < NAH && nimmtWahr(state, n, o)), vertieft = n.arrived && (n.action === 'hobby' || n.action === 'work');
  const schlaf = n.arrived && n.action === 'sleep';
  const plaetze = schlaf ? 1 : Math.max(1, g.temp.ws - (vertieft ? 1 : 0) - (n.needs.energy < 25 ? 1 : 0));
  const it = [];
  for (const k of NEEDS) { const u = urg(n.needs[k]); it.push({ a: 'bedarf', k, s: u * u * 1.6 }); }
  let gf = null; const F = n.feelings; if (F) for (const f in F) { const v = F[f]; if (v >= 15 && (!gf || v > gf.v)) gf = { f, v }; }
  if (gf) it.push({ a: 'gefuehl', k: gf.f, s: gf.v / 120 });
  if (schlaf) it.push({ a: 'schlaf', k: 'sleep', s: 2 });
  else if (n.arrived && TUN.includes(n.action)) it.push({ a: 'tun', k: n.action, s: 0.3 + (vertieft ? 0.4 : 0) });
  for (const o of nah) {
    const r = peekRelation(n.rel, o.name), neu = !g.nahAlt.includes(o.name);
    it.push({ a: 'person', k: o.name, s: 0.12 + Math.abs(r.affection) / 160 + (neu ? 0.2 : 0) + (n.curious ? 0.08 : 0) + (g.slots.includes(o.name) ? 0.08 : 0) + (o.bubble ? 0.1 : 0) + Math.abs(personFarbe(g, o.name)) * 0.3 });
  }
  const P = state.player, du = P && !state.du?.away && Math.abs(P.x - n.x) < NAH && Math.abs(P.y - n.y) < NAH && Math.hypot(P.x - n.x, P.y - n.y) < NAH; // der Spieler
  if (du) it.push({ a: 'person', k: 'Du', s: 0.12 + spielerNeugier(g) + (g.nahAlt.includes('Du') ? 0 : 0.2) });
  if (g.staunen > 0.15) it.push({ a: 'staunen', k: 'welt', s: g.staunen });
  const ged = g.strom.at(-1); if (ged && state.t - ged.t < 30) it.push({ a: 'gedanke', k: ged.a, s: 0.25 });
  it.sort((a, b) => b.s - a.s || (a.a < b.a ? -1 : a.a > b.a ? 1 : a.k < b.k ? -1 : 1));
  const ws = it.slice(0, plaetze), drin = new Set(ws.filter((x) => x.a === 'person').map((x) => x.k));
  const namen = [...nah.map((o) => o.name), ...(du ? ['Du'] : [])], bem = namen.filter((x) => drin.has(x) || g.bem.includes(x));
  const neuBemerkt = bem.filter((x) => x !== 'Du' && !g.bem.includes(x));
  for (const x of namen) if (x !== 'Du' && !g.nahAlt.includes(x)) { // Vorübergehende: bemerkt oder verpasst
    const k = (vertieft ? 'v' : 'f') + (bem.includes(x) ? 'b' : 'p'); g.st[k] = (g.st[k] || 0) + 1;
  }
  g.ws = ws.map((x) => ({ a: x.a, k: x.k, s: R2(x.s) })); g.nahAlt = namen; g.bem = bem;
  for (const o of nah) if (bem.includes(o.name) && g.slots.includes(o.name)) beobachte(state, g, o);
  gefuehlSehen(state, n, g, neuBemerkt);
  g.staunen = R2(g.staunen * 0.9);
  if (state.t - g.tGed >= 30 && !schlaf) denke(state, n, g, ws[0]);
  g.tw = state.t;
}
// Was bemerkte Vertraute tun: erst vorhersagen, dann nachlernen (nur Beobachtetes zählt)
function beobachte(state, g, o) {
  const a = AKT.indexOf(o.action); if (a < 0 || g.seen[o.name] === o.action) return;
  g.seen[o.name] = o.action;
  const pm = (g.per[o.name] ??= neuePerson()), zi = zeitIndex(hourOf(state.t)), p = personSage(pm, zi);
  if (p) notiere(g, 'andere', p.p, p.a === a);
  g.per[o.name] = personLerne(pm, zi, a);
}

// ---------- Gedankenstrom: Sieger im Arbeitsraum → Verknüpfung über Netz und Begriffe → nächster Gedanke ----------
function denke(state, n, g, top) {
  g.tGed = state.t;
  const vorher = g.strom.at(-1), mussig = (n.action === 'wander' || n.action === 'relax') && (!top || top.s < 0.3);
  let text = null, a = top?.a ?? 'leer', c = null;
  if (mussig) { // Abschweifen: ein eigener Begriff kommt in den Sinn, danach die Verknüpfung zu dem, was dort half
    const prev = vorher && g.beg.find((b) => b.id === vorher.c && state.t - vorher.t < 60);
    if (prev) { const best = bestAkt(prev); if (best != null) { text = `Da hilft mir ${AKT_NOM[AKT[best]]} am meisten.`; c = prev.id; a = 'verknuepfung'; } }
    if (!text) { // Zeit und Erinnerung: Vorfreude, Rückblick, Gewohnheiten der Vertrauten, eigenes Ziel, ein Fall von früher
      const opt = [g.erw && state.t - g.erw.t < 1440 ? g.erw.text : null, g.blick && state.t - g.blick.t < 3 * 1440 ? g.blick.text : null, gewohnheitGedanke(g, zeitIndex(hourOf(state.t))),
        g.wunsch ? `Ich habe mir vorgenommen: ${g.wunsch.text}.` : null, g.erinnert && state.t - g.erinnert.t < 240 ? g.erinnert.text : null].filter(Boolean);
      if (opt.length && zufall(g) < 0.6) { text = opt[Math.floor(zufall(g) * opt.length)]; a = 'zeit'; }
    }
    if (!text && g.beg.length) {
      const b = g.beg[Math.floor(zufall(g) * g.beg.length)], tl = teile(g, b);
      if (tl) { text = `Mir fällt ein, wie es ${tl.adv ? `${tl.adv} ` : ''}ist${tl.wer ? `, wenn ${tl.wer} dabei ist` : ''}: ${b.v > 0.01 ? 'meistens schön' : b.v < -0.01 ? 'eher mühsam' : 'mal so, mal so'}.`; c = b.id; a = 'abschweifen'; }
    }
  }
  if (!text && top) {
    if (top.a === 'bedarf') { const q = vorwaerts(g.net, merkmale(state, n, g)).q.map((v, i) => ((n.scores?.[AKT[i]] ?? 0) > 0 ? v : -9)), b = q.indexOf(Math.max(...q)); text = b >= 0 && g.n > 30 ? `${BEDARF[top.k]} Was mir jetzt guttun würde: ${AKT_NOM[AKT[b]]}.` : BEDARF[top.k]; }
    else if (top.a === 'person' && top.k === 'Du') text = (g.du?.f ?? 50) > 50 ? 'Was der Neue im Dorf wohl vorhat?' : 'Da ist der Neue im Dorf.';
    else if (top.a === 'person') {
      const r = peekRelation(n.rel, top.k), b = g.beg.find((x) => g.slots.indexOf(top.k) >= 0 && profil(x)[13 + g.slots.indexOf(top.k)] >= 0.5);
      text = b ? `Da ist ${top.k}. Wenn ${top.k} dabei ist, geht es mir ${b.v >= 0 ? 'meistens gut' : 'oft nicht so gut'}.` : `Da ist ${top.k}.${r.affection > 30 ? ' Schön.' : r.affection < -20 ? ' Auch das noch.' : ''}`;
    } else if (top.a === 'gefuehl') text = zweiteOrdnung(state, n, g, top.k) ?? `Ich bin ${ADJ[top.k] ?? 'nachdenklich'}.`;
    else if (top.a === 'tun') text = `Ich bin ganz ${AKT_BEI[top.k] ?? 'bei der Sache'}.`;
    else if (top.a === 'staunen') text = 'Das hätte ich so nicht erwartet.';
    else if (top.a === 'gedanke' && vorher) text = 'Darüber muss ich noch nachdenken.';
  }
  if (!text || text === vorher?.s) return;
  const sg = { t: state.t, s: text, a }; if (c != null) sg.c = c;
  g.strom.push(sg); if (g.strom.length > 1) g.strom.shift();
}
const bestAkt = (c) => { const R = wertung(c), K = zahl(c); let b = null; for (let i = 0; i < R.length; i++) if (K[i] >= 3 && (b == null || R[i] > R[b])) b = i; return b; };

// ---------- Gefühle über Gefühle: ein Gefühl wird selbst bewertet, mit Wirkung auf das Gefühl ----------
function zweiteOrdnung(state, n, g, f) {
  const sb = (key) => (n.selbst?.saetze ?? []).find((s) => s.key === key && s.staerke >= 50);
  let text = null;
  if ((f === 'aerger' || f === 'eifersucht') && (sb('gutmuetig') || sb('gemocht') || sb('hilfsbereit'))) { relieve(n, f, 0.2); text = `Ich schäme mich ein bisschen, dass ich so ${ADJ[f]} bin.`; }
  else if (f === 'freude' && !n.feelCause?.freude?.why) text = 'Komisch, ich bin froh und weiß gar nicht genau, warum.';
  else if (f === 'trauer' && (n.feelings?.trauer ?? 0) > 50) { relieve(n, 'trauer', 0.05); text = 'Ich will nicht immer nur traurig sein.'; }
  if (text) { g.gef2 = { t: state.t, f, text }; g.st.g2++; }
  return text;
}
