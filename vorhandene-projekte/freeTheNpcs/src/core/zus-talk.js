// Gesprächsstoff aus dem Zusammenleben 14a: der eigene Verein (und die Einladung beizutreten), der Dank für Hilfe, ein Aushang vom Schwarzen Brett, den der Zuhörer noch nicht
// kennt, die Einladung nach Hause (Vorfreude, Dank, Bedauern), die Rivalität, die Rolle im Freundeskreis, der Dorfdienst dieser Woche. Aus m3-talk2.js aufgerufen (mx3 läuft dann
// schon). Zufall nur über festen Hash, nie über einen Strom. Jeder Inhalt zeigt auf echten Zustand (state.zus). Eine Sperrzeit je Sprecher (n.zus.talkT), kürzere für Dank und Einladung.
import { adjust } from './relations.js';
import { stir } from './inner.js';
import { addEpisode } from './memory.js';
import { DAY, zusAktiv, zufall01, aff, zn, tagVon, zusStat } from './zus-basis.js';
import { vereinOf, vereinById, vereinBeitreten, interessiert, MAX_MITGLIEDER } from './zus-verein.js';
import { aktuell, kennt, merke, reaktion, aushangById } from './zus-brett.js';
import { rivalOf, rivaleVon } from './zus-rival.js';
import { rolleIn } from './zus-rollen.js';
import { erwachsen } from './leben.js';

export const ZUS_KINDS = ['zverein', 'zhilfe', 'zbrett', 'zbesuch', 'zrivale', 'zrolle', 'zdienst'];
export const ZUS_PAUSE = 4 * DAY, DANK_PAUSE = DAY;

export function zusChoice(state, S, L, intent, a) {
  if (!zusAktiv(state) || !state.zus || !['plaudern', 'erinnerung', 'kompliment'].includes(intent) || a < 12 || !erwachsen(S) || !erwachsen(L)) return null;
  const Z = state.zus, ln = L.name, c = zn(S), halb = Math.floor(state.t / (DAY / 2)), tag = tagVon(state);
  const b = Z.bitten.find((x) => x.von === S.name && x.helfer === ln && x.status === 'erfuellt' && state.t - x.t < 6 * DAY && !(c.dank ?? []).includes(x.id));
  if (b && zufall01('zus-dank', S.name, ln, b.id, halb) < 0.3) return { intent, topic: { kind: 'zhilfe', sub: 'dank', id: b.id }, reason: `wurde von ${ln} bei der Aufgabe unterstützt und wollte sich dafür bedanken` };
  const e = Z.einladungen?.find((x) => ((x.an === S.name && x.von === ln) || (x.von === S.name && x.an === ln)) && state.t - x.t < 3 * DAY && !(c.eingl ?? []).includes(x.id));
  if (e && zufall01('zus-bes', S.name, ln, e.id, halb) < 0.25) {
    const sub = e.status === 'abgelehnt' ? (e.von === S.name ? 'schade' : null) : e.status === 'angenommen' ? 'freu' : 'danke';
    if (sub) return { intent, topic: { kind: 'zbesuch', sub, id: e.id }, reason: sub === 'schade' ? `hatte ${ln} eingeladen und fand es schade, dass es nicht klappte` : sub === 'freu' ? `freut sich auf ${e.von === S.name ? `den Besuch von ${ln}` : `den Abend bei ${e.von}`} und sprach ${ln} darauf an` : `hat ${e.von === S.name ? `den Besuch von ${ln}` : `den Abend bei ${e.von}`} noch im Kopf und sprach ${ln} darauf an` };
  }
  if (state.t - (c.talkT ?? -Infinity) < ZUS_PAUSE) return null;
  const r = rivalOf(state, S.name);
  if (r && rivaleVon(state, S.name) === ln && zufall01('zus-riv-t', S.name, ln, tag >> 1) < 0.1) return { intent, topic: { kind: 'zrivale', id: r.id }, reason: `misst sich mit ${ln} im Hobby und sprach ${ln} darauf an` };
  for (const v of vereinOf(state, S.name)) {
    if (v.m.includes(ln) && zufall01('zus-vt-t', S.name, ln, v.id, tag >> 1) < 0.05) return { intent, topic: { kind: 'zverein', sub: 'mitglied', id: v.id }, reason: `ist wie ${ln} im ${v.name} und redet mit ${ln} darüber` };
    if (!v.m.includes(ln) && v.m.length < MAX_MITGLIEDER && interessiert(L, v.art) && a >= 20 && zufall01('zus-vb-t', S.name, ln, v.id, tag >> 1) < 0.06) return { intent, topic: { kind: 'zverein', sub: 'einladung', id: v.id }, reason: `ist im ${v.name}, weiß, dass ${ln} dasselbe Hobby hat, und lädt ${ln} ein, mitzumachen` };
  }
  const au = aktuell(state).find((x) => x.von !== S.name && x.von !== ln && x.von !== 'Du' && kennt(S, x.id) && !kennt(L, x.id));
  if (au && zufall01('zus-brett-t', S.name, ln, au.id, halb) < 0.1) return { intent, topic: { kind: 'zbrett', id: au.id }, reason: `hat am Schwarzen Brett etwas gelesen, das ${ln} noch nicht kennt, und erzählt davon` };
  const ro = rolleIn(state, S.name);
  if (ro && ro.rolle !== 'mitlaeufer' && ro.R.m.includes(ln) && zufall01('zus-rolle-t', S.name, ln, tag >> 2) < 0.04) return { intent, topic: { kind: 'zrolle', id: ro.kreis }, reason: `gehört mit ${ln} zum selben Freundeskreis und spricht über die eigene Rolle darin` };
  const D = Z.dienst;
  if (D.wer === S.name && D.status === 'offen' && zufall01('zus-dienst-t', S.name, ln, tag) < 0.12) return { intent, topic: { kind: 'zdienst', id: D.woche }, reason: `ist diese Woche mit dem Dorfdienst dran und erwähnt es gegenüber ${ln}` };
  return null;
}
export const zusSummary = (t) => ({
  zverein: t.topic.sub === 'einladung' ? `${t.listener} eingeladen, in den Verein einzutreten` : `mit ${t.listener} über den Verein geredet`,
  zhilfe: `${t.listener} für die Hilfe gedankt`, zbrett: `${t.listener} vom Schwarzen Brett erzählt`,
  zbesuch: t.topic.sub === 'schade' ? `${t.listener} gesagt, dass es schade war` : t.topic.sub === 'freu' ? `${t.listener} von der Vorfreude auf den Besuch erzählt` : `mit ${t.listener} über den Besuch geredet`,
  zrivale: `${t.listener} im Hobby gestichelt`, zrolle: `mit ${t.listener} über die Rolle im Freundeskreis geredet`, zdienst: `${t.listener} vom Dorfdienst erzählt`,
}[t.topic.kind]);

