// Gruppengespräche (Etappe 13a): drei oder mehr Bewohner am selben Ort reden miteinander. Nach einem Gespräch zu zweit entscheidet sich jemand, der in der
// Nähe steht, dazuzustoßen (Lust nach Zuneigung, Wesen, Einsamkeit, Neugier). Danach bekommt reihum das Wort, wer es nach seinem Wesen am ehesten ergreift
// (Redeanteil), und jedes Teilgespräch ist ein ganz gewöhnliches Gespräch der bestehenden Kette (talk() aus social.js, kein zweiter Gesprächsmotor).
// Streit zu dritt: der Dazugekommene ergreift Partei (oder vermittelt). Am Ende hält jeder seine eigene Sicht im Gedächtnis fest.
// Das Gespräch läuft im eigenen Zufallsstrom (mitSt); der Auslöser ist ein fester Hash.
import { emit, findEvent } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation, compatibility } from './relations.js';
import { stir } from './inner.js';
import { erwachsen } from './leben.js';
import { stZustand, zufall01, stStat, stm, seit, lebendig, schlaeft, abstand, clamp, mitSt, MAX_GRUPPEN } from './stimmen-basis.js';

export const PAUSE_STOSS = 18 * 60, NAEHE = 70, MAX_GRUPPE = 4;
const ORT = { social: 'am Marktplatz', relax: 'im Park' };
let akt = null; // Namen der laufenden Gruppe: ein Teilgespräch der Gruppe löst keine weitere Gruppe aus, und die Mitglieder zählen nicht als Mithörer
export const inGruppe = () => akt !== null;
export const gruppenMitglieder = () => akt ?? [];

const aff = (n, name) => peekRelation(n.rel, name).affection;
// Redeanteil nach Wesen (Gewicht > 0): gesellig und redselig reden viel, Einzelgänger und Grantige wenig, Schüchterne lassen anderen das Wort
export function redeGewicht(n) {
  const t = `${n.trait ?? ''}`;
  return clamp((n.w?.social ?? 1) * (/gesellig|redet gern|verspielt/i.test(t) ? 1.4 : 1) * (/Einzelgänger|grantig|schüchtern|ruhig/i.test(t) ? 0.6 : 1) * (1 + clamp(((n.mood ?? 0) / 100) * 0.3, -0.3, 0.3)), 0.2, 3);
}
const lust = (c, a, b, heiss) => clamp(0.1 + Math.max(aff(c, a.name), aff(c, b.name)) / 100 * 0.5 + ((c.w?.social ?? 1) - 1) * 0.2 + Math.max(0, (45 - (c.needs?.social ?? 50)) / 100) + (heiss ? 0.15 : 0) + (c.curious ? 0.1 : 0), 0.02, 0.7);

// Nach einem Gespräch zu zweit (stimmen.js, nur außerhalb einer Gruppe); gibt die Gruppe oder null zurück
export function gruppeNachGespraech(state, rec, a, b, talk) {
  const S = stZustand(state); if (!S || akt !== null || rec.event == null || !ORT[a.action] || !a.arrived || !b.arrived) return null;
  const heiss = rec.mood <= -10 || rec.turns.some((t) => t.intent === 'spott');
  const kand = state.npcs.filter((c) => c !== a && c !== b && lebendig(c) && !schlaeft(c) && c.arrived && c.action === a.action && erwachsen(c) && abstand(c, a) < NAEHE && abstand(c, b) < NAEHE + 20 && seit(state, c, 'gT') >= PAUSE_STOSS)
    .map((c) => ({ c, p: lust(c, a, b, heiss) * 0.5 })).sort((x, y) => y.p - x.p || x.c.id - y.c.id);
  const dazu = [];
  for (const { c, p } of kand) { if (dazu.length >= MAX_GRUPPE - 2) break; if (zufall01('gruppe', c.name, rec.event) < p) dazu.push(c); }
  if (!dazu.length) return null;
  return laufe(state, rec, a, b, dazu, heiss, talk);
}

