// Das Nachrichtenprotokoll der Brücke zwischen Kern und Ansichten (Minecraft; Godot ist gestrichen): reine Funktionen ohne Netz.
// Die Brücke benutzt den Kern nur über seine öffentlichen Funktionen (sim.js, save.js) und liest sonst nur.
import { createState, advance, playerSay, movePlayer, nearestNpc, PLAYER_INTENTS, PLAYER_INTENT_LABELS, ACTIONS, NEED_LABELS, PLAYER, opinionOf } from '../core/sim.js';
import { serialize, deserialize, SAVE_VERSION } from '../core/save.js';
import { PLACES, HOMES, W, H, fmtTime, hourOf, dayNo, dist } from '../core/world.js';
import { wetterWort } from '../core/menschlich2.js';
import { weltNachricht, dingeAenderung, bauAuftraege } from './welt-nachrichten.js';
import { lebenNachricht, todNachrichten } from './leben-nachrichten.js';
import { mitspielerNachricht, gaesteTakt } from './mitspieler-nachrichten.js';
import { zusammenNachricht } from './zus-nachrichten.js';
import { zusAn } from '../core/zus-basis.js';
import { feinAn } from '../core/fein-basis.js';
import { v2An } from '../core/v2-basis.js';
import { v3An } from '../core/v3-basis.js';
import { erwAn } from '../core/erw-basis.js';
import { erwachenNachricht } from './erw-nachrichten.js';
import { tiefeNachricht } from './tief-nachrichten.js';
import { tiefAn } from '../core/tief-basis.js';
import { weltAn as selbstWeltAn } from '../core/welt-grund.js';
import { selbstNachricht } from './selbst-nachrichten.js';
import { werkzeugNachricht } from './v3-nachrichten.js';
import { gaesteKompakt, beziehungZuGast, MAX_GAESTE } from '../core/mitspieler.js';
import { stimmenNachricht, koerperKurz, postKurz } from './stimmen-nachrichten.js';
import { hilfenNachricht } from './hilfen-nachrichten.js';
import { v1An, wirkungAn } from '../core/v1-basis.js';
import { wirkungVorher, wirkungSatz, merkzeichen } from '../core/v1-hilfen.js';
import { stimmenAn } from '../core/stimmen-basis.js';
import { lebenslaufAn, todAn } from '../core/leben-basis.js';
import { dingeAn, koerperAn } from '../core/welt-basis.js';
import { initDinge, dingeKompakt } from '../core/dinge-basis.js';
import { jahrAn, zeitInfo } from '../core/jahr-basis.js';
import { wissenAn } from '../core/wissen-basis.js';
import { wetterBild } from '../core/jahr-zeit.js';
import { FELDER as KOERPER_FELDER } from '../core/koerper-basis.js';
import { entdeckenAn, entdeckenDaten, meldeWelt, spielerZeigt, weltName, spielerMachtVor, naechsterVersuch, versuche, koennenDaten } from '../core/entdecken/index.js';

