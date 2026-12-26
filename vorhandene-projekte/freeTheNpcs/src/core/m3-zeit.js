// Menschlicher, Teil 3, Zeit ohne dich und Vermissen: Bewohner merken, wie lange sie dich (oder einander) nicht gesehen haben.
// Wer dich nach langer Zeit anspricht, begrüßt anders, erzählt aus echten Erinnerungen, was inzwischen war, und wird etwas kühler.
// Nahestehende, die lange fehlen, werden vermisst; dann wird ein Treffen vorgenommen (Bewohner) oder gezielt der Gruß gesucht (du).
// Zufall nur über mx3 (Vorsatz, jemanden aufzusuchen).
import { emit } from './events.js';
import { rnd } from './rng.js';
import { addEpisode } from './memory.js';
import { adjust, peekRelation } from './relations.js';
import { makePlan } from './plans.js';
import { planAllowed, isKind, kinship } from './leben.js';
import { partnerOf } from './paar.js';
import { dist } from './world.js';
import { stir } from './inner.js';
import { DU, clamp, stat, sub, tageSeit, waehle, lebt } from './m3-basis.js';
import { staerkeOf } from './m3-praegung.js';

export const KURZ = 2, LANG = 7, SEHR_LANG = 20; // Tage ohne Gespräch mit dir
const acc = (x) => (x === DU ? 'dich' : x);

export const stufeVon = (tage) => (tage >= SEHR_LANG ? 'sehr-lang' : tage >= LANG ? 'lang' : tage >= KURZ ? 'kurz' : null);
// Wie lange war n nicht mit dir im Gespräch? { tage, stufe } oder null (nie getroffen oder noch nicht lange)
export function abwesenheit(state, n) {
  const k = n.m3?.duKontakt; if (k == null) return null;
  const tage = Math.floor(tageSeit(state, k)), stufe = stufeVon(tage);
  return stufe ? { tage, stufe } : null;
}

// ---------- gesehen: stündlich, wer sich in der Nähe war ----------
export const WIEDER_AB = 3; // Tage ohne Sehen, ab denen ein Wiedersehen etwas zu erzählen gibt
export function sieht(state, n, name) {
  const m = n.m3, v = m.vermisst?.[name], alt = m.gesehen[name], luecke = alt == null ? 0 : Math.floor(tageSeit(state, alt));
  if (name !== DU && luecke >= WIEDER_AB) (m.wieder ??= {})[name] = { t: state.t, ab: alt, tage: luecke, vermisst: !!v, erzaehlt: false };
  m.gesehen[name] = state.t;
  if (v) wiederGesehen(state, n, name, v);
}
export function geseheneStunde(state) {
  const da = state.npcs.filter((n) => n.m3 && n.arrived && n.action !== 'sleep');
  for (let i = 0; i < da.length; i++) {
    for (let j = i + 1; j < da.length; j++) if (dist(da[i], da[j]) < 110) { sieht(state, da[i], da[j].name); sieht(state, da[j], da[i].name); }
    if (dist(da[i], state.player) < 110) sieht(state, da[i], DU);
  }
}

// ---------- Nähe kühlt bei langer Abwesenheit leicht ab ----------
const KUEHL_MAX = 8;
export function kuehlDaily(state, n) {
  const m = n.m3, a = abwesenheit(state, n);
  if (!a || a.tage < LANG || (m.kuehl ?? 0) >= KUEHL_MAX) return;
  const r = peekRelation(n.rel, DU); if (r.affection <= 5) return;
  const d = Math.min(0.15, KUEHL_MAX - (m.kuehl ?? 0)); adjust(n.rel, DU, { affection: -d }, state.t); m.kuehl = (m.kuehl ?? 0) + d;
  // adjust() setzt lastContact; die Abwesenheit zählt hier aber allein aus duKontakt
  if (!m.kuehlGemeldet) { m.kuehlGemeldet = true; stat(state, 'abgekuehlt'); }
}

// ---------- Was inzwischen bei n passiert ist: aus echten Erinnerungen ----------
const PRON = / (er|sie|ihn|ihr|Er|Sie) /;
export function nachrichten(state, n, seit, ohneNamen = []) {
  let best = null, bw = 0;
  for (const e of n.mem.episodes) {
    if (e.t <= seit || e.source !== 'selbst' || ['gespraech', 'gruss', 'tagesnotiz', 'wiedersehen', 'vermissen', 'traum', 'koerper', 'ding'].includes(e.kind)) continue;
    if ((e.importance ?? 0) < 4 || e.text.length > 110 || PRON.test(` ${e.text} `) || !/^Ich /.test(e.text) || ohneNamen.some((x) => e.text.includes(x))) continue;
    const w = e.importance * 10 + Math.abs(e.feeling ?? 0) + (e.strength ?? 0) / 20;
    if (w > bw) { bw = w; best = e; }
  }
  return best ? { text: best.text, id: best.id, t: best.t } : null;
}

