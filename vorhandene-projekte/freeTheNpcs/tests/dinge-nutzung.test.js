// Dinge in der Welt: bemerken, aus Neugier oder Bedürfnis ausprobieren, Erfahrung und Lieblingsding, besetzt (Warten, Ausweichen, Streit),
// Abschauen, Meldung an die Entdeckungs-Schicht, Startdinge, Eingabeprüfung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/sim.js';
import { weltteileStep } from '../src/core/weltteile.js';
import { beginne, lieblingsding, MAX_ERF } from '../src/core/dinge-nutzung.js';
import { legeAn, aendere, entferne, pruefeDing, KANN, MAX_DINGE, findeDing, initDinge } from '../src/core/dinge-basis.js';
import { peekRelation } from '../src/core/relations.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
const runden = (s, n, bis = () => false) => { for (let i = 0; i < n && !bis(); i++) { s.t += 5; weltteileStep(s); } };
const setze = (n, x, y, aktion = 'relax') => { n.x = x; n.y = y; n.action = aktion; n.arrived = true; n.lock = 999; n.target = null; n.bubble = null; };
function welt(seed = 3) {
  const s = createState(seed); s.wetter = { art: 'sonnig', seit: s.t }; s.t = Math.floor(s.t / DAY) * DAY + 14 * 60; initDinge(s);
  for (const o of s.npcs) { setze(o, 20, 20, 'sleep'); o.needs.energy = 90; }
  return s;
}
const dingBei = (s, x, y) => s.dinge.find((d) => d.x === x && d.y === y);

test('Start: der Kern legt Dinge an den Orten an (Bank und Brunnen im Park, Ofen in der Bäckerei, Feuerstelle am Marktplatz), ohne Zufall', () => {
  const a = createState(1), b = createState(2); initDinge(a); initDinge(b);
  assert.deepEqual(a.dinge, b.dinge, 'unabhängig von der Startzahl');
  const art = (x) => a.dinge.filter((d) => d.art === x);
  assert.ok(art('bank').length >= 2 && art('brunnen').length && art('ball').length && art('ofen').length && art('feuerstelle').length);
  assert.ok(a.dinge.length <= MAX_DINGE && a.dinge.every((d) => d.quelle === 'kern' && d.kann.every((k) => KANN.includes(k))));
  assert.equal(a.rng, createState(1).rng, 'der Haupt-Zufallsstrom bleibt unberührt');
});

test('Ein neugieriges Wesen bemerkt ein Ding, probiert es aus Neugier aus, merkt sich die Erfahrung (mit Grund im Ereignis)', () => {
  const s = welt(), m = npc(s, 'Selin'); setze(m, 690, 400); m.blick = 0; m.needs.fun = 40; m.needs.energy = 40;
  runden(s, 60, () => Object.keys(m.dinge ?? {}).length > 0);
  const id = Object.keys(m.dinge ?? {})[0]; assert.ok(id, 'hat etwas ausprobiert');
  const ev = s.events.find((e) => e.type === 'dinge-probiert' && e.actor === 'Selin');
  assert.ok(ev && /neugierig|Lust|müde|gesehen/.test(ev.reason), ev?.reason);
  runden(s, 12, () => !m.nutzt);
  assert.ok(m.dinge[id].n >= 1 && Number.isFinite(m.dinge[id].w), 'Erfahrung: wie oft, wie es ging');
});

test('Wer ein Ding oft nutzt und es mag, hat ein Lieblingsding; die Erfahrung bleibt auf wenige Dinge gedeckelt; Meldung an die Entdeckungs-Schicht', () => {
  const s = welt(); s.settings.entdecken = 'an'; const m = npc(s, 'Jonas'); setze(m, 700, 400); m.blick = 0;
  for (let i = 0; i < 400; i++) { m.needs.energy = 20; m.needs.fun = 30; m.lock = 999; m.action = 'relax'; runden(s, 1); if (lieblingsding(m) && i > 150) break; }
  const l = lieblingsding(m); assert.ok(l && l.n >= 3 && l.w >= 0.2, `Lieblingsding: ${JSON.stringify(l)}`);
  assert.ok(Object.keys(m.dinge).length <= MAX_ERF, 'gedeckelt');
  const w = Object.entries(m.entd?.welt ?? {}).filter(([k]) => k.startsWith('ding:')); assert.ok(w.length && Object.keys(w[0][1].tun).length, 'Nutzung bei der Entdeckungs-Schicht angekommen');
  assert.ok(m.mem.episodes.some((e) => e.kind === 'ding'), 'eine Erinnerung an das erste schöne Mal');
});