export const PROTOKOLL_VERSION = 4; // 2: Dinge (ding, dinge), Sehen und Hören (sicht, blick), Körpergefühl (koerper), einstellung dinge/koerper; 3: Jahreslauf (stand: jahreszeit, tagImJahr, jahr; dinge: bauwerk, fortschritt, erbauer, baujahr; einstellung jahr); 4: Lebenslauf (hallo: lebenslauf, tod; Nachrichten tod, regie, lebenslinie; einstellung lebenslauf, tod); ebenfalls 4: Feinheiten 13b (hallo: feinheiten, maxMitspieler, mitspieler nur mit weiteren Spielern; stand: mitspieler nur mit weiteren Spielern; bewohner: beziehungZuMitspielern nur mit weiteren Spielern; Nachricht mitspieler mit art beitritt, geht, bewege, sagen, liste; einstellung feinheiten); ebenfalls 4: Vertiefungen 14c (hallo: vertiefung2; einstellung vertiefung2; sonst nichts Neues auf der Leitung); ebenfalls 4: Wissen und Werke (hallo: wissen; bewohner: unterwegs {ziel, zweck, bis} nur solange jemand im Nachbardorf ist, dann steht x bei -60 außerhalb der Karte; einstellung wissen); ebenfalls 4: Etappe 13a (hallo: stimmen; stand: je Bewohner haltung, geste, zugewandt, abgewandt, abstand, blickGrad, dazu post {ungelesen, gesamt}; Nachrichten post, zettel, lauschen; einstellung stimmen); ebenfalls 4: Vertiefungen 14b (hallo: vertiefung1; Nachricht hilfen mit art vorschlaege, protokoll, merkzeichen, rueckmeldung, taetigkeit; gespraech: zusätzlich wirkung und merkzeichen, nur wenn vorhanden; einstellung vertiefung1, wirkungsanzeige); ebenfalls 4: Zusammenleben 14a (hallo: zusammen; Nachricht zusammen mit art liste, beitreten, austreten, gruenden, aushaengen; einstellung zusammen); ebenfalls 4: Vertiefungen 14d (hallo: vertiefung3; Nachricht werkzeug mit art aufgaben, tagebuch, karte, verlauf, suche, geruecht, lesezeichen, orte, museum, dorfwoerter, stimme, speicher, zweig, zweig-laufen, vergleich, zweig-weg; einstellung vertiefung3; neue Ereignisarten wie unglueck, raetsel, trend-neu, museum-gegruendet, ausflug, nachtrunde, ort-geschichte, missverstaendnis-kraenkung; sonst nichts Neues auf der Leitung); ebenfalls 4: Erwachen 15 (hallo: erwachen; Nachricht erwachen mit art messlatte, spur, stufen, weltfragen als reine Abfragen; einstellung erwachen; neue Ereignisarten routine-bruch, erw-wundert, erw-erlebnis, erw-anstoss, erw-selbstfrage, erw-wunsch, erw-ermutigt, erw-wagt, erw-stufe, erw-weltfrage, erw-weltfrage-gehoert; sonst nichts Neues auf der Leitung); ebenfalls 4: Selbst lebende Welt 16 (hallo: welt; Nachricht selbstwelt mit art modus, kette, kamera, halt, erzaehler, langzeit, chronik, jahre, namen, zustand; einstellung welt; neue Ereignisarten jahr-benannt, jahr-uneinig, ort-benannt, trost-scheitern, spott-scheitern, neuer-anlauf, rueckzug-scheitern, neid-geschenk, neid-vorwurf; sonst nichts Neues auf der Leitung); ebenfalls 4: Tiefe des Erlebens 16 (hallo: tiefe; Nachricht tiefe mit art rhythmus, haltungen, tabus, einsamkeit, kunst, woerterbuch, koerper, abschied und optional wer; einstellung tiefe; neue Ereignisarten tief-nachteulen, tief-anpassung, tief-haltung, tief-gespraech, tief-schule, tief-tabu, tief-tabubruch, tief-tabu-gebrochen, tief-einsam, tief-einladung, tief-einsam-ende, tief-fragt-nach, tief-deutung, tief-wortwandel, tief-wendung; sonst nichts Neues auf der Leitung); ebenfalls 4: stand.bewohner[].auftrag {id, art 'bauen', ziel, ort {x, y}, plan [{dx, dy, dz, block}] höchstens 64, bis, grund} nur bei Bewohnern, die laut Kern gerade an der Baustelle arbeiten, höchstens 4 im Dorf (Konzept 3.1; nur zusätzliches Feld, Protokoll bleibt 4)
export const TEMPI = [0, 1, 4, 12, 60];
export const MINUTEN_PRO_SEKUNDE = 8; // Spielminuten pro echter Sekunde bei Tempo 1 (wie die flache Ansicht)
export const REICHWEITE = 55; // so nah muss man sein, um jemanden anzusprechen (wie im Kern)
const MAX_TEXT = 200;
const HALTE_SEKUNDEN = 0.4; // eine Richtung gilt so lange, bis eine neue kommt oder diese Zeit ohne Meldung vergeht

const rund = (v, s = 10) => Math.round(v * s) / s;
const fehler = (grund) => ({ typ: 'fehler', grund });
const zahl = (v) => typeof v === 'number' && Number.isFinite(v);

// Neue Welt wie in der flachen Ansicht ("lebhaft" ist dort der Standard).
export function neueWelt(seed = 1, { lebhaft = true } = {}) {
  const state = createState(seed);
  if (lebhaft) (state.settings ??= {}).dorfleben ??= 'lebhaft';
  return state;
}

// Alles, was die Brücke zusätzlich zum Kernzustand merkt (steht nicht im Spielstand).
export function erzeugeWelt({ seed = 1, state = null, io = null } = {}) {
  const w = { state: state ?? neueWelt(seed), seed, io, tempo: 1, ctl: null, uhr: 0, ereignisBis: 0 };
  w.ereignisBis = letzteEreignisId(w.state);
  return w;
}
const letzteEreignisId = (state) => state.events.at(-1)?.id ?? 0;

// Ein Takt von dt echten Sekunden: Spieler laufen lassen, dann die Welt voranbringen.
export function takt(welt, dt) {
  welt.uhr += dt;
  const { state } = welt, c = welt.ctl;
  let vx = 0, vy = 0;
  if (c) {
    if (c.bis != null && welt.uhr > c.bis) welt.ctl = null;
    else if (c.ziel) {
      const dx = c.ziel.x - state.player.x, dy = c.ziel.y - state.player.y;
      if (Math.hypot(dx, dy) < 180 * dt) welt.ctl = null; else { vx = dx; vy = dy; }
    } else { vx = c.dx; vy = c.dy; }
  }
  movePlayer(state, vx, vy, dt);
  if (state.spieler?.length) gaesteTakt(welt, dt); // weitere Spieler (nur wenn welche da sind)
  if (welt.tempo > 0) advance(state, dt * MINUTEN_PRO_SEKUNDE * welt.tempo);
}

