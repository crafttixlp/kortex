// Vereine und Clubs (14a): Sobald drei Erwachsene dasselbe Hobby teilen und einer die Initiative ergreift, gründen sie einen Verein (state.zus.vereine, höchstens 4).
// Er hat einen Treffpunkt, einen festen Wochentag mit Uhrzeit, eine kleine Kasse (ein Taler Beitrag je Treffen) und einen Vorsitz. Wer beim Termin Zeit hat, kommt
// (ob jemand kommt, entscheidet jeder selbst; niemand wird zum Ort geschickt, wie bei den Wettbewerben). Mitglieder mögen einander dadurch etwas mehr.
// Zugehörigkeit wächst mit jedem Besuch und schwindet mit jedem Fehlen; wer sich nicht mehr zugehörig fühlt, tritt aus. Streit um den Vorsitz entsteht aus Ehrgeiz
// und kühler Zuneigung und wird beim nächsten Treffen abgestimmt. Weniger als drei Mitglieder: der Verein löst sich auf. Auch der Spieler kann beitreten oder gründen (zus-du.js).
import { emit } from './events.js';
import { addEpisode } from './memory.js';
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { ehrgeiz } from './macht.js';
import { standing } from './influence.js';
import { flow } from './economy.js';
import { activity } from './hobbies.js';
import { PLACES, hourOf } from './world.js';
import { zusZustand, zusStat, zufall01, clamp, aff, namen, tagVon, wochentag, WOCHENTAG, npcByName, sortiert, da, DAY, MAX_VEREINE } from './zus-basis.js';
import { erwachsen } from './leben.js';

export const VEREIN_ARTEN = {
  angeln: { name: 'Angelverein', ort: 'im Park', place: 'park', kauf: 'neue Schnüre und Haken' },
  schach: { name: 'Schachclub', ort: 'am Marktplatz', place: 'platz', kauf: 'ein neues Schachbrett' },
  musizieren: { name: 'Chor', ort: 'am Marktplatz', place: 'platz', kauf: 'Notenblätter' },
  backen: { name: 'Backzirkel', ort: 'in der Bäckerei', place: 'baeckerei', kauf: 'neue Backformen' },
  zeichnen: { name: 'Malkreis', ort: 'im Park', place: 'park', kauf: 'Farben und Pinsel' },
  gaertnern: { name: 'Gartenverein', ort: 'im Park', place: 'park', kauf: 'Pflanzen und Samen' },
  lesen: { name: 'Lesekreis', ort: 'am Marktplatz', place: 'platz', kauf: 'ein paar neue Bücher' },
  spazieren: { name: 'Wanderverein', ort: 'im Park', place: 'park', kauf: 'Wanderkarten' },
};
export const MAX_MITGLIEDER = 8, MIN_MITGLIEDER = 3, INI_P = 0.12, LIEB_AB = 20, MIN_VERSUCHE = 2, ZUG_START = 40, ZUG_AUSTRITT = 5, KASSE_KAUF = 8, STREIT_PAUSE = 20, STREIT_P = 0.08, BEITRITT_P = 0.1;
const TAGE = [0, 1, 2, 3, 5, 6]; // der Freitagabend gehört dem Stammtisch

export const anhaenger = (n, art) => erwachsen(n) && !n.reise && (n.hobby === art || ((n.hobbies?.[art]?.liking ?? 0) >= LIEB_AB && (n.hobbies?.[art]?.tries ?? 0) >= MIN_VERSUCHE));
// Wer es schon einmal probiert hat und es nicht ablehnt, schließt sich eher an als er neu gründet
export const interessiert = (n, art) => anhaenger(n, art) || (erwachsen(n) && !n.reise && (n.hobbies?.[art]?.tries ?? 0) >= 1 && (n.hobbies?.[art]?.liking ?? -100) >= -5);
export const vereinOf = (state, name) => (state.zus?.vereine ?? []).filter((v) => v.m.includes(name));
export const vereinById = (state, id) => (state.zus?.vereine ?? []).find((v) => v.id === id) ?? null;
export const vereinText = (v) => ({ ...VEREIN_ARTEN[v.art], termin: `${WOCHENTAG[v.tag]}s um ${v.h} Uhr` });
const mitgliederNpc = (state, v) => v.m.map((x) => npcByName(state, x)).filter(Boolean);
const vorsWert = (state, n, art) => 0.4 * ehrgeiz(state, n) + 0.4 * standing(state, n) + 0.2 * ((n.hobbies?.[art]?.skill ?? 0) / 100);

