// Rollen im Freundeskreis (14a), aufbauend auf den Freundeskreisen (m3-kreis.js: state.m3.kreise). Die Rolle ergibt sich aus Charakter und Ansehen in der Gruppe:
// Anführer (Ehrgeiz, Ansehen, Auftreten), Vermittler (verzeiht schnell, mag die anderen), Spaßvogel (verspielt, gesellig), Zuhörer (ruhig, gutmütig), sonst Mitläufer.
// Der Anführer schlägt etwas vor, der Vermittler schlichtet Streit, der Spaßvogel lockert auf, der Zuhörer hört zu, Mitläufer gehen mit. Fällt jemand weg, werden die Rollen
// neu verteilt (eigenes Ereignis mit dem Grund). Die Rollen liegen in state.zus.rollen (je Kreis), der Freundeskreis selbst bleibt unverändert (nur sein Wir-Gefühl steigt leicht).
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir, relieve } from './inner.js';
import { ehrgeiz } from './macht.js';
import { standing, feel } from './influence.js';
import { zusZustand, zusStat, zufall01, clamp, aff, namen, tagVon, npcByName, DAY } from './zus-basis.js';

export const ROLLEN = ['anfuehrer', 'vermittler', 'spassvogel', 'zuhoerer', 'mitlaeufer'];
export const ROLLE_WORT = { anfuehrer: 'Anführer', vermittler: 'Vermittler', spassvogel: 'Spaßvogel', zuhoerer: 'Zuhörer', mitlaeufer: 'Mitläufer' };
export const NEU_NACH = 30 * DAY, VORSCHLAG_P = 0.1, SCHLICHT_P = 0.2, LOCKER_P = 0.1, ZUHOER_P = 0.2;
const sozial = (n) => clamp(((n.w?.social ?? 1) - 0.35) / 1.35, 0, 1), trait = (n, re) => (re.test(n.trait ?? '') ? 1 : 0);
const WERT = {
  anfuehrer: (st, n) => 0.5 * ehrgeiz(st, n) + 0.3 * standing(st, n) + 0.2 * sozial(n),
  vermittler: (st, n, k) => 0.4 * clamp(((n.forgive ?? 1) - 0.8) / 1.2, 0, 1) + 0.3 * clamp((1.8 - (n.grudge ?? 1)) / 1.2, 0, 1) + 0.3 * clamp(k.filter((o) => o !== n).reduce((s, o) => s + aff(n, o), 0) / (60 * Math.max(1, k.length - 1)), 0, 1),
  spassvogel: (st, n) => 0.4 * trait(n, /verspielt|gesellig|redet gern/) + 0.25 * (n.curious ? 1 : 0) + 0.35 * sozial(n),
  zuhoerer: (st, n) => 0.4 * (1 - sozial(n)) + 0.3 * trait(n, /gutmütig|vergibt/) + 0.3 * clamp((1.8 - (n.grudge ?? 1)) / 1.2, 0, 1),
};
export const rolleIn = (state, name) => { for (const [id, R] of Object.entries(state.zus?.rollen ?? {})) if (R.r[name]) return { kreis: +id, rolle: R.r[name], R }; return null; };
export const kreisMitRollen = (state, id) => state.zus?.rollen?.[id] ?? null;

function verteilen(state, mitglieder) {
  const frei = [...mitglieder], r = {};
  for (const rolle of ROLLEN.slice(0, 4)) {
    if (frei.length <= 1 || (rolle === 'zuhoerer' && mitglieder.length < 4)) break;
    const best = [...frei].sort((a, b) => WERT[rolle](state, b, mitglieder) - WERT[rolle](state, a, mitglieder) || a.id - b.id)[0];
    r[best.name] = rolle; frei.splice(frei.indexOf(best), 1);
  }
  for (const n of frei) r[n.name] = 'mitlaeufer';
  return r;
}
const wer = (r, rolle) => Object.keys(r).find((x) => r[x] === rolle);

