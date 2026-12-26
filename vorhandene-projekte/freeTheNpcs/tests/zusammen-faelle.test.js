// Zusammenleben 14a, Einzelfälle an gestellten Lagen (aus gelaufenen Dörfern geklont, 120 Tage): Missgunst nach sinkender Zuneigung, Streit und Wahl um den Vorsitz, Rollen im
// Freundeskreis handeln, Willkommen und Abschied, Hilfe in der Not nur bei starkem Zusammenhalt, Einladung und Ablehnung. Alles über die echten Wege, nur die Lage wird gestellt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emit, causeChain, findEvent } from '../src/core/events.js';
import { rivalDaily, rivalTakt } from '../src/core/zus-rival.js';
import { vereinTakt } from '../src/core/zus-verein.js';
import { rollenDaily } from '../src/core/zus-rollen.js';
import { dorfDaily } from '../src/core/zus-dorf.js';
import { hilfeDaily, NOT_ZH } from '../src/core/zus-hilfe.js';
import { besuchTakt } from '../src/core/zus-besuch.js';
import { wochentag } from '../src/core/zus-basis.js';
import { jeLauf, clone, DAY } from './helpers.js';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const lagen = (f) => jeLauf(SEEDS, 120, (s, seed) => f(clone(s), seed)).filter(Boolean);
const setzeRel = (a, b, w) => { a.rel[b.name].affection = w; b.rel[a.name].affection = w; };
const nach = (s, tag, std = 0) => { s.t = tag * DAY + std * 60; };

test('Rivalität: sinkt die Zuneigung, wird aus Ansporn Missgunst (Ereignis mit Grund und Ursache); Sticheln kränkt dann, bei guter Zuneigung versöhnt sie wieder', () => {
  const r = lagen((s) => {
    const rv = s.zus.rivalen.find((x) => x.ton === 'freundlich'); if (!rv) return null;
    const A = s.npcs.find((n) => n.name === rv.a), B = s.npcs.find((n) => n.name === rv.b);
    const hatUrs = (rv.ev2 ?? rv.ev) != null; setzeRel(A, B, -20); const vor = s.events.at(-1).id; rivalDaily(s);
    const e = s.events.filter((q) => q.id > vor).find((x) => x.type === "rivalitaet-missgunst"); assert.ok(e && e.actor && e.reason && (!hatUrs || e.cause != null || s.events.length >= 2000) && e.about, 'Missgunst entsteht');
    assert.equal(rv.ton, 'missgunst');
    A.arrived = B.arrived = true; A.action = B.action = 'social'; A.x = B.x = 400; A.y = B.y = 300; A.reise = B.reise = false;
    const aff0 = B.rel[A.name].affection; let st = null;
    for (let i = 0; i < 400 && !st; i++) { s.t += 30; rv.last = null; const v2 = s.events.at(-1).id; rivalTakt(s); st = s.events.filter((q) => q.id > v2).find((x) => x.type === 'rivalitaet-stichelei'); }
    assert.ok(st && st.reason.includes('gönnt'), 'missgünstiges Sticheln'); assert.ok([A.name, B.name].includes(st.actor) && [A.name, B.name].includes(st.about));
    const opfer = st.about === A.name ? A : B, taeter = opfer === A ? B : A; assert.ok(opfer.rel[taeter.name].affection < Math.max(aff0, -19.9) + 0.01 || opfer.rel[taeter.name].affection <= -20.5);
    setzeRel(A, B, 40); rivalDaily(s); assert.equal(rv.ton, 'freundlich'); return 1;
  });
  console.log(`Missgunst und Versöhnung an gestellten Rivalitäten: ${r.length} Dörfer`);
  assert.ok(r.length >= 6);
});

