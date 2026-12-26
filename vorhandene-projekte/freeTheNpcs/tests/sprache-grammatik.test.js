// Sprachkern, Grammatik: von Hand geprüfte Formen (Fälle, Verbformen, trennbare Verben, Hilfsverben, Wortstellung, Fragen, Verneinung)
import test from 'node:test';
import assert from 'node:assert/strict';
import { artikel, np, pp, praesens, partizip, hilfsverb, imperativ, klausel, satz, klein } from '../src/core/sprache/grammatik.js';
import { wann } from '../src/core/sprache/zeit.js';
import { ANZAHL_NOMEN } from '../src/core/sprache/lexikon.js';
import { ANZAHL_VERBEN, ANZAHL_ADJEKTIVE } from '../src/core/sprache/lexikon-verben.js';

const DAY = 1440;
const gleich = (fälle) => { for (const [ist, soll] of fälle) assert.equal(ist, soll); };

test('Lexikon: mindestens 250 Stichwörter', () => {
  assert.ok(ANZAHL_NOMEN + ANZAHL_VERBEN + ANZAHL_ADJEKTIVE >= 250, `${ANZAHL_NOMEN + ANZAHL_VERBEN + ANZAHL_ADJEKTIVE}`);
});

test('Artikel in allen vier Fällen', () => {
  gleich([
    [artikel('def', 'm', 'nom'), 'der'], [artikel('def', 'm', 'akk'), 'den'], [artikel('def', 'm', 'dat'), 'dem'], [artikel('def', 'm', 'gen'), 'des'],
    [artikel('def', 'f', 'dat'), 'der'], [artikel('def', 'n', 'gen'), 'des'], [artikel('def', 'm', 'dat', 'pl'), 'den'],
    [artikel('ein', 'm', 'dat'), 'einem'], [artikel('ein', 'f', 'gen'), 'einer'], [artikel('kein', 'n', 'akk'), 'kein'],
    [artikel('mein', 'm', 'akk'), 'meinen'], [artikel('dein', 'f', 'nom'), 'deine'], [artikel('unser', 'm', 'dat'), 'unserem'], [artikel('dies', 'n', 'dat'), 'diesem'],
  ]);
});

test('Nominalgruppen: n-Deklination, Plural, Adjektive stark, schwach und gemischt', () => {
  gleich([
    [np('Hund', { kasus: 'akk' }), 'den Hund'], [np('Nachbar', { kasus: 'dat', art: 'mein' }), 'meinem Nachbarn'], [np('Nachbar', { kasus: 'akk', art: 'ein' }), 'einen Nachbarn'],
    [np('Kind', { kasus: 'dat', zahl: 'pl' }), 'den Kindern'], [np('Blume', { kasus: 'akk', zahl: 'pl' }), 'die Blumen'],
    [np('Garten', { kasus: 'dat', adj: 'schön' }), 'dem schönen Garten'], [np('Garten', { art: 'ein', adj: 'schön' }), 'ein schöner Garten'],
    [np('Katze', { kasus: 'akk', art: 'ein', adj: 'klein' }), 'eine kleine Katze'], [np('Buch', { art: 'ein', adj: 'alt' }), 'ein altes Buch'],
    [np('Gedanke', { kasus: 'gen', art: 'ein', adj: 'dunkel' }), 'eines dunklen Gedankens'], [np('Brot', { kasus: 'akk', art: null, adj: 'frisch' }), 'frisches Brot'],
    [np('Fisch', { kasus: 'dat', zahl: 'pl', adj: 'groß' }), 'den großen Fischen'],
  ]);
});

test('Präpositionen: Fall, Wechselpräpositionen und Verschmelzung', () => {
  gleich([
    [pp('in', 'Park'), 'im Park'], [pp('in', 'Park', { richtung: true }), 'in den Park'], [pp('an', 'Teich'), 'am Teich'], [pp('an', 'Teich', { richtung: true }), 'an den Teich'],
    [pp('zu', 'Bäckerei'), 'zur Bäckerei'], [pp('zu', 'Marktplatz'), 'zum Marktplatz'], [pp('von', 'Arzt'), 'vom Arzt'], [pp('bei', 'Bäcker'), 'beim Bäcker'],
    [pp('mit', 'Freund', { art: 'ein' }), 'mit einem Freund'], [pp('für', 'Kind'), 'für das Kind'], [pp('auf', 'Wiese'), 'auf der Wiese'], [pp('aus', 'Haus'), 'aus dem Haus'],
    [pp('wegen', 'Regen'), 'wegen des Regens'],
  ]);
});

test('Präsens: Umlaut, e-Einschub, -eln, unregelmäßige und Modalverben', () => {
  gleich([
    [praesens('gehen', 1), 'gehst'], [praesens('fahren', 2), 'fährt'], [praesens('lesen', 1), 'liest'], [praesens('arbeiten', 2), 'arbeitet'],
    [praesens('zeichnen', 1), 'zeichnest'], [praesens('kommen', 1), 'kommst'], [praesens('angeln', 0), 'angle'], [praesens('wandern', 3), 'wandern'],
    [praesens('sein', 4), 'seid'], [praesens('haben', 1), 'hast'], [praesens('werden', 2), 'wird'], [praesens('können', 0), 'kann'],
    [praesens('müssen', 2), 'muss'], [praesens('wissen', 1), 'weißt'], [praesens('essen', 2), 'isst'], [praesens('heißen', 1), 'heißt'],
    [praesens('mögen', 0), 'mag'], [praesens('tun', 3), 'tun'], [praesens('einladen', 2), 'lädt'],
  ]);
});

