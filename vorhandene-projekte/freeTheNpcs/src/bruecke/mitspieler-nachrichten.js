// Nachrichten der Brücke für weitere Spieler (Feinheiten 13b, Protokoll 4 additiv): mitspieler (Anzeige an den Kern und Antworten an alle bzw. den Absender).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. Wirkt nur bei settings.feinheiten nicht 'aus'.
// art: 'beitritt' (name), 'geht' (name), 'bewege' (name, x und y oder dx und dy), 'sagen' (name, absicht, optional text, optional id), 'liste'.
// Die Brücke prüft nicht, wer welchen Spieler steuert; das tut der Dienst (dienst.js: jeder Client steuert höchstens einen eigenen Gast).
import { PLAYER_INTENTS, PLAYER_INTENT_LABELS } from '../core/sim.js';
import { W, H } from '../core/world.js';
import { feinAn } from '../core/fein-basis.js';
import { mitspielerBeitritt, mitspielerGeht, mitspielerBewegen, mitspielerZiel, mitspielerSagt, gaesteKompakt, gastByName, naechsterBeiGast, MAX_GAESTE, NAME_MAX } from '../core/mitspieler.js';

export const MITSPIELER_ARTEN = ['beitritt', 'geht', 'bewege', 'sagen', 'liste'];
const FELDER = ['art', 'name', 'x', 'y', 'dx', 'dy', 'absicht', 'text', 'id'];
const MAX_TEXT = 200, HALTE_SEKUNDEN = 0.4;
const fehler = (grund) => ({ typ: 'fehler', grund });
const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

export function mitspielerNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER.includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in mitspieler.`);
  if (!MITSPIELER_ARTEN.includes(m.art)) return fehler(`art muss eines von ${MITSPIELER_ARTEN.join(', ')} sein.`);
  if (!feinAn(state)) return fehler('Mehrere Spieler sind aus (einstellung feinheiten "an").');
  if (m.art === 'liste') return { typ: 'mitspieler', art: 'liste', max: MAX_GAESTE, spieler: gaesteKompakt(state) };
  if (typeof m.name !== 'string' || !m.name.trim() || m.name.length > NAME_MAX + 8) return fehler(`name: Text mit 1 bis ${NAME_MAX} Zeichen.`);
  const name = m.name.trim();
  if (m.art === 'beitritt') {
    const r = mitspielerBeitritt(state, name); if (r.fehler) return fehler(r.fehler);
    return { typ: 'mitspieler', art: 'beitritt', name, max: MAX_GAESTE, spieler: gaesteKompakt(state) };
  }
  if (!gastByName(state, name)) return fehler('Unbekannter Spieler.');
  if (m.art === 'geht') {
    mitspielerGeht(state, name); if (welt.gastCtl) delete welt.gastCtl[name];
    return { typ: 'mitspieler', art: 'geht', name, spieler: gaesteKompakt(state) };
  }
  if (m.art === 'bewege') {
    if (m.x !== undefined || m.y !== undefined) {
      if (!zahl(m.x) || !zahl(m.y) || m.x < 0 || m.x > W || m.y < 0 || m.y > H) return fehler(`x und y müssen Zahlen auf der Karte sein (0 bis ${W} und 0 bis ${H}).`);
      (welt.gastCtl ??= {})[name] = { ziel: { x: m.x, y: m.y }, bis: null }; mitspielerZiel(state, name, m.x, m.y);
    } else if (m.dx !== undefined || m.dy !== undefined) {
      if (!zahl(m.dx) || !zahl(m.dy) || Math.abs(m.dx) > 1 || Math.abs(m.dy) > 1) return fehler('dx und dy müssen Zahlen zwischen -1 und 1 sein.');
      (welt.gastCtl ??= {})[name] = m.dx || m.dy ? { dx: m.dx, dy: m.dy, bis: welt.uhr + HALTE_SEKUNDEN } : null;
    } else return fehler('bewege braucht x und y oder dx und dy.');
    return null;
  }
  // sagen
  if (m.id !== undefined && !Number.isInteger(m.id)) return fehler('id muss eine ganze Zahl sein.');
  if (typeof m.absicht !== 'string' || !PLAYER_INTENTS.includes(m.absicht)) return fehler(`Unbekannte absicht. Erlaubt: ${PLAYER_INTENTS.join(', ')}.`);
  let text = null;
  if (m.text !== undefined && m.text !== null) { if (typeof m.text !== 'string') return fehler('text muss Text sein.'); text = m.text.trim().slice(0, MAX_TEXT) || null; }
  const nah = naechsterBeiGast(state, gastByName(state, name));
  if (!nah) return fehler('Niemand in der Nähe.');
  if (m.id != null) { const z = state.npcs.find((n) => n.id === m.id); if (!z) return fehler('Unbekannter Bewohner.'); if (z !== nah) return fehler(`${nah.name} steht näher.`); }
  const r = mitspielerSagt(state, name, m.absicht); if (r.fehler) return fehler(r.fehler);
  return { typ: 'mitspieler', art: 'gespraech', name, id: r.id, bewohner: r.npc, absicht: m.absicht, absichtLabel: PLAYER_INTENT_LABELS[m.absicht], zeilen: [{ sprecher: name, text: text ?? PLAYER_INTENT_LABELS[m.absicht] }, { sprecher: r.npc, text: r.antwort }], ereignis: r.event ?? null, ...(r.gehoert ? { gehoert: { ueber: r.gehoert.ueber, urteil: r.gehoert.urteil } } : {}) };
}

// Ein Takt von dt echten Sekunden: die Gäste laufen (wie der Steuernde in takt())
export function gaesteTakt(welt, dt) {
  const { state } = welt, ctl = welt.gastCtl;
  for (const g of state.spieler ?? []) {
    const c = ctl?.[g.name]; let vx = 0, vy = 0;
    if (c) {
      if (c.bis != null && welt.uhr > c.bis) delete ctl[g.name];
      else if (c.ziel) { if (Math.hypot(c.ziel.x - g.x, c.ziel.y - g.y) < 180 * dt) delete ctl[g.name]; else { vx = c.ziel.x - g.x; vy = c.ziel.y - g.y; } }
      else { vx = c.dx; vy = c.dy; }
    }
    mitspielerBewegen(state, g.name, vx, vy, dt);
  }
}
