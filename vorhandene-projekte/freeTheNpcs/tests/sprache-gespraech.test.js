// Sprachkern, Gesprächsqualität: Grüße nur am Anfang, keine Reaktion doppelt, wenige Floskeln, Rahmen und Inhalt passen
// zusammen, Sprecher und Zuhörer stehen als ich und du da, Geheimnisse werden ausgesprochen, Ziele und Fakten als Sätze.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gespraechsZeilen, SEEDS } from './helpers.js';
import { faktSatz, faktWert, zielInf, glatt } from '../src/core/sprache/fakt.js';
import { personalisiere } from '../src/core/sprache/person.js';
import { createState, advance } from '../src/core/sim.js';
import { sprich, neuesGespraech, rede } from '../src/core/sprache/index.js';
import { compatibility } from '../src/core/relations.js';

// Zeilen zu Gesprächen bündeln (ein Gespräch beginnt mit i = 0)
const gespraeche = (z) => { const out = []; for (const x of z) { if (x.i === 0 || !out.length) out.push([]); out.at(-1).push(x); } return out; };
const GRUSS = /^(Hallo|Hi|Hey|Grüß dich|Grüß Gott|Servus|Moin|Guten (Morgen|Tag|Abend)|Morgen|Tag|N’Abend|Mahlzeit|Hallöchen|Ach, hallo|Ach, guten Tag|Da bist du ja|Schön, dich zu sehen)\b[,!]/;
const alle = () => SEEDS.flatMap((seed) => gespraeche(gespraechsZeilen(seed, 60)).map((g) => ({ seed, g })));

test('Grüße: nur in der ersten eigenen Zeile eines Gesprächs; „Hallo zurück“ nur als Antwort auf einen Gruß', () => {
  let n = 0;
  for (const { seed, g } of alle()) {
    const schon = new Set();
    g.forEach((x, i) => {
      if (!x.inhalt) return;
      if (schon.has(x.wer)) assert.ok(!GRUSS.test(x.text) || x.inhalt.akt === 'verabschieden', `${seed}: erneuter Gruß „${x.text}“`);
      if (x.text.startsWith('Hallo zurück')) assert.ok(i > 0 && g[i - 1].inhalt?.akt === 'gruessen' && !schon.has(x.wer), `${seed}: „${x.text}“`);
      schon.add(x.wer); n++;
    });
  }
  assert.ok(n > 5000);
});

test('Reaktionen: keine zweimal im selben Gespräch; Floskeln höchstens einmal je Gespräch und unter 15 % aller Reaktionen', () => {
  let reakt = 0, gen = 0;
  for (const { seed, g } of alle()) {
    const r = new Set(); let gg = 0;
    for (const x of g) {
      const b = x.inhalt?.bezug; if (!b?.r) continue;
      reakt++; if (b.gen) { gen++; gg++; }
      if (b.art !== 'gegengruss') { assert.ok(!r.has(b.r), `${seed}: Reaktion doppelt „${b.r}“`); r.add(b.r); }
    }
    assert.ok(gg <= 1, `${seed}: ${gg} Floskeln in einem Gespräch`);
  }
  assert.ok(reakt > 3000 && gen / reakt < 0.15, `Floskeln ${gen}/${reakt}`);
});

test('Wertung: der Rahmen eines Gerüchts widerspricht nie der Wertung des Inhalts', () => {
  let n = 0;
  for (const { seed, g } of alle()) for (const x of g) {
    const v = x.inhalt?.val; if (!v || v.inhalt == null) continue;
    n++; assert.ok(v.rahmen * v.inhalt >= 0 && (v.inhalt === 0 || v.rahmen === v.inhalt || v.rahmen === 0), `${seed}: ${JSON.stringify(v)} „${x.text}“`);
    if (v.inhalt < 0) assert.ok(!/nur Gutes|prima aus|nichts kommen/.test(x.text), x.text);
  }
  assert.ok(n >= 50, `nur ${n} Gerüchte mit Inhalt`);
  // die Wertungen der Faktformen
  assert.equal(faktWert('Jonas ist mit dem Ziel „mit Selin Freundschaft schließen“ gescheitert und schämt sich dafür'), -1);
  assert.equal(faktWert('Mara mag das Geschenk von Otto'), 1);
  assert.equal(faktWert('Otto hat keine Zeit'), 0);
});

