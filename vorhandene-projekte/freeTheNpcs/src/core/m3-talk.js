// Gesprächsstoff und Gesprächsfolgen für Menschlicher, Teil 3: Groll ansprechen, Wiedersehen, Prägung, Krise und Beistand, Rolle je nach Gegenüber.
// talk-extra.js ruft dieses Modul auf (wie talk-mensch2.js). Importiert bewusst nicht sim.js und nicht talk.js.
// Die Nutzenwerte werden ohne Zufall verschoben; Themen und Folgen ziehen nur aus dem dritten Strom (mx3). Bei „aus“ kehrt alles sofort zurück.
import { rnd } from './rng.js';
import { npcNamed } from './util.js';
import { peekRelation, adjust } from './relations.js';
import { addEpisode } from './memory.js';
import { relieve } from './inner.js';
import { isKind } from './leben.js';
import { DAY, clamp, an, mx3, stat, sub, hash } from './m3-basis.js';
import { grollGegen, kraenke, entschuldigt } from './m3-groll.js';
import { staerkeOf, erlebt } from './m3-praegung.js';
import { beistehen } from './m3-krise.js';
import { sieht } from './m3-zeit.js';
import { rolleVon, rolleScores, ROLLEN } from './m3-rolle.js';
import { m3Fakten } from './sprache/inhalt-m3.js';
import { m3Alt as m3AltText } from './sprache/bau-m3.js';
import { M3B_KINDS, m3bScores, m3bChoice, m3bSummary, m3bThemen } from './m3-talk2.js';

export const M3_KINDS = ['groll', 'vermisst', 'praegung', 'krise', 'beistand', 'rolle', ...M3B_KINDS];
const aff = (S, L) => peekRelation(S.rel, L.name).affection;

// Verändert die Nutzenwerte s der Absichten (ohne Zufall)
export function m3Scores(state, S, L, s) {
  if (!an(state) || !S.m3) return;
  const k = S.m3.krise, lk = L.m3?.krise, g = grollGegen(S, L.name), lg = grollGegen(L, S.name);
  if (k) { s.klagen += 0.1 + 0.2 * k.stufe; s.plaudern *= k.phase === 'rueckzug' ? 0.6 : 0.8; s.spott *= 0.5; s.kompliment *= 0.7; } // wer trauert, klagt eher und plaudert wenig
  if (lk && lk.phase !== 'rueckkehr' && aff(S, L) >= 25) { s.frage += 0.15; s.plaudern += 0.1; } // wer merkt, dass jemand leidet, fragt nach
  if (g) { s.klagen += 0.12 * g.wert / 60; s.kompliment *= 0.5; s.spott += g.hart ? 0.12 : 0.05; s.plaudern *= 0.85; } // wer nachträgt, ist reservierter
  if (lg && lg.angesprochen != null && !S.m3.groll?.[L.name] && aff(S, L) > 5) s.entschuldigung = Math.max(s.entschuldigung, 0.45); // wer weiß, dass er jemanden gekränkt hat, entschuldigt sich
  const ge = staerkeOf(S, 'zuwendung'), st = staerkeOf(S, 'streit'), vl = staerkeOf(S, 'verlust'), lo = staerkeOf(S, 'lob');
  if (ge) { if (s.kompliment > 0) s.kompliment += 0.05 * ge; s.plaudern += 0.03 * ge; }
  if (st) { s.spott *= 1 - 0.5 * st; if (s.entschuldigung > 0) s.entschuldigung += 0.08 * st; }
  if (vl && s.erinnerung > 0) s.erinnerung += 0.05 * vl;
  if (lo) { if (s.kompliment > 0) s.kompliment += 0.04 * lo; s.klagen *= 1 - 0.15 * lo; }
  rolleScores(state, S, L, s); // Kind, Amt, Rivale, enger Freund, Fremder
  m3bScores(state, S, L, s); // Freundeskreis und Außenseiter
}

