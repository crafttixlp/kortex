// Lernendes Gehirn: Persönlichkeit wächst (begrenzt, mit Ursache, in der Lebensgeschichte), Zeitgefühl, Bild vom Spieler,
// Protokoll des Erwachens, Bild im Inspektor und „zuletzt gelernt“; Anschlüsse an Wetter, Tagesform, Rausch und Vermutungen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, advance } from '../src/core/sim.js';
import { findEvent } from '../src/core/events.js';
import { biography } from '../src/core/story.js';
import { rede } from '../src/core/sprache/index.js';
import { M, merkmale } from '../src/core/gehirn/erleben.js';
import { zeitNacht } from '../src/core/gehirn/zeit.js';
import { spielerGehoert, spielerNeugier, spielerNacht } from '../src/core/gehirn/spielerbild.js';
import { protokollZeilen, dorfProtokoll, PROTOKOLL_HINWEIS, ZEICHEN } from '../src/core/gehirn/protokoll.js';
import { zuletztGelernt } from '../src/core/gehirn/sprache.js';
import { gehirnMass, gehirnNacht, gehirnBericht } from '../src/core/gehirn/index.js';
import { alsText } from '../src/core/gehirn/netz.js';
import { zeichneGehirn } from '../src/view2d/gehirn-bild.js';
import { DAY, runAll } from './helpers.js';

const PRONOMEN = [' er ', ' sie ', ' ihn ', ' ihr '];
const sauber = (t) => typeof t === 'string' && t.length > 2 && /[.!?…“]$/.test(t) && PRONOMEN.every((p) => !` ${t} `.includes(p)) && !/undefined|null|NaN/.test(t);
function frisch(seed = 1, tage = 2) { const s = createState(seed); advance(s, tage * DAY); const n = s.npcs.find((x) => x.gehirn); return { s, n, g: n.gehirn }; }

test('Persönlichkeit wächst: Grundgewichte wandern langsam und begrenzt, mit Ursache und in der Lebensgeschichte', () => {
  let wandel = 0, imLeben = 0, mitWesen = 0;
  for (const s of runAll(120)) {
    for (const n of s.npcs) {
      const g = n.gehirn; if (!g?.w0) continue;
      for (const k of Object.keys(g.w0)) assert.ok(Math.abs(n.w[k] - g.w0[k]) <= 0.1201, `${n.name} ${k}: ${g.w0[k]} → ${n.w[k]}`);
      const m = g.meil.find((x) => x.k === 'wesen');
      if (m) { mitWesen++; if (biography(s, n).lines.some((l) => l.includes(m.text))) imLeben++; }
    }
    for (const e of s.events.filter((x) => x.type === 'wesen-wandel')) { wandel++; assert.ok(e.reason.includes('gegenüber dem Dorf') && /mit der Zeit .+ geworden$/.test(e.text), e.text); }
  }
  assert.ok(wandel >= 3, `Wandlungen ${wandel}`);
  assert.ok(imLeben >= Math.ceil(mitWesen / 2), `in der Lebensgeschichte: ${imLeben} von ${mitWesen}`);
});

test('Zeitgefühl: gelernte Erwartung je Wochentag gibt Vorfreude oder Bangen, und es gibt einen Rückblick', () => {
  const { s, n, g } = frisch(2);
  s.t = Math.ceil(s.t / (7 * DAY)) * 7 * DAY + 6 * DAY + 23 * 60; // Sonntagabend: morgen ist Montag
  g.wt = [0.3, 0, 0, 0, 0, 0, 0]; g.wk = [5, 5, 5, 5, 5, 5, 5]; g.tagR = [0, 0];
  const vorher = n.feelings?.freude ?? 0;
  zeitNacht(s, n, g);
  assert.equal(g.erw?.text, 'Morgen ist Montag. Darauf freue ich mich.');
  assert.ok((n.feelings?.freude ?? 0) > vorher, 'Vorfreude ist ein Gefühl');
  g.wt = [-0.3, 0, 0, 0, 0, 0, 0]; zeitNacht(s, n, g);
  assert.equal(g.erw?.text, 'Morgen ist Montag. Davor graut mir ein bisschen.');
  const S = runAll(120);
  assert.ok(S.some((x) => x.npcs.some((m) => m.gehirn?.rb != null)), 'Rückblick wird geführt');
});

test('Bild vom Spieler: Vorhersage wird besser, Neugier folgt dem Fehler, Versprechen werden gezählt', () => {
  const { s, n, g } = frisch(3); delete g.du;
  for (let i = 0; i < 12; i++) spielerGehoert(s, n, 'gruss');
  const f1 = g.du.f, neu1 = spielerNeugier(g);
  assert.ok(f1 < 30 && g.du.n === 12, `Fehler ${f1}`);
  for (let i = 0; i < 4; i++) spielerGehoert(s, n, ['spott', 'frage', 'kompliment', 'klagen'][i]);
  assert.ok(g.du.f > f1 && spielerNeugier(g) > neu1, 'Unerwartetes macht neugierig');
  s.du ??= {}; s.du.schulden = [{ from: n.name, amount: 10, t: s.t, due: s.t - 10 }];
  spielerNacht(s, n, g); assert.equal(g.du.b, 1, 'zu spät: gebrochen');
  s.du.schulden = [{ from: n.name, amount: 10, t: s.t, due: s.t + DAY }]; spielerNacht(s, n, g); s.du.schulden = []; spielerNacht(s, n, g);
  assert.equal(g.du.h, 1, 'rechtzeitig zurückgezahlt: gehalten');
});