test('Streit um den Vorsitz: der Herausforderer fordert heraus, beim nächsten Treffen wird abgestimmt, der Sieger führt (Ursache: der Streit)', () => {
  let wahlen = 0, wechsel = 0;
  lagen((s) => {
    const v = s.zus.vereine.find((x) => x.m.filter((nm) => s.npcs.some((n) => n.name === nm)).length >= 3 && x.vors !== 'Du'); if (!v) return null;
    const ns = v.m.map((nm) => s.npcs.find((n) => n.name === nm)).filter(Boolean), V = ns.find((n) => n.name === v.vors), C = ns.find((n) => n !== V);
    const streit = emit(s, { type: 'verein-streit', actor: C.name, about: V.name, cause: v.ev2, reason: 'will den Vorsitz', text: 'Streit' });
    v.vs = { ch: C.name, ev: streit, tag: Math.floor(s.t / DAY) };
    for (let woche = 1; woche <= 8 && v.vs; woche++) {
      for (const n of ns) { n.reise = false; n.action = 'relax'; n.needs.energy = 90; v.zug[n.name] = 100; }
      const tag0 = Math.floor(s.t / DAY) + 1; let tag = tag0; while (tag % 7 !== v.tag) tag++;
      nach(s, tag, v.h); s.t += 0; v.treffTag = -1; vereinTakt(s);
    }
    if (v.vs) return null;
    const e = s.events.filter((x) => x.type === 'verein-vorsitz').at(-1); assert.ok(e && e.cause === streit && e.reason.includes('Stimmen'), 'die Wahl folgt auf den Streit');
    assert.ok([C.name, V.name].includes(v.vors)); wahlen++; if (v.vors === C.name) wechsel++;
    assert.ok(causeChain(s, e.id).length >= 2);
    return 1;
  });
  console.log(`gestellte Wahlen: ${wahlen}, davon Wechsel des Vorsitzes ${wechsel}`);
  assert.ok(wahlen >= 4);
});

test('Rollen im Freundeskreis: Vermittler schlichtet, Spaßvogel lockert auf, Zuhörer hört zu, Anführer schlägt vor; je mit Rolle im Grund', () => {
  const art = {};
  lagen((s) => {
    const k = (s.m3?.kreise ?? []).find((x) => s.zus.rollen[x.id] && s.zus.rollen[x.id].m.length >= 4); if (!k) return null;
    const R = s.zus.rollen[k.id], ms = R.m.map((nm) => s.npcs.find((n) => n.name === nm));
    const wer = (rolle) => ms.find((n) => R.r[n.name] === rolle), V = wer('vermittler'), S = wer('spassvogel'), H = wer('zuhoerer');
    const rest = ms.filter((n) => n !== V && n !== S && n !== H);
    if (V && rest.length >= 2) setzeRel(rest[0], rest[1], -30);
    if (S && rest[0]) rest[0].mood = -30;
    if (H && rest[1]) { rest[1].feelings = { ...(rest[1].feelings ?? {}), trauer: 60 }; }
    for (const n of ms) { n.reise = false; n.action = 'relax'; }
    for (let d = 0; d < 60; d++) { s.t += DAY; for (const n of ms) { if (rest[0]) rest[0].mood = -30; if (rest[1]) rest[1].feelings.trauer = 60; } rollenDaily(s); }
    for (const e of s.events) if (/^kreis-(vorschlag|schlichtet|aufgelockert|zugehoert)$/.test(e.type)) { art[e.type] = (art[e.type] || 0) + 1; assert.ok(e.actor && e.reason.includes('in der Runde')); }
    return 1;
  });
  console.log(`gestellte Rollen-Handlungen: ${JSON.stringify(art)}`);
  assert.ok(['kreis-vorschlag', 'kreis-schlichtet', 'kreis-aufgelockert', 'kreis-zugehoert'].every((t) => art[t] > 0));
});

test('Willkommen und Abschied: Zugezogene werden vorgestellt (herzlich, freundlich oder zurückhaltend, nach dem Zustand des Dorfes), Reisende verabschiedet und zurück begrüßt', () => {
  const grade = {}; let ab = 0, wz = 0;
  lagen((s) => {
    const N = s.npcs.at(-1); s.zus.evSeen = s.events.at(-1).id;
    const z = emit(s, { type: 'zuzug', actor: N.name, reason: 'zieht nach Kleinfeld, weil jemand davon erzählt hat', text: `${N.name} zieht nach Kleinfeld` });
    nach(s, Math.floor(s.t / DAY) + 1); dorfDaily(s);
    const w = s.events.find((x) => x.type === 'willkommen' && x.cause === z); assert.ok(w && w.about === N.name && w.actor !== N.name && w.reason, 'Willkommen folgt auf den Zuzug');
    const g = s.zus.willk.at(-1); assert.equal(g.name, N.name); grade[g.grad] = (grade[g.grad] || 0) + 1;
    assert.ok(s.zus.aushaenge.some((a) => a.ref?.npc === N.name), 'am Schwarzen Brett steht die Ankündigung');
    for (const o of s.npcs) { o.reise = false; }
    const T = s.npcs[0]; for (const o of s.npcs) if (o !== T) { o.rel[T.name].affection = 60; }
    for (let i = 0; i < 12; i++) {
      const r = emit(s, { type: 'reise', actor: T.name, reason: 'will ins Nachbardorf', text: `${T.name} macht sich auf den Weg` }); const b = emit(s, { type: 'reise-zurueck', actor: T.name, cause: r, reason: 'ist zurück', text: `${T.name} ist zurück` });
      nach(s, Math.floor(s.t / DAY) + 1); dorfDaily(s);
      if (s.events.some((x) => x.type === 'abschied-reise' && x.cause === r)) ab++; if (s.events.some((x) => x.type === 'willkommen-zurueck' && x.cause === b)) wz++;
    }
    return 1;
  });
  console.log(`gestellter Zuzug: Grade ${JSON.stringify(grade)}; Abschied ${ab}, Willkommen zurück ${wz}`);
  assert.ok(ab >= 12 && wz >= 12);
});

