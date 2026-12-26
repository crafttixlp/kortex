// Mehrere Spieler (13b, erste Stufe): Neben dir (state.player, in den Beziehungen der Bewohner der Name „Du“) können weitere Spieler als benannte Gäste im Dorf sein
// (state.spieler[], höchstens 3, entsteht erst mit dem ersten Gast). Jeder Gast hat eine eigene Position, einen eigenen Namen und von jedem Bewohner eine eigene
// Beziehung (n.rel[Name]) und eigene Erinnerungen (Episoden mit who [Name]). Ein Bewohner kann dem einen Spieler von einem anderen erzählen (mitspieler-hoeren.js).
// Gäste reden in derselben Absichtsliste wie du (grüßen, plaudern, loben, fragen, entschuldigen, sticheln); die Antworten kommen aus festen Sätzen (Hash, ohne Haupt-Strom).
// Was fehlt (Stufe 2): Sehen, Hören, Wahrnehmen und Körpergefühl der Bewohner kennen nur dich; Gäste kommen nicht in Gehirn, Spielerbild und Rat; Gäste können nichts tun
// außer reden und laufen (kein Schenken, Kaufen, Einziehen). Ohne Gäste: sofort zurück, kein Zustand, bitgleich wie vorher. Aus: settings.feinheiten 'aus'.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { feel } from './influence.js';
import { stir } from './inner.js';
import { emptyRuf } from './village.js';
import { dist, clamp, W, H } from './world.js';
import { playerEffect, PLAYER_INTENTS, EVENT_REASON } from './player.js';
import { PLAYER_MOOD } from './talk.js';
import { feinAn, zufall01, R2, DAY } from './fein-basis.js';
import { erzaehleVonAnderen, spielerNamen, DU_NAME } from './mitspieler-hoeren.js';

export { spielerNamen };
export const MAX_GAESTE = 3, NAME_MAX = 16, REICHWEITE = 55, GRUSS_P = 0.15, GRUSS_PAUSE = 2 * DAY, GAST_SPEED = 180;
const NAME_OK = /^[\p{L}\p{N}_-]+$/u;
export const gaeste = (state) => state.spieler ?? [];
export const gastByName = (state, name) => gaeste(state).find((g) => g.name === name) ?? null;

// Texte für Gäste (kein Du, keine geschlechtlichen Pronomen)
const SAGT = { gruss: (N, X) => `${N} grüßt ${X}`, plaudern: (N, X) => `${N} plaudert mit ${X}`, kompliment: (N, X) => `${N} macht ${X} ein Kompliment`, frage: (N, X) => `${N} fragt ${X} etwas`, entschuldigung: (N, X) => `${N} entschuldigt sich bei ${X}`, spott: (N, X) => `${N} spottet über ${X}` };
const MERK = { gruss: (N) => `${N} hat mich freundlich gegrüßt.`, plaudern: (N) => `${N} hat ein wenig mit mir geplaudert.`, kompliment: (N) => `${N} hat mir ein Kompliment gemacht.`, frage: (N) => `${N} hat mich etwas gefragt.`, entschuldigung: (N) => `${N} hat sich bei mir entschuldigt.`, spott: (N) => `${N} hat sich über mich lustig gemacht.` };
const GEFUEHL = { gruss: 15, plaudern: 6, kompliment: 25, frage: 4, entschuldigung: 15, spott: -35 };
const ANTWORT = { warm: ['Schön, dich zu sehen!', 'Oh, hallo! Wie nett.', 'Gut, dass du da bist.'], neutral: ['Hallo.', 'Ja, was gibt es?', 'Guten Tag.'], kalt: ['Hm.', 'Ja, ja.', 'Ich habe zu tun.'], patzig: ['Lass mich in Ruhe.', 'Das geht dich nichts an.', 'Such dir jemand anderen.'] };

