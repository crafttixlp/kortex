// Bauen: Wunsch → Vorschlag → Mitstreiter → Mittel (Holz aus Vorrat oder Natur, Geld aus eigenen Beiträgen oder der Dorfkasse) → Bauzeit mit
// Arbeitseinsätzen über mehrere Tage → fertig (oder gescheitert). Höchstens eine Baustelle gleichzeitig, höchstens 6 Bauten.
// Die Baustelle ist ein Ding in state.dinge (art 'baustelle', zustand 'baustelle', fortschritt 0..1) und wird beim Fertigwerden zum Bauwerk
// (Quelle 'kern', mit erbauer und baujahr); so sieht es auch die Brücke. J.bau: { k, u, h, st, holz, geld, e, t0, tage, last, q, ding }.
// Jeder Schritt ist ein Ereignis mit Akteur, Grund und Ursache (die Kette Wunsch → ... → fertig bleibt lesbar). Ohne Dinge (settings.dinge 'aus') wird nicht gebaut.
import { emit } from './events.js';
import { adjust, peekRelation } from './relations.js';
import { addEpisode } from './memory.js';
import { stir } from './inner.js';
import { feel } from './influence.js';
import { dingeAn } from './welt-basis.js';
import { legeAn, findeDing, MAX_DINGE } from './dinge-basis.js';
import { flow } from './economy.js';
import { jahrZustand, zeitInfo, jstat, zufall01, clamp, lebt, erwachsen, DAY } from './jahr-basis.js';
import { BAUWERKE, MAX_BAUTEN, wunschStaerke, bauwerk, bauSchluessel } from './bau-werk-katalog.js';
import { baueIdeen, eigenWunsch, eigensinnAn, istEigenBau, MAX_EIGEN_BAUTEN } from './bau-eigen.js';