test('Besetzt: wer das begehrte Ding besetzt findet, wartet, weicht aus oder streitet (Gereizte), mit Folge für die Beziehung', () => {
  const s = welt(); const sofa = legeAn(s, { art: 'sofa', name: 'Sofa', x: 650, y: 360, kann: ['ruhen'] }).ding;
  const a = npc(s, 'Otto'), b = npc(s, 'Selin'); setze(a, 650, 360); setze(b, 600, 360); b.blick = 0; b.needs.energy = 8; b.needs.fun = 30;
  beginne(s, a, sofa, 'ruhen', 'ist müde'); a.nutzt.bis = s.t + 600; runden(s, 2); assert.ok(a.nutzt.da, 'Otto liegt schon da');
  runden(s, 50, () => b.warte);
  assert.equal(b.warte?.id, sofa.id, 'Selin wartet'); assert.ok(s.events.some((e) => e.type === 'dinge-warten' && e.actor === 'Selin' && /besetzt/.test(e.reason)));
  runden(s, 5, () => b.warte?.aus); assert.ok(b.warte?.aus, 'nach einer Viertelstunde weicht Selin aus');
  assert.ok(!b.nutzt, 'und nutzt es nicht');
  // Gereizte streiten
  const c = npc(s, 'Bertram'); setze(c, 600, 360); c.blick = 0; c.needs.energy = 5; c.needs.fun = 30; c.grudge = 2; c.feelings.aerger = 60;
  const vorher = peekRelation(a.rel, 'Bertram').affection;
  for (let i = 0; i < 80 && !s.events.some((e) => e.type === 'dinge-streit'); i++) { c.feelings.aerger = 60; delete c.warte; runden(s, 1); }
  const st = s.events.find((e) => e.type === 'dinge-streit'); assert.ok(st && st.actor === 'Bertram' && st.about === 'Otto', 'Streit um das Sofa');
  assert.match(st.reason, /besetzt|schon dort/);
  assert.ok(peekRelation(c.rel, 'Otto').affection < 0 && peekRelation(a.rel, 'Bertram').affection < vorher, 'die Beziehung leidet auf beiden Seiten');
});

test('Warten lohnt sich: wird das Ding frei, nutzt der Wartende es und sagt, dass er gewartet hat', () => {
  const s = welt(); const sofa = legeAn(s, { art: 'sofa', name: 'Sofa', x: 650, y: 360, kann: ['ruhen'] }).ding;
  const a = npc(s, 'Otto'), b = npc(s, 'Selin'); setze(a, 650, 360); setze(b, 620, 360); b.blick = 0; b.needs.energy = 5;
  beginne(s, a, sofa, 'ruhen', 'ist müde'); a.nutzt.bis = s.t + 12; runden(s, 2);
  runden(s, 40, () => b.nutzt?.grund?.includes('gewartet'));
  assert.match(b.nutzt?.grund ?? '', /gewartet/);
});

test('Abschauen: wer sieht, wie ein anderer ein Ding mit Freude nutzt, probiert es eher', () => {
  const s = welt(); const ball = dingBei(s, 860, 520); const a = npc(s, 'Otto'), b = npc(s, 'Bertram');
  setze(a, 860, 520); setze(b, 800, 520); b.blick = 0; a.needs.fun = 10; b.needs.fun = 60;
  beginne(s, a, ball, 'spielen', 'hat Lust zu spielen'); a.nutzt.bis = s.t + 400;
  runden(s, 8, () => b.abschau || b.nutzt);
  assert.equal((b.abschau ?? b.nutzt) != null, true, 'Bertram hat es gesehen');
  runden(s, 80, () => b.nutzt?.id === ball.id);
  if (b.nutzt?.id === ball.id) assert.match(b.nutzt.grund, /gesehen, wie Otto/);
  assert.ok(b.abschau?.von === 'Otto' || /gesehen, wie Otto/.test(b.nutzt?.grund ?? ''));
});