test('Protokoll des Erwachens: datierte Zeichen mit Beleg und Ursache, fürs Dorf zusammengefasst, im Bericht, mit Hinweis', () => {
  const S = runAll(120), arten = new Set();
  for (const s of S) {
    for (const n of s.npcs) {
      const P = n.gehirn?.prot ?? [];
      for (const p of P) { arten.add(p.k); assert.ok(ZEICHEN[p.k] && p.t > 0 && p.b.length > 5, JSON.stringify(p)); }
      if (P.length) { const z = protokollZeilen(s, n); assert.equal(z.at(-1), PROTOKOLL_HINWEIS); assert.ok(z.slice(0, -1).every((l) => /^Tag \d+, /.test(l)), z[0]); }
      assert.ok(P.filter((p) => p.k !== 'stufe').length === new Set(P.filter((p) => p.k !== 'stufe').map((p) => p.k)).size, 'jede Art nur beim ersten Mal');
    }
    assert.ok(dorfProtokoll(s).at(-1) === PROTOKOLL_HINWEIS);
    const b = gehirnBericht(s).join('\n'); assert.ok(b.includes('Protokoll des Erwachens') && b.includes(PROTOKOLL_HINWEIS));
  }
  for (const k of ['regel', 'selbstueberraschung', 'zweifel', 'vorstellung-anders', 'rat']) assert.ok(arten.has(k), `Zeichen ${k} kommt vor`);
  const mitUrsache = S.flatMap((s) => s.npcs.flatMap((n) => (n.gehirn?.prot ?? []).filter((p) => p.k === 'regel').map((p) => findEvent(s, p.ev))));
  assert.ok(mitUrsache.filter(Boolean).every((e) => e.type === 'einsicht'), 'die erste Regel verweist auf ihre Einsicht');
});

test('Inspektor: Bild des Gehirns zeichnet jede Einheit und jeden Begriff; „zuletzt gelernt“ in eigenen, sauberen Worten', () => {
  globalThis.document ??= { documentElement: {} }; globalThis.getComputedStyle ??= () => ({ getPropertyValue: () => '' });
  const calls = {}, ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 30 }) : () => { calls[k] = (calls[k] ?? 0) + 1; }), set: (t, k, v) => { t[k] = v; return true; } });
  const s = runAll(120)[0], n = s.npcs.find((x) => x.gehirn), net = n.gehirn.net;
  zeichneGehirn({ width: 300, height: 150, getContext: () => ctx }, n);
  assert.ok(calls.arc >= net.w1.length && calls.ellipse === n.gehirn.beg.length, JSON.stringify(calls));
  let saetze = 0;
  for (const x of runAll(120)) for (const m of x.npcs) for (const l of zuletztGelernt(x, m)) { saetze++; assert.ok(sauber(l), l); }
  assert.ok(saetze >= 12, `Sätze ${saetze}`);
});

test('Anschlüsse: Wetter und Tagesform sind Merkmale; gelerntes Maß dämpft den Rausch (aus: genau 1); Vermutungen aus dem Personenmodell', () => {
  const { s, n, g } = frisch(4, 3);
  s.wetter = { ...(s.wetter ?? {}), art: 'sonnig' }; n.form = { ...(n.form ?? {}), wert: 0.5 };
  const x0 = merkmale(s, n, g)[M.wetter];
  s.wetter.art = 'regen'; n.form.wert = -0.6;
  assert.ok(merkmale(s, n, g)[M.wetter] > x0 + 0.5, 'Regen und schlechte Form');
  g.mass = 0.5; assert.equal(gehirnMass(s, n), 0.5); g.mass = -0.6; assert.equal(gehirnMass(s, n), 1.3);
  s.settings.gehirn = 'aus'; assert.equal(gehirnMass(s, n), 1); s.settings.gehirn = 'lernend';
  const o = s.npcs.find((y) => y !== n); g.slots = [o.name, null, null];
  const z = Array(40).fill(0); z[0] = 9; g.per[o.name] = alsText(z, 10); // morgens isst o meistens
  n.vermutung = { [o.name]: { mag: 0, will: 'nichts', sicher: 0, t: 0 } };
  gehirnNacht(s, n);
  assert.equal(n.vermutung[o.name].will, 'essen'); assert.ok(n.vermutung[o.name].sicher > 0 && n.vermutung[o.name].sicher <= 0.5);
});

test('Zu lange alte Bausteine werden gekürzt: keine Gesprächszeile über 220 Zeichen', () => {
  const s = createState(1); advance(s, DAY);
  const lang = `Weißt du noch: ${'Das war ein schöner Tag am Marktplatz. '.repeat(5)}(Das verschwimmt bei mir mit einer ähnlichen Sache.) Erinnerst du dich, Otto?`;
  const t = rede({ ...s, settings: { ...s.settings, sprache: 'einfach' } }, s.npcs[0], s.npcs[1], 'erinnerung', { kind: 'fassung' }, lang);
  assert.ok(t.length <= 220 && /[.!?…]$/.test(t), t);
});