test('Partizip, Hilfsverb im Perfekt und Imperativ', () => {
  gleich([
    [partizip('gehen'), 'gegangen'], [partizip('zeichnen'), 'gezeichnet'], [partizip('einladen'), 'eingeladen'], [partizip('besuchen'), 'besucht'],
    [partizip('ankommen'), 'angekommen'], [partizip('backen'), 'gebacken'], [partizip('angeln'), 'geangelt'], [partizip('vergessen'), 'vergessen'],
    [hilfsverb('gehen'), 'sein'], [hilfsverb('bleiben'), 'sein'], [hilfsverb('lesen'), 'haben'], [hilfsverb('ankommen'), 'sein'], [hilfsverb('einschlafen'), 'sein'],
    [imperativ('lesen'), 'lies'], [imperativ('essen'), 'iss'], [imperativ('kommen'), 'komm'], [imperativ('warten'), 'warte'], [imperativ('sein'), 'sei'], [imperativ('vergessen'), 'vergiss'],
  ]);
});

test('Wortstellung: Verbzweit, Verbletzt, Satzklammer, trennbare Verben, Modalverben', () => {
  const park = pp('in', 'Park', { richtung: true });
  gleich([
    [klausel({ subj: 'ich', verb: 'gehen', adv: ['heute'], eng: [park] }), 'ich gehe heute in den Park'],
    [klausel({ subj: 'du', verb: 'zeichnen', tempus: 'perf', adv: ['gestern'] }), 'du hast gestern gezeichnet'],
    [klausel({ subj: 'ich', verb: 'einladen', pron: ['dich'], adv: ['morgen'] }), 'ich lade dich morgen ein'],
    [klausel({ subj: 'ich', verb: 'einladen', pron: ['dich'], art: 'neben', konj: 'weil' }), 'weil ich dich einlade'],
    [klausel({ subj: 'ich', verb: 'ankommen', tempus: 'perf', adv: ['gestern'], art: 'neben', konj: 'weil' }), 'weil ich gestern angekommen bin'],
    [klausel({ subj: 'ich', verb: 'helfen', modal: 'können', pron: ['dir'], art: 'neben', konj: 'dass' }), 'dass ich dir helfen kann'],
    [klausel({ subj: 'wir', verb: 'backen', modal: 'wollen', obj: [np('Kuchen', { kasus: 'akk', art: 'ein' })] }), 'wir wollen einen Kuchen backen'],
    [klausel({ subj: 'ich', verb: 'angeln', vf: 'heute', eng: [pp('an', 'Teich')] }), 'heute angle ich am Teich'],
    [klausel({ subj: 'ich', verb: 'freuen', refl: 'akk', tempus: 'perf', adv: ['sehr'] }), 'ich habe mich sehr gefreut'],
    [klausel({ subj: 'es', verb: 'regnen', tempus: 'fut', adv: ['morgen'] }), 'es wird morgen regnen'],
  ]);
});

test('Fragen, Verneinung und Imperativsätze', () => {
  gleich([
    [klausel({ subj: 'du', verb: 'kommen', art: 'frage', adv: ['morgen'] }), 'kommst du morgen'],
    [klausel({ subj: 'du', verb: 'mitkommen', art: 'frage' }), 'kommst du mit'],
    [klausel({ subj: 'du', verb: 'gehen', art: 'w', w: 'wohin' }), 'wohin gehst du'],
    [klausel({ subj: 'du', verb: 'machen', art: 'w', w: 'was', tempus: 'perf', adv: ['heute'] }), 'was hast du heute gemacht'],
    [klausel({ subj: 'du', verb: 'freuen', refl: 'akk', art: 'frage' }), 'freust du dich'],
    [klausel({ subj: 'ich', verb: 'gehen', tempus: 'perf', eng: [pp('in', 'Park', { richtung: true })], neg: true }), 'ich bin nicht in den Park gegangen'],
    [klausel({ subj: 'ich', verb: 'mögen', obj: [np('Regen', { kasus: 'akk' })], neg: true }), 'ich mag den Regen nicht'],
    [klausel({ verb: 'zuhören', art: 'imp', partikel: ['mal'] }), 'hör mal zu'],
    [klausel({ verb: 'kommen', art: 'imp', partikel: ['doch'], eng: [pp('zu', 'Bäckerei')] }), 'komm doch zur Bäckerei'],
  ]);
});

test('Satzzeichen, Groß- und Kleinschreibung, Zeitangaben', () => {
  gleich([
    [satz('ich bin müde'), 'Ich bin müde.'], [satz('kommst du', '?'), 'Kommst du?'], [klein('Ich bin da'), 'ich bin da'],
    [klein('Brot ist gut'), 'Brot ist gut'], [klein('Mara kommt', ['Mara']), 'Mara kommt'],
    [wann(1000, 950), 'vorhin'], [wann(2 * DAY + 600, DAY + 600), 'gestern'], [wann(3 * DAY + 600, DAY + 600), 'vorgestern'],
    [wann(5 * DAY + 600, DAY + 600), 'vor vier Tagen'], [wann(10 * DAY, DAY), 'letzte Woche'],
  ]);
});
