// Jahreslauf, Teil 1: ein ganzes Jahr läuft; jede Jahreszeit kommt vor und färbt Wetter, Licht und Kälte; Ernte, Vorrat, Winter; niemand verhungert.
// Ein Spieljahr hat 24 Tage (6 je Jahreszeit). Bilanzen über 12 Startzahlen, 48 Tage (zwei Jahre); Messwerte stehen bei den Grenzen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { zeitInfo } from '../src/core/jahr-basis.js';
import { lichtGrenzen, kaelteZuschlag } from '../src/core/jahr-zeit.js';
import { ziele } from '../src/core/koerper-basis.js';
import { run, DAY } from './helpers.js';

const SEEDS12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const proben = new Map();
// Je Tag eine Probe (über helpers.run mit onDay, zwischengespeichert): Jahreszeit, Wetter, Vorrat, Ernte, Hungrige
function abtasten(seed, tage) {
  const key = `${seed}:${tage}`; if (proben.has(key)) return proben.get(key);
  const out = [];
  const s = run(seed, tage, (st, d) => {
    out.push({ tag: d, z: zeitInfo(st).z, wetter: st.wetter?.art, essen: st.npcs.reduce((a, n) => a + (n.vorrat?.e ?? 0), 0), holz: st.npcs.reduce((a, n) => a + (n.vorrat?.h ?? 0), 0), geerntet: st.jahr?.st?.geerntet ?? 0, hungrig: st.npcs.filter((n) => n.needs.hunger < 20).length });
  });
  const r = { s, proben: out }; proben.set(key, r); return r;
}
const summe = (l) => l.reduce((a, b) => a + b, 0);

test('Ein ganzes Jahr läuft für Startzahlen 1 bis 3 ohne Fehler: vier Jahreszeiten, Natur, Vorrat und Ereignisse mit Urheber und Grund', () => {
  for (const seed of [1, 2, 3]) {
    const { s, proben: p } = abtasten(seed, 30);
    assert.deepEqual([...new Set(p.map((x) => x.z))].sort(), [0, 1, 2, 3], `Startzahl ${seed}: nicht alle Jahreszeiten`);
    assert.ok(s.natur && s.jahr, 'Natur und Jahr angelegt');
    assert.ok(s.events.filter((e) => e.type === 'jahreszeit').length >= 1);
    for (const e of s.events.filter((x) => /^(jahreszeit|ernte|feuer|vorrat-|feiertag-|bau-|erster-schnee)/.test(x.type))) assert.ok(e.actor && e.reason, e.type);
  }
});

test('Jede Jahreszeit färbt das Wetter: Sonne im Sommer häufiger als im Winter, Regen (Schnee) im Winter häufiger als im Sommer', () => {
  const w = [{}, {}, {}, {}];
  for (const seed of SEEDS12) for (const x of abtasten(seed, 48).proben) w[x.z][x.wetter] = (w[x.z][x.wetter] || 0) + 1;
  const anteil = (z, k) => (w[z][k] || 0) / summe(Object.values(w[z]));
  console.log('Wetter je Jahreszeit (Anteil sonnig/regen):', [0, 1, 2, 3].map((z) => `${anteil(z, 'sonnig').toFixed(2)}/${anteil(z, 'regen').toFixed(2)}`).join('  '));
  // gemessen (12 Startzahlen, 48 Tage), Anteil sonnig/regen: Frühling 0,20/0,30, Sommer 0,46/0,19, Herbst 0,17/0,19, Winter 0,13/0,30
  assert.ok(anteil(1, 'sonnig') > 1.3 * anteil(3, 'sonnig'), 'Sommer sonniger als Winter');
  assert.ok(anteil(3, 'regen') > 1.2 * anteil(1, 'regen'), 'Winter regnerischer als Sommer');
});