// Nach dem Gespräch: kleine Wirkung über die bestehenden Wege, die Sperrzeit läuft
export function zusDanach(state, S, L, t) {
  const tp = t.topic, c = zn(S), jetzt = Math.round(state.t);
  if (tp.kind === 'zhilfe') { (c.dank ??= []).push(tp.id); c.dank = c.dank.slice(-6); adjust(L.rel, S.name, { affection: 0.8, familiarity: 0.5 }, state.t); adjust(S.rel, L.name, { affection: 0.4 }, state.t); stir(L, 'freude', 4, { about: S.name, why: `${S.name} hat sich für die Hilfe bedankt`, t: state.t }); zusStat(state, 'hilfeDank'); return; }
  if (tp.kind === 'zbesuch') { (c.eingl ??= []).push(tp.id); c.eingl = c.eingl.slice(-6); adjust(S.rel, L.name, { affection: tp.sub === 'schade' ? 0.5 : 0.4, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.3, familiarity: 0.5 }, state.t); zusStat(state, 'besuchGesprochen'); return; }
  c.talkT = jetzt;
  if (tp.kind === 'zverein') {
    const v = vereinById(state, tp.id); if (!v) return;
    adjust(S.rel, L.name, { affection: 0.3, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { familiarity: 0.5 }, state.t);
    if (tp.sub === 'einladung' && !v.m.includes(L.name) && aff(L, S) >= 10 && zufall01('zus-vz', v.id, L.name) < 0.35 + 0.4 * Math.min(1, aff(L, S) / 60)) vereinBeitreten(state, state.zus, v, L, v.ev2, `wurde von ${S.name} im Gespräch eingeladen und macht auch gern mit`);
    zusStat(state, 'vereinGesprochen'); return;
  }
  if (tp.kind === 'zbrett') { const au = aushangById(state, tp.id); if (au) { merke(L, au.id); addEpisode(L.mem, { t: state.t, who: [S.name, au.von], kind: 'aushang', feeling: 2, importance: 2, source: S.name, event: au.ev, text: `${S.name} hat mir vom Schwarzen Brett erzählt: ${au.text}.` }); reaktion(state, state.zus, L, au); } zusStat(state, 'brettGesprochen'); return; }
  if (tp.kind === 'zrivale') {
    const r = state.zus.rivalen.find((x) => x.id === tp.id); if (!r) return;
    if (r.ton === 'freundlich') { adjust(S.rel, L.name, { affection: 0.3, familiarity: 0.5 }, state.t); adjust(L.rel, S.name, { affection: 0.3, familiarity: 0.5 }, state.t); r.resp = Math.min(100, r.resp + 1); }
    else { adjust(L.rel, S.name, { affection: -0.5 }, state.t); stir(L, 'aerger', 3, { about: S.name, why: `${S.name} stichelt`, t: state.t }); }
    zusStat(state, 'rivalGesprochen'); return;
  }
  adjust(S.rel, L.name, { affection: 0.2, familiarity: 0.4 }, state.t); adjust(L.rel, S.name, { affection: 0.1, familiarity: 0.4 }, state.t); zusStat(state, tp.kind === 'zrolle' ? 'rolleGesprochen' : 'dienstGesprochen');
}