test('Abschauen braucht Sicht: wer mit dem Rücken steht, schaut nichts ab', () => {
  const s = welt(); const ball = dingBei(s, 860, 520); const a = npc(s, 'Otto'), b = npc(s, 'Bertram');
  setze(a, 860, 520); setze(b, 800, 520); b.blick = 180; a.needs.fun = 10; b.needs.fun = 60; // Bertram schaut nach Westen, Otto steht im Osten
  beginne(s, a, ball, 'spielen', 'hat Lust zu spielen'); a.nutzt.bis = s.t + 400;
  runden(s, 8); assert.equal(b.abschau, undefined);
});

test('Dinge von außen: strenge Prüfung, anlegen (auch doppelt gemeldet), ändern, entfernen, höchstens 60', () => {
  const s = welt(); const ok = { id: 'mc:1,64,2', art: 'lagerfeuer', name: 'Lagerfeuer', x: 100, y: 200, kann: ['waermen'] };
  const vor = JSON.stringify(s.dinge);
  for (const m of [{ ...ok, x: -1 }, { ...ok, x: 'a' }, { ...ok, art: '' }, { ...ok, art: 'a<b' }, { ...ok, kann: [] }, { ...ok, kann: ['fliegen'] }, { ...ok, kann: ['sitzen', 'sitzen'] }, { ...ok, kann: 'sitzen' },
    { ...ok, id: 'ungültig id!' }, { ...ok, besitzer: 'Niemand' }, { ...ok, zustand: 5 }, { ...ok, name: 'x'.repeat(40) }, { ...ok, art: undefined }]) {
    assert.ok(legeAn(s, m).fehler, JSON.stringify(m)); assert.equal(JSON.stringify(s.dinge), vor, 'Fehler ändern nichts');
  }
  const r = legeAn(s, ok); assert.ok(r.neu && r.ding.quelle === 'welt'); assert.equal(legeAn(s, { ...ok, x: 120 }).neu, false, 'dieselbe id aus der Welt: aktualisiert'); assert.equal(findeDing(s, ok.id).x, 120);
  assert.ok(legeAn(s, { ...ok, id: 'k1' }).fehler, 'eine id des Kerns wird nicht überschrieben');
  assert.ok(aendere(s, 'k99', { x: 5 }).fehler); assert.ok(aendere(s, ok.id, { x: 2000 }).fehler); assert.equal(aendere(s, ok.id, { zustand: 'brennt' }).ding.zustand, 'brennt');
  assert.ok(s.events.some((e) => e.type === 'ding-welt'), 'Ereignis, von der Welt gemeldet');
  assert.ok(entferne(s, ok.id).ding); assert.ok(entferne(s, ok.id).fehler);
  for (let i = 0; s.dinge.length < MAX_DINGE; i++) assert.ok(legeAn(s, { ...ok, id: `w${i}` }).ding);
  assert.ok(legeAn(s, { ...ok, id: 'zuviel' }).fehler); assert.equal(s.dinge.length, MAX_DINGE);
  assert.deepEqual(pruefeDing(s, { art: 'a', x: 1, y: 1, kann: ['sitzen'] })[1], null);
});

test('Ding verschwindet: laufende Nutzung, Warten und Erfahrung gehen mit', () => {
  const s = welt(); const d = legeAn(s, { art: 'bank', name: 'Bank', x: 300, y: 300, kann: ['sitzen'] }).ding; const a = npc(s, 'Otto');
  setze(a, 300, 300); beginne(s, a, d, 'sitzen', 'ist müde'); a.dinge = { [d.id]: { n: 2, w: 0.3 } }; entferne(s, d.id);
  assert.equal(a.nutzt, undefined); assert.equal(a.dinge[d.id], undefined);
});