// Ein Wiedersehen mit dir: Text der Antwort, wenn n dich nach langer Zeit wieder spricht (sonst null). Verändert nichts außer dem Merker.
export function wiedersehenText(state, n, intent) {
  if (!['gruss', 'plaudern', 'frage', 'kompliment'].includes(intent)) return null;
  const a = abwesenheit(state, n); if (!a) return null;
  const m = n.m3, news = a.stufe === 'kurz' ? null : nachrichten(state, n, m.duKontakt), key = `${n.name}|${state.t}`;
  const kalt = peekRelation(n.rel, DU).affection < 0, fehlte = !!m.vermisst?.[DU];
  const kopf = { kurz: ['Da bist du ja wieder.', 'Na, du bist ja auch wieder da.', `Schön, dich zu sehen, du warst ${a.tage} Tage weg.`], lang: [`Dich habe ich ja ${a.tage} Tage nicht gesehen.`, 'Lange nicht gesehen!', 'Dass du dich auch mal wieder blicken lässt!'], 'sehr-lang': [`Dich habe ich seit ${a.tage} Tagen nicht gesehen, das ist ewig her.`, 'Du bist ja lange weg gewesen!', `Nach ${a.tage} Tagen tauchst du wieder auf, das hätte ich nicht gedacht.`] }[a.stufe];
  const k = waehle(kopf, key + a.stufe);
  const zu = kalt ? waehle(['Mal sehen, was du jetzt willst.', 'Ich bin nicht sicher, ob ich mich freuen soll.'], key + 'k') : fehlte ? waehle(['Du hast mir gefehlt.', 'Ich habe dich vermisst.'], key + 'f') : a.stufe === 'sehr-lang' ? waehle(['Wir müssen uns erst wieder aneinander gewöhnen.', 'Du musst mir alles erzählen.'], key + 'z') : '';
  const nach = news ? `${waehle(['Bei mir war inzwischen einiges los.', 'Bei mir ist in der Zwischenzeit etwas passiert.'], key + 'n')} ${news.text}` : a.stufe !== 'kurz' ? 'Bei mir war nicht viel los.' : '';
  return { text: [k, zu, nach].filter(Boolean).join(' '), stufe: a.stufe, tage: a.tage, news, fehlte };
}

// Nach dem Gespräch mit dir (das Ereignis steht fest): merken, Wiedersehensfreude, Erinnerung
export function kontaktMitDir(state, n, intent, event, w) {
  const m = n.m3;
  if (w) {
    const froh = peekRelation(n.rel, DU).affection >= 15;
    addEpisode(n.mem, { t: state.t, who: [DU], kind: 'wiedersehen', feeling: froh ? 20 : -5, importance: w.stufe === 'kurz' ? 3 : 5, event, text: `Ich habe dich nach ${w.tage} Tagen wiedergesehen.${w.news ? ' Ich habe dir erzählt, was bei mir war.' : ''}` });
    if (froh && w.stufe !== 'kurz') adjust(n.rel, DU, { affection: w.fehlte ? 3 : 1.5 }, state.t);
    stat(state, 'wiedersehen'); sub(state, 'wiedersehenStufe', w.stufe); if (w.news) stat(state, 'wiedersehenNews');
  }
  m.duKontakt = state.t; m.kuehl = 0; m.kuehlGemeldet = false; m.gesehen[DU] = state.t;
  if (m.vermisst?.[DU]) wiederGesehen(state, n, DU, m.vermisst[DU]);
}

// ---------- Vermissen ----------
export const nahe = (state, n, o) => {
  const r = peekRelation(n.rel, o.name);
  return Math.max(partnerOf(state, n) === o ? 90 : 0, kinship(state, n, o) >= 0.5 ? 70 : 0, r.affection >= 40 && r.familiarity >= 40 ? r.affection : 0);
};
const schwelle = (n) => clamp(7 - 2.5 * (n.w?.social ?? 1), 2.5, 7) * (staerkeOf(n, 'verlust') ? 0.75 : 1);