// ---------- Server → Client ----------
export function hallo(state) {
  initDinge(state);
  const orte = Object.entries(PLACES).map(([id, p]) => ({ id, name: p.label, x: p.x, y: p.y, w: p.w, h: p.h, mitteX: p.x + p.w / 2, mitteY: p.y + p.h / 2, col: p.col, flaeche: Boolean(p.area), tuer: p.door ?? null }));
  const haeuser = HOMES.map((h, i) => ({ id: i, name: `Haus ${i + 1}`, x: h.x, y: h.y, w: h.w, h: h.h, mitteX: h.x + h.w / 2, mitteY: h.y + h.h / 2, tuer: h.door }));
  return {
    typ: 'hallo', protokoll: PROTOKOLL_VERSION, spielstandVersion: SAVE_VERSION,
    karte: { breite: W, hoehe: H }, orte, haeuser,
    absichten: PLAYER_INTENTS.map((id) => ({ id, label: PLAYER_INTENT_LABELS[id] })),
    tempi: TEMPI, minutenProSekunde: MINUTEN_PRO_SEKUNDE, reichweite: REICHWEITE,
    spieler: { x: rund(state.player.x), y: rund(state.player.y) },
    schalter: { dinge: dingeAn(state) ? 'an' : 'aus', koerper: koerperAn(state) ? 'an' : 'aus' }, jahreslauf: jahrAn(state) ? 'an' : 'aus', wissen: wissenAn(state) ? 'an' : 'aus', lebenslauf: lebenslaufAn(state) ? 'an' : 'aus', tod: lebenslaufAn(state) && todAn(state) ? 'an' : 'aus',
    stimmen: stimmenAn(state) ? 'an' : 'aus', feinheiten: feinAn(state) ? 'an' : 'aus', zusammen: zusAn(state) ? 'an' : 'aus', vertiefung1: v1An(state) ? 'an' : 'aus', vertiefung2: v2An(state) ? 'an' : 'aus', vertiefung3: v3An(state) ? 'an' : 'aus', erwachen: erwAn(state) ? 'an' : 'aus', welt: selbstWeltAn(state) ? 'an' : 'aus', tiefe: tiefAn(state) ? 'an' : 'aus', maxMitspieler: MAX_GAESTE, ...(state.spieler?.length ? { mitspieler: gaesteKompakt(state) } : {}),
    ...(dingeAn(state) ? { dinge: dingeKompakt(state) } : {}),
  };
}

// Jahreszeit für Minecraft (Wetter und Tageszeit setzen): name, Nummer 0..3, Tag im Jahr (ab 1), Spieljahr, Tageslicht von/bis (Stunden), Wetterbild (Schnee, Hitze oder das Wetter)
function jahrKurz(state) {
  const Z = zeitInfo(state);
  return { jahreszeit: Z.name, jahreszeitNr: Z.z, tagImJahr: Z.im + 1, jahr: Z.jahr, wetterBild: wetterBild(state, wetterWort(state)) };
}
const staerkstesGefuehl = (n) => {
  let best = null;
  for (const [name, v] of Object.entries(n.feelings ?? {})) if (zahl(v) && v >= 10 && (!best || v > best.staerke)) best = { name, staerke: Math.round(v) };
  return best;
};

function bewohnerKurz(state, n, auftraege = null) {
  const home = HOMES[n.home]?.door;
  const aktion = ACTIONS[n.action]?.label ?? n.action;
  return {
    id: n.id, name: n.name, x: rund(n.x), y: rund(n.y),
    ziel: n.target && zahl(n.target.x) ? { x: rund(n.target.x), y: rund(n.target.y) } : null,
    action: n.action, aktion, bubble: n.bubble?.txt ?? null, thought: n.thought ?? null,
    gefuehl: staerkstesGefuehl(n), col: n.col,
    schlaeft: n.action === 'sleep' && Boolean(n.arrived), zuHause: home ? dist(n, home) < 30 : null,
    ...(n.reise ? { unterwegs: { ziel: n.reise.ziel, zweck: n.reise.zweck, bis: rund(n.reise.bis) } } : {}), ...(n.blick != null ? { blick: n.blick } : {}), ...(dingeAn(state) ? { nutzt: n.nutzt?.da ? n.nutzt.id : null } : {}), ...(auftraege?.has(n.id) ? { auftrag: auftraege.get(n.id) } : {}),
    ...(stimmenAn(state) ? koerperKurz(state, n) : {}),
    ...(entdeckenAn(state) ? entdeckenKurz(state, n) : {}),
  };
}