test('Ich und du: der eigene Name fällt nie, der Name des Zuhörers nur als Anrede (wörtlich Zitiertes in „…“ bleibt, wie es ist)', () => {
  let n = 0;
  for (const { seed, g } of alle()) for (const x of g) {
    if (!x.inhalt || x.an === 'Du') continue;
    n++;
    const text = x.text.replace(/„[^“]*“/g, '„…“');
    assert.ok(!new RegExp(`(^|[^A-Za-zÄÖÜäöüß])${x.wer}([^A-Za-zÄÖÜäöüß]|$)`).test(text), `${seed}: ${x.wer} nennt sich selbst: „${x.text}“`);
    const rest = text.replace(new RegExp(`, ${x.an}([.!?])`, 'g'), '$1').replace(new RegExp(`(^|[.!?] )${x.an}, `, 'g'), '$1');
    assert.ok(!new RegExp(`(^|[^A-Za-zÄÖÜäöüß])${x.an}([^A-Za-zÄÖÜäöüß]|$)`).test(rest), `${seed}: ${x.an} nicht nur als Anrede: „${x.text}“`);
  }
  assert.ok(n > 5000);
});

test('Geheimnisse: wer etwas anvertraut oder weitererzählt, spricht es auch aus („Unter uns: …“)', () => {
  let n = 0, mit = 0;
  for (const { g } of alle()) for (const x of g) {
    if (!x.inhalt?.belege?.some((b) => b.typ === 'geheimnis') || !['anvertrauen', 'tratschen'].includes(x.inhalt.akt)) continue;
    if (x.inhalt.bezug?.art === 'zoegern') continue; // Zögern mit nachgereichter Antwort
    n++; if (/(unter uns|ganz im Vertrauen|anvertrauen|nicht weitersagen, aber|nicht erzählen):/i.test(x.text)) mit++;
  }
  assert.ok(n >= 5 && mit / n >= 0.8, `${mit}/${n}`);
});

test('Fakten und Ziele werden Sätze: Wertung, ich und du, Infinitiv', () => {
  const K = { sp: { name: 'Otto' }, li: { name: 'Selin' } };
  assert.deepEqual(faktSatz('Jonas ist mit dem Ziel „mit Selin Freundschaft schließen“ gescheitert und schämt sich dafür', 'Jonas', K), { s: 'Jonas wollte sich mit dir anfreunden, daraus ist wohl nichts geworden', val: -1 });
  assert.equal(faktSatz('Otto schuldet Selin noch 12 € und schämt sich dafür', 'Otto', K).s, 'ich schulde dir noch 12 € und traue mich nicht, das anzusprechen');
  assert.equal(faktSatz('Selin hat das Vorhaben geschafft', 'Selin', K).s, 'bei dir hat das mit dem Vorhaben geklappt');
  assert.equal(faktSatz('ist nett', 'Du', K).s, 'der Neue im Dorf ist nett');
  assert.equal(zielInf('mit Mara Freundschaft schließen'), 'sich mit Mara anfreunden');
  assert.equal(zielInf('bei mindestens drei Bewohnern beliebt werden'), 'im Dorf beliebter werden');
  assert.equal(glatt('Zeit mit Otto im Büro verbracht.'), 'Ich habe im Büro Zeit mit Otto verbracht.');
  assert.equal(personalisiere('Wer etwas Besonderes erlebt, erzählt es als Erstes Otto.', { name: 'Jonas' }, { name: 'Otto' }), 'Wer etwas Besonderes erlebt, erzählt es als Erstes dir.');
  assert.equal(personalisiere('Fragt Jonas: „Wer hat das Brot gegessen?“', { name: 'Jonas' }, { name: 'Otto' }), 'Frage ich: „Wer hat das Brot gegessen?“');
  assert.equal(personalisiere('Mein Fest war ein Erfolg: Otto und Selin waren da.', { name: 'Jonas' }, { name: 'Otto' }), 'Mein Fest war ein Erfolg: Du warst da, und Selin auch.');
  assert.equal(personalisiere('Ich habe Jonas eine Brezel geschenkt.', { name: 'Otto' }, { name: 'Jonas' }), 'Ich habe dir eine Brezel geschenkt.');
  assert.equal(personalisiere('Ottos Hund bellt.', { name: 'Jonas' }, { name: 'Otto' }), null, 'Genitiv: lieber anderer Inhalt');
});

