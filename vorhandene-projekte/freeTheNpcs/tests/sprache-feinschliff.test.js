// Feinschliff der Small Talk Engine: über 6 Startzahlen und 120 Tage keine formal kaputten Sätze, keine Schablone über 3 Prozent,
// die Familie „Über X hört man nur Gutes/Nettes“ unter 1 Prozent, keine geschlechtlichen Pronomen für Bewohner,
// und 'reich' und 'einfach' ergeben dieselben Zahlen (nur der Wortlaut ändert sich).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createState, advance } from '../src/core/sim.js';
import { jeLauf, DAY, gespraechsZeilen, seedsBis } from './helpers.js';

const SEEDS = seedsBis(6), TAGE = 120;
const PRON = /(?<![\p{L}\p{N}])(er|sie|ihn|ihm|ihr|ihre|ihren|ihrem|ihrer|ihnen|seine|seinen|seinem|seiner)(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])sein(?=\s+\p{Lu})/u;
const PRON_ANFANG = /(?:^|[.!?…:„“"–—])\s*(Er|Sie|Ihn|Ihm|Ihre|Ihren|Ihrem|Ihrer|Ihnen|Seine|Seinen|Seinem|Seiner|Sein)(?![\p{L}\p{N}])/u;

// Formale Fehler einer Zeile (leer = sauber). Wörtliche Zitate in „…“ (Sprüche, Witze) bleiben bei den Pronomen außen vor.
export function fehler(text, namen) {
  const f = [];
  if (typeof text !== 'string' || !text.trim()) return ['kein Text'];
  if (/^[a-zäöüß]/.test(text)) f.push('beginnt klein');
  if (/[.!?] [a-zäöüß]/.test(text)) f.push('Satz beginnt klein');
  if (/\.\.(?!\.)/.test(text)) f.push('doppelter Punkt');
  if (/ {2}/.test(text)) f.push('doppelte Leerzeichen');
  if (/\(\s*\)/.test(text)) f.push('leere Klammer');
  if (/ ,/.test(text)) f.push('Leerzeichen vor Komma');
  if (/undefined|null|NaN|\[object/.test(text)) f.push('Platzhalter');
  if (namen.length && new RegExp(`(?<![,:] )\\b(der|die|dem|den|des) (${namen.join('|')})\\b`).test(text)) f.push('Artikel vor Name');
  for (const satz of text.split(/(?<=[.!?])\s+/)) {
    const w = satz.replace(/[.!?]+$/, '').trim().split(/\s+/).filter(Boolean);
    // Bruchstück ohne Subjekt: 1–2 Wörter, beginnt mit einer finiten Verbform (ist nett. / hat über mich geredet.)
    if (w.length && w.length < 4 && /^(ist|hat|war|wird|kann|will|mag|macht|sagt|gibt)$/.test(w[0]) && !satz.endsWith('?')) f.push(`Bruchstück: ${satz}`);
  }
  for (const teil of text.split(/[.!?…:]\s/)) {
    const w = teil.toLowerCase().replace(/[„“",.!?:;–—…()]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 1; i < w.length; i++) if (w[i] === w[i - 1] && !['ha', 'hihi', 'na', 'la'].includes(w[i]) && !/^(an|um|zu)$/.test(w[i])) { f.push(`doppeltes Wort ${w[i]}`); break; }
  }
  const frei = text.replace(/„[^“]*“/g, ' ');
  if (PRON.test(frei) || PRON_ANFANG.test(frei)) f.push('geschlechtliches Pronomen');
  return f;
}
const schablone = (s, namen) => { let x = s; for (const n of namen) x = x.replace(new RegExp(`(?<![\\p{L}])${n}s?(?![\\p{L}])`, 'gu'), 'X'); return x.replace(/\d+/g, '#'); };
const saetze = (t) => t.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/);

test('Prüfer erkennt die bekannten Bruchstücke', () => {
  const N = ['Jonas', 'Mara'];
  assert.ok(fehler('Über Jonas hört man nur Nettes. ist nett.', N).length >= 2);
  assert.ok(fehler('Mit Mara kommt man prima aus. hat über mich geredet.', N).length >= 1);
  assert.ok(fehler('Das ist der Mara egal.', N).includes('Artikel vor Name'));
  assert.ok(fehler('Ja,  gut.', N).includes('doppelte Leerzeichen'));
  assert.ok(fehler('Er sagt, sie kommt.', N).includes('geschlechtliches Pronomen'));
  assert.deepEqual(fehler('Über Jonas hört man nur Nettes. Jonas ist nett.', N), []);
  assert.deepEqual(fehler('Ist etwas? Ich bin gleich da.', N), []);
});

test(`Startzahlen 1–6, ${TAGE} Tage: keine formal kaputte Zeile, keine Schablone über 3 Prozent, die Familie „nur Gutes“ unter 1 Prozent`, () => {
  const namen = [...new Set(jeLauf(SEEDS, TAGE, (s) => s.npcs.map((n) => n.name)).flat())];
  const hist = new Map(), kaputt = []; let alle = 0, fam = 0, zeilen = 0;
  for (const seed of SEEDS) {
    for (const z of gespraechsZeilen(seed, TAGE)) {
      zeilen++;
      const f = fehler(z.text, namen);
      if (f.length) kaputt.push(`${seed}, Tag ${Math.floor(z.t / DAY)}, ${z.wer}: ${f.join(' | ')} :: ${z.text}`);
      for (const s of saetze(z.text)) { alle++; const sc = schablone(s, namen); hist.set(sc, (hist.get(sc) ?? 0) + 1); if (/hört man (hier )?nur (Gutes|Nettes|Positives|Schönes|Liebes)|nur Gutes (über|sagen|erzählt)|nur Nettes/.test(s)) fam++; }
    }
  }
  assert.ok(zeilen > 20000 && alle > 40000, `${zeilen} Zeilen, ${alle} Sätze`);
  assert.equal(kaputt.length, 0, `${kaputt.length} kaputte Zeilen, z. B.\n${kaputt.slice(0, 8).join('\n')}`);
  const [top, n] = [...hist.entries()].sort((a, b) => b[1] - a[1])[0];
  assert.ok(n / alle <= 0.03, `häufigste Schablone „${top}“: ${(100 * n / alle).toFixed(2)} %`);
  assert.ok(fam / alle < 0.01, `„nur Gutes/Nettes“: ${(100 * fam / alle).toFixed(2)} % (${fam})`);
});

test('Derselbe Sprecher sagt denselben längeren Satz nicht kurz hintereinander (höchstens 4,5 Prozent der längeren Sätze binnen 3 Tagen, vorher etwa 7)', () => {
  const namen = [...new Set(jeLauf(SEEDS, TAGE, (s) => s.npcs.map((n) => n.name)).flat())];
  let alle = 0, wdh = 0;
  for (const seed of SEEDS) {
    const zuletzt = new Map();
    for (const z of gespraechsZeilen(seed, TAGE)) for (const s of saetze(z.text)) {
      if (s.length < 25) continue; alle++;
      const k = `${z.wer}|${schablone(s, namen)}`, t0 = zuletzt.get(k);
      if (t0 != null && z.t - t0 <= 3 * DAY) wdh++;
      zuletzt.set(k, z.t);
    }
  }
  assert.ok(wdh / alle <= 0.045, `${wdh} von ${alle} längeren Sätzen kamen binnen 3 Tagen vom selben Sprecher noch einmal (${(100 * wdh / alle).toFixed(2)} %)`);
});

// Der Zustand ohne alle Texte (Ereignistexte, Gründe, Erinnerungstexte, Fassungen, Gesprächszeilen, Unterzustand der Sprache)
const TEXTFELDER = new Set(['text', 'reason', 'wahr', 'fassung', 'fassungen', 'sprache', 'spracheStats', 'talks', 'inhalt', 'thought', 'satz', 'saetze', 'turns', 'v1', 'settings']);
function ohneTexte(o) {
  if (Array.isArray(o)) return o.map(ohneTexte);
  if (o && typeof o === 'object') {
    if ('txt' in o && 'ttl' in o) return { ttl: o.ttl }; // Sprechblase: nur die Dauer ist eine Zahl
    const r = {}; for (const k of Object.keys(o)) if (!TEXTFELDER.has(k)) r[k] = ohneTexte(o[k]); return r;
  }
  return o;
}
const fingerabdruck = (s) => crypto.createHash('sha1').update(JSON.stringify(ohneTexte(s))).digest('hex');

test(`'reich' und 'einfach' ergeben dieselben Zahlen: Zustand ohne Texte, ${SEEDS.length} Startzahlen, ${TAGE} Tage`, () => {
  const reich = jeLauf(SEEDS, TAGE, fingerabdruck), einfach = jeLauf(SEEDS, TAGE, fingerabdruck, { sprache: 'einfach' });
  SEEDS.forEach((sd, i) => assert.equal(einfach[i], reich[i], `Startzahl ${sd}`));
  assert.equal(new Set(reich).size, SEEDS.length);
});

test("Stufe 'einfach': Gespräche (Startzahl 1, 120 Tage) ohne kaputte Zeilen und ohne Bruchstücke wie „… ist nett.“", () => {
  const s = createState(1); s.settings.sprache = 'einfach';
  const namen = s.npcs.map((n) => n.name), gesehen = new Set(), kaputt = []; let n = 0;
  for (let d = 0; d < TAGE; d++) {
    advance(s, DAY);
    for (const r of s.talks ?? []) {
      const k = `${r.t}|${r.turns.map((t) => t.speaker).join(',')}|${r.turns[0]?.text}`;
      if (gesehen.has(k)) continue; gesehen.add(k);
      for (const t of r.turns) { n++; const f = fehler(t.text, namen); if (f.length) kaputt.push(`${f.join(' | ')} :: ${t.text}`); }
    }
  }
  assert.ok(n > 2000, `${n} Zeilen`);
  assert.equal(kaputt.length, 0, `${kaputt.length} kaputte Zeilen, z. B.\n${kaputt.slice(0, 8).join('\n')}`);
});