// Kompakter Stand für die Anzeige (10-mal pro Sekunde): keine Erinnerungen, kein Gehirn.
export function schnappschuss(state, tempo = 1) {
  const p = state.player, nah = nearestNpc(state, REICHWEITE), auftraege = bauAuftraege(state);
  return {
    typ: 'stand', t: rund(state.t, 100), zeit: fmtTime(state.t), tag: dayNo(state.t), stunde: rund(hourOf(state.t), 100),
    wetter: wetterWort(state), wetterArt: state.wetter?.art ?? null, tempo,
    ...(jahrAn(state) ? jahrKurz(state) : {}),
    ...(stimmenAn(state) ? postKurz(state) : {}),
    spieler: { x: rund(p.x), y: rund(p.y), ziel: p.tx != null ? { x: rund(p.tx), y: rund(p.ty) } : null, naechster: nah ? nah.id : null },
    ...(state.spieler?.length ? { mitspieler: gaesteKompakt(state) } : {}),
    bewohner: state.npcs.map((n) => bewohnerKurz(state, n, auftraege)),
  };
}

// Neue Ereignisse seit dem letzten Aufruf (genau einmal je Ereignis), sonst null.
export function neueEreignisse(welt) {
  const neu = welt.state.events.filter((e) => e.id > welt.ereignisBis);
  if (!neu.length) return null;
  welt.ereignisBis = neu.at(-1).id;
  return { typ: 'ereignisse', liste: neu.map((e) => ({ id: e.id, t: rund(e.t, 100), type: e.type, actor: e.actor, reason: e.reason, text: e.text, cause: e.cause, about: e.about ?? null })) };
}

function bewohnerDetail(state, n) {
  const rel = n.rel?.[PLAYER];
  return {
    typ: 'bewohner', id: n.id, name: n.name, wesen: n.trait, alter: n.age ?? null, beruf: n.beruf?.name ?? null, geld: rund(n.money ?? 0),
    beduerfnisse: Object.fromEntries(Object.entries(n.needs).map(([k, v]) => [NEED_LABELS[k] ?? k, Math.round(v)])),
    gefuehle: Object.fromEntries(Object.entries(n.feelings ?? {}).filter(([, v]) => zahl(v) && v >= 1).map(([k, v]) => [k, Math.round(v)])),
    stimmung: zahl(n.mood) ? rund(n.mood) : null,
    beziehungZuDir: { zuneigung: Math.round(opinionOf(n)), vertrauen: rel ? Math.round(rel.trust) : 0, vertrautheit: rel ? Math.round(rel.familiarity) : 0 },
    gedanke: n.thought ?? null, aktion: ACTIONS[n.action]?.label ?? n.action,
    ...(state.spieler?.length ? { beziehungZuMitspielern: Object.fromEntries(state.spieler.map((g) => [g.name, beziehungZuGast(n, g.name)])) } : {}),
    ...(koerperAn(state) && n.koerper?.kaelte !== undefined ? { koerper: Object.fromEntries(KOERPER_FELDER.map((k) => [k, n.koerper[k]])) } : {}),
    ...(n.sinne ? { sieht: n.sinne.gesehen, hoert: n.sinne.gehoert } : {}),
  };
}

// ---------- Client → Server ----------
const findeBewohner = (state, id) => (Number.isInteger(id) ? state.npcs.find((n) => n.id === id) : undefined);

// Prüft, ob mit dem gewünschten (oder nächsten) Bewohner gesprochen werden kann. Gibt Fehlertext oder null zurück.
function gespraechsFehler(state, id) {
  const n = nearestNpc(state, REICHWEITE);
  if (!n) return 'Niemand in der Nähe.';
  if (id != null) {
    const ziel = findeBewohner(state, id);
    if (!ziel) return 'Unbekannter Bewohner.';
    if (ziel !== n) return dist(ziel, state.player) < REICHWEITE ? `${n.name} steht näher.` : `${ziel.name} ist zu weit weg.`;
  }
  return null;
}

function sprechen(welt, absicht, id, text) {
  const { state } = welt;
  const f = gespraechsFehler(state, id);
  if (f) return fehler(f);
  const vor0 = v1An(state) ? nearestNpc(state, REICHWEITE) : null, vor = vor0 ? wirkungVorher(vor0) : null; // Wirkungsanzeige: vorher messen (nur lesen)
  const r = playerSay(state, absicht, text);
  if (!r) return fehler('Niemand in der Nähe.');
  const n = state.npcs.find((x) => x.name === r.npc);
  const wirkung = n && vor0 === n && v1An(state) ? wirkungSatz(state, n, vor) : null, merk = n && v1An(state) ? merkzeichen(state, n) : [];
  return {
    typ: 'gespraech', id: n?.id ?? null, bewohner: r.npc, absicht, absichtLabel: PLAYER_INTENT_LABELS[absicht],
    zeilen: [{ sprecher: PLAYER, text: r.said }, { sprecher: r.npc, text: r.reply.text }], ereignis: r.event ?? null,
    ...(wirkung ? { wirkung } : {}), ...(merk.length ? { merkzeichen: merk } : {}), // additiv (14b): nur mit Vertiefungen; wirkung nur, wenn die Wirkungsanzeige an ist
  };
}