function laufe(state, rec, a, b, dazu, heiss, talk) {
  const S = state.stimmen, mit = [a, b, ...dazu], ort = ORT[a.action];
  const G = { id: ++S.gid, t: Math.round(state.t), ort, mit: mit.map((x) => x.name), art: heiss ? 'streit' : 'plausch', start: rec.event, ev: [], partei: {}, anteil: {}, gespr: [] };
  const sum = mit.reduce((s, x) => s + redeGewicht(x), 0); for (const x of mit) G.anteil[x.name] = Math.round(redeGewicht(x) / sum * 100);
  for (const c of dazu) {
    stm(c).gT = Math.round(state.t);
    const lieb = aff(c, a.name) >= aff(c, b.name) ? a : b;
    const e = emit(state, { type: 'gruppe', actor: c.name, about: lieb.name, cause: G.ev.at(-1) ?? rec.event, reason: heiss ? `sah, wie sich ${a.name} und ${b.name} ${ort} streiten, und wollte sich einmischen` : `sah ${a.name} und ${b.name} ${ort} im Gespräch und wollte dazustoßen (mag ${lieb.name})`, text: `${c.name} gesellt sich ${ort} zu ${a.name} und ${b.name}` });
    G.ev.push(e); stStat(state, 'gruppe-dazu');
    if (heiss) partei(state, G, c, a, b, e);
  }
  // reihum das Wort, wer es nach Redeanteil ergreift; jedes Teilgespräch ist ein gewöhnliches Gespräch (eigener Strom)
  const runden = dazu.length === 1 ? 2 : 3; let letzter = null;
  akt = G.mit;
  try {
    mitSt(state, () => {
      for (let i = 0; i < runden; i++) {
        const w = mit.filter((x) => x !== letzter && lebendig(x) && !schlaeft(x) && x.arrived && x.action === a.action), tot = w.reduce((s, x) => s + redeGewicht(x), 0); if (w.length < 2) break;
        let r = zufall01('gruppe-wort', G.id, i) * tot, sp = w[0]; for (const x of w) { r -= redeGewicht(x); if (r <= 0) { sp = x; break; } }
        const li = hoerer(state, G, sp, w, heiss);
        sp.lastTalk ??= {}; li.lastTalk ??= {};
        const rec2 = talk(state, sp, li); letzter = sp;
        G.gespr.push(rec2.event); const ev = findEvent(state, rec2.event); if (ev && ev.cause == null) ev.cause = G.ev.at(-1);
        for (const x of [sp, li]) stm(x).gT = Math.round(state.t);
      }
    });
  } finally { akt = null; }
  abschluss(state, G, mit);
  S.gruppen.push(G); while (S.gruppen.length > MAX_GRUPPEN) S.gruppen.shift();
  stStat(state, 'gruppe'); if (heiss) stStat(state, 'gruppe-streit'); stStat(state, `gruppe-${mit.length}`);
  return G;
}
// An wen richtet sich das nächste Wort: im Streit an die Gegenseite oder die Stütze, der Dazugekommene an den, zu dem er hält; sonst an den mit der meisten Zuneigung
function hoerer(state, G, sp, w, heiss) {
  const andere = w.filter((x) => x !== sp), paar = G.mit.slice(0, 2);
  if (heiss) {
    if (paar.includes(sp.name)) {
      const stuetze = andere.find((x) => G.partei[x.name] === sp.name), gegner = andere.find((x) => paar.includes(x.name));
      if (stuetze && zufall01('gruppe-hoerer', G.id, sp.name) < 0.5) return stuetze;
      if (gegner) return gegner;
    } else { const s = andere.find((x) => x.name === G.partei[sp.name]); if (s) return s; }
  }
  return andere.sort((p, q) => aff(sp, q.name) - aff(sp, p.name) || p.id - q.id)[0];
}
// Parteinahme im Streit: wer dazukommt, hält zu dem, den er mehr mag (Zuneigung und Zusammenpassen); sonst vermittelt er
function partei(state, G, c, a, b, ev) {
  const d = aff(c, a.name) - aff(c, b.name) + (compatibility(c, a) - compatibility(c, b)) * 20;
  if (Math.abs(d) < 8) { G.partei[c.name] = null; adjust(c.rel, a.name, { familiarity: 0.5 }, state.t); adjust(c.rel, b.name, { familiarity: 0.5 }, state.t); stStat(state, 'gruppe-vermittelt'); return; }
  const side = d > 0 ? a : b, other = side === a ? b : a; G.partei[c.name] = side.name;
  const pe = emit(state, { type: 'partei', actor: c.name, about: side.name, cause: ev, reason: `mag ${side.name} mehr als ${other.name} und ergreift im Streit Partei`, text: `${c.name} stellt sich im Streit auf die Seite von ${side.name}` });
  adjust(c.rel, side.name, { affection: 1.5, trust: 1 }, state.t); adjust(side.rel, c.name, { affection: 2.5, trust: 1.5 }, state.t);
  adjust(c.rel, other.name, { affection: -2 }, state.t); adjust(other.rel, c.name, { affection: -3.5, trust: -1.5 }, state.t);
  stir(other, 'aerger', 8, { about: c.name, why: `${c.name} hat sich im Streit gegen mich gestellt`, t: state.t }); stir(side, 'dankbarkeit', 6, { about: c.name, why: `${c.name} hat im Streit zu mir gehalten`, t: state.t });
  (G.pev ??= []).push(pe); stStat(state, 'partei');
}
// Am Ende speichert jeder seine eigene Sicht (eine Erinnerung je Teilnehmer)
function abschluss(state, G, mit) {
  const pe = Object.entries(G.partei).filter(([, v]) => v);
  for (const x of mit) {
    const andere = G.mit.filter((n) => n !== x.name), text = [];
    let feeling = G.art === 'streit' ? -8 : 10, ev = G.ev[0] ?? G.start;
    if (G.art === 'plausch') text.push(`Wir waren zu ${G.mit.length} ${G.ort}: ${andere.join(' und ')} und ich. Es wurde viel geredet.`);
    else {
      text.push(`Es gab ${G.ort} Streit, wir waren zu ${G.mit.length}.`);
      const mein = G.partei[x.name], fuer = pe.find(([, v]) => v === x.name), gegen = G.mit.slice(0, 2).includes(x.name) ? pe.find(([, v]) => v !== x.name) : null;
      if (mein) { text.push(`Ich habe zu ${mein} gehalten.`); feeling = -2; } else if (x.name in G.partei) { text.push('Ich wollte keine Partei ergreifen.'); feeling = 0; }
      else if (fuer) { text.push(`${fuer[0]} hat sich auf meine Seite gestellt.`); feeling = 8; } else if (gegen) { text.push(`${gegen[0]} hat sich gegen mich gestellt.`); feeling = -14; }
    }
    addEpisode(x.mem, { t: state.t, place: x.action, who: andere, kind: 'gruppe', feeling, importance: 4, event: ev, text: text.join(' ') });
  }
}
