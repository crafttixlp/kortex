// Gesprächsinhalt für den Jahreslauf: Jahreszeit und Vorfreude, Vorrat, Feiertag, Baustelle. Jeder Inhalt zeigt auf echten Zustand
// (Jahreszeit aus der Zeit, n.vorrat, state.jahr.feier, die Baustelle oder ein gebautes Ding). Liest nur, verändert nichts, zieht keine Zufallszahlen.
import { jahrAn, zeitInfo } from '../jahr-basis.js';
import { vorfreude, lieblingszeit } from '../jahr-zeit.js';
import { baustelle, bauten } from '../bau-werk-plan.js';
import { bauwerk } from '../bau-werk-katalog.js';
import { wissenFakten } from './inhalt-wissen.js';

const DAT = ['zum Frühling', 'zum Sommer', 'zum Herbst', 'zum Winter'];
export function jahrFakten(state, sp, li, topic) {
  if (!jahrAn(state)) return null;
  const Z = zeitInfo(state), J = state.jahr, wer = sp.name;
  switch (topic?.kind) {
    case 'jahreszeit': {
      const ref = { typ: 'jahr', sub: 'zeit', npc: wer };
      if (topic.sub === 'freude') { const v = vorfreude(state, sp); return v ? [{ art: 'jahreszeit', sub: 'freude', zeit: v.zeit, dat: DAT[v.z], was: v.was, wer, ref }] : null; }
      return [{ art: 'jahreszeit', sub: 'jetzt', z: Z.z, zeit: Z.name, lieb: lieblingszeit(sp) === Z.z, wer, ref }];
    }
    case 'vorrat': { const V = sp.vorrat; return V ? [{ art: 'vorrat', sub: topic.sub === 'froh' ? 'froh' : 'sorge', e: V.e, h: V.h, wer, ref: { typ: 'jahr', sub: 'vorrat', npc: wer } }] : null; }
    case 'feiertag': {
      if (topic.sub === 'vorschlag') { const v = J?.vorschlag; return v ? [{ art: 'feiertag', sub: 'vorschlag', name: v.name, anlass: v.text, wer, ref: { typ: 'jahr', sub: 'feiertag', id: v.key } }] : null; }
      const f = J?.feier.find((x) => x.key === topic.id); return f ? [{ art: 'feiertag', sub: topic.sub === 'rueck' ? 'rueck' : 'vor', name: f.name, anlass: f.anlass, urheber: f.urheber, wer, ref: { typ: 'jahr', sub: 'feiertag', id: f.key } }] : null;
    }
    case 'baustelle': {
      if (topic.sub === 'bau') { const B = baustelle(state); if (!B) return null; const bw = bauwerk(state, B.k); return [{ art: 'baustelle', sub: 'bau', name: bw.name, pct: Math.round(Math.min(1, B.e / bw.e) * 100), wer, ref: { typ: 'jahr', sub: 'bau', id: B.k } }]; }
      const d = bauten(state).filter((x) => x.erbauer?.includes(wer)).at(-1); return d ? [{ art: 'baustelle', sub: d.zustand ? 'gescheitert' : 'fertig', name: d.name, wer, ref: { typ: 'jahr', sub: 'bau', id: d.bau } }] : null;
    }
    default: return wissenFakten(state, sp, li, topic);
  }
}
// Beleg: zeigt der Verweis auf etwas, das es noch gibt?
export function jahrBeleg(state, ref, n) {
  const J = state.jahr;
  switch (ref.sub) {
    case 'zeit': return n && jahrAn(state) ? { z: zeitInfo(state).z } : null;
    case 'vorrat': return n?.vorrat ?? null;
    case 'feiertag': return J?.feier.find((f) => f.key === ref.id) ?? (J?.vorschlag?.key === ref.id ? J.vorschlag : null);
    case 'bau': return J?.bau?.k === ref.id ? J.bau : bauten(state).find((d) => d.bau === ref.id) ?? null;
    default: return null;
  }
}