export const bauten = (state) => (state.dinge ?? []).filter((d) => d.bau);
const npcOf = (state, name) => state.npcs.find((n) => n.name === name && lebt(n));
const liste = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} und ${xs.at(-1)}` : xs[0] ?? '');
const kennt = (n, o, t) => Math.max(n.lastMet?.[o.name] ?? -Infinity, n.lastTalk?.[o.name] ?? -Infinity) > t - 3 * DAY;
// Wer als Mitstreiter in Frage kommt: Erwachsene, die der Urheber mag und in den letzten Tagen getroffen hat (beste Zuneigung zuerst)
const kandidaten = (state, u, q = []) => state.npcs.filter((o) => o !== u && lebt(o) && erwachsen(o) && !q.includes(o.name) && peekRelation(u.rel, o.name).affection >= 10 && kennt(u, o, state.t))
  .sort((a, b) => peekRelation(u.rel, b.name).affection - peekRelation(u.rel, a.name).affection || a.id - b.id);

// Einmal pro Nacht: die Baustelle voranbringen, oder ein neuer Wunsch entsteht
export function bauDaily(state) {
  const J = jahrZustand(state);
  if (!dingeAn(state)) return;
  if (J.bau) return bauTag(state, J, J.bau);
  const Z = zeitInfo(state);
  // Ohne Eigensinn zählen alle Bauten gegen MAX_BAUTEN (wie immer). Mit Eigensinn zählen feste gegen MAX_BAUTEN und eigene (Schlüssel in state.bauEigen)
  // gegen MAX_EIGEN_BAUTEN, damit eigene Ideen nicht an den festen Bauten hängen bleiben. MAX_DINGE gilt weiter für alles zusammen.
  const stehend = bauten(state), E = eigensinnAn(state);
  const nEigen = E ? stehend.filter((d) => istEigenBau(state, d.bau)).length : 0;
  const festVoll = stehend.length - nEigen >= MAX_BAUTEN, eigenVoll = E && nEigen >= MAX_EIGEN_BAUTEN;
  if (E ? festVoll && eigenVoll : festVoll) return;
  if ((state.dinge?.length ?? 0) >= MAX_DINGE - 1 || state.t - (J.bauEnde ?? -Infinity) < 3 * DAY) return;
  const gebaut = new Set(bauten(state).map((d) => d.bau));
  baueIdeen(state, gebaut);
  for (const n of state.npcs) {
    if (!lebt(n) || !erwachsen(n) || n.money < 15 || (n.mood ?? 0) < -10) continue;
    let best = null;
    for (const k of bauSchluessel(state)) { if (gebaut.has(k) || (E && (istEigenBau(state, k) ? eigenVoll : festVoll))) continue; const w = BAUWERKE[k] ? wunschStaerke(state, n, k) : eigenWunsch(state, n, k); if (w && (!best || w.v > best.v)) best = { k, ...w }; }
    if (!best || kandidaten(state, n).length < 2 || zufall01('bauwunsch', n.name, Z.tag) >= clamp((best.v - 0.35) * 0.5, 0, 0.3)) continue;
    const bw = bauwerk(state, best.k), id = emit(state, { type: 'bau-wunsch', actor: n.name, cause: n.lastActionEvent ?? null, reason: best.grund, text: `${n.name} wünscht sich: ${bw.name}` });
    J.bau = { k: best.k, u: n.name, h: [n.name], st: 'wunsch', holz: 0, geld: 0, e: 0, t0: state.t, tage: 0, last: id, q: [] };
    return jstat(state, 'bauWuensche');
  }
}
function bauTag(state, J, B) {
  B.tage++;
  B.h = B.h.filter((x) => npcOf(state, x));
  if (!npcOf(state, B.u) && B.st === 'wunsch') { J.bau = null; J.bauEnde = state.t; return; } // der Urheber ist fort, bevor es losging
  if (!npcOf(state, B.u) || (B.st !== 'wunsch' && B.h.length < 2)) return scheitern(state, J, B, 'der Urheber oder die Mitstreiter sind nicht mehr da');
  if (B.st === 'wunsch') return werben(state, J, B);
  if (B.st === 'sammeln') return sammeln(state, J, B);
  return bauen(state, J, B);
}

// Wunsch → Vorschlag → Mitstreiter: wer den Urheber kürzlich getroffen hat und ihn mag, sagt vielleicht zu
function werben(state, J, B) {
  const u = npcOf(state, B.u), bw = bauwerk(state, B.k), Z = zeitInfo(state);
  const kand = kandidaten(state, u, B.q).slice(0, 3);
  for (const o of kand) {
    B.q.push(o.name);
    const vor = emit(state, { type: 'bau-vorschlag', actor: u.name, about: o.name, cause: B.last, reason: `${u.name} will ${bw.name} nicht allein bauen`, text: `${u.name} fragt ${o.name}, ob beide ${bw.name} gemeinsam bauen` });
    const aff = peekRelation(o.rel, u.name).affection, p = 0.35 + aff / 200 + 0.2 * ((o.w?.work ?? 1) - 1) + (o.curious ? 0.1 : 0) + 0.25 * zufall01('zusage', o.name, B.k, Z.tag) - (o.needs.energy < 25 ? 0.2 : 0);
    if (p >= 0.55) { B.h.push(o.name); B.last = emit(state, { type: 'bau-zusage', actor: o.name, about: u.name, cause: vor, reason: `mag ${u.name} und packt gern an (Zuneigung ${Math.round(aff)})`, text: `${o.name} macht beim Bau von ${bw.name} mit` }); }
    else emit(state, { type: 'bau-absage', actor: o.name, about: u.name, cause: vor, reason: aff < 15 ? `kennt ${u.name} kaum` : 'hat gerade keine Zeit und Kraft dafür', text: `${o.name} lehnt ab, bei ${bw.name} mitzubauen` });
  }
  if (B.h.length >= 2) return start(state, J, B);
  if (B.tage >= 3 || !kand.length) return aufgeben(state, J, B);
}
function aufgeben(state, J, B) {
  const u = npcOf(state, B.u), bw = bauwerk(state, B.k);
  emit(state, { type: 'bau-aufgegeben', actor: B.u, cause: B.last, reason: 'fand niemanden, der mitbauen wollte', text: `${B.u} gibt den Wunsch nach ${bw.name} auf` });
  if (u) stir(u, 'trauer', 8, { why: `fand für ${bw.name} keine Mitstreiter`, t: state.t });
  jstat(state, 'bauAufgegeben'); J.bau = null; J.bauEnde = state.t;
}
function start(state, J, B) {
  const bw = bauwerk(state, B.k), r = legeAn(state, { art: 'baustelle', name: `Baustelle ${bw.name}`.slice(0, 28).trim(), x: bw.x, y: bw.y, kann: ['anschauen'], zustand: 'baustelle' }, 'kern');
  if (r.fehler) return aufgeben(state, J, B);
  Object.assign(r.ding, { bau: B.k, fortschritt: 0 }); B.ding = r.ding.id; B.st = 'sammeln'; B.tage = 0; state.dingeV = (state.dingeV ?? 0) + 1;
  B.last = emit(state, { type: 'bau-start', actor: B.u, cause: B.last, reason: `hat mit ${liste(B.h.slice(1))} Mitstreiter gefunden`, text: `${liste(B.h)} beginnen mit ${bw.name}: Holz und Geld werden besorgt` });
  jstat(state, 'bauStart');
}

// Mittel: Holz (eigener Vorrat, sonst aus der Natur gehackt) und Geld (eigene Beiträge, die Dorfstimme aus der Dorfkasse)
function sammeln(state, J, B) {
  const bw = bauwerk(state, B.k), N = state.natur, who = [];
  for (const name of B.h) {
    const h = npcOf(state, name); let gab = false;
    if (B.holz < bw.holz) { if (h.vorrat?.h >= 1) { h.vorrat.h--; B.holz++; gab = true; } else if (N?.holz >= 1) { N.holz -= 1; B.holz++; gab = true; } }
    const geb = Math.min(bw.geld - B.geld, 8, Math.max(0, Math.floor(h.money - 30)));
    if (geb > 0) { flow(state, h, -geb); B.geld += geb; gab = true; }
    if (gab) who.push(name);
  }
  if (who.length) B.last = emit(state, { type: 'bau-mittel', actor: who[0], cause: B.last, reason: `will, dass ${bw.name} fertig wird`, text: `${liste([...new Set(who)])} besorgen Material für ${bw.name} (Holz ${B.holz}/${bw.holz}, Geld ${Math.round(B.geld)}/${bw.geld} €)` });
  if (B.holz >= bw.holz && B.geld >= bw.geld) { B.st = 'baut'; B.tage = 0; return jstat(state, 'bauMittel'); }
  if (B.tage >= 6) return scheitern(state, J, B, B.holz < bw.holz && B.geld < bw.geld ? 'zu wenig Holz und zu wenig Geld' : B.holz < bw.holz ? 'zu wenig Holz' : 'zu wenig Geld');
}

// Bauzeit: jeder Mitstreiter, der kann und will, leistet einen Arbeitseinsatz; manchmal gibt es Streit
function bauen(state, J, B) {
  const bw = bauwerk(state, B.k), Z = zeitInfo(state), d = findeDing(state, B.ding);
  for (let i = 0; i < B.h.length; i++) for (let j = i + 1; j < B.h.length; j++) {
    const a = npcOf(state, B.h[i]), b = npcOf(state, B.h[j]), aff = Math.min(peekRelation(a.rel, b.name).affection, peekRelation(b.rel, a.name).affection);
    if (zufall01('bau-streit', a.name, b.name, Z.tag) >= (aff < -10 ? 0.25 : aff < 10 ? 0.1 : aff < 30 ? 0.03 : 0)) continue;
    const id = emit(state, { type: 'bau-streit', actor: a.name, about: b.name, cause: B.last, reason: `${a.name} und ${b.name} geraten beim Bau von ${bw.name} aneinander (Zuneigung ${Math.round(aff)})`, text: `${a.name} und ${b.name} streiten auf der Baustelle` });
    adjust(a.rel, b.name, { affection: -4 }, state.t); adjust(b.rel, a.name, { affection: -4 }, state.t); stir(a, 'aerger', 20, { about: b.name, why: 'Streit auf der Baustelle', t: state.t });
    B.last = id; jstat(state, 'bauStreit'); const geht = peekRelation(a.rel, b.name).affection <= peekRelation(b.rel, a.name).affection ? a.name : b.name;
    B.h = B.h.filter((x) => x !== geht || x === B.u); if (B.h.length < 2) return scheitern(state, J, B, `Streit zwischen ${a.name} und ${b.name}`, [a.name, b.name]);
    break;
  }
  const arbeiter = B.h.filter((name) => { const h = npcOf(state, name); return h && !h.gesund?.krank && h.needs.energy >= 25 && zufall01('einsatz', name, Z.tag) < 0.8; });
  if (arbeiter.length) {
    B.e += arbeiter.length; jstat(state, 'bauEinsaetze', arbeiter.length);
    if (d) { d.fortschritt = Math.round(Math.min(1, B.e / bw.e) * 100) / 100; state.dingeV = (state.dingeV ?? 0) + 1; }
    B.last = emit(state, { type: 'bau-einsatz', actor: arbeiter[0], about: arbeiter[1] ?? null, cause: B.last, reason: `will, dass ${bw.name} fertig wird`, text: `${liste(arbeiter)} arbeiten an ${bw.name} (${Math.round(Math.min(1, B.e / bw.e) * 100)} %)` });
  }
  if (B.e >= bw.e) fertig(state, J, B, d);
}
function fertig(state, J, B, d) {
  const bw = bauwerk(state, B.k), Z = zeitInfo(state), hs = B.h.map((n) => npcOf(state, n)).filter(Boolean);
  if (d) { Object.assign(d, { art: bw.art, name: bw.name, kann: [...bw.kann], erbauer: [...B.h], baujahr: Z.jahr }); delete d.fortschritt; delete d.zustand; state.dingeV = (state.dingeV ?? 0) + 1; }
  const id = emit(state, { type: 'bau-fertig', actor: B.u, cause: B.last, reason: `hat mit ${liste(B.h.slice(1))} ${bw.name} gebaut`, text: `${bw.name} ist fertig (Erbauer: ${liste(B.h)})` });
  for (const x of hs) {
    stir(x, 'stolz', 40, { why: `hat ${bw.name} mitgebaut`, t: state.t }); stir(x, 'freude', 25, { why: `${bw.name} ist fertig`, t: state.t }); feel(x, 10, `hat ${bw.name} mitgebaut`, state.t);
    for (const y of hs) if (y !== x) adjust(x.rel, y.name, { affection: 3, trust: 2, familiarity: 3 }, state.t);
    addEpisode(x.mem, { t: state.t, who: hs.filter((y) => y !== x).map((y) => y.name), kind: 'bau', feeling: 50, dim: 'tuechtig', event: id, text: `Wir haben ${bw.name} gebaut.` });
  }
  jstat(state, 'bauFertig'); J.bau = null; J.bauEnde = state.t;
}
// Gescheitert: das angefangene Werk bleibt stehen, die Beteiligten tragen die Folgen
function scheitern(state, J, B, grund, streit = []) {
  const bw = bauwerk(state, B.k), d = findeDing(state, B.ding), hs = B.h.map((n) => npcOf(state, n)).filter(Boolean);
  if (d) { d.name = `Angefangener ${bw.name}`.slice(0, 28); d.zustand = 'angefangen'; d.erbauer = [...B.h]; state.dingeV = (state.dingeV ?? 0) + 1; }
  const id = emit(state, { type: 'bau-gescheitert', actor: B.u, cause: B.last, reason: grund, text: `${bw.name} bleibt unfertig (${grund})` });
  for (const x of hs) {
    stir(x, streit.includes(x.name) ? 'aerger' : 'trauer', 25, { why: `${bw.name} wurde nicht fertig`, t: state.t }); feel(x, -8, `${bw.name} wurde nicht fertig`, state.t);
    if (x.name !== B.u && !streit.length && npcOf(state, B.u)) adjust(x.rel, B.u, { affection: -1.5, trust: -1 }, state.t);
    addEpisode(x.mem, { t: state.t, who: hs.filter((y) => y !== x).map((y) => y.name), kind: 'bau', feeling: -35, event: id, text: `${bw.name} ist nicht fertig geworden: ${grund}.` });
  }
  jstat(state, 'bauGescheitert'); J.bau = null; J.bauEnde = state.t;
}
export const baustelle = (state) => state.jahr?.bau ?? null;
export const baustelleLinie = (state) => { const B = baustelle(state); if (!B) return null; const bw = bauwerk(state, B.k); return `${bw.name}: ${{ wunsch: 'Mitstreiter gesucht', sammeln: `Material (Holz ${B.holz}/${bw.holz}, Geld ${Math.round(B.geld)}/${bw.geld} €)`, baut: `Bauzeit ${Math.round(Math.min(1, B.e / bw.e) * 100)} %` }[B.st]} (Urheber ${B.u}${B.h.length > 1 ? `, mit ${liste(B.h.slice(1))}` : ''})`; };
