// Menschlicher, Teil 3, Rollen je nach Gegenüber: Kind, Vorgesetzte oder Amt, enger Freund, Fremder, Rivale und Partner werden verschieden angesprochen
// (Ton und Themenwahl), im Gespräch und im Inspektor sichtbar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { makeChild } from '../src/core/kind.js';
import { adjust } from '../src/core/relations.js';
import { rolleVon, ROLLEN } from '../src/core/m3-rolle.js';
import { m3Scores, m3Choice } from '../src/core/m3-talk.js';
import { describeM3, menschlich3Daily } from '../src/core/menschlich3.js';
import { extraPhrase } from '../src/core/talk-extra.js';
import { kraenke } from '../src/core/m3-groll.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const welt = (seed = 1) => { const s = createState(seed); advance(s, DAY); return s; };

test('Rolle: Kind, Amt (Dorfstimme oder Vorgesetzte), Rivale, enger Freund, Fremder, Partner und sonst Bekannter', () => {
  const s = welt(); const mara = npc(s, 'Mara'), jonas = npc(s, 'Jonas'), bertram = npc(s, 'Bertram'), otto = npc(s, 'Otto'), ilka = npc(s, 'Ilka'), selin = npc(s, 'Selin');
  const kind = makeChild(s, otto, selin); menschlich3Daily(s);
  assert.equal(rolleVon(s, mara, kind), 'kind');
  assert.equal(rolleVon(s, mara, bertram), 'fremder', 'wer sich kaum kennt, ist ein Fremder');
  adjust(mara.rel, 'Bertram', { affection: -40, familiarity: 30 }, s.t); assert.equal(rolleVon(s, mara, bertram), 'rivale');
  adjust(mara.rel, 'Jonas', { affection: 80, trust: 80, familiarity: 80 }, s.t); assert.equal(rolleVon(s, mara, jonas), 'freund');
  adjust(mara.rel, 'Ilka', { affection: 20, familiarity: 30 }, s.t); assert.equal(rolleVon(s, mara, ilka), 'bekannter');
  s.macht = { ...(s.macht ?? {}), stimme: 'Ilka' }; assert.equal(rolleVon(s, mara, ilka), 'amt');
  mara.beruf = { ...mara.beruf, arbeitgeber: 'Bäckerei', stufe: 0 }; otto.beruf = { ...otto.beruf, arbeitgeber: 'Bäckerei', stufe: 2 }; s.macht.stimme = null;
  assert.equal(rolleVon(s, mara, otto), 'amt', 'Vorgesetzte im selben Betrieb');
  s.paare.push({ a: 'Mara', b: 'Selin', zusammen: s.t }); assert.equal(rolleVon(s, mara, selin), 'partner');
  // zu dir: wie jemand dich erlebt (Fremder, enger Freund, Amt, sobald du Dorfstimme bist)
  assert.equal(rolleVon(s, otto, { name: 'Du' }), 'fremder'); adjust(otto.rel, 'Du', { affection: 80, trust: 80, familiarity: 80 }, s.t); assert.equal(rolleVon(s, otto, { name: 'Du' }), 'freund');
  s.du = { amt: { since: s.t } }; assert.equal(rolleVon(s, otto, { name: 'Du' }), 'amt');
  for (const r of ['kind', 'amt', 'rivale', 'freund', 'fremder', 'partner', 'bekannter']) assert.ok(ROLLEN.includes(r));
});

test('Kind und Fremder werden verschieden angesprochen: dieselben Absichten, andere Gewichte', () => {
  const s = welt(); const mara = npc(s, 'Mara'), otto = npc(s, 'Otto'), selin = npc(s, 'Selin'), bertram = npc(s, 'Bertram'), kind = makeChild(s, otto, selin); menschlich3Daily(s);
  adjust(mara.rel, kind.name, { affection: 40, familiarity: 40 }, s.t);
  const basis = () => ({ gruss: 0, plaudern: 0.4, kompliment: 0.4, klagen: 0.4, geruecht: 0.4, erinnerung: 0, frage: 0.3, spott: 0.3, entschuldigung: 0, ueberzeugen: 0, werben: 0, abschied: 0 });
  const k = basis(), f = basis(); m3Scores(s, mara, kind, k); m3Scores(s, mara, bertram, f);
  assert.equal(k.spott, 0, 'zum Kind kein Spott'); assert.ok(f.spott >= 0.3, 'zum Fremden schon möglich');
  assert.ok(k.klagen < 0.15 && f.klagen < 0.3 && k.klagen < f.klagen, `Klagen Kind ${k.klagen}, Fremder ${f.klagen}`);
  assert.ok(k.kompliment > 0.5 && f.kompliment < 0.3, `Lob: Kind ${k.kompliment}, Fremder ${f.kompliment}`);
  assert.ok(k.geruecht < f.geruecht || k.geruecht <= 0.1, 'zum Kind kein Tratsch'); assert.ok(f.frage > 0.35, 'zum Fremden fragt man nach');
  // Rivale und enger Freund
  adjust(mara.rel, 'Bertram', { affection: -40, familiarity: 40 }, s.t); const r = basis(); m3Scores(s, mara, bertram, r);
  assert.ok(r.spott > 0.35 && r.kompliment < 0.1, `Rivale: Spott ${r.spott}, Lob ${r.kompliment}`);
  mara.m3.praegung = null; adjust(mara.rel, 'Jonas', { affection: 85, trust: 85, familiarity: 85 }, s.t); const j = basis(); m3Scores(s, mara, npc(s, 'Jonas'), j);
  assert.ok(j.klagen > 0.45 && j.spott < 0.25 && j.geruecht > 0.45, `enger Freund: klagt ${j.klagen}, tratscht ${j.geruecht}`);
});

