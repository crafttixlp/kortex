// Gesprächsinhalt für das Zusammenleben 14a: Verein, Dank für Hilfe, Aushang, Besuch, Rivalität, Rolle im Freundeskreis, Dorfdienst.
// Jeder Inhalt zeigt auf echten Zustand (state.zus). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { zusAn } from '../zus-basis.js';
import { vereinById } from '../zus-verein.js';
import { bitteById, HILFE } from '../zus-hilfe.js';
import { aushangById } from '../zus-brett.js';
import { rolleIn, ROLLE_WORT } from '../zus-rollen.js';
import { DIENSTE } from '../zus-dorf.js';
import { WOCHENTAG } from '../zus-basis.js';
import { activity } from '../hobbies.js';

export const ZUS_THEMEN = ['zverein', 'zhilfe', 'zbrett', 'zbesuch', 'zrivale', 'zrolle', 'zdienst'];

export function zusFakten(state, sp, li, topic) {
  if (!zusAn(state) || !ZUS_THEMEN.includes(topic?.kind) || !state.zus) return null;
  const Z = state.zus;
  if (topic.kind === 'zverein') {
    const v = vereinById(state, topic.id); if (!v || !v.m.includes(sp.name)) return null;
    return [{ art: 'zverein', sub: topic.sub, name: v.name, termin: `${WOCHENTAG[v.tag]}s um ${v.h} Uhr`, ort: v.ort, vors: v.vors, rolle: v.vors === sp.name ? 'ich' : v.vors === li.name ? 'du' : 'dritte', wer: sp.name, ref: { typ: 'zus', sub: 'verein', id: v.id } }];
  }
  if (topic.kind === 'zhilfe') {
    const b = bitteById(state, topic.id); if (!b || b.von !== sp.name || b.helfer !== li.name) return null;
    return [{ art: 'zhilfe', sub: 'dank', was: HILFE[b.art].was, wer: sp.name, ref: { typ: 'zus', sub: 'bitte', id: b.id } }];
  }
  if (topic.kind === 'zbrett') {
    const a = aushangById(state, topic.id); if (!a || a.von === 'Du') return null;
    return [{ art: 'zbrett', ba: a.art, text: a.text, von: a.von, wer: sp.name, ref: { typ: 'zus', sub: 'aushang', id: a.id } }];
  }
  if (topic.kind === 'zbesuch') {
    const e = Z.einladungen?.find((x) => x.id === topic.id); if (!e || ![e.von, e.an].includes(sp.name)) return null;
    return [{ art: 'zbesuch', sub: topic.sub, bart: e.art, rolle: e.von === sp.name ? 'gastgeber' : 'gast', wer: sp.name, ref: { typ: 'zus', sub: 'einladung', id: e.id } }];
  }
  if (topic.kind === 'zrivale') {
    const r = Z.rivalen.find((x) => x.id === topic.id); if (!r || ![r.a, r.b].includes(sp.name)) return null;
    return [{ art: 'zrivale', ton: r.ton, hobby: activity(r.art)?.label ?? r.art, wer: sp.name, ref: { typ: 'zus', sub: 'rivale', id: r.id } }];
  }
  if (topic.kind === 'zrolle') {
    const x = rolleIn(state, sp.name); if (!x || x.kreis !== topic.id) return null;
    return [{ art: 'zrolle', rolle: x.rolle, rolleWort: ROLLE_WORT[x.rolle], wer: sp.name, ref: { typ: 'zus', sub: 'kreis', id: x.kreis } }];
  }
  const D = Z.dienst; if (D.wer !== sp.name || D.status !== 'offen') return null;
  return [{ art: 'zdienst', was: DIENSTE[D.art].was, wer: sp.name, ref: { typ: 'zus', sub: 'dienst', id: D.woche } }];
}
// Beleg: gibt es den Eintrag noch?
export function zusBeleg(state, ref) {
  const Z = state.zus; if (!Z) return null;
  switch (ref.sub) {
    case 'verein': return vereinById(state, ref.id);
    case 'bitte': return bitteById(state, ref.id);
    case 'aushang': return aushangById(state, ref.id);
    case 'einladung': return Z.einladungen?.find((x) => x.id === ref.id) ?? null;
    case 'rivale': return Z.rivalen.find((x) => x.id === ref.id) ?? null;
    case 'kreis': return Z.rollen[ref.id] ?? null;
    case 'dienst': return Z.dienst.woche === ref.id ? Z.dienst : null;
    default: return null;
  }
}
