// Gesprächsinhalt für Menschlicher Teil 2 und Rauschmittel: Wetter, Eigenheiten, Lieblingsgeschichte, falscher Name, Sammelwunsch,
// angebotene Hilfe, Aussprache, spontane Laune und die Sorge um jemanden, der zu viel nimmt. Jeder Inhalt zeigt auf echten Zustand.
// Liest nur, verändert nichts (legt auch keine Vermutung an).
import { MAROTTE, GESCHICHTEN } from '../marotten-katalog.js';
import { MITTEL } from '../rausch-daten.js';
import { wahrWille } from '../vermuten.js';
import { peekRelation, compatibility } from '../relations.js';

const DAY = 1440;
export const M2_THEMEN = ['wetter', 'neck', 'wieder', 'verwechselt', 'sammler', 'hilfe', 'klaerung', 'rueckzug', 'laune', 'sorge'];
export const hatM = (n, id) => !!n?.marotten?.some((q) => q.id === id);
export const vermut = (n, name) => n?.vermutung?.[name] ?? null;
// Rauschpegel insgesamt (je Stoff gespeichert)
export const gesamtPegel = (n) => { const p = n?.rausch?.pegel; if (!p) return 0; if (typeof p === 'number') return p; return Math.min(1, Object.values(p).reduce((a, b) => a + (b || 0), 0)); };
export const passt = (a, b) => compatibility(a, b) >= 0.55;
export const mag = (a, b) => peekRelation(a.rel ?? {}, b.name).affection;
const familie = (state, a, b) => (a.eltern ?? []).includes(b.name) || (a.kinder ?? []).includes(b.name) || (b.eltern ?? []).some((e) => (a.eltern ?? []).includes(e))
  || (state.paare ?? []).some((p) => (p.a === a.name && p.b === b.name) || (p.b === a.name && p.a === b.name));

// Fakten zu einem Thema aus talk-mensch2.js oder talk-rausch.js; null, wenn das Thema nicht hierher gehört
export function m2Fakten(state, sp, li, topic) {
  switch (topic?.kind) {
    case 'wetter': {
      const art = topic.art ?? state.wetter?.art ?? 'bewoelkt', seit = Math.floor((state.t - (state.wetter?.seit ?? state.t)) / DAY);
      return [{ art: 'wetter', wetter: art, seit, schlecht: !!topic.schlecht, liebling: sp.lieblingswetter === art, regenfreund: hatM(sp, 'regenfreund'), fuehlig: sp.wetterfuehlig ?? 0.5, wer: sp.name, ref: { typ: 'wetter' } }];
    }
    case 'neck': return [{ art: 'marotte', id: topic.id, sting: !!topic.sting, wer: li.name, von: sp.name, name: MAROTTE[topic.id]?.name ?? null, ref: { typ: 'marotte', npc: li.name, id: topic.id, von: sp.name } }];
    case 'wieder': return [{ art: 'geschichte', story: topic.story, n: topic.n ?? 0, text: GESCHICHTEN[topic.story] ?? null, wer: sp.name, ref: { typ: 'marotte', npc: sp.name, id: 'erzaehler' } }];
    case 'verwechselt': return [{ art: 'verwechselt', wrong: topic.wrong, wer: sp.name, ref: { typ: 'marotte', npc: sp.name, id: 'namensvergesser' } }];
    case 'sammler': return [{ art: 'sammler', item: topic.item, hat: !!topic.hat, wer: sp.name, ref: { typ: 'marotte', npc: sp.name, id: 'sammler' } }];
    case 'hilfe': {
      // was der Sprecher vermutet und was beim Gegenüber wirklich los ist (das weiß nur das Gegenüber selbst)
      const g = vermut(sp, li.name);
      return [{ art: 'hilfe', will: g?.will ?? 'hilfe', sicher: g?.sicher ?? 0, wahr: wahrWille(state, li, sp), wer: li.name, ref: { typ: 'vermutung', npc: sp.name, about: li.name } }];
    }
    case 'klaerung': return [{ art: 'klaerung', mag: vermut(sp, li.name)?.mag ?? 0, wer: sp.name, ref: { typ: 'vermutung', npc: sp.name, about: li.name } }];
    case 'rueckzug': return [{ art: 'rueckzug', wer: li.name, ref: { typ: 'vermutung', npc: li.name, about: sp.name } }];
    case 'laune': {
      const l = sp.launeLast ?? {};
      return [{ art: 'laune', laune: l.art ?? null, grund: topic.grund ?? l.grund ?? null, ziel: l.ziel ?? null, t: l.t ?? null, wer: sp.name, ref: { typ: 'laune', npc: sp.name, t: l.t ?? null } }];
    }
    case 'sorge': {
      // was der Sprecher gesehen hat: oft genommen, auffällig, verkatert, gereizt im Entzug
      const r = li.rausch ?? {}, M = MITTEL[topic.m] ?? MITTEL.wein;
      const oft = (r.konsumAt ?? []).filter((t) => state.t - t < 7 * DAY).length, auff = (r.notableAt ?? []).filter((t) => state.t - t < 14 * DAY).length;
      return [{ art: 'sorge', m: topic.m, kurz: M.kurz, name: M.name, oft, auffaellig: auff, kater: !!r.kater?.da, entzug: !!r.entzug, fam: familie(state, sp, li), genesen: (sp.rausch?.frei ?? []).length > 0, wer: li.name, ref: { typ: 'rausch', npc: li.name, m: topic.m } }];
    }
    default: return null;
  }
}

// Belege dieser Arten (belege.js fragt hier nach); undefined: kein Typ von hier
export function m2Aufloesen(ref, n) {
  switch (ref.typ) {
    case 'marotte': return n?.marotten?.find((q) => q.id === ref.id) ?? null;
    case 'vermutung': return n?.vermutung?.[ref.about] ?? (n?.missv?.mit === ref.about ? n.missv : null);
    case 'laune': return n?.launeLast && (ref.t == null || n.launeLast.t === ref.t) ? n.launeLast : null;
    default: return undefined;
  }
}