// Führt eine Client-Nachricht aus (welt aus erzeugeWelt). Gibt die Antwort zurück oder null, wenn keine nötig ist.
// Fehlerhafte Eingaben ändern nichts und ergeben { typ: 'fehler', grund }.
export function anwenden(welt, m) {
  try {
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.typ !== 'string') return fehler('Nachricht ohne Feld "typ".');
    const { state } = welt;
    switch (m.typ) {
      case 'bewege': {
        if (m.x !== undefined || m.y !== undefined) {
          if (!zahl(m.x) || !zahl(m.y) || m.x < 0 || m.x > W || m.y < 0 || m.y > H) return fehler(`x und y müssen Zahlen auf der Karte sein (0 bis ${W} und 0 bis ${H}).`);
          welt.ctl = { ziel: { x: m.x, y: m.y }, bis: null };
        } else if (m.dx !== undefined || m.dy !== undefined) {
          if (!zahl(m.dx) || !zahl(m.dy) || Math.abs(m.dx) > 1 || Math.abs(m.dy) > 1) return fehler('dx und dy müssen Zahlen zwischen -1 und 1 sein.');
          welt.ctl = m.dx || m.dy ? { dx: m.dx, dy: m.dy, bis: welt.uhr + HALTE_SEKUNDEN } : null;
        } else return fehler('bewege braucht x und y oder dx und dy.');
        return null;
      }
      case 'ansprechen': {
        if (m.id !== undefined && !Number.isInteger(m.id)) return fehler('id muss eine ganze Zahl sein.');
        return sprechen(welt, 'gruss', m.id, null);
      }
      case 'sagen': {
        if (m.id !== undefined && !Number.isInteger(m.id)) return fehler('id muss eine ganze Zahl sein.');
        if (typeof m.absicht !== 'string' || !PLAYER_INTENTS.includes(m.absicht)) return fehler(`Unbekannte absicht. Erlaubt: ${PLAYER_INTENTS.join(', ')}.`);
        let text = null;
        if (m.text !== undefined && m.text !== null) {
          if (typeof m.text !== 'string') return fehler('text muss Text sein.');
          text = m.text.trim().slice(0, MAX_TEXT) || null;
        }
        return sprechen(welt, m.absicht, m.id, text);
      }
      case 'tempo': {
        if (!TEMPI.includes(m.tempo)) return fehler(`tempo muss eines von ${TEMPI.join(', ')} sein.`);
        welt.tempo = m.tempo;
        return { typ: 'tempo', tempo: welt.tempo };
      }
      case 'bewohner': {
        const n = findeBewohner(state, m.id);
        return n ? bewohnerDetail(state, n) : fehler('Unbekannter Bewohner.');
      }
      case 'speichern': {
        if (!welt.io?.schreibe) return fehler('Kein Speicherort eingerichtet.');
        const text = serialize(state);
        welt.io.schreibe(text);
        return { typ: 'gespeichert', t: rund(state.t, 100), zeit: fmtTime(state.t), bytes: Buffer.byteLength(text) };
      }
      case 'laden': {
        const text = welt.io?.lese?.();
        if (!text) return fehler('Kein Spielstand vorhanden.');
        welt.state = deserialize(text); welt.ctl = null; welt.gastCtl = null; welt.ereignisBis = letzteEreignisId(welt.state);
        return { typ: 'geladen', quelle: 'datei', zeit: fmtTime(welt.state.t), hallo: hallo(welt.state) };
      }
      case 'neu': {
        const seed = m.startzahl ?? m.seed ?? 1;
        if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) return fehler('startzahl muss eine ganze Zahl von 0 bis 4294967295 sein.');
        welt.state = neueWelt(seed); welt.seed = seed; welt.ctl = null; welt.gastCtl = null; welt.ereignisBis = letzteEreignisId(welt.state);
        return { typ: 'geladen', quelle: 'neu', startzahl: seed, zeit: fmtTime(welt.state.t), hallo: hallo(welt.state) };
      }
      case 'ding': case 'sicht': case 'koerper': return weltNachricht(welt, m);
      case 'regie': case 'lebenslinie': return lebenNachricht(welt, m);
      case 'mitspieler': return mitspielerNachricht(welt, m);
      case 'hilfen': return hilfenNachricht(welt, m);
      case 'zusammen': return zusammenNachricht(welt, m);
      case 'werkzeug': return werkzeugNachricht(welt, m);
      case 'erwachen': return erwachenNachricht(welt, m);
      case 'tiefe': return tiefeNachricht(welt, m);
      case 'selbstwelt': return selbstNachricht(welt, m);
      case 'post': case 'zettel': case 'lauschen': return stimmenNachricht(welt, m);
      case 'welt': case 'zeigen': case 'vormachen': case 'versuch': case 'einstellung': return entdeckenNachricht(welt, m);
      default: return fehler(`Unbekannter Nachrichtentyp "${m.typ.slice(0, 40)}".`);
    }
  } catch (e) {
    return fehler(`Das ging schief: ${String(e?.message ?? e).slice(0, 200)}`);
  }
}