export function rollenDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state);
  for (const k of state.m3?.kreise ?? []) {
    const ms = k.m.map((x) => npcByName(state, x)).filter(Boolean); if (ms.length < 3) { delete Z.rollen[k.id]; continue; }
    const R = Z.rollen[k.id], namen_ = ms.map((n) => n.name);
    const geaendert = R && (R.m.length !== namen_.length || R.m.some((x) => !namen_.includes(x)));
    if (!R || geaendert || state.t - R.t >= NEU_NACH) neuVerteilen(state, Z, k, ms, R, geaendert);
    handeln(state, Z, k, ms, Z.rollen[k.id], tag);
  }
  for (const id of Object.keys(Z.rollen)) if (!(state.m3?.kreise ?? []).some((k) => k.id === +id)) delete Z.rollen[id];
}
function neuVerteilen(state, Z, k, ms, R, geaendert) {
  const r = verteilen(state, ms), namen_ = ms.map((n) => n.name), L = npcByName(state, wer(r, 'anfuehrer'));
  const fehlt = R ? R.m.filter((x) => !namen_.includes(x)) : [], neu = R ? namen_.filter((x) => !R.m.includes(x)) : [];
  const aend = R ? Object.keys(r).filter((x) => R.r[x] && R.r[x] !== r[x]) : [];
  if (R && !geaendert && !aend.length) { R.t = Math.round(state.t); return; }
  const text = Object.entries(r).filter(([, v]) => v !== 'mitlaeufer').map(([x, v]) => `${x} ${ROLLE_WORT[v]}`).join(', ');
  const grund = !R ? `hat in der Runde von ${namen(namen_)} den größten Rückhalt und tritt am sichersten auf` : fehlt.length ? `${namen(fehlt)} ist nicht mehr in der Runde, deshalb werden die Rollen neu verteilt` : neu.length ? `${namen(neu)} ist dazugekommen, deshalb werden die Rollen neu verteilt` : 'hat sich in der Runde über die Wochen verändert, deshalb verschieben sich die Rollen';
  const ev = emit(state, { type: R ? 'kreis-rollen-neu' : 'kreis-rollen', actor: L.name, cause: R?.ev ?? k.event ?? null, reason: grund, text: `In der Runde von ${namen(namen_)}: ${text}` });
  Z.rollen[k.id] = { r, m: namen_, t: Math.round(state.t), ev, ev2: ev };
  for (const n of ms) if (R?.r[n.name] !== r[n.name]) addEpisode(n.mem, { t: state.t, who: namen_.filter((x) => x !== n.name), kind: 'rolle', feeling: 3, importance: 3, event: ev, text: `In unserer Runde bin ich ${r[n.name] === 'anfuehrer' ? 'der Anführer' : r[n.name] === 'vermittler' ? 'der Vermittler' : r[n.name] === 'spassvogel' ? 'der Spaßvogel' : r[n.name] === 'zuhoerer' ? 'der Zuhörer' : 'einer, der gern mitgeht'}.` });
  zusStat(state, R ? 'rollenNeu' : 'rollenVerteilt');
}
const gefuehl = (n) => ['trauer', 'einsamkeit', 'aerger', 'angst'].map((f) => [f, n.feelings?.[f] ?? 0]).sort((a, b) => b[1] - a[1])[0];
function handeln(state, Z, k, ms, R, tag) {
  const by = (rolle) => npcByName(state, wer(R.r, rolle)), L = by('anfuehrer'), V = by('vermittler'), S = by('spassvogel'), H = by('zuhoerer');
  const da = (n) => !!n && !n.reise; // die Nacht-Rechnung läuft um Mitternacht: wer schläft, zählt trotzdem (es geht um den Tag davor und danach)
  if (da(L) && zufall01('zus-rl', k.id, tag) < VORSCHLAG_P) { // Anführer schlägt vor, Mitläufer gehen eher mit
    const ort = zufall01('zus-ro', k.id, tag) < 0.5 ? 'im Park' : 'am Marktplatz', mit = ms.filter((o) => o !== L && da(o) && zufall01('zus-rm', k.id, o.name, tag) < 0.4 + (R.r[o.name] === 'mitlaeufer' ? 0.3 : 0) + 0.25 * clamp(aff(o, L) / 60, -1, 1));
    if (mit.length) {
      R.ev2 = emit(state, { type: 'kreis-vorschlag', actor: L.name, cause: R.ev2, reason: `ist in der Runde der Anführer und schlägt vor, den Abend ${ort} zu verbringen`, text: `${L.name} schlägt der Runde einen Abend ${ort} vor, ${namen(mit.map((o) => o.name))} gehen mit` });
      for (const o of mit) { adjust(L.rel, o.name, { affection: 0.3, familiarity: 0.8 }, state.t); adjust(o.rel, L.name, { affection: 0.3, familiarity: 0.8 }, state.t); stir(o, 'freude', 3, { about: L.name, why: 'ist dem Vorschlag der Runde gefolgt', t: state.t }); }
      k.wir = Math.min(100, k.wir + 1.5); zusStat(state, 'rolleVorschlag');
    }
  }
  if (da(V) && zufall01('zus-rv', k.id, tag) < SCHLICHT_P) { // Vermittler schlichtet
    let streit = null;
    for (const a of ms) for (const b of ms) if (a.id < b.id && Math.min(aff(a, b), aff(b, a)) < -5 && a !== V && b !== V && (!streit || Math.min(aff(a, b), aff(b, a)) < streit.m)) streit = { a, b, m: Math.min(aff(a, b), aff(b, a)) };
    if (streit) {
      R.ev2 = emit(state, { type: 'kreis-schlichtet', actor: V.name, about: streit.a.name, cause: R.ev2, reason: `ist in der Runde der Vermittler, sieht, dass ${streit.a.name} und ${streit.b.name} sich nicht mehr verstehen (Zuneigung ${Math.round(aff(streit.a, streit.b))} und ${Math.round(aff(streit.b, streit.a))}), und redet mit beiden`, text: `${V.name} schlichtet zwischen ${streit.a.name} und ${streit.b.name}` });
      const erfolg = zufall01('zus-rve', k.id, tag, V.name) < 0.45 + 0.3 * (adjustTrust(V, streit.a) + adjustTrust(V, streit.b)) / 2;
      if (erfolg) { adjust(streit.a.rel, streit.b.name, { affection: 2.5, trust: 0.5 }, state.t); adjust(streit.b.rel, streit.a.name, { affection: 2.5, trust: 0.5 }, state.t); k.wir = Math.min(100, k.wir + 1); }
      stir(V, erfolg ? 'stolz' : 'trauer', 4, { about: streit.a.name, why: erfolg ? 'hat einen Streit in der Runde geschlichtet' : 'konnte den Streit in der Runde nicht schlichten', t: state.t });
      zusStat(state, erfolg ? 'schlichtErfolg' : 'schlichtVergeblich');
    }
  }
  if (da(S) && zufall01('zus-rs', k.id, tag) < LOCKER_P) { // Spaßvogel lockert auf
    const tief = [...ms].filter((o) => o !== S && (o.mood ?? 0) < -10).sort((a, b) => (a.mood ?? 0) - (b.mood ?? 0) || a.id - b.id)[0] ?? (k.wir < 50 ? ms.find((o) => o !== S) : null);
    if (tief) {
      R.ev2 = emit(state, { type: 'kreis-aufgelockert', actor: S.name, about: tief.name, cause: R.ev2, reason: `ist in der Runde der Spaßvogel und merkt, dass ${tief.name} ${(tief.mood ?? 0) < -10 ? `schlecht gelaunt ist (Stimmung ${Math.round(tief.mood)})` : 'sich in der Runde nicht ganz wohl fühlt'}, und bringt ${tief.name} zum Lachen`, text: `${S.name} lockert die Runde auf und heitert ${tief.name} auf` });
      feel(tief, 3, `${S.name} hat mich aufgeheitert`, state.t); stir(tief, 'freude', 6, { about: S.name, why: `${S.name} hat mich zum Lachen gebracht`, t: state.t }); adjust(tief.rel, S.name, { affection: 0.5 }, state.t);
      k.wir = Math.min(100, k.wir + 1); zusStat(state, 'rolleAufgelockert');
    }
  }
  if (da(H) && zufall01('zus-rz', k.id, tag) < ZUHOER_P) { // Zuhörer hört zu
    const bed = ms.filter((o) => o !== H).map((o) => ({ o, g: gefuehl(o) })).filter((x) => x.g[1] >= 25).sort((a, b) => b.g[1] - a.g[1] || a.o.id - b.o.id)[0];
    if (bed) {
      R.ev2 = emit(state, { type: 'kreis-zugehoert', actor: H.name, about: bed.o.name, cause: R.ev2, reason: `ist in der Runde der Zuhörer und merkt, dass ${bed.o.name} etwas bedrückt (${bed.g[0]} ${Math.round(bed.g[1])})`, text: `${H.name} hört ${bed.o.name} in Ruhe zu` });
      relieve(bed.o, bed.g[0], 0.2); adjust(bed.o.rel, H.name, { trust: 1.5, affection: 0.8 }, state.t); adjust(H.rel, bed.o.name, { familiarity: 1 }, state.t);
      addEpisode(bed.o.mem, { t: state.t, who: [H.name], kind: 'rolle', feeling: 10, importance: 3, event: R.ev2, text: `${H.name} hat mir zugehört, als es mir nicht gut ging.` });
      zusStat(state, 'rolleZugehoert');
    }
  }
}
const adjustTrust = (V, o) => clamp((o.rel?.[V.name]?.trust ?? 0) / 100, 0, 1);
export const describeRollen = (state, n) => { const x = rolleIn(state, n.name); return x ? [`Rolle im Freundeskreis: ${ROLLE_WORT[x.rolle]}`] : []; };
