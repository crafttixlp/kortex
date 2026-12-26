// Mehrere Spieler, Teil Hörensagen: Ein Bewohner erzählt dem einen Spieler von einem anderen, den er kennt (eigene Beziehung, eigene Erinnerung).
// Importiert bewusst weder player.js noch mitspieler.js (player.js ruft diesen Haken auf). Ohne weitere Spieler kehrt jeder Einstieg sofort zurück:
// ein einzelner Spieler läuft bitgleich wie vorher. Zufall nur über festen Hash.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { peekRelation } from './relations.js';
import { feinAn, zufall01, DAY } from './fein-basis.js';

export const MAX_GEHOERT = 8, ERZAEHL_P = 0.4, ERZAEHL_PAUSE = 2 * DAY, NAH_AB = 25;
export const DU_NAME = 'Du';
// Alle Spieler im Dorf: der erste heißt Du, weitere tragen ihren eigenen Namen
export const spielerNamen = (state) => [DU_NAME, ...(state.spieler ?? []).map((g) => g.name)];
export const gehoertListe = (state, name) => (name === DU_NAME ? (state.duGehoert ??= []) : ((state.spieler ?? []).find((g) => g.name === name)?.gehoert ?? null));

// n spricht gerade mit dem Spieler zuhoerer: vielleicht erzählt n von einem anderen Spieler, zu dem n eine ausgeprägte Beziehung hat
export function erzaehleVonAnderen(state, n, zuhoerer, cause = null) {
  if (!state.spieler?.length || !feinAn(state)) return null;
  const kandidaten = spielerNamen(state).filter((p) => p !== zuhoerer).map((p) => ({ p, r: peekRelation(n.rel, p) }))
    .filter((x) => Math.abs(x.r.affection) >= NAH_AB && x.r.familiarity >= 10).sort((a, b) => Math.abs(b.r.affection) - Math.abs(a.r.affection) || (a.p < b.p ? -1 : 1));
  const k = kandidaten[0]; if (!k) return null;
  const liste = gehoertListe(state, zuhoerer); if (!liste) return null;
  if (liste.some((x) => x.von === n.name && x.ueber === k.p && state.t - x.t < ERZAEHL_PAUSE) || zufall01('gast-erzaehlt', n.name, zuhoerer, k.p, Math.floor(state.t / (DAY / 2))) >= ERZAEHL_P) return null;
  const urteil = k.r.affection >= 0 ? 'gut' : 'schlecht';
  const ev = emit(state, { type: 'gast-erzaehlt', actor: n.name, about: zuhoerer, cause, reason: `kennt ${k.p} (Zuneigung ${Math.round(k.r.affection)}) und erzählt ${zuhoerer === DU_NAME ? 'dem Neuen' : zuhoerer} ${urteil === 'gut' ? 'Gutes' : 'Schlechtes'} von ${k.p}`, text: `${n.name} erzählt ${zuhoerer === DU_NAME ? 'dir' : zuhoerer} von ${k.p}` });
  liste.push({ von: n.name, ueber: k.p, urteil, t: Math.round(state.t), ev }); while (liste.length > MAX_GEHOERT) liste.shift();
  addEpisode(n.mem, { t: state.t, who: [k.p, zuhoerer], kind: 'gespraech', feeling: 0, importance: 3, event: ev, text: `Ich habe ${zuhoerer === DU_NAME ? 'dem Neuen' : zuhoerer} von ${k.p} erzählt.` });
  return { ev, ueber: k.p, urteil };
}
