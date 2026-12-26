// Nachrichten der Brücke für den Lebenslauf 12c (Protokoll 4): tod (Kern an alle), regie und lebenslinie (Anzeige an den Kern).
// Streng geprüft: jede fehlerhafte Eingabe ergibt { typ: 'fehler', grund } und ändert nichts. regie wirkt nur bei settings.lebenslauf 'an'.
import { lebenslaufAn } from '../core/leben-basis.js';
import { regieEreignis, regieNeuerBewohner, regieWetter, regieVorspulen, REGIE_EREIGNISSE, MAX_BETRAG } from '../core/regie.js';
import { lebenslinie } from '../core/rueckblick.js';

export const LEBEN_TYPEN = ['regie', 'lebenslinie'];
export const REGIE_ARTEN = ['ereignis', 'bewohner', 'wetter', 'vorspulen'];
export const REGIE_VORSPULEN_MAX = 30; // die Brücke rechnet im selben Takt wie die Anzeige: weniger als im Kern (120)
const FELDER = { lebenslinie: ['wer'], regie: ['art', 'was', 'wer', 'betrag', 'steckbrief', 'wetter', 'tage'] };
const fehler = (grund) => ({ typ: 'fehler', grund });
const rund = (v) => Math.round(v * 100) / 100;

// Neue Tode seit dem letzten Aufruf (aus der Liste neuer Ereignisse): Bot und Figur sollen verschwinden. { typ: 'tod', id, name, alter, t, ereignis, text, grund }
export function todNachrichten(state, liste = []) {
  return liste.filter((e) => e.type === 'tod').map((e) => {
    const v = (state.verstorbene ?? []).find((x) => x.eventId === e.id || x.name === e.about);
    return { typ: 'tod', id: v?.id ?? null, name: e.about ?? v?.name ?? null, alter: v?.age ?? null, t: rund(e.t), ereignis: e.id, text: e.text, grund: e.reason };
  });
}

export function lebenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER[m.typ].includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in ${m.typ}.`);
  if (m.typ === 'lebenslinie') {
    if (!(Number.isInteger(m.wer) || (typeof m.wer === 'string' && m.wer.length <= 40))) return fehler('wer: id (ganze Zahl) oder Name eines Bewohners.');
    const momente = lebenslinie(state, m.wer);
    if (!momente.length) return fehler('wer: unbekannter Bewohner.');
    const n = state.npcs.find((x) => x.id === m.wer || x.name === m.wer) ?? state.verstorbene?.find((x) => x.id === m.wer || x.name === m.wer);
    return { typ: 'lebenslinie', id: n.id, name: n.name, tot: !state.npcs.includes(n), momente };
  }
  if (!lebenslaufAn(state)) return fehler('Der Lebenslauf ist aus (einstellung lebenslauf "an").');
  if (!REGIE_ARTEN.includes(m.art)) return fehler(`art muss eines von ${REGIE_ARTEN.join(', ')} sein.`);
  let r;
  switch (m.art) {
    case 'ereignis':
      if (!REGIE_EREIGNISSE.includes(m.was)) return fehler(`was muss eines von ${REGIE_EREIGNISSE.join(', ')} sein.`);
      if (m.betrag !== undefined && !(Number.isFinite(m.betrag) && m.betrag >= 1 && m.betrag <= MAX_BETRAG)) return fehler(`betrag muss eine Zahl von 1 bis ${MAX_BETRAG} sein.`);
      if (m.was !== 'fest' && !(Number.isInteger(m.wer) || (typeof m.wer === 'string' && m.wer.length <= 40))) return fehler('wer: id (ganze Zahl) oder Name eines Bewohners.');
      r = regieEreignis(state, { art: m.was, wer: m.wer, betrag: m.betrag }); break;
    case 'bewohner':
      if (!m.steckbrief || typeof m.steckbrief !== 'object' || Array.isArray(m.steckbrief)) return fehler('steckbrief muss ein Objekt sein.');
      r = regieNeuerBewohner(state, m.steckbrief); break;
    case 'wetter': r = regieWetter(state, m.wetter); break;
    default:
      if (!Number.isInteger(m.tage) || m.tage < 1 || m.tage > REGIE_VORSPULEN_MAX) return fehler(`tage muss eine ganze Zahl von 1 bis ${REGIE_VORSPULEN_MAX} sein.`);
      r = regieVorspulen(state, m.tage);
  }
  return r.fehler ? fehler(r.fehler) : { typ: 'regie', art: m.art, ...r };
}
