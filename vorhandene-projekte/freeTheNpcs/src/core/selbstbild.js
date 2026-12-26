// Selbstbild: Jeder Bewohner hält 3 bis 5 Sätze über sich (n.selbst), zuerst aus dem Charakter abgeleitet.
// Jeden Abend (nightly) wird der Tag damit verglichen: Bestätigung stärkt einen Satz, wiederholter Widerspruch erzeugt Spannung,
// dann ändert sich entweder das Verhalten (kleiner Zug in den Nutzenwerten) oder, selten, das Selbstbild (Ereignis selbstbild-wandel).
// Dazu ein kurzer Abendgedanke (n.abend), der am nächsten Tag erzählt werden kann. Rein; Zufall nur über withX.
import { rnd } from './rng.js';
import { emit } from './events.js';
import { dayOf } from './world.js';
import { withX } from './util.js';
import { isKind } from './leben.js';

const DAY = 1440, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const SPANNUNG = 3.5, PAUSE = 12 * DAY, MAX_WANDEL = 2, MAX_WANDEL_LISTE = 12, FENSTER = 90 * DAY, ZUG = 0.06;
const w = (n, k) => n.w?.[k] ?? 1;

// key: Satz, fuer: Handlungen, die dazu passen, char: Passung zum Charakter 0..1, ev: Bestätigung (+) oder Widerspruch (-) des Tages, -1..1
// nur: kommt erst durch einen Wandel ins Selbstbild; wandel: der Satz, der danach gilt
export const SAETZE = {
  verlass: { text: 'Ich bin jemand, auf den man sich verlassen kann.', fuer: ['work'], wandel: 'locker', char: (n) => 0.5 + (w(n, 'work') - 1) * 0.3 + ((n.forgive ?? 1) - 1) * 0.1, ev: (c) => (c.broken ? -1 : c.kept ? 1 : c.work >= 4 ? 0.3 : 0) },
  fleissig: { text: 'Ich packe an und bin fleißig.', fuer: ['work'], wandel: 'gelassen', char: (n) => (w(n, 'work') - 0.6) / 1.2, ev: (c) => (c.werktag ? (c.work >= 5 ? 1 : c.work >= 2.5 ? 0.4 : c.work < 1 ? (c.reich ? 0 : -0.8) : -0.1) : c.work > 2 ? 0.5 : 0) },
  gesellig: { text: 'Ich bin gern unter Leuten.', fuer: ['social'], wandel: 'einzelgaenger', char: (n) => (w(n, 'social') - 0.6) / 1.2, ev: (c) => (c.social >= 2.5 ? 1 : c.social >= 1 ? 0.3 : c.social < 0.5 ? -0.7 : 0) },
  einzelgaenger: { text: 'Ich brauche meine Ruhe und komme allein gut zurecht.', fuer: ['relax', 'hobby'], wandel: 'gesellig', char: (n) => (1.1 - w(n, 'social')) / 0.9, ev: (c) => (c.social < 1 ? 0.6 : c.social >= 3 ? -0.6 : 0) },
  geniesser: { text: 'Ich gönne mir etwas Gutes.', fuer: ['relax', 'hobby', 'eat'], wandel: 'fleissig', char: (n) => (w(n, 'eat') - 1 + w(n, 'relax') - 1) / 1.2 + 0.3, ev: (c) => (c.ruhe + c.eat >= 4 ? 0.8 : c.work >= 8 ? -0.6 : 0) },
  gutmuetig: { text: 'Ich trage niemandem etwas nach.', fuer: ['social'], wandel: 'standhaft', char: (n) => ((n.forgive ?? 1) - 1) * 0.8 + 0.2, ev: (c) => (c.aerger >= 40 ? -1 : c.aerger >= 20 ? -0.4 : c.minus ? -0.3 : c.aerger < 8 ? 0.4 : 0) },
  standhaft: { text: 'Ich lasse mir nichts gefallen.', fuer: ['avoid'], wandel: 'gutmuetig', char: (n) => ((n.grudge ?? 1) - 1) * 0.9 + 0.1, ev: (c) => (c.aerger >= 25 ? 0.5 : c.minus && c.aerger < 10 ? -0.5 : 0) },
  hilfsbereit: { text: 'Wenn jemand mich braucht, bin ich da.', fuer: ['pflege', 'social'], wandel: 'eigenes', char: (n) => 0.45 + ((n.forgive ?? 1) - 1) * 0.2 + (w(n, 'social') - 1) * 0.2, ev: (c) => (c.hilfe || c.pflege ? 1 : 0) },
  neugierig: { text: 'Ich will immer wissen, was im Dorf los ist.', fuer: ['social', 'greet'], wandel: 'zurueckhaltend', char: (n) => (n.curious ? 0.9 : 0.1), ev: (c) => (c.gespraeche >= 3 ? 0.8 : c.gespraeche === 0 ? -0.4 : 0) },
  gemocht: { text: 'Die anderen mögen mich.', fuer: ['social', 'greet'], wandel: 'allein', char: (n) => 0.35 + (w(n, 'social') - 1) * 0.15, ev: (c) => (c.plus ? 0.8 : c.minus ? -0.8 : 0) },
  gelassen: { nur: true, text: 'Ich muss nicht immer schuften, das Leben ist mehr als Arbeit.', fuer: ['relax', 'hobby'], wandel: 'fleissig', ev: (c) => (c.werktag && c.work >= 5 ? -0.8 : c.work < 2 ? 0.5 : 0) },
  locker: { nur: true, text: 'Ich nehme es nicht so genau.', fuer: ['relax', 'wander'], wandel: 'verlass', ev: (c) => (c.broken ? 0.8 : c.kept ? -0.6 : 0) },
  eigenes: { nur: true, text: 'Ich muss zuerst an mich denken.', fuer: ['eat', 'sleep', 'relax'], wandel: 'hilfsbereit', ev: (c) => (c.ruhe + c.eat >= 4 ? 0.6 : c.hilfe || c.pflege ? -0.7 : 0) },
  zurueckhaltend: { nur: true, text: 'Ich halte mich lieber zurück.', fuer: ['relax', 'hobby'], wandel: 'neugierig', ev: (c) => (c.gespraeche === 0 ? 0.5 : c.gespraeche >= 3 ? -0.5 : 0) },
  allein: { nur: true, text: 'Auf die Meinung der anderen gebe ich nichts.', fuer: ['hobby'], wandel: 'gemocht', ev: (c) => (c.plus ? -0.3 : c.minus ? 0.5 : 0) },
};
// Welche Erinnerungsart zu welchem Satz gehört (für das Abdriften in erinnern.js)
const ART = { 'versprechen-gehalten': ['verlass', 1], 'versprechen-gebrochen': ['verlass', -1], hilfe: ['hilfsbereit', 1], arbeit: ['fleissig', 1], 'gemeinsame-zeit': ['gesellig', 1], fest: ['gesellig', 1], lob: ['gemocht', 1], beleidigung: ['gemocht', -1], spott: ['gemocht', -1] };

