// Besuche und Einladungen (14a): Wer jemanden mag und von ihm gemocht wird, lädt ihn nach Hause ein, zum Essen oder zum Spielen. Eine Einladung ist ein Vertrauensbeweis
// (Vertrauen steigt schon bei der Einladung), eine Ablehnung eine kleine Kränkung (Zuneigung sinkt, Traurigkeit, Vorsicht beim nächsten Mal). Am Abend nach der Einladung
// findet der Besuch statt, wenn beide dann Zeit haben (niemand wird bewegt, wie bei den Wettbewerben). Im eigenen Haus spricht ein NPC offener: Vertrautheit und Vertrauen
// wachsen stärker als draußen, und wer genug Vertrauen hat, vertraut ein Geheimnis an (geheimnis.js, bestehender Weg). Zwei Stunden nach dem Besuch gilt zn(n).offen.
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { confideWish, confide } from './geheimnis.js';
import { hourOf } from './world.js';
import { zusStat, zufall01, clamp, aff, tagVon, npcByName, sortiert, zn, frei, da, DAY, decke } from './zus-basis.js';
import { erwachsen } from './leben.js';

export const BESUCH_P = 0.0018, BESUCH_PAUSE = 12 * DAY, ABGELEHNT_PAUSE = 20 * DAY, MAX_EINLADUNGEN = 6, OFFEN_DAUER = 120;
export const ARTEN = { essen: { tun: 'zum Essen', wo: 'zum gemeinsamen Essen', bei: 'beim Essen' }, spielen: { tun: 'zum Spielen', wo: 'zu einer Runde Spielen', bei: 'beim Spielen' } };
export const einladungById = (state, id) => (state.zus?.einladungen ?? []).find((e) => e.id === id) ?? null;

