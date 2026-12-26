// Körpergefühl: Signale aus Wetter, Tageszeit und Lage; Kälte führt zum Wärmesuchen; Schmerz macht vorsichtig und klingt ab;
// Dunkelheit wirkt nach Wesen; Lieblingsort entsteht; Zusatzsignale von außen kommen in der Entdeckungs-Schicht an.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { weltteileStep } from '../src/core/weltteile.js';
import { koerperMelde } from '../src/core/koerper.js';
import { pruefeKoerper } from '../src/core/koerper-basis.js';
import { lieblingsort, ortText } from '../src/core/koerper-ort.js';
import { score } from '../src/core/sim.js';
import { bereich } from '../src/core/entdecken/index.js';
import { DAY } from './helpers.js';

const npc = (s, name) => s.npcs.find((n) => n.name === name);
// Eine Runde von 5 Spielminuten für die Körper- und Sinnesteile (ohne den Rest des Dorfes)
const runden = (s, n) => { for (let i = 0; i < n; i++) { s.t += 5; weltteileStep(s); } };
const draussen = (s, n, x, y, aktion = 'relax') => { n.x = x; n.y = y; n.action = aktion; n.arrived = true; n.lock = 999; n.target = null; };
const tagZeit = (s, stunde) => { s.t = Math.floor(s.t / DAY) * DAY + stunde * 60; };

test('Signale: Regen macht nass, drinnen bleibt es trocken; Nacht macht dunkel; Gedränge wirkt auf Enge', () => {
  const s = createState(3); s.wetter = { art: 'regen', seit: s.t }; tagZeit(s, 12);
  const m = npc(s, 'Mara'), b = npc(s, 'Bertram');
  draussen(s, m, 700, 500); b.x = 135; b.y = 70; b.action = 'work'; b.arrived = true; b.lock = 999; // Bäckerei
  runden(s, 12);
  assert.ok(m.koerper.naesse > 0.6, `draußen nass ${m.koerper.naesse}`);
  assert.ok(b.koerper.naesse < 0.1, `drinnen trocken ${b.koerper.naesse}`);
  tagZeit(s, 23); runden(s, 3);
  assert.ok(m.koerper.licht < 0.2, 'nachts draußen dunkel');
  for (const o of s.npcs) if (o !== m) { o.x = m.x + 10; o.y = m.y + 10; }
  runden(s, 3);
  assert.ok(m.koerper.enge >= 0.6, `Gedränge ${m.koerper.enge}`);
});

test('Kälte: wer draußen friert, sucht Wärme (Feuerstelle), nutzt sie und hat einen Grund im Ereignis', () => {
  const s = createState(2); s.wetter = { art: 'sturm', seit: s.t }; tagZeit(s, 22);
  const m = npc(s, 'Mara'); draussen(s, m, 470, 330, 'social'); m.needs.fun = 90; m.needs.social = 90;
  let genutzt = null;
  for (let i = 0; i < 40 && !genutzt; i++) { advance(s, 5); m.lock = 999; if (m.nutzt?.art === 'waermen') genutzt = m.nutzt; }
  assert.ok(genutzt, 'geht zur Wärmequelle');
  assert.match(genutzt.grund, /Kälte/, 'die Nutzung hat einen Grund');
  const vor = m.koerper.kaelte; advance(s, 30); m.lock = 999;
  assert.ok(m.koerper.kaelte < vor, `Wärme lindert: ${vor} → ${m.koerper.kaelte}`);
  for (let tag = 0; tag < 8 && !s.events.some((e) => e.type === 'koerper-kaelte' && e.actor === 'Mara'); tag++) { s.t += DAY; tagZeit(s, 22); s.wetter = { art: 'sturm', seit: s.t }; draussen(s, m, 600, 330, 'social'); delete m.suche; delete m.nutzt; if (m.koerper) delete m.koerper.m; runden(s, 8); } // Ereignisse sind gedrosselt: an einem der nächsten Tage kommt eines
  const ev = s.events.find((e) => e.type === 'koerper-kaelte' && e.actor === 'Mara');
  assert.ok(ev && /Kälte/.test(ev.reason) && /sucht Wärme/.test(ev.reason), 'Ereignis mit Grund');
  assert.ok(s.dinge.find((d) => d.id === genutzt.id).kann.includes('waermen'));
});