const eigen = (n, key) => n.selbst?.saetze.find((s) => s.key === key);
export const initSelbstbild = (state) => { state.selbstStats ??= { abende: 0, bestaetigt: 0, widerspruch: 0, verhalten: 0, wandel: 0 }; state.npcs.forEach((n) => ensure(n)); };
// Die Sätze aus dem Charakter (ohne Zufall): die drei bis fünf passendsten
export function ensure(n) {
  if (n.selbst) return n.selbst;
  const rang = Object.entries(SAETZE).filter(([, d]) => !d.nur).map(([key, d]) => ({ key, c: clamp(d.char(n), 0, 1) })).sort((a, b) => b.c - a.c);
  const saetze = rang.filter((r, i) => i < 3 || (i < 5 && r.c >= 0.5)).map((r) => ({ key: r.key, text: SAETZE[r.key].text, staerke: Math.round(40 + r.c * 40) }));
  n.selbst = { saetze, seit: 0, sp: {}, druck: [], wandel: [], belege: {}, gehoert: { plus: 0, minus: 0 }, letzter: null };
  n.abend ??= null; n.tag ??= {};
  return n.selbst;
}
// Stundenzählung der Handlungen eines Tages (aus step.js)
export function tagTick(n, a, dm) { if (n.arrived) { const t = (n.tag ??= {}); t[a] = (t[a] || 0) + dm / 60; } }

// Wie ein Erlebnis zum Selbstbild steht: +1 passt dazu, -1 widerspricht, 0 nichts (für das Abdriften der Erinnerung)
export function selbstZug(n, ep) {
  const a = ART[ep.kind], s = a && eigen(n, a[0]);
  return s && s.staerke >= 50 ? a[1] : 0;
}
// Kleiner Zug in den Nutzenwerten: nach einer Spannung handelt man eine Weile im Sinn des Satzes
export function selbstBias(n, k, t) { return n.selbst?.druck.some((d) => d.bis > t && SAETZE[d.key]?.fuer.includes(k)) ? ZUG : 0; }
// Von anderen Gehörtes (talk-mensch.js): Lob und Spott
export function gehoert(n, plus) { ensure(n).gehoert[plus ? 'plus' : 'minus']++; }

function tagWerte(state, n) {
  const h = n.tag ?? {}, eps = n.mem.episodes.filter((e) => e.t > state.t - DAY), z = n.zwiespalt;
  const art = (k) => eps.filter((e) => e.kind === k).length;
  return { work: h.work || 0, social: h.social || 0, ruhe: (h.relax || 0) + (h.hobby || 0), eat: h.eat || 0, pflege: h.pflege || 0, werktag: dayOf(state.t - 1) < 5, reich: n.money >= 200,
    kept: art('versprechen-gehalten'), broken: art('versprechen-gebrochen'), hilfe: art('hilfe'), gespraeche: Object.values(n.lastTalk ?? {}).filter((t) => t > state.t - DAY).length,
    plus: n.selbst.gehoert.plus, minus: n.selbst.gehoert.minus, aerger: n.feelings?.aerger ?? 0, zw: z && z.ergebnisT > state.t - DAY ? z : null };
}
const lastEvent = (state, n) => { for (let i = state.events.length - 1; i >= 0; i--) { const e = state.events[i]; if (e.actor === n.name && e.t > state.t - DAY && ['handlung', 'zwiespalt', 'reue'].includes(e.type)) return e.id; } return null; };