// Gründung (auch für den Spieler genutzt): v anlegen, Mitglieder tragen sich ein, ein Ereignis mit Ursache
export function vereinGruenden(state, Z, art, gr, mitglieder, cause, reason) {
  const A = VEREIN_ARTEN[art], id = ++Z.seq, h = 18 + (zufall01('zus-vh', art, id) < 0.5 ? 0 : 1), tag = TAGE[Math.floor(zufall01('zus-vtag', art, id) * TAGE.length)];
  const ev = emit(state, { type: 'verein-gegruendet', actor: gr, cause, reason, text: `${gr} gründet den ${A.name} mit ${namen(mitglieder.filter((x) => x !== gr))}` });
  const v = { id, art, name: A.name, gr, vors: gr, m: [...mitglieder], ort: A.ort, place: A.place, tag, h, seit: Math.round(state.t), ev, ev2: ev, last: null, n: 0, kasse: 0, zug: Object.fromEntries(mitglieder.map((x) => [x, ZUG_START])), vs: null, streitTag: tagVon(state), treffTag: -1 };
  Z.vereine.push(v); zusStat(state, 'vereinGegruendet');
  for (const nm of mitglieder) {
    const n = npcByName(state, nm); if (!n) continue;
    stir(n, 'freude', 8, { about: gr, why: `gehört jetzt zum ${A.name}`, t: state.t });
    addEpisode(n.mem, { t: state.t, who: mitglieder.filter((x) => x !== nm), kind: 'verein', feeling: 25, importance: 5, event: ev, text: nm === gr ? `Ich habe den ${A.name} gegründet.` : `Ich bin im ${A.name}, den ${gr} gegründet hat.` });
  }
  return v;
}

function aufloesen(state, Z, v, grund) {
  const wer = [...mitgliederNpc(state, v)][0] ?? null;
  if (wer) {
    emit(state, { type: 'verein-aufgeloest', actor: wer.name, cause: v.ev2 ?? v.ev, reason: `${grund}, deshalb besteht der ${v.name} nicht mehr`, text: `Der ${v.name} löst sich auf` });
    stir(wer, 'trauer', 8, { why: `der ${v.name} löst sich auf`, t: state.t });
  }
  for (const n of mitgliederNpc(state, v)) if (v.kasse > 0) flow(state, n, Math.floor(v.kasse / Math.max(1, mitgliederNpc(state, v).length)));
  Z.vereine.splice(Z.vereine.indexOf(v), 1); zusStat(state, 'vereinAufgeloest');
}
export function vereinBeitreten(state, Z, v, n, cause, reason) {
  if (v.m.includes(n.name) || v.m.length >= MAX_MITGLIEDER) return null;
  v.m.push(n.name); v.zug[n.name] = ZUG_START;
  const id = emit(state, { type: 'verein-beitritt', actor: n.name, about: v.vors, cause: cause ?? v.ev2, reason, text: `${n.name} tritt dem ${v.name} bei` });
  stir(n, 'freude', 6, { about: v.vors, why: `gehört jetzt zum ${v.name}`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: v.m.filter((x) => x !== n.name), kind: 'verein', feeling: 20, importance: 4, event: id, text: `Ich bin jetzt im ${v.name}.` });
  for (const o of mitgliederNpc(state, v)) if (o !== n) adjust(o.rel, n.name, { familiarity: 1 }, state.t);
  zusStat(state, 'vereinBeitritt');
  return id;
}
function austreten(state, v, n, reason) {
  v.m.splice(v.m.indexOf(n.name), 1); delete v.zug[n.name];
  emit(state, { type: 'verein-austritt', actor: n.name, about: v.vors, cause: v.ev2, reason, text: `${n.name} tritt aus dem ${v.name} aus` });
  addEpisode(n.mem, { t: state.t, who: [v.vors], kind: 'verein', feeling: -10, importance: 3, event: v.ev2, text: `Ich bin aus dem ${v.name} ausgetreten.` });
  zusStat(state, 'vereinAustritt');
}

