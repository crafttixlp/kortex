// Gesprächsinhalt für Menschlicher Teil 3b: Freundeskreis und „die anderen“, Außenseiter, eigene Lieder, Neugier, Rückblick.
// Jeder Inhalt zeigt auf echten Zustand (n.m3, state.m3.kreise). Liest nur, verändert nichts und zieht keine Zufallszahlen.
import { kreisOf, aussenTon, warm } from '../m3-kreis.js';
import { liedWahl, werkText } from '../m3-werk.js';
import { rueckblick } from '../m3-wandel.js';
import { antwortAuf } from '../m3-neugier.js';
import { activity } from '../hobbies.js';
import { WELT_THEMEN, weltFakten, weltAufloesen } from './inhalt-welt.js';
import { jahrFakten } from './inhalt-jahr.js';
import { WISSEN_THEMEN } from './inhalt-wissen.js';
import { LEBEN_THEMEN, lebenFakten, lebenBeleg } from './inhalt-leben.js';
import { STIMMEN_THEMEN, stimmenFakten } from './inhalt-stimmen.js';
import { V1_THEMEN, v1Fakten } from './inhalt-v1.js';
import { FEIN_THEMEN, feinFakten } from './inhalt-fein.js';
import { ZUS_THEMEN, zusFakten } from './inhalt-zus.js';
import { V2_THEMEN, v2Fakten } from './inhalt-v2.js';
import { V3_THEMEN, v3Fakten } from './inhalt-v3.js';
import { ERW_THEMEN, erwFakten } from './inhalt-erw.js';
import { TIEF_THEMEN, tiefFakten } from './inhalt-tief.js';
import { WELTLAUF_THEMEN, weltlaufFakten } from './inhalt-selbst.js';

export const M3B_THEMEN = ['kreis', 'aussen', 'lied', 'neugier', 'rueckblick', ...WELT_THEMEN, 'jahreszeit', 'vorrat', 'feiertag', 'baustelle', ...WISSEN_THEMEN, ...LEBEN_THEMEN, ...FEIN_THEMEN, ...STIMMEN_THEMEN, ...V2_THEMEN, ...V1_THEMEN, ...ZUS_THEMEN, ...V3_THEMEN, ...ERW_THEMEN, ...WELTLAUF_THEMEN, ...TIEF_THEMEN];

export function m3bFakten(state, sp, li, topic) {
  switch (topic?.kind) {
    case 'kreis': {
      const k = kreisOf(state, sp); if (!k) return null;
      const andere = k.m.filter((x) => x !== sp.name && x !== li.name);
      return [{ art: 'kreis', k: topic.sub ?? 'wir', wir: Math.round(k.wir), namen: andere, x: topic.sub === 'andere' ? topic.x ?? null : null, warm: warm(sp), wer: sp.name, ref: { typ: 'kreis', id: k.id, npc: sp.name } }];
    }
    case 'aussen': {
      if (!(sp.m3?.aussenSeit)) return null;
      return [{ art: 'aussen', ton: aussenTon(sp), wer: sp.name, ref: { typ: 'aussen', npc: sp.name } }];
    }
    case 'lied': {
      const w = liedWahl(sp); if (!w) return null;
      return [{ art: 'lied', text: werkText(w), wer: sp.name, ref: { typ: 'werk', npc: sp.name, id: w.t } }];
    }
    case 'neugier': {
      const f = { sub: topic.sub, hobby: topic.hobby ?? null }, a = topic.sub === 'neuigkeit' ? antwortAuf(state, sp, li, f) : null;
      const ref = topic.sub === 'neuigkeit' ? (a?.news ? { typ: 'neuigkeit', npc: li.name, id: a.news.id } : null) : (f.hobby ? { typ: 'hobby', npc: li.name, id: f.hobby } : null);
      if (!ref) return null;
      return [{ art: 'neugier', k: f.sub, hobby: f.hobby ? activity(f.hobby)?.label ?? f.hobby : null, wer: sp.name, ref }];
    }
    case 'rueckblick': {
      const r = rueckblick(state, sp); if (!r) return null;
      return [{ art: 'rueckblick', saetze: r.saetze, wer: sp.name, ref: { typ: 'moment', npc: sp.name, t: r.t } }];
    }
    default: return weltFakten(state, sp, li, topic) ?? jahrFakten(state, sp, li, topic) ?? lebenFakten(state, sp, li, topic) ?? feinFakten(state, sp, li, topic) ?? stimmenFakten(state, sp, li, topic) ?? v2Fakten(state, sp, li, topic) ?? v1Fakten(state, sp, li, topic) ?? zusFakten(state, sp, li, topic) ?? v3Fakten(state, sp, li, topic) ?? erwFakten(state, sp, li, topic) ?? weltlaufFakten(state, sp, li, topic) ?? tiefFakten(state, sp, li, topic);
  }
}

// Belege dieser Arten (belege.js fragt über inhalt-m3.js hier nach); undefined: kein Typ von hier
export function m3bAufloesen(ref, n) {
  const m = n?.m3;
  switch (ref.typ) {
    case 'kreis': return m?.kr === ref.id ? { id: ref.id } : null;
    case 'aussen': return m?.aussenSeit != null || (m?.au ?? 0) > 0 ? { au: m.au } : null;
    case 'neuigkeit': return n?.mem.episodes.find((e) => e.id === ref.id) ?? null; // eine Erinnerung des Gefragten (nicht des Sprechers)
    case 'werk': return m?.werke?.find((w) => w.t === ref.id) ?? null;
    case 'moment': return m?.moment?.find((x) => x[0] === ref.t) ?? null;
    default: return weltAufloesen(ref, n);
  }
}
