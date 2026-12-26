// Menschlicher, Teil 3: Zeit ohne dich, Vermissen und Nachtragen, Prägung durch Kindheit, Trauer und Krisen, Rollen je nach Gegenüber.
// Hier laufen die Teile zusammen (sim.js, actions.js, player.js, talk-extra.js, npcs.js und save.js rufen nur diese Einstiegspunkte auf).
// state.settings.menschlich3: 'an' (Standard) oder 'aus'. Bei 'aus' kehrt jeder Haken sofort zurück: keine Ereignisse, keine Zufallszahlen, keine Zähler.
// Zufall nur über einen eigenen dritten Strom (state.m3.rng), der Haupt-Zufallsstrom bleibt unberührt.
import { hourOf, dist } from './world.js';
import { erwachsen } from './leben.js';
import { an, mx3, DU, hash, waehle } from './m3-basis.js';
import { ableiten, praegungDaily, staerkeOf, describePraegung, initKindheit } from './m3-praegung.js';
import { grollScan, grollDaily, grollGegen, grollListe, entschuldigt } from './m3-groll.js';
import { geseheneStunde, m3Vergiss, kuehlDaily, vermissenDaily, wiedersehenText, kontaktMitDir, describeZeit } from './m3-zeit.js';
import { krisenScan, krisenDaily, krisenStunde, krisenFaktor, beistehenDu, describeKrise } from './m3-krise.js';
import { describeRolle } from './m3-rolle.js';
import { m3Teile } from './sprache/bau-m3.js';
import { kreisDaily, kreisNutzen, describeKreis } from './m3-kreis.js';
import { werkDaily, festVortrag, describeWerk } from './m3-werk.js';
import { neuesProbiert, neugierNutzen, describeNeugier, duFrage, duAntwort } from './m3-neugier.js';
import { wandelDaily, moment, describeWandel } from './m3-wandel.js';

export { an as m3An } from './m3-basis.js';
export { M3_KINDS, m3Scores, m3Choice, m3Alt, m3Summary, afterM3 } from './m3-talk.js';
export { describeRolle } from './m3-rolle.js';

function initVillager(state, n) {
  if (n.m3) return;
  const maxEp = Math.max(0, ...n.mem.episodes.map((e) => e.id));
  n.m3 = { gesehen: Object.fromEntries(state.npcs.filter((o) => o !== n).map((o) => [o.name, state.t])), vermisst: {}, groll: {}, ep: maxEp, duKontakt: null, kuehl: 0, krise: null };
  if (erwachsen(n)) n.m3.praegung = ableiten(n); else initKindheit(n);
}
// Teil 3b: Kreis (keiner), Anschluss (kein Außenseiter), erste Momentaufnahme; Werke und Fragen entstehen erst bei Bedarf (ohne Zufallszahlen)
function initVillagerB(state, n) { const m = n.m3; m.kr ??= null; m.au ??= 0; m.moment ??= [moment(state, n, true)]; }
// Ganz am Ende von createState und beim Laden alter Stände (ohne Zufallszahlen; die Prägung stammt aus Wesen und Lebenslauf)
export function initMenschlich3(state) {
  state.settings ??= {}; state.settings.menschlich3 ??= 'an';
  if (state.settings.menschlich3 !== 'an') return;
  state.m3 ??= { cursor: state.events.at(-1)?.id ?? 0, stats: {}, stunde: null };
  state.m3.kreise ??= [];
  for (const n of state.npcs) { initVillager(state, n); initVillagerB(state, n); }
}

// Einmal pro Nacht (nach Leben, Gesundheit und Beruf, damit Tod, Trennung und Kündigung noch in derselben Nacht gesehen werden)
export function menschlich3Daily(state) {
  if (!an(state)) return;
  mx3(state, () => {
    for (const n of state.npcs) { initVillager(state, n); initVillagerB(state, n); }
    krisenScan(state);
    for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) { praegungDaily(state, n); grollScan(state, n); grollDaily(state, n); kuehlDaily(state, n); vermissenDaily(state, n); krisenDaily(state, n); m3Vergiss(state, n); }
    kreisDaily(state); werkDaily(state); // Teil 3b: Freundeskreise und Außenseiter, Werke und Briefe
    for (const n of [...state.npcs].sort((a, b) => a.id - b.id)) { neuesProbiert(state, n); wandelDaily(state, n); }
  });
}
// Jede Spielminute; stündlich: wer wen gesehen hat, wer beisteht
export function menschlich3Step(state) {
  if (!an(state)) return;
  const hr = Math.floor(state.t / 60);
  if (state.m3.stunde === hr) return;
  state.m3.stunde = hr;
  mx3(state, () => { geseheneStunde(state); krisenStunde(state, hourOf(state.t)); festVortrag(state); });
}