// Namensprüfung: gibt einen Fehlertext oder null zurück
export function pruefeName(state, name) {
  if (typeof name !== 'string') return 'name muss Text sein.';
  const n = name.trim();
  if (!n || n.length > NAME_MAX) return `name: 1 bis ${NAME_MAX} Zeichen.`;
  if (!NAME_OK.test(n)) return 'name: nur Buchstaben, Ziffern, _ und -.';
  const klein = n.toLowerCase();
  if (klein === DU_NAME.toLowerCase() || [...state.npcs.map((x) => x.name), ...(state.verstorbene ?? []).map((x) => x.name), ...gaeste(state).map((g) => g.name)].some((x) => x.toLowerCase() === klein)) return 'Dieser Name ist schon vergeben.';
  return null;
}
const aus = () => ({ fehler: 'Mehrere Spieler sind aus (einstellung feinheiten "an").' });

export function mitspielerBeitritt(state, name) {
  if (!feinAn(state)) return aus();
  const f = pruefeName(state, name); if (f) return { fehler: f };
  if (gaeste(state).length >= MAX_GAESTE) return { fehler: `Es sind schon ${MAX_GAESTE} weitere Spieler im Dorf.` };
  const n = name.trim(), i = gaeste(state).length;
  const g = { name: n, x: R2(clamp(470 + 40 * (i + 1), 10, W - 10)), y: 300, tx: null, ty: null, seit: Math.round(state.t), gehoert: [], sagte: 0 };
  (state.spieler ??= []).push(g);
  (state.ruf ??= {})[n] ??= emptyRuf(); // eigener Ruf, damit das Dorf über jeden Spieler für sich spricht
  emit(state, { type: 'gast-kommt', actor: n, reason: 'will das Dorf Kleinfeld besuchen und die Bewohner kennenlernen', text: `${n} besucht Kleinfeld` });
  return { gast: g };
}
export function mitspielerGeht(state, name) {
  const i = gaeste(state).findIndex((g) => g.name === name);
  if (i < 0) return { fehler: 'Unbekannter Spieler.' };
  const [g] = state.spieler.splice(i, 1);
  emit(state, { type: 'gast-geht', actor: g.name, reason: 'verlässt das Dorf Kleinfeld wieder', text: `${g.name} verlässt Kleinfeld` });
  if (!state.spieler.length) { delete state.spieler; delete state.gastHalb; } // ohne Gäste wieder wie vorher (bitgleich)
  return { gast: g };
}
// Alle Gäste ohne Ereignis entfernen (nach dem Laden eines Standes: die gespeicherten Gäste sind nicht mehr verbunden)
export function mitspielerRaeumen(state) { delete state.spieler; delete state.gastHalb; }
// Bewegung wie bei movePlayer: vx, vy (-1..1) oder angetipptes Ziel (tx, ty)
export function mitspielerBewegen(state, name, vx, vy, dt) {
  const g = gastByName(state, name); if (!g) return false;
  const reach = GAST_SPEED * dt;
  if (vx || vy) { g.tx = null; g.ty = null; const l = Math.hypot(vx, vy); g.x += (vx / l) * reach; g.y += (vy / l) * reach; }
  else if (g.tx != null) { const dx = g.tx - g.x, dy = g.ty - g.y, l = Math.hypot(dx, dy); if (l < 3) { g.tx = null; g.ty = null; } else { const m = Math.min(l, reach); g.x += (dx / l) * m; g.y += (dy / l) * m; } }
  g.x = clamp(g.x, 10, W - 10); g.y = clamp(g.y, 10, H - 10);
  return true;
}
export function mitspielerZiel(state, name, x, y) { const g = gastByName(state, name); if (!g) return false; g.tx = x; g.ty = y; return true; }
export function naechsterBeiGast(state, g, radius = REICHWEITE) {
  let best = null, bd = radius;
  for (const n of state.npcs) { const d = dist(n, g); if (d < bd) { bd = d; best = n; } }
  return best;
}