test('Schmerz: von außen gemeldet macht er vorsichtig (meidet den Ort), schlechtere Stimmung, und klingt von selbst ab', () => {
  const s = createState(4); tagZeit(s, 12); const m = npc(s, 'Jonas'); draussen(s, m, 760, 500);
  runden(s, 2);
  const vor = score(s, m).relax;
  koerperMelde(s, m, { schmerz: 0.8 }); runden(s, 1);
  assert.ok(m.koerper.meidet?.length, 'merkt sich, was wehgetan hat');
  assert.equal(m.koerper.meidet[0].art, 'ort');
  assert.ok(s.events.some((e) => e.type === 'koerper-schmerz' && e.actor === 'Jonas' && /Schmerz/.test(e.reason)));
  assert.ok(m.feelings.angst > 0, 'ist vorsichtig');
  s.t += 5; weltteileStep(s); // die Zahlen der Nutzenwerte hängen von der Lage ab: nur prüfen, dass der Park gemieden wird
  assert.ok(score(s, m).relax < vor + 0.2, 'Entspannen im Park gedämpft');
  runden(s, 60);
  assert.ok(m.koerper.schmerz < 0.05, `klingt ab: ${m.koerper.schmerz}`);
  advance(s, 3 * DAY); assert.equal(m.koerper.meidet, undefined, 'das Meiden läuft nach zwei Tagen ab');
});

test('Dunkelheit wirkt nach Wesen: der Ängstliche allein ist mulmiger als der Grantige, zu zweit weniger', () => {
  const s = createState(5); tagZeit(s, 23);
  const a = npc(s, 'Ilka'), b = npc(s, 'Bertram'); a.trait = 'ängstlich, schüchtern'; b.trait = 'grantig, Einzelgänger';
  for (const o of s.npcs) { o.x = 0; o.y = 0; o.action = 'sleep'; o.arrived = true; o.lock = 999; }
  draussen(s, a, 300, 100, 'wander'); draussen(s, b, 600, 100, 'wander'); // weit auseinander: beide allein
  runden(s, 6);
  assert.ok(a.feelings.angst > b.feelings.angst * 2 && a.feelings.angst > 3, `Ilka ${a.feelings.angst} gegen Bertram ${b.feelings.angst}`);
  const zu = npc(s, 'Otto'); draussen(s, zu, 305, 100, 'wander'); const k = a.feelings.angst; runden(s, 6); // jetzt ist Otto dabei
  assert.ok(a.feelings.angst - k < k, `zu zweit weniger Angst (vorher ${k}, danach ${a.feelings.angst})`);
});

test('Lieblingsort: wer oft am Brunnen in der Sonne ist, bekommt ihn als Lieblingsort', () => {
  const s = createState(6); s.wetter = { art: 'sonnig', seit: s.t }; tagZeit(s, 17);
  const m = npc(s, 'Selin'); for (const o of s.npcs) if (o !== m) { o.x = 0; o.y = 0; o.action = 'sleep'; o.arrived = true; o.lock = 999; }
  draussen(s, m, 782, 452, 'relax'); s.dinge = null; // Startdinge entstehen im ersten Schritt
  runden(s, 14);
  const l = lieblingsort(m);
  assert.ok(l, 'ein Lieblingsort ist entstanden');
  assert.match(ortText(s, l.key), /am Brunnen in der Abendsonne/);
});

test('Zusatzsignal von außen (x_<name>): höchstens 6, geprüft, und die Entdeckungs-Schicht bildet daraus eine eigene Empfindung', () => {
  const s = createState(1); s.settings.entdecken = 'an'; const m = npc(s, 'Mara');
  assert.ok(pruefeKoerper(s, { typ: 'koerper', wer: 0, x_schwindel: 2 })[1], 'Wert über 1 abgelehnt');
  assert.ok(pruefeKoerper(s, { typ: 'koerper', wer: 0, Kaelte: 0.2 })[1], 'Großschreibung abgelehnt');
  for (const z of ['a', 'b', 'c', 'd', 'e', 'f']) koerperMelde(s, m, pruefeKoerper(s, { [`x_${z}`]: 0.1 })[0]);
  assert.equal(s.koerperX.length, 6);
  assert.ok(pruefeKoerper(s, { typ: 'koerper', wer: 0, x_noch: 0.5 })[1], 'ein siebtes Zusatzsignal wird abgelehnt');
  s.koerperX = []; delete m.koerper;
  for (let i = 0; i < 150; i++) { koerperMelde(s, m, { x_schwindel: 0.9 }); advance(s, 10); m.lock = 999; }
  const F = m.entd?.b?.empfindung; assert.ok(F, 'Erfahrungen im Bereich Empfindung');
  const alsZahlen = (p) => p.split(',').map((v) => +v / 100);
  assert.ok(F.k.some((h) => (alsZahlen(h.p)[12] ?? 0) >= 0.5), 'der Zusatzwert steckt in einer Häufung');
  assert.ok(bereich('empfindung').namenVon(s).includes('schwindel'), 'das Wort für das Merkmal ist da');
});

test('Zusatzsignal: keine Meldung ohne Schalter koerper', () => {
  const s = createState(1); s.settings.koerper = 'aus'; const m = npc(s, 'Mara');
  assert.equal(koerperMelde(s, m, { kaelte: 0.5 }), false); assert.equal(m.koerper, undefined);
});