// Nutzenwerte (actions.js): Krise dämpft Geselligkeit, Arbeit und Freizeit (nie Essen und Schlafen), Prägung färbt leicht, wer dich vermisst, sucht dich
export function m3Nutzen(state, n, s) {
  if (!an(state) || !n.m3) return;
  const k = krisenFaktor(n);
  if (k) { if (s.social > 0) s.social *= k.social; if (s.work > 0) s.work *= k.work; const halter = (state.tiere ?? []).some((t) => t.halter === n.name); for (const a of ['relax', 'hobby']) if (s[a] > 0 && !(a === 'relax' && halter)) s[a] *= k.frei; } // das Tier will raus: kein Dämpfen der Spaziergänge
  const ge = staerkeOf(n, 'zuwendung'), sp = staerkeOf(n, 'armut'), lo = staerkeOf(n, 'lob');
  if (ge && s.social > 0) s.social += 0.04 * ge;
  if (sp && s.work > 0 && n.money < 80) s.work += 0.04 * sp;
  if (lo && s.work > 0) s.work += 0.02 * lo;
  const h = hourOf(state.t), pd = dist(n, state.player);
  kreisNutzen(state, n, s); neugierNutzen(state, n, s); // Freundeskreis, Außenseiter, Neugier
  if (n.m3.vermisst[DU] && h >= 8 && h < 21 && pd < 260 && pd > 28 && !n.gesund?.krank) s.greet = Math.max(s.greet ?? 0, 0.45);
}

// ---------- Du sprichst mit einem Bewohner (player.js) ----------
// Gibt { text, w } zurück, wenn die Antwort anders ausfällt (Wiedersehen nach langer Zeit, Krise, Entschuldigung bei Groll), sonst null
export function m3Antwort(state, n, intent) {
  if (!an(state) || !n.m3) return null;
  const key = `${n.name}|${state.t}|${intent}`, g = grollGegen(n, DU), k = n.m3.krise;
  if (intent === 'entschuldigung' && g) {
    const res = mx3(state, () => entschuldigt(state, n, DU, 'entschuldigung'));
    const text = { verziehen: waehle(['Na gut, ich trage es dir nicht mehr nach.', 'Schwamm drüber, ich verzeihe dir.'], key), milder: waehle(['Das hilft ein wenig, aber ich brauche noch Zeit.', 'Danke, ganz vergessen ist es noch nicht.'], key), abgelehnt: waehle(['Dafür brauche ich noch Zeit.', 'So einfach geht das nicht.'], key) }[res];
    return text ? { text, w: null } : null;
  }
  const w = wiedersehenText(state, n, intent);
  let text = w?.text ?? null;
  if (k && k.phase !== 'rueckkehr' && ['frage', 'plaudern'].includes(intent)) {
    const t = m3Teile({ art: 'krise', k: k.art, phase: k.phase, who: k.who }).map((v) => v[hash(key) % v.length]).join(' ');
    text = text && text.length + t.length < 215 ? `${text} ${t}` : t;
  }
  return text ? { text, w } : null;
}
// Eine Frage an dich (Neugier), eine Erinnerung daran oder das Aufgreifen deiner früheren Antwort: ein Satz für die Antwort oder null
export function m3Frage(state, n, intent, raum) {
  if (!an(state) || !n.m3) return null;
  return mx3(state, () => duFrage(state, n, intent, raum));
}
// Nach dem Gespräch mit dir (das Ereignis steht fest); text: was du frei geantwortet hast
export function m3Danach(state, n, intent, event, ant, text = null) {
  if (!an(state) || !n.m3) return;
  duAntwort(state, n, text);
  kontaktMitDir(state, n, intent, event, ant?.w ?? null);
  beistehenDu(state, n, intent, event);
  if (intent === 'spott') { const o = (n.m3.offen ??= []); if (o.length < 8) o.push({ von: DU, kind: 'spott', gefuehl: -35, text: 'Du hast dich über mich lustig gemacht.', cause: event }); } // der Groll entsteht in der Nacht (ein Ereignis je Wort von dir)
}

// ---------- Inspektor ----------
export function describeM3(state, n) {
  if (!an(state) || !n.m3) return ['Menschlicher, Teil 3 ist aus.'];
  const out = [...describePraegung(n)];
  const gl = grollListe(n).slice(0, 2).map(([name, g]) => `Groll gegen ${name === DU ? 'dich' : name}: ${g.grund}${g.hart ? ', verhärtet' : ''} (${Math.round(g.wert)}${g.angesprochen != null ? ', angesprochen' : ''})`);
  out.push(...(gl.length ? gl : ['Kein Groll.']), ...describeZeit(state, n), ...describeKrise(state, n), ...describeRolle(state, n), ...describeKreis(state, n), ...describeWerk(state, n), ...describeNeugier(state, n), ...describeWandel(state, n));
  return out;
}
