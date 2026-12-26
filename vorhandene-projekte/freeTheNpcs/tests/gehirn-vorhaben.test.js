// Vorhaben über mehrere Tage (src/core/gehirn/vorhaben.js): nur mit Eigensinn; entstehen aus eigener Erfahrung, werden nachts gemessen,
// geschafft oder aufgegeben; wiederholtes Scheitern macht eine Art seltener; ein kleiner gedeckelter Zuschlag bei der Wahl.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { score } from '../src/core/actions.js';
import { isKind } from '../src/core/leben.js';
import { waehle } from '../src/core/gehirn/lernen.js';
import { vorhabenNacht, vorhabenBias, vorhabenZeilen, VH_CAP } from '../src/core/gehirn/vorhaben.js';
import { D, M } from '../src/core/gehirn/erleben.js';
import { gehirnBericht } from '../src/core/gehirn/bericht.js';

const DAY = 1440;
function szene(es = true) {
  const s = createState(4); s.settings.eigensinn = es ? 'an' : 'aus';
  advance(s, 3 * DAY);
  const n = s.npcs.find((x) => !isKind(x) && x.gehirn), g = n.gehirn;
  if (es) g.es = 1; else delete g.es;
  g.n = Math.max(g.n, 100); g.eh = {}; g.beg = []; g.regeln = []; delete g.vh;
  for (const k of Object.keys(n.rel)) n.rel[k].affection = 95; // keine Freundschaftsvorhaben, damit nur das Geld zählt
  return { s, n, g };
}
const neue = (s, von) => s.events.filter((e) => e.id > von && e.type === 'eigenes-vorhaben');

test('Knapp bei Kasse: ein Vorhaben „Geld sparen“ entsteht mit Messgröße, Ziel und Frist; geschafft gibt Ereignis, Stolz und Erinnerung', () => {
  const { s, n, g } = szene();
  n.money = 30; vorhabenNacht(s, n, g); vorhabenNacht(s, n, g); // zwei knappe Nächte
  assert.equal(g.vh.l.length, 1);
  const v = g.vh.l[0];
  assert.equal(v.k, 'geld'); assert.equal(v.s, 30); assert.ok(v.z > v.s);
  const tage = (v.b - v.t) / DAY; assert.ok(tage >= 5 && tage <= 15, `Frist ${tage}`);
  let e = s.events.at(-1);
  assert.equal(e.type, 'eigenes-vorhaben'); assert.equal(e.actor, n.name); assert.ok(e.reason);
  assert.match(e.text, new RegExp(`^${n.name} nimmt sich vor, in den nächsten ${tage} Tagen Geld zu sparen`));
  assert.ok(vorhabenZeilen(s, g).some((z) => /Geld sparen/.test(z)));
  assert.ok(gehirnBericht(s).some((z) => /Laufende Vorhaben: .*Geld sparen/.test(z)), 'Zeile im Gehirn-Bericht');
  // Fortschritt wird nachts gemessen
  const von = s.events.at(-1).id;
  s.t += DAY; n.money = v.s + Math.floor((v.z - v.s) / 2); vorhabenNacht(s, n, g);
  assert.equal(g.vh.l[0].w, n.money); assert.equal(neue(s, von).length, 0, 'halb geschafft: noch kein Urteil');
  const stolz = n.feelings?.stolz ?? 0;
  s.t += DAY; n.money = v.z + 5; vorhabenNacht(s, n, g);
  e = neue(s, von)[0];
  assert.ok(e && /hat das Vorhaben „Geld sparen“ geschafft/.test(e.text) && e.actor === n.name && e.reason, JSON.stringify(e));
  assert.equal(g.vh.l.length, 0); assert.equal(g.vh.ok, 1);
  assert.ok(n.feelings.stolz > stolz, 'Belohnung: Stolz (zählt ins Wohlbefinden und damit ins Lernen)');
  assert.ok(n.mem.episodes.some((x) => x.kind === 'vorhaben' && /geschafft/.test(x.text)));
  assert.deepEqual(JSON.parse(JSON.stringify(g.vh)), g.vh, 'reines JSON');
});

