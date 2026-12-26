// Lernendes Gehirn, Bausteine ohne Dorf: lernt eine Aufgabe mit Lagen X/Y und Umkehr, wächst bei anhaltendem Fehler,
// beschneidet tote Einheiten, vergisst im Schlaf das Schwache und behält das Starke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { neuesNetz, vorwaerts, lerne, neueEinheit, beschneide, vergiss, einheiten, lies, schreibe, kodiere, dekodiere } from '../src/core/gehirn/netz.js';
import { wortForm, wortNp } from '../src/core/gehirn/woerter.js';

const X = [1, 1, 0, 0], Y = [1, 0, 1, 0];
const wahl = (net, x) => { const q = vorwaerts(net, x).q; return q[0] >= q[1] ? 0 : 1; };
// Belohnung: in X ist Handlung 0 gut, in Y Handlung 1 (umgekehrt nach der Umkehr)
const lohn = (x, a, um) => ((x === X) === (a === 0)) !== um ? 1 : -1;
function trainiere(net, schritte, um) {
  let bisRichtig = -1;
  for (let i = 0; i < schritte; i++) {
    for (const x of [X, Y]) for (const a of [0, 1]) lerne(net, x, a, lohn(x, a, um), 0.15, 0.05);
    const ok = wahl(net, X) === (um ? 1 : 0) && wahl(net, Y) === (um ? 0 : 1);
    if (ok && bisRichtig < 0) bisRichtig = i + 1;
  }
  return bisRichtig;
}

test('Synthetische Aufgabe: lernt X/Y und passt sich nach der Umkehr an', () => {
  const net = neuesNetz({ z: 7 }, 4, 4, 2);
  const a = trainiere(net, 60, false);
  assert.ok(a > 0 && a < 40, `gelernt nach ${a} Runden`);
  assert.equal(wahl(net, X), 0); assert.equal(wahl(net, Y), 1);
  const b = trainiere(net, 120, true);
  assert.ok(b > 0 && b < 100, `nach der Umkehr umgelernt nach ${b} Runden`);
  assert.equal(wahl(net, X), 1); assert.equal(wahl(net, Y), 0);
});

test('Neubildung: bei anhaltendem Fehler hilft eine neue Einheit, die auf die schwierige Lage anspricht', () => {
  // Zwei Lagen, die die einzige Einheit nicht trennt (sie sieht nur Merkmal 0); Ziel unterschiedlich: der Fehler bleibt
  const A = [1, 1, 0, 0], B = [1, 0, 1, 0], ziel = (x) => (x === A ? 0.8 : -0.8);
  const fehler = (net) => [A, B].reduce((s, x) => s + Math.abs(ziel(x) - vorwaerts(net, x).q[0]), 0) / 2;
  const net = neuesNetz({ z: 3 }, 4, 1, 1, 0.05); schreibe(net, 'w1', 0, [500, 0, 0, 0]);
  for (let i = 0; i < 1000; i++) for (const x of [A, B]) lerne(net, x, 0, ziel(x), 0.1, 0);
  const vorher = fehler(net);
  assert.ok(vorher > 0.5, `anhaltender Fehler ${vorher.toFixed(2)}`);
  neueEinheit({ z: 5 }, net, B);
  assert.equal(einheiten(net), 2);
  for (let i = 0; i < 1000; i++) for (const x of [A, B]) lerne(net, x, 0, ziel(x), 0.1, 0);
  const nachher = fehler(net);
  assert.ok(nachher < vorher * 0.6, `Fehler ${vorher.toFixed(2)} → ${nachher.toFixed(2)}`);
});

