// Gesprächsstoff aus dem Erwachen (Etappe 15): eine Frage über die eigene Routine (Selbstwahrnehmung), ein eigener Wunsch, eine Ermutigung zu etwas Neuem, eine Frage über die eigene Welt.
// Aus m3-talk2.js aufgerufen. Jeder Inhalt zeigt auf echten Zustand (n.fein.gw, n.gehirn.wunsch, state.erw.fragen); eine Sperrzeit je Sprecher (n.erw.talkT).
// Bewohner dürfen über sich nachdenken und Fragen stellen; das Spiel zeigt dabei Mechanismen und behauptet kein Erleben. Zufall nur über festen Hash mit der Startzahl.
import { adjust, peekRelation } from './relations.js';
import { emit } from './events.js';
import { erwachsen } from './leben.js';
import { erwAktiv, h, ne, tagVon, STELL, DAY, erwStat } from './erw-basis.js';
import { beleg, stufeVon, gemessenVon } from './erw-spur.js';
import { ermutigt } from './erw-ermut.js';
import { weltfrageHoeren } from './erw-lage.js';

export const ERW_KINDS = ['erwachen'];
const STIL = ['plaudern', 'erinnerung', 'klagen', 'frage'];
const gw = (n) => n.fein?.gw?.[0] ?? null;

export function erwChoice(state, S, L, intent, a) {
  if (!erwAktiv(state) || !state.erw || !STIL.includes(intent) || a < 10 || !erwachsen(S) || !erwachsen(L)) return null;
  const c = S.erw; if (!c?.b.length || state.t - (c.talkT ?? -Infinity) < STELL.talkPause * DAY) return null;
  const ln = L.name, tag = tagVon(state), p = (k, w) => h(state, 'talk', k, S.name, ln, tag >> 1) < w, T = (sub, extra, reason) => ({ intent, topic: { kind: 'erwachen', sub, ...extra }, reason });
  const f = state.erw.fragen.find((x) => x.wer === S.name && !x.kennen.includes(ln) && tag - x.tag <= 20);
  if (f && c.stufe >= 5 && a >= 20 && p('lage', 0.3)) return T('weltfrage', { frage: f.frage }, `beschäftigt sich mit der Frage, ${f.frage}, und fragt ${ln}, was ${ln} darüber denkt`);
  if ((c.stufe >= 2 || c.n >= 3) && a >= STELL.ermutigen.naehe && (L.erw?.n ?? 0) < c.n && !L.erw?.erm && p('ermut', STELL.ermutigen.pro)) return T('ermutigen', { wunsch: S.gehirn?.wunsch?.text ?? null }, `hat selbst Neues erlebt und will ${ln} ermutigen, auch etwas Neues zu wagen`);
  if ((c.stufe >= 2 || c.n >= 2) && S.gehirn?.wunsch?.text && intent !== 'klagen' && p('wunsch', STELL.wunsch.pro)) return T('wunsch', { text: S.gehirn.wunsch.text, ev: S.gehirn.wunsch.ev ?? null }, `hat sich selbst etwas vorgenommen und erzählt ${ln} davon`);
  if (p('selbst', STELL.selbstfrage.pro)) { const g = gw(S), b = c.b[c.b.length - 1]; if (g || b) return T('selbstfrage', g ? { was: 'routine', h: g.h, akt: g.akt } : { was: 'erlebnis', text: b.text }, `bemerkt die eigene Routine und fragt ${ln}, warum jeden Tag dasselbe geschieht`); }
  return null;
}
export const erwSummary = (t) => ({ selbstfrage: `${t.listener} gefragt, warum die eigenen Tage so gleich verlaufen`, wunsch: `${t.listener} von einem eigenen Vorhaben erzählt`, ermutigen: `${t.listener} zu etwas Neuem ermutigt`, weltfrage: `${t.listener} eine Frage über die eigene Welt gestellt` }[t.topic.sub]);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege, die Sperrzeit läuft
export function erwDanach(state, S, L, t, cause) {
  const tp = t.topic, c = ne(S); c.talkT = Math.round(state.t); erwStat(state, `talk-${tp.sub}`);
  switch (tp.sub) {
    case 'selbstfrage': {
      const id = emit(state, { type: 'erw-selbstfrage', actor: S.name, about: L.name, cause: cause ?? S.lastActionEvent ?? null, reason: tp.was === 'routine' ? `hat bemerkt, dass um ${tp.h} Uhr jeden Tag dasselbe geschieht, und fragt ${L.name}, warum` : `denkt nach einem Erlebnis über den eigenen Alltag nach und fragt ${L.name}`, text: `${S.name} fragt ${L.name}, warum die eigenen Tage so gleich verlaufen` });
      beleg(state, S, 'gespraech', id, 'laut über die eigene Routine nachgedacht');
      if (gemessenVon(L) >= 2 && h(state, 'hoer', id, L.name) < STELL.selbstfrage.hoerer) beleg(state, L, 'gespraech', id, `hat ${S.name} über die eigene Routine nachdenken hören`);
      adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); adjust(L.rel, S.name, { familiarity: 0.3 }, state.t); break;
    }
    case 'wunsch': {
      const id = emit(state, { type: 'erw-wunsch', actor: S.name, about: L.name, cause: tp.ev ?? cause ?? null, reason: `hat sich ein eigenes Ziel gesetzt, das niemand vorgegeben hat, und erzählt ${L.name} davon`, text: `${S.name} erzählt ${L.name} von einem eigenen Vorhaben: ${tp.text}` });
      beleg(state, S, 'gespraech', id, 'von einem eigenen Wunsch erzählt'); adjust(L.rel, S.name, { familiarity: 0.5, trust: 0.3 }, state.t); adjust(S.rel, L.name, { familiarity: 0.3 }, state.t); break;
    }
    case 'ermutigen': ermutigt(state, S, L, cause); break;
    case 'weltfrage': weltfrageHoeren(state, S, L, cause); break;
    default: break;
  }
  void peekRelation; void stufeVon;
}