// Einmal pro Nacht: aufräumen, Neue nehmen, Streit anzetteln, gründen
export function vereinDaily(state) {
  const Z = zusZustand(state); if (!Z) return;
  const tag = tagVon(state);
  for (const v of [...Z.vereine]) {
    v.m = v.m.filter((x) => x === 'Du' || npcByName(state, x)); // wer gestorben ist, ist nicht mehr dabei
    for (const k of Object.keys(v.zug)) if (!v.m.includes(k)) delete v.zug[k];
    const ns = mitgliederNpc(state, v);
    if (!ns.some((n) => n.name === v.vors) && v.vors !== 'Du' && ns.length) neuerVorsitz(state, v, ns);
    for (const n of ns) if ((v.zug[n.name] ?? 0) < ZUG_AUSTRITT) austreten(state, v, n, `ist beim ${v.name} nur noch selten dabei gewesen und fühlt sich nicht mehr zugehörig`);
    if (mitgliederNpc(state, v).length < MIN_MITGLIEDER) { aufloesen(state, Z, v, `es sind weniger als ${MIN_MITGLIEDER} Mitglieder übrig`); continue; }
    beitritte(state, Z, v, tag); streitAnzetteln(state, v, tag);
  }
  gruendung(state, Z, tag);
}
function neuerVorsitz(state, v, ns) {
  const alt = v.vors, w = [...ns].sort((a, b) => vorsWert(state, b, v.art) - vorsWert(state, a, v.art) || a.id - b.id)[0];
  v.vors = w.name;
  v.ev2 = emit(state, { type: 'verein-vorsitz', actor: w.name, cause: v.ev2, reason: `übernimmt den Vorsitz im ${v.name}, weil ${alt} nicht mehr dabei ist`, text: `${w.name} führt jetzt den ${v.name}` });
}
function beitritte(state, Z, v, tag) {
  if (v.m.length >= MAX_MITGLIEDER) return;
  const ns = mitgliederNpc(state, v);
  for (const n of sortiert(state)) {
    if (v.m.includes(n.name) || !interessiert(n, v.art) || vereinOf(state, n.name).length >= 2) continue;
    const freund = ns.find((m) => aff(n, m) >= 15 || aff(m, n) >= 15); if (!freund || ns.some((m) => aff(n, m) < -25)) continue;
    if (zufall01('zus-vb', v.id, n.name, tag) >= BEITRITT_P) continue;
    vereinBeitreten(state, Z, v, n, v.ev2, `hat ${activity(v.art)?.label ?? v.art} schon probiert, kennt ${freund.name} aus dem Verein und möchte dazugehören`); return;
  }
}
function streitAnzetteln(state, v, tag) {
  if (v.vs || v.n < 3 || tag - v.streitTag < STREIT_PAUSE || v.vors === 'Du') return;
  const V = npcByName(state, v.vors); if (!V) return;
  for (const c of mitgliederNpc(state, v)) {
    const besser = vorsWert(state, c, v.art) - vorsWert(state, V, v.art) >= 0.05;
    if (c === V || ehrgeiz(state, c) < 0.45 || (aff(c, V) >= 30 && !besser) || zufall01('zus-vs', v.id, c.name, tag) >= STREIT_P) continue;
    const id = emit(state, { type: 'verein-streit', actor: c.name, about: V.name, cause: v.ev2, reason: `ist ehrgeizig und ${besser ? `traut sich den Vorsitz mehr zu als ${V.name}` : `hält nicht viel von ${V.name} (Zuneigung ${Math.round(aff(c, V))})`} und will den Vorsitz im ${v.name} selbst übernehmen`, text: `${c.name} fordert ${V.name} im ${v.name} um den Vorsitz heraus` });
    v.vs = { ch: c.name, ev: id, tag }; v.streitTag = tag;
    stir(c, 'aerger', 8, { about: V.name, why: 'will den Vorsitz', t: state.t }); stir(V, 'aerger', 10, { about: c.name, why: `${c.name} will den Vorsitz im ${v.name}`, t: state.t });
    adjust(c.rel, V.name, { affection: -1 }, state.t); adjust(V.rel, c.name, { affection: -1.5 }, state.t); zusStat(state, 'vereinStreit');
    return;
  }
}
function gruendung(state, Z, tag) {
  if (Z.vereine.length >= MAX_VEREINE) return;
  for (const art of Object.keys(VEREIN_ARTEN)) {
    if (Z.vereine.some((v) => v.art === art) || (Z.vgPause[art] ?? -1) > state.t) continue;
    const an = sortiert(state).filter((n) => anhaenger(n, art) && vereinOf(state, n.name).length < 2);
    if (an.length < MIN_MITGLIEDER) continue;
    const gr = [...an].sort((a, b) => ehrgeiz(state, b) - ehrgeiz(state, a) || a.id - b.id).find((n) => zufall01('zus-vg', art, n.name, tag) < INI_P * (0.5 + ehrgeiz(state, n)));
    if (!gr) continue;
    const mit = an.filter((o) => o !== gr && aff(o, gr) > -10 && aff(gr, o) > -10 && zufall01('zus-vm', art, o.name, tag) < 0.85).slice(0, MAX_MITGLIEDER - 1);
    if (mit.length < MIN_MITGLIEDER - 1) { Z.vgPause[art] = state.t + 5 * DAY; continue; }
    const wie = gr.hobby === art ? 'macht es als Hobby' : 'mag es sehr';
    vereinGruenden(state, Z, art, gr.name, [gr.name, ...mit.map((o) => o.name)], gr.lastActionEvent ?? null, `${wie} (${activity(art)?.label ?? art}), weiß, dass auch ${namen(mit.map((o) => o.name))} dafür brennen, und ergreift die Initiative`);
    return;
  }
}