// ---------- Entdecken, Zeigen, Vormachen (nur bei settings.entdecken === 'an'; Kern: src/core/entdecken/) ----------
// Im Schnappschuss je Bewohner nur, wenn Entdecken an ist; sonst fehlen die Felder ganz.
function entdeckenKurz(state, n) {
  return { entdeckt: entdeckenDaten(state, n), koennen: koennenDaten(state, n), ueben: naechsterVersuch(state, n) ?? null };
}

export const ENTDECKEN_GRENZEN = { schluessel: 40, art: 24, tat: 20, ziel: 40, wann: 40, name: 28, eigen: 24, eigName: 24, schritte: 64, ort: 256, nach: 600000, abweichung: 60000, id: 16 };
const G = ENTDECKEN_GRENZEN;
const EIG_NAME = /^[\p{L}\p{N}_ -]+$/u;
const istObjekt = (v) => v && typeof v === 'object' && !Array.isArray(v);
// Kurzer Text: undefined bleibt undefined; sonst nicht leer, höchstens max Zeichen. Gibt [wert, fehlertext] zurück.
function text(m, feld, max, pflicht = false) {
  const v = m[feld];
  if (v === undefined || v === null) return pflicht ? [null, `${feld} fehlt.`] : [undefined, null];
  if (typeof v !== 'string' || !v.trim()) return [null, `${feld} muss ein nicht leerer Text sein.`];
  if (v.length > max) return [null, `${feld} ist zu lang (höchstens ${max} Zeichen).`];
  return [v.trim(), null];
}
function eigenschaftenPruefen(eig) {
  if (!istObjekt(eig)) return [null, 'eig muss ein Objekt { name: 0..1 } sein.'];
  const e = Object.entries(eig);
  if (e.length > G.eigen) return [null, `eig hat zu viele Eigenschaften (höchstens ${G.eigen}).`];
  for (const [k, v] of e) {
    if (!k || k.length > G.eigName || !EIG_NAME.test(k)) return [null, `Eigenschaft "${String(k).slice(0, 30)}": Name aus Buchstaben, Ziffern, _ und -, höchstens ${G.eigName} Zeichen.`];
    if (!zahl(v) || v < 0 || v > 1) return [null, `Eigenschaft "${k}" muss eine Zahl von 0 bis 1 sein.`];
  }
  return [Object.fromEntries(e), null];
}
// wer: id (ganze Zahl) oder Name eines Bewohners
function werFinden(state, wer) {
  if (Number.isInteger(wer)) return state.npcs.find((n) => n.id === wer) ?? null;
  if (typeof wer === 'string' && wer.length <= 40) return state.npcs.find((n) => n.name === wer) ?? null;
  return null;
}
function schrittPruefen(s, i) {
  const wo = `Schritt ${i + 1}`;
  if (!istObjekt(s)) return [null, `${wo} muss ein Objekt sein.`];
  const r = {};
  for (const [feld, max, pflicht] of [['tat', G.tat, true], ['ziel', G.ziel], ['wann', G.wann]]) {
    const [v, f] = text(s, feld, max, pflicht); if (f) return [null, `${wo}: ${f}`]; if (v !== undefined) r[feld] = v;
  }
  if (s.ort !== undefined) {
    if (!Array.isArray(s.ort) || s.ort.length < 2 || s.ort.length > 3 || !s.ort.every((v) => zahl(v) && Math.abs(v) <= G.ort)) return [null, `${wo}: ort muss [dx, dz] oder [dx, dy, dz] mit Zahlen von -${G.ort} bis ${G.ort} sein.`];
    r.ort = s.ort;
  }
  if (s.nach !== undefined) { if (!Number.isInteger(s.nach) || s.nach < 0 || s.nach > G.nach) return [null, `${wo}: nach muss ganze Millisekunden von 0 bis ${G.nach} haben.`]; r.nach = s.nach; }
  if (s.genau !== undefined) { if (typeof s.genau !== 'boolean') return [null, `${wo}: genau muss true oder false sein.`]; if (s.genau) r.genau = true; }
  return [r, null];
}
const FELDER = { welt: ['wer', 'schluessel', 'art', 'eig', 'tat', 'folge'], zeigen: ['wer', 'schluessel', 'eig', 'name', 'tat'], vormachen: ['wer', 'name', 'schritte'], versuch: ['wer', 'id', 'erfolg', 'abweichung'], einstellung: ['entdecken', 'haende', 'dinge', 'koerper', 'jahr', 'wissen', 'lebenslauf', 'tod', 'feinheiten', 'stimmen', 'vertiefung2', 'vertiefung1', 'vertiefung3', 'wirkungsanzeige', 'zusammen', 'erwachen', 'welt', 'tiefe'] };