test('Frist verpasst: halb geschafft wird einmal neu angesetzt, sonst aufgegeben; wiederholt gescheitert wird seltener gewählt', () => {
  const { s, n, g } = szene();
  n.money = 30; vorhabenNacht(s, n, g); vorhabenNacht(s, n, g);
  let v = g.vh.l[0], von = s.events.at(-1).id;
  s.t = v.b; n.money = v.s + Math.ceil((v.z - v.s) * 0.6); vorhabenNacht(s, n, g);
  assert.match(neue(s, von)[0].text, /setzt das Vorhaben „Geld sparen“ noch einmal an/);
  assert.equal(v.r, 1); assert.ok(v.b > s.t);
  von = s.events.at(-1).id; s.t = v.b; n.money = 30; vorhabenNacht(s, n, g);
  const e = neue(s, von)[0];
  assert.ok(e && /gibt das Vorhaben „Geld sparen“ auf/.test(e.text) && e.actor === n.name && /Frist/.test(e.reason));
  assert.equal(g.vh.f.geld, 1); assert.equal(g.vh.aus, 1);
  // Nach wiederholtem Scheitern nimmt man sich das nicht mehr so leicht vor, obwohl es wieder knapp ist
  g.vh.f.geld = 5; g.vh.t = -1e9; g.vh.k = 4; von = s.events.at(-1).id; s.t += 3 * DAY; vorhabenNacht(s, n, g);
  assert.equal(g.vh.l.length, 0); assert.equal(neue(s, von).length, 0);
  g.vh.f.geld = 0; g.vh.k = 4; vorhabenNacht(s, n, g);
  assert.equal(g.vh.l[0]?.k, 'geld', 'ohne Fehlschläge wieder');
});

test('Einfluss auf die Wahl: kleiner Zuschlag mit Deckel, nur für passende Handlungen, im Nullsummen-Umordnen', () => {
  const { s, n, g } = szene();
  g.vh = { l: [{ k: 'geld', p: null, s: 30, z: 90, w: 30, t: s.t, b: s.t + 10 * DAY, r: 0 }, { k: 'freund', p: g.slots[0], s: 10, z: 20, w: 10, t: s.t, b: s.t + 12 * DAY, r: 0 }], f: {}, ok: 0, aus: 0, k: 0, a: [0, 0], t: s.t };
  const x = Array(D).fill(0); x[M.person] = 1;
  assert.ok(vorhabenBias(g, 'work', x) > 0); assert.equal(vorhabenBias(g, 'relax', x), 0);
  assert.ok(vorhabenBias(g, 'social', x) <= VH_CAP && vorhabenBias(g, 'social', x) > vorhabenBias(g, 'social', Array(D).fill(0)), 'die Person in der Nähe zählt mehr, gedeckelt');
  // In waehle: gleiche Lage einmal mit, einmal ohne Vorhaben (an einem Werktag um 10 Uhr)
  s.t = Math.ceil(s.t / DAY) * DAY + 10 * 60; n.needs = { hunger: 80, energy: 80, social: 60, fun: 60 }; n.money = 200; n.action = 'wander'; n.lock = 0;
  const lauf = (mit) => { const k = structuredClone(s), m = k.npcs.find((o) => o.name === n.name); if (!mit) delete m.gehirn.vh; delete m.gehirn.lz; m.scores = score(k, m); waehle(k, m, m.gehirn); return m.gehirn.lz.b; };
  const mit = lauf(true), ohne = lauf(false), avail = Object.keys(mit);
  assert.ok((mit.work ?? 0) > (ohne.work ?? 0), `Arbeit mit ${mit.work}, ohne ${ohne.work}`);
  assert.ok((mit.work ?? 0) - (ohne.work ?? 0) <= VH_CAP + 1e-9);
  const summe = (b) => avail.reduce((a, k) => a + (b[k] ?? 0), 0);
  assert.ok(Math.abs(summe(mit) - summe(ohne)) < 0.02, 'Nullsumme bleibt (bis auf Rundung und Schutzregeln)');
});

test('Ohne Eigensinn: kein Vorhaben, kein Feld; Abschalten räumt das Feld weg', () => {
  const { s, n, g } = szene(false);
  n.money = 30; for (let i = 0; i < 4; i++) vorhabenNacht(s, n, g);
  assert.equal(g.vh, undefined);
  const a = createState(6); a.settings.eigensinn = 'aus'; advance(a, 3 * DAY);
  assert.ok(a.npcs.every((x) => !x.gehirn || x.gehirn.vh === undefined));
  assert.ok(!a.events.some((e) => e.type === 'eigenes-vorhaben'));
  const b = szene(true); b.n.money = 30; vorhabenNacht(b.s, b.n, b.g); vorhabenNacht(b.s, b.n, b.g); assert.ok(b.g.vh);
  b.s.settings.eigensinn = 'aus'; b.n.scores = score(b.s, b.n); waehle(b.s, b.n, b.g);
  assert.equal(b.g.vh, undefined, 'Eigensinn aus: Feld gelöscht');
});