// Alle 30 Spielminuten: einladen (am Nachmittag), Besuche zur Zeit durchführen
export function besuchTakt(state) {
  const Z = state.zus; Z.einladungen ??= [];
  const h = hourOf(state.t), tag = tagVon(state), halb = Math.floor(state.t / 30);
  for (const e of [...Z.einladungen]) if (e.status === 'angenommen' && state.t >= e.at) besuchen(state, Z, e);
  Z.einladungen = Z.einladungen.filter((e) => e.status === 'angenommen' || state.t - e.t < 2 * DAY);
  if (h < 13 || h >= 18 || Z.einladungen.filter((e) => e.status === 'angenommen').length >= 2) return;
  for (const A of sortiert(state)) {
    const c = zn(A); if (!frei(A) || (A.mood ?? 0) < -10 || state.t - (c.einlT ?? -Infinity) < 3 * DAY || zufall01('zus-einl', A.name, halb) >= BESUCH_P * (0.6 + 0.8 * clamp(((A.w?.social ?? 1) - 0.35) / 1.35, 0, 1))) continue;
    const B = sortiert(state).filter((o) => o !== A && erwachsen(o) && !o.reise && aff(A, o) >= 30 && aff(o, A) >= 15 && state.t - (c.eingeladen?.[o.name] ?? -Infinity) >= BESUCH_PAUSE && state.t - (c.abgelehnt?.[o.name] ?? -Infinity) >= ABGELEHNT_PAUSE)
      .sort((x, y) => aff(A, y) - aff(A, x) || x.id - y.id)[0];
    if (!B) continue;
    c.einlT = Math.round(state.t); (c.eingeladen ??= {})[B.name] = Math.round(state.t);
    return einladen(state, Z, A, B, tag);
  }
}
function einladen(state, Z, A, B, tag) {
  const art = zufall01('zus-bart', A.name, B.name, tag) < 0.5 ? 'essen' : 'spielen', T = ARTEN[art];
  const ev = emit(state, { type: 'einladung-heim', actor: A.name, about: B.name, cause: A.lastActionEvent ?? null, reason: `mag ${B.name} (Zuneigung ${Math.round(aff(A, B))}) und möchte ${B.name} bei sich zu Hause haben, ${T.tun}`, text: `${A.name} lädt ${B.name} ${T.tun} zu sich nach Hause ein` });
  const e = { id: ++Z.seq, von: A.name, an: B.name, art, t: Math.round(state.t), at: (tag + 1) * DAY + 18 * 60 + 30, ev, ev2: ev, status: 'offen' };
  Z.einladungen.push(e); decke(Z.einladungen, MAX_EINLADUNGEN); zusStat(state, 'einladungen');
  adjust(B.rel, A.name, { trust: 1.5, familiarity: 1 }, state.t); // eine Einladung ist ein Vertrauensbeweis
  const p = 0.4 + 0.45 * clamp((aff(B, A) + 10) / 60, 0, 1) + (B.curious ? 0.05 : 0) - ((B.needs?.energy ?? 100) < 30 ? 0.2 : 0) - ((B.mood ?? 0) < -20 ? 0.2 : 0) - (B.gesund?.krank ? 0.3 : 0);
  if (zufall01('zus-bzu', e.id, B.name) < p) {
    e.status = 'angenommen'; e.ev2 = emit(state, { type: 'einladung-angenommen', actor: B.name, about: A.name, cause: ev, reason: `mag ${A.name} (Zuneigung ${Math.round(aff(B, A))}) und kommt gern ${T.tun} vorbei`, text: `${B.name} nimmt die Einladung von ${A.name} an` });
    stir(A, 'freude', 5, { about: B.name, why: `${B.name} hat meine Einladung angenommen`, t: state.t }); zusStat(state, 'einladungAngenommen');
    return;
  }
  e.status = 'abgelehnt';
  const grund = B.gesund?.krank ? 'ist krank' : (B.needs?.energy ?? 100) < 30 ? 'ist zu müde' : (B.mood ?? 0) < -20 ? 'ist gerade nicht in Stimmung' : 'hat an dem Abend schon etwas vor';
  e.ev2 = emit(state, { type: 'einladung-abgelehnt', actor: B.name, about: A.name, cause: ev, reason: `${grund} und sagt ${A.name} ab`, text: `${B.name} lehnt die Einladung von ${A.name} ab` });
  (zn(A).abgelehnt ??= {})[B.name] = Math.round(state.t); // eine kleine Kränkung, an die sich A erinnert
  adjust(A.rel, B.name, { affection: -1, trust: -0.5 }, state.t); stir(A, 'trauer', 6, { about: B.name, why: `${B.name} hat meine Einladung abgelehnt`, t: state.t });
  addEpisode(A.mem, { t: state.t, who: [B.name], kind: 'einladung', feeling: -12, importance: 4, event: e.ev2, text: `${B.name} hat meine Einladung nach Hause abgelehnt (${grund}).` });
  addEpisode(B.mem, { t: state.t, who: [A.name], kind: 'einladung', feeling: -2, importance: 2, event: e.ev2, text: `Ich musste ${A.name} absagen (${grund}).` });
  zusStat(state, 'einladungAbgelehnt');
}
function besuchen(state, Z, e) {
  const A = npcByName(state, e.von), B = npcByName(state, e.an), T = ARTEN[e.art];
  e.status = 'vorbei';
  if (!A || !B) return;
  if (!da(A) || !da(B) || A.gesund?.krank || B.gesund?.krank) {
    const wer = !da(A) || A.gesund?.krank ? A : B, anderer = wer === A ? B : A;
    e.ev2 = emit(state, { type: 'besuch-ausgefallen', actor: wer.name, about: anderer.name, cause: e.ev2, reason: `ist am Abend ${wer.gesund?.krank ? 'krank' : wer.reise ? 'nicht im Dorf' : 'nicht ansprechbar'}, deshalb fällt der Besuch ${T.tun} aus`, text: `Der Besuch von ${B.name} bei ${A.name} fällt aus` });
    stir(anderer, 'trauer', 4, { about: wer.name, why: 'der Besuch ist ausgefallen', t: state.t }); zusStat(state, 'besuchAusgefallen'); return;
  }
  const id = emit(state, { type: 'besuch', actor: A.name, about: B.name, cause: e.ev2, reason: `hat ${B.name} eingeladen und empfängt ${B.name} zu Hause ${T.wo}`, text: `${B.name} ist bei ${A.name} zu Hause ${T.bei}` });
  for (const [x, y] of [[A, B], [B, A]]) {
    adjust(x.rel, y.name, { familiarity: 3, trust: 2, affection: 1.5 }, state.t); // zu Hause wird offener gesprochen
    x.needs.social = clamp(x.needs.social + 25, 0, 100); if (e.art === 'essen') x.needs.hunger = clamp(x.needs.hunger + 25, 0, 100); else x.needs.fun = clamp((x.needs.fun ?? 50) + 20, 0, 100);
    stir(x, 'freude', 10, { about: y.name, why: `war ${e.art === 'essen' ? 'beim gemeinsamen Essen' : 'bei einer Runde Spielen'} bei ${A.name} zu Hause`, t: state.t });
    zn(x).offen = { mit: y.name, bis: Math.round(state.t + OFFEN_DAUER) };
    addEpisode(x.mem, { t: state.t, who: [y.name], kind: 'besuch', feeling: 25, importance: 5, event: id, text: x === A ? `${B.name} war bei mir zu Hause ${T.bei}.` : `Ich war bei ${A.name} zu Hause ${T.bei}.` });
  }
  e.ev2 = id; zusStat(state, 'besuche');
  for (const [s, l] of [[B, A], [A, B]]) { // vertraute Gespräche, die draußen nicht stattfinden: ein Geheimnis anvertrauen
    const w = confideWish(state, s, l); if (w && zufall01('zus-bgeh', e.id, s.name) < 0.5) { confide(state, s, l, w.secret, id); zusStat(state, 'besuchAnvertraut'); }
  }
}
export const offenMit = (n, name, t) => (n.zus?.offen?.mit === name && t <= n.zus.offen.bis);
export const describeBesuch = (state, n) => {
  const out = [], o = n.zus?.offen; if (o && state.t <= o.bis) out.push(`Zu Besuch oder Gastgeber bei ${o.mit} (spricht offener)`);
  for (const [k, t] of Object.entries(n.zus?.abgelehnt ?? {})) if (state.t - t < 10 * DAY) out.push(`Wurde von ${k} abgelehnt (Einladung)`);
  return out;
};

