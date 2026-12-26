// Gesprächsstoff aus der selbst lebenden Welt (Etappe 16): der Name des vergangenen Jahres und der Name eines Bauwerks verbreiten sich im Gespräch. Aus m3-talk2.js aufgerufen.
// Zufall nur über festen Hash mit der Startzahl. Jeder Inhalt zeigt auf echten Zustand (state.welt); eine Sperrzeit je Sprecher (n.wl.talkT).
import { adjust } from './relations.js';
import { erwachsen } from './leben.js';
import { weltAktiv, h, nw, tagVon, DAY, wStat, STELL } from './welt-grund.js';
import { jahrNameFuer } from './welt-zeit.js';
import { nameLernen } from './welt-ort.js';

export const WELTLAUF_KINDS = ['weltlauf'];
const STIL = ['erinnerung', 'frage']; // nicht 'plaudern': dort stehen Wetter und Eigenheiten (m2Choice), die dieses Paket nicht verdrängen soll

export function weltlaufChoice(state, S, L, intent, a) {
  if (!weltAktiv(state) || !state.welt || !STIL.includes(intent) || a < 10 || !erwachsen(S) || !erwachsen(L)) return null;
  const W = state.welt; if (state.t - (S.wl?.talkT ?? -Infinity) < STELL.talkPause * DAY) return null;
  const ln = L.name, tag = tagVon(state), p = (k, w) => h(state, 'talk', k, S.name, ln, tag >> 1) < w, T = (sub, extra, reason) => ({ intent, topic: { kind: 'weltlauf', sub, ...extra }, reason });
  const j = W.jahre[W.jahre.length - 1];
  if (j && jahrNameFuer(j, S) && !jahrNameFuer(j, L) && p('jahr', 0.1)) return T('jahrname', { jahr: j.jahr }, `kennt den Namen für das vergangene Jahr und erzählt ${ln} davon`);
  const e = W.namen.find((x) => x.kennt.includes(S.name) && !x.kennt.includes(ln)); if (e && p('ort', 0.08)) return T('ortsname', { ding: e.ding }, `benutzt einen neuen Namen für ${e.alt} und erklärt ihn ${ln}`);
  return null;
}
export const weltlaufSummary = (t) => ({ jahrname: `${t.listener} den Namen des vergangenen Jahres erzählt`, ortsname: `${t.listener} den neuen Namen eines Bauwerks erklärt` }[t.topic.sub]);

// Nach dem Gespräch: wer den Namen hört, benutzt ihn meist künftig mit; die Sperrzeit läuft
export function weltlaufDanach(state, S, L, t) {
  const tp = t.topic, W = state.welt; nw(S).talkT = Math.round(state.t); wStat(state, `talk-${tp.sub}`);
  adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t);
  if (tp.sub === 'jahrname') {
    const j = W.jahre.find((x) => x.jahr === tp.jahr); if (!j || jahrNameFuer(j, L) || h(state, 'jahr-lern', j.jahr, L.name) >= 0.8) return;
    (j.alt?.kennt.includes(S.name) ? j.alt.kennt : j.kennt).push(L.name); wStat(state, 'jahrUebernommen');
  } else if (tp.sub === 'ortsname') {
    const e = W.namen.find((x) => x.ding === tp.ding); if (e && h(state, 'ort-lern', e.ding, L.name) < STELL.ort.uebernahme) nameLernen(state, e, L, t.id ?? null);
  }
}