// Ein Gast sagt dem nächsten Bewohner etwas: eigene Beziehung, eigene Erinnerung, eigene Antwort
export function mitspielerSagt(state, name, intent) {
  if (!feinAn(state)) return aus();
  const g = gastByName(state, name); if (!g) return { fehler: 'Unbekannter Spieler.' };
  if (!PLAYER_INTENTS.includes(intent)) return { fehler: `Unbekannte absicht. Erlaubt: ${PLAYER_INTENTS.join(', ')}.` };
  const n = naechsterBeiGast(state, g); if (!n) return { fehler: 'Niemand in der Nähe.' };
  const vor = peekRelation(n.rel, name).affection;
  adjust(n.rel, name, playerEffect(n, intent, vor), state.t);
  n.needs.social = Math.min(100, n.needs.social + 8);
  if (intent === 'spott') { feel(n, -8, `wurde von ${name} verspottet`, state.t); stir(n, 'aerger', 25, { about: name, why: `wurde von ${name} verspottet`, t: state.t }); }
  else if (intent === 'kompliment') feel(n, 4, `hat von ${name} ein Kompliment bekommen`, state.t);
  const r = peekRelation(n.rel, name), score = r.affection + r.trust / 4;
  const art = intent === 'spott' ? (score < 0 ? 'patzig' : 'kalt') : score < 0 ? 'kalt' : score >= 25 && intent !== 'gruss' ? 'warm' : 'neutral', liste = ANTWORT[art];
  const antwort = liste[Math.floor(zufall01('gast-antwort', n.name, name, g.sagte, intent) * liste.length)]; g.sagte++;
  const ev = emit(state, { type: intent === 'gruss' ? 'gruss' : 'gespraech', actor: name, about: n.name, reason: EVENT_REASON[intent](n.name), text: SAGT[intent](name, n.name) });
  addEpisode(n.mem, { t: state.t, who: [name], kind: intent === 'gruss' ? 'gruss' : 'gespraech', feeling: GEFUEHL[intent], event: ev, text: MERK[intent](name), dim: Math.abs(GEFUEHL[intent]) >= 15 ? 'freundlich' : null });
  const gehoert = erzaehleVonAnderen(state, n, name, ev);
  return { npc: n.name, id: n.id, intent, antwort, event: ev, gehoert, stimmung: PLAYER_MOOD[intent] };
}

// Alle 30 Spielminuten (aus feinStep, nur mit Gästen): ein Bewohner in der Nähe bemerkt den Gast und begrüßt ihn aus eigenem Antrieb
export function mitspielerTakt(state) {
  if (!state.spieler?.length || !feinAn(state)) return;
  for (const g of state.spieler) {
    const n = naechsterBeiGast(state, g, 90); if (!n || n.action === 'sleep' || n.reise) continue;
    const c = (n.gastGruss ??= {});
    if (state.t - (c[g.name] ?? -Infinity) < GRUSS_PAUSE || zufall01('gast-gruss', n.name, g.name, Math.floor(state.t / 30)) >= GRUSS_P) continue;
    c[g.name] = Math.round(state.t);
    const r = peekRelation(n.rel, g.name), freundlich = r.affection >= -10;
    adjust(n.rel, g.name, { familiarity: 2, affection: freundlich ? 2 : 0 }, state.t);
    const ev = emit(state, { type: 'gast-begruessung', actor: n.name, about: g.name, reason: freundlich ? `bemerkt ${g.name}, den Besucher im Dorf, und will freundlich sein (Zuneigung ${Math.round(r.affection)})` : `bemerkt ${g.name}, den Besucher im Dorf, und nickt nur knapp (Zuneigung ${Math.round(r.affection)})`, text: freundlich ? `${n.name} begrüßt ${g.name}` : `${n.name} nickt ${g.name} nur knapp zu` });
    addEpisode(n.mem, { t: state.t, who: [g.name], kind: 'gruss', feeling: freundlich ? 6 : 0, importance: 2, event: ev, text: `Ich habe ${g.name} im Dorf bemerkt${freundlich ? ' und begrüßt' : ''}.` });
  }
}

// Zeilen für die Brücke und den Inspektor
export const gaesteKompakt = (state) => gaeste(state).map((g) => ({ name: g.name, x: Math.round(g.x * 10) / 10, y: Math.round(g.y * 10) / 10, ziel: g.tx != null ? { x: Math.round(g.tx * 10) / 10, y: Math.round(g.ty * 10) / 10 } : null, naechster: naechsterBeiGast(state, g)?.id ?? null }));
export const beziehungZuGast = (n, name) => { const r = peekRelation(n.rel, name); return { zuneigung: Math.round(r.affection), vertrauen: Math.round(r.trust), vertrautheit: Math.round(r.familiarity) }; };