// Thema für die Absicht (plaudern, frage, klagen, kompliment, spott): { intent, topic, reason } oder null
export function m3Choice(state, S, L, intent, halb = false) {
  if (!an(state) || !S.m3) return null;
  return mx3(state, () => {
    const ln = L.name, m = S.m3, a = aff(S, L), f = halb ? 0.5 : 1, lk = L.m3?.krise, g = grollGegen(S, ln), w = m.wieder?.[ln];
    if (lk && lk.phase !== 'rueckkehr' && ['frage', 'plaudern', 'kompliment'].includes(intent) && a >= 25 && state.t - ((m.beistandAt ??= {})[ln] ?? -Infinity) > DAY && rnd(state, 0, 1) < 0.75)
      return { intent, topic: { kind: 'beistand' }, reason: `merkt, dass ${ln} eine schwere Zeit hat, und wollte beistehen` };
    if (g && g.wert >= 20 && ['klagen', 'plaudern', 'spott', 'frage'].includes(intent) && state.t - (g.angesprochen ?? -Infinity) > 3 * DAY && rnd(state, 0, 1) < 0.6)
      return { intent, topic: { kind: 'groll' }, reason: `trägt ${ln} noch etwas nach und wollte es ansprechen` };
    if (m.krise && ['klagen', 'plaudern'].includes(intent) && a >= 30 && state.t - ((m.krisenAt ??= {})[ln] ?? -Infinity) > 3 * DAY && rnd(state, 0, 1) < 0.5)
      return { intent, topic: { kind: 'krise' }, reason: `steckt in einer schweren Zeit und wollte sich ${ln} anvertrauen` };
    if (w && !w.erzaehlt && state.t - w.t < DAY && ['plaudern', 'frage', 'kompliment'].includes(intent) && rnd(state, 0, 1) < 0.8)
      return { intent, topic: { kind: 'vermisst' }, reason: w.vermisst ? `hat ${ln} ${w.tage} Tage nicht gesehen und vermisst` : `hat ${ln} ${w.tage} Tage nicht gesehen und wollte nachfragen` };
    if (m.praegung && ['plaudern', 'erinnerung'].includes(intent) && a >= 25 && state.t - ((m.praegungAt ??= {})[ln] ?? -Infinity) > 10 * DAY && rnd(state, 0, 1) < 0.1 * f)
      return { intent, topic: { kind: 'praegung' }, reason: 'wollte von der eigenen Kindheit erzählen, die bis heute prägt' };
    const r = rolleVon(state, S, L);
    if (r !== 'bekannter' && r !== 'partner' && ['plaudern', 'frage', 'spott'].includes(intent) && state.t - ((m.rolleAt ??= {})[ln] ?? -Infinity) > 2 * DAY && rnd(state, 0, 1) < 0.12 * f)
      return { intent, topic: { kind: 'rolle', rolle: r }, reason: { kind: `spricht mit einem Kind anders und wollte fürsorglich sein`, amt: `spricht mit ${ln} als Vorgesetztem oder Amt und hatte ein Anliegen`, freund: `vertraut ${ln} als engem Freund und wollte offen reden`, fremder: `kennt ${ln} kaum und wollte mehr erfahren`, rivale: `steht mit ${ln} auf Kriegsfuß und wollte etwas sagen` }[r] };
    return m3bChoice(state, S, L, intent, a);
  });
}

// Alter Baustein (Rückfall und Einstellung „einfach“); im reichen Modus formuliert der Sprachkern
export function m3Alt(state, S, L, topic) {
  const f = m3Fakten(state, S, L, topic)?.[0];
  return (f && m3AltText(f, L, hash(`${S.name}|${L.name}|${state.t}|${topic.kind}`))) || `Wie geht es dir, ${L.name}?`;
}
export const m3Summary = (t) => m3bSummary(t) ?? ({
  groll: `${t.listener} auf eine alte Kränkung angesprochen`, vermisst: `${t.listener} nach langer Zeit wiedergesehen und davon erzählt`, praegung: 'von der eigenen Kindheit erzählt',
  krise: `${t.listener} anvertraut, wie schwer die Zeit ist`, beistand: `${t.listener} in der schweren Zeit Beistand angeboten`, rolle: `mit ${t.listener} so geredet, wie es zur Rolle passt`,
}[t.topic.kind]);