test('Licht und Kälte folgen der Jahreszeit: im Winter früher dunkel und kälter als im Sommer (gleiche Lage, gleiches Wetter)', () => {
  const s = createState(2); advance(s, 3 * DAY); const n = s.npcs[0]; s.wetter = { ...(s.wetter ?? {}), art: 'bewoelkt' };
  n.x = 470; n.y = 295; n.action = 'wander'; n.arrived = true; delete n.nutzt; // draußen auf dem Platz
  const werte = [];
  for (const z of [1, 3]) {
    s.t = (Math.floor(s.t / (24 * DAY)) * 24 + z * 6 + 2) * DAY + 17.5 * 60; assert.equal(zeitInfo(s).z, z);
    const zi = ziele(s, n); werte.push({ licht: zi.licht, kaelte: zi.kaelte, zuschlag: kaelteZuschlag(s), grenzen: lichtGrenzen(s) });
  }
  const [sommer, winter] = werte;
  assert.ok(winter.grenzen[1] < sommer.grenzen[1] && winter.grenzen[0] > sommer.grenzen[0], 'kürzerer Tag im Winter');
  assert.ok(winter.licht < sommer.licht, `Licht Winter ${winter.licht} < Sommer ${sommer.licht}`);
  assert.ok(winter.kaelte > sommer.kaelte && winter.zuschlag > sommer.zuschlag, `Kälte Winter ${winter.kaelte} > Sommer ${sommer.kaelte}`);
});

test('Es wird geerntet und ein Vorrat entsteht (12 Startzahlen, zwei Jahre)', () => {
  const g = SEEDS12.map((sd) => abtasten(sd, 48).s.jahr.st.geerntet ?? 0), maxEssen = SEEDS12.map((sd) => Math.max(...abtasten(sd, 48).proben.map((x) => x.essen)));
  console.log('geerntet je Startzahl:', g.join(' '), '| größter Vorrat Essen im Dorf:', maxEssen.join(' '));
  assert.ok(g.every((x) => x >= 60), `Ernten ${g}`);
  // gemessen: Ernten 120 bis 147, größter Vorrat 4 bis 8 (Essenseinheiten im ganzen Dorf, Mitternachtsproben); Hungerphasen an 35, aus 77 (6 Startzahlen)
  assert.ok(maxEssen.every((x) => x >= 3), `Vorrat ${maxEssen}`);
});

test('Im Winter wird vom Vorrat gegessen, Holz nährt das Feuer; der Vorrat ist im Winter kleiner als im Herbst', () => {
  let winter = 0, herbst = 0, hn = 0, wn = 0;
  for (const sd of SEEDS12) {
    const { s, proben: p } = abtasten(sd, 48);
    assert.ok((s.jahr.st.ausVorratWinter ?? 0) >= 5, `Startzahl ${sd}: im Winter vom Vorrat gegessen ${s.jahr.st.ausVorratWinter}`);
    assert.ok((s.jahr.st.feuer ?? 0) >= 10, 'Feuer mit Holz');
    for (const x of p) { if (x.z === 2) { herbst += x.essen; hn++; } if (x.z === 3) { winter += x.essen; wn++; } }
  }
  console.log(`Vorrat Essen im Dorf je Tag: Herbst ${(herbst / hn).toFixed(1)}, Winter ${(winter / wn).toFixed(1)}`);
  assert.ok(winter / wn < herbst / hn, 'Winter zehrt den Herbstvorrat auf');
});

test('Niemand verhungert wegen des Jahreslaufs: Hungerphasen mit Jahreslauf höchstens 1,5-mal so viele wie ohne, nie alle Bewohner zugleich hungrig', () => {
  let an = 0, aus = 0;
  for (const sd of SEEDS12.slice(0, 6)) {
    an += abtasten(sd, 48).s.needStats.hunger;
    const s = createState(sd); s.settings.jahr = 'aus'; advance(s, 48 * DAY); aus += s.needStats.hunger;
    assert.ok(abtasten(sd, 48).proben.every((x) => x.hungrig < abtasten(sd, 48).s.npcs.length), 'nie alle zugleich hungrig');
  }
  console.log(`Hungerphasen (6 Startzahlen, 48 Tage): an ${an}, aus ${aus}`);
  assert.ok(an <= aus * 1.5, `an ${an}, aus ${aus}`);
});

test("'reich' und 'einfach' ergeben dieselben Zahlen (der Jahreslauf entscheidet nie nach Wortlaut)", () => {
  const f = (sprache) => { const s = createState(3); s.settings.sprache = sprache; advance(s, 30 * DAY); return JSON.stringify({ n: s.npcs.map((n) => [n.x, n.y, n.money, n.vorrat]), j: s.jahr?.st, natur: s.natur, ding: s.dinge?.length, t: s.t }); };
  assert.equal(f('reich'), f('einfach'));
});