test('Beschneiden: tote und doppelte Einheiten fallen weg, die Ausgaben bleiben fast gleich', () => {
  const net = neuesNetz({ z: 11 }, 4, 6, 2);
  for (let i = 0; i < 80; i++) for (const x of [X, Y]) for (const a of [0, 1]) lerne(net, x, a, lohn(x, a, false), 0.15, 0);
  net.nutz[2] = 0; for (let a = 0; a < 2; a++) { const row = [...lies(net, 'w2', a)]; row[2] = 0; schreibe(net, 'w2', a, row); } // tot: trägt nichts bei
  schreibe(net, 'w1', 5, lies(net, 'w1', 1)); // doppelt
  const vor = [X, Y].map((x) => vorwaerts(net, x).q);
  const weg = beschneide(net, { minH: 3 });
  assert.ok(weg.includes(2) && weg.includes(5), `entfernt ${weg}`);
  assert.equal(einheiten(net), 4);
  const nach = [X, Y].map((x) => vorwaerts(net, x).q);
  for (let i = 0; i < 2; i++) for (let a = 0; a < 2; a++) assert.ok(Math.abs(vor[i][a] - nach[i][a]) < 0.01, `Ausgabe ${vor[i][a]} ≈ ${nach[i][a]}`);
  // nie unter die Mindestgröße
  for (let j = 0; j < net.nutz.length; j++) net.nutz[j] = 0;
  beschneide(net, { minH: 3 }); assert.equal(einheiten(net), 3);
});

test('Festigen im Schlaf: starke Gewichte bleiben, schwache schrumpfen und verschwinden', () => {
  const net = neuesNetz({ z: 2 }, 4, 3, 2);
  schreibe(net, 'w2', 0, [900, 20, -1]); schreibe(net, 'w1', 0, [2000, 20, 1, 0]); // Tausendstel
  const n = vergiss(net);
  assert.ok(n >= 3);
  assert.equal(lies(net, 'w2', 0)[0], 900); assert.equal(lies(net, 'w1', 0)[0], 2000);
  assert.ok(Math.abs(lies(net, 'w2', 0)[1]) < 20 && lies(net, 'w2', 0)[2] === 0);
  assert.ok(Math.abs(lies(net, 'w1', 0)[1]) < 20 && lies(net, 'w1', 0)[2] === 0);
});

test('Gewichte als Text: zwei Zeichen je Gewicht, hin und zurück verlustfrei, Grenzen ±2047', () => {
  const row = [0, 1, -1, 999, -2047, 2047, 3000, -5000];
  const s = kodiere(row);
  assert.equal(typeof s, 'string'); assert.equal(s.length, 2 * row.length);
  assert.deepEqual(dekodiere(s), [0, 1, -1, 999, -2047, 2047, 2047, -2048]);
  const net = neuesNetz({ z: 9 }, 4, 3, 2), kopie = JSON.parse(JSON.stringify(net));
  assert.ok(net.w1.every((r) => typeof r === 'string'));
  assert.deepEqual(vorwaerts(kopie, X).q, vorwaerts(net, X).q); // geladen rechnet es genauso
});

test('Eigene Wörter: in allen vier Fällen und beiden Zahlen richtig gebeugt', () => {
  const m = { wort: 'Stillkuling', g: 'm', mehr: 'Stillkulinge', gen: 'Stillkulings' };
  const f = { wort: 'Abendkurung', g: 'f', mehr: 'Abendkurungen', gen: 'Abendkurung' };
  const n = { wort: 'Morgenstillchen', g: 'n', mehr: 'Morgenstillchen', gen: 'Morgenstillchens' };
  assert.deepEqual(['nom', 'gen', 'dat', 'akk'].map((k) => wortNp(m, k, 'def')), ['der Stillkuling', 'des Stillkulings', 'dem Stillkuling', 'den Stillkuling']);
  assert.deepEqual(['nom', 'gen', 'dat', 'akk'].map((k) => wortNp(f, k, 'ein')), ['eine Abendkurung', 'einer Abendkurung', 'einer Abendkurung', 'eine Abendkurung']);
  assert.deepEqual(['nom', 'gen', 'dat', 'akk'].map((k) => wortNp(n, k, 'def')), ['das Morgenstillchen', 'des Morgenstillchens', 'dem Morgenstillchen', 'das Morgenstillchen']);
  assert.deepEqual(['nom', 'gen', 'dat', 'akk'].map((k) => wortNp(m, k, 'def', 'pl')), ['die Stillkulinge', 'der Stillkulinge', 'den Stillkulingen', 'die Stillkulinge']);
  assert.equal(wortForm(n, 'dat', 'pl'), 'Morgenstillchen');
});