// Menschlicher Teil 2 und Rauschmittel: jedes neue Thema zeigt auf echten Zustand, und die Antwort passt dazu
const BELEG = { wetter: 'wetter', neck: 'marotte', wieder: 'marotte', verwechselt: 'marotte', sammler: 'marotte', hilfe: 'vermutung', klaerung: 'vermutung', rueckzug: 'vermutung', laune: 'laune', sorge: 'rausch' };
test('Neue Themen (Wetter, Eigenheiten, Vermutungen, Launen, Sorge): Inhalt mit Beleg, Reaktion zur Sache', () => {
  let n = 0, nk = 0;
  for (const seed of SEEDS) {
    const z = gespraechsZeilen(seed, 60);
    z.forEach((x, i) => {
      const th = x.inhalt?.thema;
      if (!BELEG[th] || ['gruessen', 'verabschieden'].includes(x.inhalt.akt) || x.inhalt.bezug?.art === 'zoegern' || (!x.inhalt.belege.length && x.inhalt.bezug)) return; // reine Antworten erben nur das Thema
      n++; assert.ok(x.inhalt.belege.some((b) => b.typ === BELEG[th]), `${seed}: ${th} ohne Beleg: „${x.text}“`);
      const y = z[i + 1], art = y && y.i > x.i ? y.inhalt?.bezug?.art : null;
      if (th === 'neck' && art && ['bedauern', 'erleichtert'].includes(art) && ['antwort', 'annehmen', 'ablehnen', 'beruhigen', 'gestehen'].includes(x.inhalt.bezug?.art)) return; // x beantwortet zuerst eine Bitte oder Frage von y; y reagiert auf diese Antwort (antwort-m2.js), nicht auf die Stichelei
      if (th === 'neck' && art) { nk++; assert.ok(['lachen', 'gereizt', 'abwinken', 'verlegen'].includes(art), `${seed}: auf Stichelei „${x.text}“ folgt ${art}: „${y.text}“`); }
      if (th === 'sorge' && art) assert.ok(art === 'zoegern' && y.text.length > 12, `${seed}: Sorge ohne Antwort: „${y.text}“`);
    });
  }
  assert.ok(n >= 300 && nk >= 50, `${n} Zeilen, ${nk} Antworten auf Sticheleien`);
});

test('Antworten folgen dem Zustand: Stichelei je nach Passung, Hilfe je nach wirklicher Lage, Sorge je nach Entscheidung', () => {
  const s = createState(1); advance(s, 2 * 1440);
  const [a, b] = s.npcs; a.marotten = []; b.marotten = [{ id: 'brummer' }];
  const sag = (sp, li, intent, topic, g) => sprich(s, sp, li, intent, { topic, gespraech: g, turn: g.turns.length });
  // gut zueinander passend: gelassen; gar nicht passend und spitz: gereizt
  for (const [w, sting, ok] of [[{ ...a.w }, false, ['lachen']], [{ eat: 0.5, sleep: 0.5, work: 2, social: 0.4, relax: 2 }, true, ['gereizt']]]) {
    b.w = { ...w }; if (!ok.includes('lachen')) a.w = { eat: 2, sleep: 2, work: 0.4, social: 2, relax: 0.4 };
    const g = neuesGespraech(a, b); sag(a, b, 'plaudern', { kind: 'neck', id: 'brummer', sting }, g); const r = sag(b, a, 'abschied', null, g);
    assert.ok(r && ok.includes(r.inhalt.bezug?.art), `${compatibility(b, a).toFixed(2)}: ${r?.text}`);
  }
  // Hilfe: wer wirklich Hunger hat, sagt es; wem nichts fehlt, lehnt dankend ab
  b.needs.hunger = 10; b.gesund = { ...(b.gesund ?? {}), krank: null }; b.money = 50;
  let g = neuesGespraech(a, b); sag(a, b, 'plaudern', { kind: 'hilfe' }, g); let r = sag(b, a, 'abschied', null, g);
  assert.ok(/Hunger|essen/.test(r.text) && r.inhalt.bezug.art === 'annehmen', r.text);
  b.needs.hunger = 90; b.needs.energy = 90; b.action = 'work';
  g = neuesGespraech(a, b); sag(a, b, 'plaudern', { kind: 'hilfe' }, g); r = sag(b, a, 'abschied', null, g);
  assert.ok(r.inhalt.bezug.art === 'ablehnen', r.text);
  // Sorge: erst ein Zögern; die Antwort danach leugnet, sieht ein oder weicht aus, wie entschieden
  g = neuesGespraech(a, b); sag(a, b, 'ueberzeugen', { kind: 'sorge', m: 'wein' }, g); r = sag(b, a, 'plaudern', { kind: 'allgemein' }, g);
  assert.equal(r.inhalt.bezug.art, 'zoegern'); assert.ok(r.text.length < 30, r.text);
  const ant = (stufe, luege) => rede(s, b, a, 'aussage', { kind: 'aussage', luege, kern: 'Ach was, ich nehme kaum etwas.', sorge: { stufe, m: 'wein' } }, 'x');
  for (let i = 0; i < 6; i++) {
    s.t += 1;
    assert.match(ant('luege', true), /kaum/);
    assert.match(ant('einsicht', false), /recht|loskommen|Schluss|aufhören/);
    assert.match(ant('ausweichen', false), /andermal|eigentlich geht es mir gut|keine Sorgen um mich/);
  }
});