function entdeckenNachricht(welt, m) {
  const { state } = welt;
  const fremd = Object.keys(m).find((k) => k !== 'typ' && !FELDER[m.typ].includes(k));
  if (fremd) return fehler(`Unbekanntes Feld "${fremd.slice(0, 30)}" in ${m.typ}.`);
  if (m.typ === 'einstellung') {
    if (m.entdecken === undefined && m.haende === undefined && m.dinge === undefined && m.koerper === undefined && m.jahr === undefined && m.wissen === undefined && m.lebenslauf === undefined && m.tod === undefined && m.feinheiten === undefined && m.stimmen === undefined && m.vertiefung2 === undefined && m.vertiefung1 === undefined && m.vertiefung3 === undefined && m.wirkungsanzeige === undefined && m.zusammen === undefined && m.erwachen === undefined && m.welt === undefined && m.tiefe === undefined) return fehler('einstellung braucht entdecken, haende, dinge, koerper, jahr, wissen, lebenslauf, tod, feinheiten oder stimmen.');
    for (const k of ['dinge', 'koerper', 'jahr', 'wissen', 'lebenslauf', 'tod', 'feinheiten', 'stimmen', 'vertiefung2', 'vertiefung1', 'vertiefung3', 'wirkungsanzeige', 'zusammen', 'erwachen', 'welt', 'tiefe']) if (m[k] !== undefined && m[k] !== 'an' && m[k] !== 'aus') return fehler(`${k} muss "an" oder "aus" sein.`);
    if (m.entdecken !== undefined && m.entdecken !== 'an' && m.entdecken !== 'aus') return fehler('entdecken muss "an" oder "aus" sein.');
    if (m.haende !== undefined && m.haende !== 'ansicht' && m.haende !== 'kern') return fehler('haende muss "ansicht" oder "kern" sein.');
    const st = (state.settings ??= {});
    if (m.entdecken !== undefined) st.entdecken = m.entdecken;
    if (m.haende !== undefined) st.haende = m.haende;
    if (m.dinge !== undefined) st.dinge = m.dinge;
    if (m.koerper !== undefined) st.koerper = m.koerper;
    if (m.jahr !== undefined) st.jahr = m.jahr;
    if (m.wissen !== undefined) st.wissen = m.wissen;
    if (m.lebenslauf !== undefined) st.lebenslauf = m.lebenslauf;
    if (m.tod !== undefined) st.tod = m.tod;
    if (m.stimmen !== undefined) st.stimmen = m.stimmen;
    if (m.feinheiten !== undefined) st.feinheiten = m.feinheiten;
    if (m.zusammen !== undefined) st.zusammen = m.zusammen;
    if (m.vertiefung1 !== undefined) st.vertiefung1 = m.vertiefung1;
    if (m.wirkungsanzeige !== undefined) st.wirkungsanzeige = m.wirkungsanzeige;
    if (m.vertiefung2 !== undefined) st.vertiefung2 = m.vertiefung2;
    if (m.vertiefung3 !== undefined) st.vertiefung3 = m.vertiefung3;
    if (m.erwachen !== undefined) st.erwachen = m.erwachen;
    if (m.welt !== undefined) st.welt = m.welt;
    if (m.tiefe !== undefined) st.tiefe = m.tiefe;
    return { ...einstellungAntwort(state), ...(m.jahr !== undefined ? { jahr: jahrAn(state) ? 'an' : 'aus' } : {}), ...(m.wissen !== undefined ? { wissen: wissenAn(state) ? 'an' : 'aus' } : {}), ...(m.stimmen !== undefined ? { stimmen: stimmenAn(state) ? 'an' : 'aus' } : {}), ...(m.feinheiten !== undefined ? { feinheiten: feinAn(state) ? 'an' : 'aus' } : {}), ...(m.zusammen !== undefined ? { zusammen: zusAn(state) ? 'an' : 'aus' } : {}), ...(m.vertiefung1 !== undefined ? { vertiefung1: v1An(state) ? 'an' : 'aus' } : {}), ...(m.wirkungsanzeige !== undefined ? { wirkungsanzeige: wirkungAn(state) ? 'an' : 'aus' } : {}), ...(m.vertiefung2 !== undefined ? { vertiefung2: v2An(state) ? 'an' : 'aus' } : {}), ...(m.vertiefung3 !== undefined ? { vertiefung3: v3An(state) ? 'an' : 'aus' } : {}), ...(m.erwachen !== undefined ? { erwachen: erwAn(state) ? 'an' : 'aus' } : {}), ...(m.welt !== undefined ? { welt: selbstWeltAn(state) ? 'an' : 'aus' } : {}), ...(m.tiefe !== undefined ? { tiefe: tiefAn(state) ? 'an' : 'aus' } : {}), ...(m.lebenslauf !== undefined || m.tod !== undefined ? { lebenslauf: lebenslaufAn(state) ? 'an' : 'aus', tod: todAn(state) ? 'an' : 'aus' } : {}), ...(m.dinge !== undefined || m.koerper !== undefined ? { dinge: dingeAn(state) ? 'an' : 'aus', koerper: koerperAn(state) ? 'an' : 'aus' } : {}) }; // dinge und koerper nur, wenn sie gesetzt wurden
  }
  if (!entdeckenAn(state)) return fehler('Entdecken ist aus (einstellung entdecken "an" oder BRUECKE_ENTDECKEN=an).');
  const n = werFinden(state, m.wer);
  if (!n) return fehler('wer: unbekannter Bewohner (id als ganze Zahl oder Name).');
  if (m.typ === 'welt' || m.typ === 'zeigen') {
    const [schluessel, f1] = text(m, 'schluessel', G.schluessel, true); if (f1) return fehler(f1);
    const [eig, f2] = eigenschaftenPruefen(m.eig); if (f2) return fehler(f2);
    const [tat, f3] = text(m, 'tat', G.tat); if (f3) return fehler(f3);
    if (m.typ === 'welt') {
      const [art, f4] = text(m, 'art', G.art); if (f4) return fehler(f4);
      if (m.folge !== undefined && (!zahl(m.folge) || m.folge < -1 || m.folge > 1)) return fehler('folge muss eine Zahl von -1 bis 1 sein.');
      const r = meldeWelt(state, n, { schluessel, art, eig, tat, folge: m.folge });
      if (!r) return fehler('Der Schlüssel enthält nichts Brauchbares.');
      return null; // Wahrnehmungen kommen oft: keine Antwort
    }
    const [name, f4] = text(m, 'name', G.name); if (f4) return fehler(f4);
    const r = spielerZeigt(state, n, { schluessel, eig, name, tat });
    if (!r) return fehler('Der Schlüssel enthält nichts Brauchbares.');
    return { typ: 'gezeigt', id: n.id, bewohner: n.name, schluessel: schluessel.toLowerCase(), nimmt: r.nimmt, name: weltName(state, n, schluessel.toLowerCase()), sorte: r.kon?.wort ?? null, ereignis: r.ereignis ?? null };
  }
  if (m.typ === 'vormachen') {
    const [name, f1] = text(m, 'name', G.name, true); if (f1) return fehler(f1);
    if (!Array.isArray(m.schritte) || !m.schritte.length || m.schritte.length > G.schritte) return fehler(`schritte muss eine Liste mit 1 bis ${G.schritte} Schritten sein.`);
    const schritte = [];
    for (let i = 0; i < m.schritte.length; i++) { const [s, f] = schrittPruefen(m.schritte[i], i); if (f) return fehler(f); schritte.push(s); }
    const r = spielerMachtVor(state, n, { name, schritte });
    if (!r) return fehler('Aus diesen Schritten ließ sich kein Ablauf bilden.');
    return { typ: 'vorgemacht', id: n.id, bewohner: n.name, ablauf: { id: r.ablauf.id, name: r.ablauf.name, schritte: r.ablauf.schritte.length }, kennt: r.stand?.weiss ?? 0, schautWeg: !r.stand, ereignis: r.ereignis ?? null };
  }
  // versuch
  if (typeof m.id !== 'string' || !m.id || m.id.length > G.id) return fehler(`id muss die id eines Ablaufs sein (Text, höchstens ${G.id} Zeichen).`);
  if (typeof m.erfolg !== 'boolean') return fehler('erfolg muss true oder false sein.');
  if (m.abweichung !== undefined && (!zahl(m.abweichung) || Math.abs(m.abweichung) > G.abweichung)) return fehler(`abweichung muss Millisekunden von -${G.abweichung} bis ${G.abweichung} haben.`);
  if (n.entd?.will !== m.id) return fehler(`${n.name} will „${m.id}“ gerade nicht üben.`); // nur Ausgänge von Abläufen, die der Bewohner selbst üben will
  const r = versuche(state, n, m.id, { erfolg: m.erfolg, abweichung: m.abweichung });
  if (!r) return fehler(`${n.name} kennt diesen Ablauf nicht.`);
  return { typ: 'versucht', id: n.id, bewohner: n.name, ablauf: m.id, erfolg: r.erfolg, koennen: r.stand.k, zeitgefuehl: r.stand.zeit, versuche: r.stand.versuche, ereignis: r.ereignis ?? null };
}
export const einstellungAntwort = (state) => ({ typ: 'einstellung', entdecken: state.settings?.entdecken === 'an' ? 'an' : 'aus', haende: state.settings?.haende === 'ansicht' ? 'ansicht' : 'kern' });
export { dingeAenderung, todNachrichten };