function aendern(state, n, s, st) {
  const S = n.selbst, nk = SAETZE[s.key].wandel, neu = SAETZE[nk];
  const frei = S.wandel.filter((x) => state.t - x.t < FENSTER).length < MAX_WANDEL && (S.letzter == null || state.t - S.letzter >= PAUSE) && !eigen(n, nk);
  const p = clamp(0.45 - ((n.grudge ?? 1) - 1) * 0.4 - s.staerke / 250, 0.1, 0.6);
  if (frei && rnd(state, 0, 1) < p) {
    const von = s.text, w0 = { t: state.t, key: s.key, von, zu: neu.text };
    S.saetze[S.saetze.indexOf(s)] = { key: nk, text: neu.text, staerke: 45 };
    S.wandel.push(w0); if (S.wandel.length > MAX_WANDEL_LISTE) S.wandel.splice(0, S.wandel.length - MAX_WANDEL_LISTE); S.letzter = state.t; S.sp[s.key] = 0; st.wandel++;
    const cause = S.belege[s.key]?.at(-1) ?? null; delete S.belege[s.key];
    emit(state, { type: 'selbstbild-wandel', actor: n.name, cause, reason: `hat sich in letzter Zeit oft anders verhalten, als „${von}“ sagt, und sieht sich jetzt anders`, text: `${n.name} sieht sich jetzt anders: „${neu.text}“` });
  } else { // stattdessen: ein Weile im Sinn des Satzes handeln
    S.druck.push({ key: s.key, bis: state.t + 4 * DAY }); S.sp[s.key] = 1.5; st.verhalten++;
  }
}

// Jeden Abend (nightly): den Tag mit dem Selbstbild vergleichen
export function selbstbildAbend(state, n) {
  ensure(n); // auch Kinder haben schon ein Selbstbild (aus dem Charakter), verglichen wird erst ab dem Erwachsenwerden
  if (isKind(n)) return;
  withX(state, () => {
    const S = ensure(n), st = (state.selbstStats ??= { abende: 0, bestaetigt: 0, widerspruch: 0, verhalten: 0, wandel: 0 }), c = tagWerte(state, n);
    st.abende++; S.druck = S.druck.filter((d) => d.bis > state.t);
    let top = null;
    for (const s of [...S.saetze]) {
      const d = SAETZE[s.key]; let ev = d.ev(c);
      if (c.zw) { const g = d.fuer.includes(c.zw.gewaehlt), v = d.fuer.includes(c.zw.verworfen), reue = c.zw.ergebnis === 'reue'; if (g && !v) ev += reue ? -0.5 : 0.5; else if (v && !g) ev += reue ? 0.5 : -0.5; }
      ev = clamp(ev, -1, 1);
      if (ev > 0.2) { s.staerke = clamp(s.staerke + 4 * ev, 0, 100); S.sp[s.key] = Math.max(0, (S.sp[s.key] || 0) - 0.5 * ev); st.bestaetigt++; }
      else if (ev < -0.2) {
        s.staerke = clamp(s.staerke - 3 * -ev, 0, 100); S.sp[s.key] = (S.sp[s.key] || 0) - ev; st.widerspruch++;
        const id = lastEvent(state, n); if (id != null) (S.belege[s.key] ??= []).push(id); if (S.belege[s.key]) S.belege[s.key] = S.belege[s.key].slice(-4);
        if (S.sp[s.key] >= SPANNUNG) aendern(state, n, s, st);
      }
      if (!top || Math.abs(ev) > Math.abs(top.ev)) top = { s, ev };
    }
    n.abend = { t: state.t, told: [], text: !top || Math.abs(top.ev) < 0.2 ? 'Ein ruhiger Abend, nichts Besonderes ist heute geschehen.' : top.ev > 0 ? `Heute war ich so, wie ich mich sehe: „${top.s.text}“` : `Heute war ich anders, als ich mich sehe: „${top.s.text}“ Das beschäftigt mich.` };
    S.gehoert = { plus: 0, minus: 0 }; n.tag = {};
  });
}
export const describeSelbst = (n) => {
  const S = n.selbst; if (!S) return ['Noch kein Selbstbild.'];
  return [...S.saetze.map((s) => `„${s.text}“ (Stärke ${Math.round(s.staerke)})`), n.abend ? `Abendgedanke: ${n.abend.text}` : 'Noch kein Abendgedanke.'];
};