// Wirkung nach dem Gespräch (das Gesprächsereignis steht fest)
export function afterM3(state, rec, a0 = null, b0 = null) {
  if (!an(state)) return;
  mx3(state, () => {
    const cause = rec.event;
    for (const t of (rec.turns ?? []).filter((x) => !x.antwort)) {
      const S = npcNamed(state, t.speaker), L = npcNamed(state, t.listener), tp = t.topic ?? {};
      if (!S?.m3 || !L?.m3) continue;
      sieht(state, S, L.name); sieht(state, L, S.name);
      kindheit(state, S, L, t.intent);
      if (M3_KINDS.includes(tp.kind)) { adjust(S.rel, L.name, { familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t); sub(state, 'thema', tp.kind); }
      themen(state, S, L, tp, cause);
      m3bThemen(state, rec, S, L, t, rec.turns.indexOf(t), cause); // Kreis, Außenseiter, Lied, Neugier, Rückblick
      if (t.intent === 'entschuldigung' && L.m3.groll?.[S.name]) { const e = entschuldigt(state, L, S.name, 'entschuldigung', cause); if (e) sub(state, 'entschuldigung', e); }
      if (t.intent === 'spott' && aff(L, S) < 40 && rnd(state, 0, 1) < clamp(0.3 * (L.grudge ?? 1) / (L.forgive ?? 1), 0.1, 0.6)) kraenke(state, L, S.name, { kind: 'spott', gefuehl: -30, text: `${S.name} hat mich verspottet.`, cause });
    }
  });
}

// Kinder: Zuwendung der Eltern, Lob, Streit im Haus zählen für die spätere Prägung
function kindheit(state, S, L, intent) {
  for (const [x, o] of [[S, L], [L, S]]) {
    if (!isKind(x) && (x.age ?? 30) >= 18) continue;
    const eltern = (x.eltern ?? []).includes(o.name);
    if (eltern) erlebt(state, x, 'zuwendung');
    if (o === S && intent === 'kompliment') erlebt(state, x, 'lob', 1, false);
    if (o === S && intent === 'spott' && eltern) erlebt(state, x, 'streit');
  }
}

function themen(state, S, L, tp, cause) {
  const m = S.m3, ln = L.name;
  if (tp.kind === 'groll') {
    const g = m.groll?.[ln]; if (!g) return;
    g.angesprochen = state.t; addEpisode(L.mem, { t: state.t, who: [S.name], kind: 'angesprochen', feeling: -6, importance: 4, event: cause, text: `${S.name} hat mich auf ${g.grund} angesprochen und trägt es mir nach.` }); stat(state, 'grollAngesprochen');
  } else if (tp.kind === 'beistand') { (m.beistandAt ??= {})[ln] = state.t; if (L.m3.krise) beistehen(state, S, L, 'gespraech', cause); }
  else if (tp.kind === 'krise') { (m.krisenAt ??= {})[ln] = state.t; relieve(S, 'trauer', 0.1); adjust(L.rel, S.name, { trust: 1 }, state.t); adjust(S.rel, ln, { trust: 1 }, state.t); stat(state, 'krisenAnvertraut'); }
  else if (tp.kind === 'vermisst') { const w = m.wieder?.[ln]; if (w) w.erzaehlt = true; adjust(S.rel, ln, { affection: 1 }, state.t); adjust(L.rel, S.name, { affection: 0.5 }, state.t); stat(state, 'wiedersehenErzaehlt'); }
  else if (tp.kind === 'praegung') { (m.praegungAt ??= {})[ln] = state.t; adjust(L.rel, S.name, { trust: 0.5 }, state.t); stat(state, 'praegungErzaehlt'); }
  else if (tp.kind === 'rolle') { (m.rolleAt ??= {})[ln] = state.t; m.rolleLast = { name: ln, rolle: tp.rolle && ROLLEN.includes(tp.rolle) ? tp.rolle : 'bekannter' }; sub(state, 'rolleThema', tp.rolle ?? '?'); }
}