test('Themenwahl und Ton im Gespräch: zum Kind fürsorglich, zum Fremden fragend, zum Rivalen spitz, zum Freund offen (reich und einfach unterscheiden sich je Rolle)', () => {
  const s = welt(); const mara = npc(s, 'Mara'), otto = npc(s, 'Otto'), selin = npc(s, 'Selin'), bertram = npc(s, 'Bertram'), jonas = npc(s, 'Jonas'), kind = makeChild(s, otto, selin); menschlich3Daily(s);
  kind.needs.hunger = 20; adjust(mara.rel, kind.name, { affection: 30, familiarity: 40 }, s.t);
  adjust(mara.rel, 'Jonas', { affection: 85, trust: 85, familiarity: 85 }, s.t); mara.feelings.trauer = 60;
  kraenke(s, mara, 'Bertram', { kind: 'beleidigung', gefuehl: -60 }); adjust(mara.rel, 'Bertram', { affection: -50, familiarity: 30 }, s.t);
  const texte = {};
  for (const [ziel, rolle, intent] of [[kind, 'kind', 'frage'], [bertram, 'rivale', 'spott'], [jonas, 'freund', 'plaudern']]) {
    let c = null; for (let i = 0; i < 300 && !c; i++) { mara.m3.rolleAt = {}; const x = m3Choice(s, mara, ziel, intent); if (x?.topic.kind === 'rolle') c = x; }
    assert.ok(c, `${rolle}: Rollenthema`); assert.equal(c.topic.rolle, rolle);
    for (const modus of ['reich', 'einfach']) { s.settings.sprache = modus; texte[`${rolle}-${modus}`] = extraPhrase(s, mara, ziel, c.topic, { intent, turn: 1 }); }
  }
  assert.match(texte['kind-einfach'], /gegessen|Hunger|essen/); assert.match(texte['rivale-einfach'], /vergesse|Du schon|obenauf|begegnen|Freunde|schwierig/); assert.match(texte['freund-einfach'], /sagen|vertraue|offen|Herzen|schwer|ärgert|so sein/);
  for (const modus of ['reich', 'einfach']) assert.equal(new Set(['kind', 'rivale', 'freund'].map((r) => texte[`${r}-${modus}`])).size, 3, `${modus}: je Rolle ein eigener Ton ${JSON.stringify(texte)}`);
  // der Fremde: man fragt nach
  const sel = welt(2); const a = npc(sel, 'Ilka'), b = npc(sel, 'Bertram'); let c = null; for (let i = 0; i < 300 && !c; i++) { a.m3.rolleAt = {}; const x = m3Choice(sel, a, b, 'frage'); if (x?.topic.kind === 'rolle') c = x; }
  assert.equal(c?.topic.rolle, 'fremder'); assert.match(extraPhrase(sel, a, b, c.topic, { intent: 'frage', turn: 1 }), /kaum|noch nicht|Was machst|Wohnst|Woher/);
});

test('Inspektor: der Abschnitt zeigt die Rolle zu dir und das Auftreten', () => {
  const s = welt(); const n = npc(s, 'Selin');
  assert.ok(describeM3(s, n).some((z) => z.startsWith('Zu dir: tritt auf wie bei einem Fremden')), describeM3(s, n).join(' | '));
  adjust(n.rel, 'Du', { affection: 80, trust: 80, familiarity: 80 }, s.t);
  assert.ok(describeM3(s, n).some((z) => z.includes('einem engen Freund') && z.includes('offen')));
  assert.ok(describeM3(s, n).some((z) => z.startsWith('Prägung:')));
});