// Alle 30 Spielminuten: der Termin eines Vereins ist da
export function vereinTakt(state) {
  const Z = state.zus, h = Math.floor(hourOf(state.t)), tag = tagVon(state), zweite = state.t % 60 >= 30;
  for (const v of [...Z.vereine]) {
    if (v.treffTag === tag || v.tag !== wochentag(state) || v.h !== h || zweite) continue;
    v.treffTag = tag; treffen(state, Z, v, tag);
  }
}
function treffen(state, Z, v, tag) {
  const ns = mitgliederNpc(state, v), kommen = ns.filter((n) => da(n) && (n.needs?.energy ?? 100) >= 20 && zufall01('zus-vt', v.id, n.name, tag) < 0.5 + 0.45 * (v.zug[n.name] ?? 0) / 100);
  const dabeiDu = v.m.includes('Du') && spielerNah(state, v);
  if (kommen.length < 2) {
    for (const n of ns) v.zug[n.name] = clamp((v.zug[n.name] ?? 0) - 0.5, 0, 100);
    const V = npcByName(state, v.vors) ?? ns[0];
    v.ev2 = emit(state, { type: 'verein-ausgefallen', actor: V.name, cause: v.ev2, reason: `wollte den ${v.name} ${v.ort} zusammenrufen, aber nur ${kommen.length} hatte${kommen.length === 1 ? '' : 'n'} Zeit`, text: `Der ${v.name} trifft sich diesmal nicht` });
    zusStat(state, 'vereinAusgefallen'); return;
  }
  const L = kommen.find((n) => n.name === v.vors) ?? kommen[0], namenDa = kommen.map((n) => n.name);
  const id = emit(state, { type: 'verein-treffen', actor: L.name, cause: v.ev2, reason: `ruft den ${v.name} ${WOCHENTAG[v.tag]}s um ${v.h} Uhr ${v.ort} zusammen, wie jede Woche`, text: `Der ${v.name} trifft sich ${v.ort}: ${namen(namenDa)}${dabeiDu ? ' und Du' : ''}` });
  v.ev2 = id; v.n++; v.last = Math.round(state.t); zusStat(state, 'vereinTreffen'); zusStat(state, 'vereinAnwesend', kommen.length);
  for (const n of ns) {
    if (!kommen.includes(n)) { v.zug[n.name] = clamp((v.zug[n.name] ?? 0) - 1.5, 0, 100); continue; }
    v.zug[n.name] = clamp((v.zug[n.name] ?? 0) + 3, 0, 100);
    for (const o of kommen) if (o !== n) adjust(n.rel, o.name, { affection: 0.25, familiarity: 0.6 }, state.t); // Mitglieder mögen einander etwas mehr
    if (dabeiDu) adjust(n.rel, 'Du', { affection: 0.3, familiarity: 0.8 }, state.t);
    stir(n, 'freude', 4, { about: L.name, why: `war beim ${v.name}`, t: state.t });
    if (n.money >= 10) { flow(state, n, -1); v.kasse += 1; }
    addEpisode(n.mem, { t: state.t, who: namenDa.filter((x) => x !== n.name), kind: 'verein', feeling: 14, importance: 3, event: id, text: `Beim ${v.name} ${v.ort} waren ${namen(namenDa.filter((x) => x !== n.name)) || 'wenige'} dabei.` });
  }
  if (kommen.length >= 3 && v.vs) wahl(state, v, ns, kommen);
  if (v.kasse >= KASSE_KAUF && kommen.length >= 3) {
    v.kasse -= KASSE_KAUF;
    v.ev2 = emit(state, { type: 'verein-anschaffung', actor: L.name, cause: id, reason: `${L.name === v.vors ? 'führt den Vorsitz im' : 'leitet das Treffen im'} ${v.name}, und die Kasse reicht (${KASSE_KAUF} Taler)`, text: `Der ${v.name} kauft ${VEREIN_ARTEN[v.art].kauf}` });
    for (const n of kommen) stir(n, 'freude', 3, { about: L.name, why: `der ${v.name} hat ${VEREIN_ARTEN[v.art].kauf} gekauft`, t: state.t });
    zusStat(state, 'vereinAnschaffung');
  }
}
const spielerNah = (state, v) => { const r = PLACES[v.place]; const p = state.player; return !!p && p.x >= r.x - 60 && p.x <= r.x + r.w + 60 && p.y >= r.y - 60 && p.y <= r.y + r.h + 80; };
// Abstimmung über den Vorsitz beim nächsten Treffen mit mindestens drei Anwesenden
function wahl(state, v, ns, kommen) {
  const C = npcByName(state, v.vs.ch), V = npcByName(state, v.vors);
  if (!C || !V) { v.vs = null; return; }
  let fuerC = 0, fuerV = 0;
  for (const m of kommen) {
    if (m === C) { fuerC++; continue; } if (m === V) { fuerV++; continue; }
    if (aff(m, C) - aff(m, V) + 8 * (zufall01('zus-wahl', v.id, m.name, v.vs.tag) - 0.5) > 0) fuerC++; else fuerV++;
  }
  const w = fuerC > fuerV ? C : V, l = w === C ? V : C;
  const id = emit(state, { type: 'verein-vorsitz', actor: w.name, about: l.name, cause: v.vs.ev, reason: `hat bei der Wahl im ${v.name} ${Math.max(fuerC, fuerV)} von ${kommen.length} Stimmen bekommen (Streit um den Vorsitz)`, text: w === C ? `${w.name} löst ${l.name} als Vorsitz im ${v.name} ab` : `${w.name} bleibt Vorsitz im ${v.name}, ${l.name} unterliegt` });
  v.ev2 = id; v.vors = w.name; v.vs = null; v.streitTag = tagVon(state);
  stir(w, 'stolz', 20, { about: l.name, why: `hat die Wahl im ${v.name} gewonnen`, t: state.t }); stir(l, 'aerger', 12, { about: w.name, why: `hat die Wahl im ${v.name} verloren`, t: state.t });
  adjust(l.rel, w.name, { affection: w === C ? -2 : -1 }, state.t); zusStat(state, 'vereinWahl');
  addEpisode(l.mem, { t: state.t, who: [w.name], kind: 'verein', feeling: -20, importance: 5, event: id, text: `Im ${v.name} habe ich die Wahl um den Vorsitz verloren.` });
  if (l.name !== v.vors && zufall01('zus-vaus', v.id, l.name) < 0.25) austreten(state, v, l, `hat die Wahl um den Vorsitz im ${v.name} verloren und bleibt dem Verein lieber fern`);
}

export const describeVerein = (state, n) => vereinOf(state, n.name).map((v) => `Verein: ${v.name} (${WOCHENTAG[v.tag]}s ${v.h} Uhr ${v.ort}, Vorsitz ${v.vors}, Zugehörigkeit ${Math.round(v.zug[n.name] ?? 0)})`);