function vermissenStart(state, n, name, a, nah) {
  const id = emit(state, { type: 'vermissen', actor: n.name, about: name, reason: `hat ${acc(name)} seit ${a} Tagen nicht gesehen und vermisst ${acc(name)} (Nähe ${Math.round(nah)})`, text: `${n.name} vermisst ${name}` });
  n.m3.vermisst[name] = { seit: state.t, event: id, nah: Math.round(nah), tage: a, gesucht: false };
  stir(n, 'einsamkeit', 14, { about: name, why: `vermisst ${acc(name)}`, t: state.t });
  addEpisode(n.mem, { t: state.t, who: [name], kind: 'vermissen', feeling: -12, importance: 4, event: id, text: `Ich habe ${acc(name)} seit ${a} Tagen nicht gesehen und vermisse ${acc(name)}.` });
  stat(state, 'vermisst'); sub(state, 'vermissenNah', nah >= 90 ? 'partner' : nah >= 70 ? 'familie' : 'freund');
}
function suche(state, n, o, v) {
  if (v.gesucht || n.plan || n.invites?.length || n.gesund?.krank || isKind(n) || !planAllowed(state, n, o, 'treffen') || rnd(state, 0, 1) > 0.6) return;
  const reason = `vermisst ${o.name} und will ${o.name} sehen`;
  n.plan = makePlan(state, n, { kind: 'treffen', target: o.name, reason }); v.gesucht = true;
  const vid = emit(state, { type: 'vorhaben', actor: n.name, about: o.name, cause: v.event, reason, text: `${n.name} nimmt sich vor, ${o.name} einzuladen` });
  n.plan.events.push({ type: 'vorhaben', id: vid }); stat(state, 'gesucht');
}
export function vermissenDaily(state, n) {
  const m = n.m3; if (isKind(n)) return;
  const T = schwelle(n), cand = state.npcs.filter((o) => o !== n && !isKind(o) && o.m3).map((o) => [o.name, nahe(state, n, o), o]);
  if (m.duKontakt != null) cand.push([DU, peekRelation(n.rel, DU).affection >= 35 && peekRelation(n.rel, DU).familiarity >= 25 ? peekRelation(n.rel, DU).affection : 0, null]);
  for (const [name, nah, o] of cand) {
    m.gesehen[name] ??= state.t;
    const a = Math.floor(tageSeit(state, m.gesehen[name])), v = m.vermisst[name];
    if (v) { v.tage = a; if (o) suche(state, n, o, v); continue; }
    if (nah >= 40 && a >= T && Object.keys(m.vermisst).length < 2) { vermissenStart(state, n, name, a, nah); if (o) suche(state, n, o, m.vermisst[name]); }
  }
  for (const name of Object.keys(m.vermisst)) if (!lebt(state, name)) delete m.vermisst[name];
}
function wiederGesehen(state, n, name, v) {
  delete n.m3.vermisst[name];
  const id = emit(state, { type: 'wiedersehen', actor: n.name, about: name, cause: v.event, reason: `trifft ${acc(name)} nach ${v.tage} Tagen wieder und hat ${acc(name)} vermisst`, text: `${n.name} sieht ${name} wieder` });
  stir(n, 'freude', 14, { about: name, why: `hat ${acc(name)} wiedergesehen`, t: state.t }); n.needs.social = Math.min(100, n.needs.social + 8);
  if (name !== DU) adjust(n.rel, name, { affection: 1.5, familiarity: 1 }, state.t);
  addEpisode(n.mem, { t: state.t, who: [name], kind: 'wiedersehen', feeling: 30, importance: 5, event: id, text: `Ich habe ${acc(name)} nach ${v.tage} Tagen wiedergesehen, das tat gut.` });
  stat(state, 'wiedergesehen');
}

// Nachts: Einträge zu Namen, die weder im Dorf leben noch du sind, fallen weg (die Tabellen wüchsen sonst mit jedem je dagewesenen Bewohner)
export function m3Vergiss(state, n) {
  const m = n.m3; if (!m) return;
  for (const f of ['gesehen', 'vorbei', 'wieder', 'beistandAt', 'krisenAt']) if (m[f]) for (const k of Object.keys(m[f])) if (!lebt(state, k)) delete m[f][k];
}

export function describeZeit(state, n) {
  const m = n.m3, out = [], a = abwesenheit(state, n);
  if (a) out.push(`Hat dich seit ${a.tage} Tagen nicht gesprochen (${a.stufe}).`);
  for (const [name, v] of Object.entries(m.vermisst ?? {})) out.push(`Vermisst ${name === DU ? 'dich' : name} (${v.tage} Tage nicht gesehen)${v.gesucht ? ', will sich treffen' : ''}`);
  return out;
}