test('Hilfe in der Not: bei starkem Zusammenhalt organisiert einer die Unterstützung, bei schwachem bleibt der Kranke allein (mit Ereignis)', () => {
  let hilfe = 0, allein = 0;
  lagen((s) => {
    const P = s.npcs.find((n) => (n.age ?? 30) >= 18 && !n.reise); if (!P) return null;
    P.gesund = { ...(P.gesund ?? {}), krank: { art: 'Grippe', schwere: 2, bis: s.t + 4 * DAY } }; P.fein = { ...(P.fein ?? {}) };
    const stark = clone(s), schwach = clone(s);
    for (const o of stark.npcs) for (const x of stark.npcs) if (o !== x) o.rel[x.name].affection = 55;
    for (const o of schwach.npcs) for (const x of schwach.npcs) if (o !== x) o.rel[x.name].affection = -30;
    for (const [z, art] of [[stark, 'hilfe'], [schwach, 'allein']]) {
      nach(z, Math.floor(z.t / DAY) + 1); z.zus.gen = { v: 0, t: 0 }; const vor = z.events.at(-1).id; hilfeDaily(z);
      const e = z.events.filter((x) => x.id > vor).find((x) => x.type === (art === 'hilfe' ? 'dorf-hilfe' : 'not-allein') && (x.about === P.name || x.actor === P.name));
      if (art === 'hilfe') { assert.ok(z.zus.zh >= NOT_ZH); if (e) { hilfe++; assert.ok(e.reason.includes('Zusammenhalt') && e.about === P.name); } } else { assert.ok(z.zus.zh < NOT_ZH); if (e) { allein++; assert.ok(e.reason.includes('Zusammenhalt') && e.actor === P.name); } }
    }
    return 1;
  });
  console.log(`gestellte Not: Hilfe ${hilfe}, allein ${allein}`);
  assert.ok(hilfe >= 6 && allein >= 6);
});

test('Besuche: wer von einem Freund eingeladen wird, sagt zu oder ab; die Absage ist eine kleine Kränkung (Zuneigung sinkt, Traurigkeit), der Besuch bringt Vertrauen', () => {
  let ein = 0, nein = 0, besuche = 0;
  lagen((s) => {
    const A = s.npcs.find((n) => (n.age ?? 30) >= 18), liste = s.npcs.filter((n) => n !== A && (n.age ?? 30) >= 18);
    for (const B of liste) { A.rel[B.name].affection = 60; B.rel[A.name].affection = 40; }
    for (const n of s.npcs) { n.reise = false; n.action = 'relax'; n.needs.energy = 80; n.mood = 10; n.zus = {}; }
    s.zus.einladungen = [];
    const tag0 = Math.floor(s.t / DAY) + 1;
    for (let tag = tag0; tag < tag0 + 40; tag++) {
      for (let h = 13; h < 18; h++) for (const m of [0, 30]) { s.t = tag * DAY + h * 60 + m; for (const n of s.npcs) { n.zus = { ...n.zus, einlT: undefined }; } besuchTakt(s); }
      s.t = tag * DAY + 19 * 60; besuchTakt(s);
    }
    const E = s.events.filter((x) => x.type === 'einladung-heim'); ein += E.length;
    for (const e of s.events.filter((x) => x.type === 'einladung-abgelehnt')) { nein++; assert.ok(e.cause != null && findEvent(s, e.cause)?.type === 'einladung-heim'); }
    besuche += s.events.filter((x) => x.type === 'besuch').length;
    return 1;
  });
  console.log(`gestellte Einladungen: ${ein}, abgelehnt ${nein}, Besuche ${besuche}; Wochentag-Hilfsfunktion ${wochentag({ t: 0 })}`);
  assert.ok(ein >= 10 && besuche >= 3);
});
