// Etappe 13a, Läufe: Gruppengespräche, Mithören, Zettel (24 Startzahlen, 120 Tage); Messwerte stehen in der Ausgabe.
// Die ersten 60 Tage bleiben bewusst unberührt (Fingerabdruck-Tests älterer Fassungen): nach genau 60 Tagen gibt es noch nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { causeChain } from '../src/core/events.js';
import { createState, advance } from '../src/core/sim.js';
import { MAX_GEHOERT, MAX_GRUPPEN, MAX_POST } from '../src/core/stimmen-basis.js';
import { BREIT, jeLauf, DAY, mittelSE } from './helpers.js';

const PRON = /\b(er|sie|ihn|ihm|ihr|ihre|ihren|seine|seinen|seinem|sein)\b/i;
const NEU = ['gruppe', 'partei', 'mithoeren', 'mithoeren-betroffen', 'mithoeren-missverstanden', 'zettel', 'zettel-da'];

test('nach 60 Tagen ist noch nichts da (Eingewöhnung), die Läufe bis 60 Tage bleiben unberührt', () => {
  jeLauf(BREIT.slice(0, 6), 60, (s) => { assert.equal(s.stimmen, undefined); assert.ok(!s.events.some((e) => NEU.includes(e.type))); assert.ok(s.npcs.every((n) => n.stm === undefined)); });
});

test('Gruppengespräche, Mitgehörtes und Zettel kommen in den meisten Dörfern vor; jedes neue Ereignis hat Akteur, Grund und Ursache', () => {
  const zahl = { gruppe: 0, streit: 0, partei: 0, hoeren: 0, folgen: {}, zettel: 0, zugestellt: 0 };
  const proDorf = jeLauf(BREIT, 120, (s) => {
    const S = s.stimmen; assert.ok(S, 'Zustand vorhanden');
    assert.ok(S.gruppen.length <= MAX_GRUPPEN && S.gehoert.length <= MAX_GEHOERT && S.post.length <= MAX_POST);
    assert.ok(s.events.length <= 2000);
    for (const e of s.events.filter((x) => NEU.includes(x.type))) {
      assert.ok(e.actor && e.reason && !PRON.test(e.text) && !PRON.test(e.reason), `${e.type}: ${e.text} / ${e.reason}`);
      if (e.type !== 'zettel') assert.ok(e.cause != null, `${e.type} braucht eine Ursache`);
      if (e.cause != null && causeChain(s, e.id).length > 1) assert.ok(causeChain(s, e.id).every((k) => k.actor && k.reason));
    }
    for (const g of S.gruppen) assert.ok(g.mit.length >= 3 && g.mit.length <= 4 && g.ev.length >= 1 && g.gespr.length >= 1);
    for (const p of S.post) assert.ok(p.von && p.an && p.text && !PRON.test(p.text), p.text);
    const st = S.st ?? {};
    zahl.gruppe += st.gruppe ?? 0; zahl.streit += st['gruppe-streit'] ?? 0; zahl.partei += st.partei ?? 0; zahl.hoeren += st.mithoeren ?? 0; zahl.zettel += st.zettel ?? 0; zahl.zugestellt += st.zugestellt ?? 0;
    for (const [k, v] of Object.entries(st)) if (k.startsWith('hoeren-')) zahl.folgen[k] = (zahl.folgen[k] ?? 0) + v;
    return { g: st.gruppe ?? 0, h: st.mithoeren ?? 0, z: st.zettel ?? 0 };
  });
  const m = (k) => { const x = mittelSE(proDorf.map((d) => d[k])); return `${x.m.toFixed(1)} (+-${x.se.toFixed(1)}), Dörfer mit mindestens einem: ${proDorf.filter((d) => d[k] > 0).length} von ${proDorf.length}`; };
  console.log(`Gruppen je Dorf: ${m('g')}; davon Streit ${zahl.streit}, Parteinahmen ${zahl.partei}`);
  console.log(`Mithören je Dorf: ${m('h')}; Folgen ${JSON.stringify(zahl.folgen)}`);
  console.log(`Zettel je Dorf: ${m('z')}; zugestellt ${zahl.zugestellt}`);
  const mit = (k) => proDorf.filter((d) => d[k] > 0).length;
  assert.ok(mit('g') >= 12, `Dörfer mit Gruppe ${mit('g')}`);
  assert.ok(mit('h') >= 12, `Dörfer mit Mitgehörtem ${mit('h')}`);
  assert.ok(mit('z') >= 12, `Dörfer mit Zettel ${mit('z')}`);
});

test('Sprache reich und einfach ergeben dieselben Zahlen', () => {
  const lauf = (sp) => { const s = createState(4); s.settings.sprache = sp; advance(s, 75 * DAY); return JSON.stringify([s.stimmen?.st, s.stimmen?.gehoert.map((e) => [e.hoerer, e.art, e.folge]), s.npcs.map((n) => [n.name, n.rel])]); };
  assert.equal(lauf('reich'), lauf('einfach'));
});
