// Wortschatz mit Grammatikdaten: Substantive (Geschlecht, Plural, Sachgebiet). Verben und Adjektive in lexikon-verben.js.
// Format: [Grundform, Geschlecht (m, f, n; mw = schwaches Maskulinum), Plural ('-' = keiner), Sachgebiet, Sonderform]
// Sonderform: bei mw die Form außerhalb des Nominativs Singular, sonst der Genitiv Singular, falls unregelmäßig.
const ROH = [
  // Orte
  ['Teich', 'm', 'Teiche', 'ort'], ['Park', 'm', 'Parks', 'ort'], ['Marktplatz', 'm', 'Marktplätze', 'ort', 'Marktplatzes'], ['Bäckerei', 'f', 'Bäckereien', 'ort'],
  ['Büro', 'n', 'Büros', 'ort'], ['Dorf', 'n', 'Dörfer', 'ort', 'Dorfes'], ['Haus', 'n', 'Häuser', 'ort', 'Hauses'], ['Garten', 'm', 'Gärten', 'ort'],
  ['Weg', 'm', 'Wege', 'ort'], ['Bank', 'f', 'Bänke', 'ort'], ['Brunnen', 'm', 'Brunnen', 'ort'], ['Wiese', 'f', 'Wiesen', 'ort'],
  ['Feld', 'n', 'Felder', 'ort'], ['Wald', 'm', 'Wälder', 'ort'], ['Straße', 'f', 'Straßen', 'ort'], ['Ecke', 'f', 'Ecken', 'ort'],
  ['Küche', 'f', 'Küchen', 'ort'], ['Stube', 'f', 'Stuben', 'ort'], ['Kirche', 'f', 'Kirchen', 'ort'], ['Steg', 'm', 'Stege', 'ort'],
  ['Ufer', 'n', 'Ufer', 'ort'], ['Hof', 'm', 'Höfe', 'ort'], ['Zaun', 'm', 'Zäune', 'ort'], ['Tür', 'f', 'Türen', 'ort'],
  ['Fenster', 'n', 'Fenster', 'ort'], ['Dach', 'n', 'Dächer', 'ort'], ['Laden', 'm', 'Läden', 'ort'], ['Stand', 'm', 'Stände', 'ort'],
  ['Gemeindegarten', 'm', 'Gemeindegärten', 'ort'], ['Dorfplatz', 'm', 'Dorfplätze', 'ort', 'Dorfplatzes'], ['Hügel', 'm', 'Hügel', 'ort'], ['Bach', 'm', 'Bäche', 'ort'],
  // Dinge
  ['Buch', 'n', 'Bücher', 'ding'], ['Angel', 'f', 'Angeln', 'ding'], ['Schachbrett', 'n', 'Schachbretter', 'ding'], ['Pinsel', 'm', 'Pinsel', 'ding'],
  ['Gießkanne', 'f', 'Gießkannen', 'ding'], ['Korb', 'm', 'Körbe', 'ding'], ['Brief', 'm', 'Briefe', 'ding'], ['Zettel', 'm', 'Zettel', 'ding'],
  ['Geschenk', 'n', 'Geschenke', 'ding'], ['Blume', 'f', 'Blumen', 'ding'], ['Zeichnung', 'f', 'Zeichnungen', 'ding'], ['Lied', 'n', 'Lieder', 'ding'],
  ['Geld', 'n', '-', 'ding'], ['Münze', 'f', 'Münzen', 'ding'], ['Schlüssel', 'm', 'Schlüssel', 'ding'], ['Tasse', 'f', 'Tassen', 'ding'],
  ['Hut', 'm', 'Hüte', 'ding'], ['Schal', 'm', 'Schals', 'ding'], ['Stiefel', 'm', 'Stiefel', 'ding'], ['Schirm', 'm', 'Schirme', 'ding'],
  ['Kerze', 'f', 'Kerzen', 'ding'], ['Laterne', 'f', 'Laternen', 'ding'], ['Gitarre', 'f', 'Gitarren', 'ding'], ['Flöte', 'f', 'Flöten', 'ding'],
  ['Schaufel', 'f', 'Schaufeln', 'ding'], ['Samen', 'm', 'Samen', 'ding'], ['Kasse', 'f', 'Kassen', 'ding'], ['Rechnung', 'f', 'Rechnungen', 'ding'],
  // Essen
  ['Brot', 'n', 'Brote', 'essen'], ['Brötchen', 'n', 'Brötchen', 'essen'], ['Kuchen', 'm', 'Kuchen', 'essen'], ['Brezel', 'f', 'Brezeln', 'essen'],
  ['Fisch', 'm', 'Fische', 'essen'], ['Gemüse', 'n', '-', 'essen'], ['Apfel', 'm', 'Äpfel', 'essen'], ['Suppe', 'f', 'Suppen', 'essen'],
  ['Kaffee', 'm', '-', 'essen'], ['Tee', 'm', 'Tees', 'essen'], ['Käse', 'm', '-', 'essen'], ['Honig', 'm', '-', 'essen'],
  ['Milch', 'f', '-', 'essen'], ['Ei', 'n', 'Eier', 'essen'], ['Wurst', 'f', 'Würste', 'essen'], ['Mahlzeit', 'f', 'Mahlzeiten', 'essen'],
  ['Hunger', 'm', '-', 'essen'], ['Durst', 'm', '-', 'essen'], ['Frühstück', 'n', 'Frühstücke', 'essen'], ['Abendessen', 'n', 'Abendessen', 'essen'],
  // Tiere
  ['Hund', 'm', 'Hunde', 'tier'], ['Katze', 'f', 'Katzen', 'tier'], ['Huhn', 'n', 'Hühner', 'tier'], ['Ente', 'f', 'Enten', 'tier'],
  ['Vogel', 'm', 'Vögel', 'tier'], ['Pferd', 'n', 'Pferde', 'tier'], ['Ziege', 'f', 'Ziegen', 'tier'], ['Frosch', 'm', 'Frösche', 'tier'],
  ['Igel', 'm', 'Igel', 'tier'], ['Kaninchen', 'n', 'Kaninchen', 'tier'], ['Maus', 'f', 'Mäuse', 'tier'], ['Schaf', 'n', 'Schafe', 'tier'],
  // Hobbys und Tätigkeiten
  ['Angeln', 'n', '-', 'hobby'], ['Gärtnern', 'n', '-', 'hobby'], ['Zeichnen', 'n', '-', 'hobby'], ['Spazieren', 'n', '-', 'hobby'],
  ['Backen', 'n', '-', 'hobby'], ['Musizieren', 'n', '-', 'hobby'], ['Schach', 'n', '-', 'hobby'], ['Lesen', 'n', '-', 'hobby'],
  ['Spiel', 'n', 'Spiele', 'hobby'], ['Partie', 'f', 'Partien', 'hobby'], ['Übung', 'f', 'Übungen', 'hobby'], ['Hobby', 'n', 'Hobbys', 'hobby'],
  // Arbeit und Berufe (neutral oder als Tätigkeit)
  ['Arbeit', 'f', 'Arbeiten', 'arbeit'], ['Stelle', 'f', 'Stellen', 'arbeit'], ['Schicht', 'f', 'Schichten', 'arbeit'], ['Lohn', 'm', 'Löhne', 'arbeit'],
  ['Feierabend', 'm', 'Feierabende', 'arbeit'], ['Pause', 'f', 'Pausen', 'arbeit'], ['Beförderung', 'f', 'Beförderungen', 'arbeit'], ['Kundschaft', 'f', '-', 'arbeit'],
  ['Akte', 'f', 'Akten', 'arbeit'], ['Teig', 'm', 'Teige', 'arbeit'], ['Beet', 'n', 'Beete', 'arbeit'], ['Ware', 'f', 'Waren', 'arbeit'],
  ['Aufgabe', 'f', 'Aufgaben', 'arbeit'], ['Chefin', 'f', 'Chefinnen', 'arbeit'], ['Kollegium', 'n', 'Kollegien', 'arbeit'], ['Handwerk', 'n', '-', 'arbeit'],
  // Wetter und Natur
  ['Wetter', 'n', '-', 'wetter'], ['Regen', 'm', '-', 'wetter'], ['Sonne', 'f', '-', 'wetter'], ['Wind', 'm', 'Winde', 'wetter'],
  ['Nebel', 'm', '-', 'wetter'], ['Schnee', 'm', '-', 'wetter'], ['Gewitter', 'n', 'Gewitter', 'wetter'], ['Wolke', 'f', 'Wolken', 'wetter'],
  ['Hitze', 'f', '-', 'wetter'], ['Kälte', 'f', '-', 'wetter'], ['Frost', 'm', '-', 'wetter'], ['Himmel', 'm', '-', 'wetter'],
  ['Baum', 'm', 'Bäume', 'natur'], ['Gras', 'n', 'Gräser', 'natur', 'Grases'], ['Rose', 'f', 'Rosen', 'natur'], ['Blatt', 'n', 'Blätter', 'natur'],
  ['Frühling', 'm', 'Frühlinge', 'natur'], ['Sommer', 'm', 'Sommer', 'natur'], ['Herbst', 'm', 'Herbste', 'natur'], ['Winter', 'm', 'Winter', 'natur'],
  // Zeit
  ['Tag', 'm', 'Tage', 'zeit'], ['Morgen', 'm', 'Morgen', 'zeit'], ['Abend', 'm', 'Abende', 'zeit'], ['Nacht', 'f', 'Nächte', 'zeit'],
  ['Woche', 'f', 'Wochen', 'zeit'], ['Stunde', 'f', 'Stunden', 'zeit'], ['Jahr', 'n', 'Jahre', 'zeit'], ['Mittag', 'm', 'Mittage', 'zeit'],
  ['Augenblick', 'm', 'Augenblicke', 'zeit'], ['Weile', 'f', '-', 'zeit'], ['Zeit', 'f', 'Zeiten', 'zeit'], ['Sonntag', 'm', 'Sonntage', 'zeit'],
  // Gefühle und Inneres
  ['Freude', 'f', 'Freuden', 'gefuehl'], ['Trauer', 'f', '-', 'gefuehl'], ['Ärger', 'm', '-', 'gefuehl'], ['Angst', 'f', 'Ängste', 'gefuehl'],
  ['Stolz', 'm', '-', 'gefuehl', 'Stolzes'], ['Einsamkeit', 'f', '-', 'gefuehl'], ['Dankbarkeit', 'f', '-', 'gefuehl'], ['Eifersucht', 'f', '-', 'gefuehl'],
  ['Sorge', 'f', 'Sorgen', 'gefuehl'], ['Laune', 'f', 'Launen', 'gefuehl'], ['Ruhe', 'f', '-', 'gefuehl'], ['Müdigkeit', 'f', '-', 'gefuehl'],
  ['Langeweile', 'f', '-', 'gefuehl'], ['Heimweh', 'n', '-', 'gefuehl'], ['Glück', 'n', '-', 'gefuehl'], ['Pech', 'n', '-', 'gefuehl'],
  ['Herz', 'n', 'Herzen', 'gefuehl', 'Herzens'], ['Traum', 'm', 'Träume', 'gefuehl'], ['Gedanke', 'mw', 'Gedanken', 'gefuehl', 'Gedanken'], ['Wunsch', 'm', 'Wünsche', 'gefuehl'],
  // Körper und Gesundheit
  ['Kopf', 'm', 'Köpfe', 'koerper'], ['Rücken', 'm', 'Rücken', 'koerper'], ['Bauch', 'm', 'Bäuche', 'koerper'], ['Fuß', 'm', 'Füße', 'koerper', 'Fußes'],
  ['Hand', 'f', 'Hände', 'koerper'], ['Knie', 'n', 'Knie', 'koerper'], ['Erkältung', 'f', 'Erkältungen', 'koerper'], ['Grippe', 'f', 'Grippen', 'koerper'],
  ['Fieber', 'n', '-', 'koerper'], ['Husten', 'm', '-', 'koerper'], ['Schnupfen', 'm', '-', 'koerper'], ['Gesundheit', 'f', '-', 'koerper'],
  // Menschen und Gemeinschaft (geschlechtsneutral gebraucht)
  ['Nachbar', 'mw', 'Nachbarn', 'person', 'Nachbarn'], ['Mensch', 'mw', 'Menschen', 'person', 'Menschen'], ['Kind', 'n', 'Kinder', 'person'], ['Familie', 'f', 'Familien', 'person'],
  ['Freundschaft', 'f', 'Freundschaften', 'person'], ['Gesellschaft', 'f', '-', 'person'], ['Besuch', 'm', 'Besuche', 'person'], ['Fest', 'n', 'Feste', 'person'],
  ['Feier', 'f', 'Feiern', 'person'], ['Gespräch', 'n', 'Gespräche', 'person'], ['Streit', 'm', '-', 'person'], ['Versöhnung', 'f', 'Versöhnungen', 'person'],
  ['Dorfstimme', 'f', 'Dorfstimmen', 'person'], ['Wahl', 'f', 'Wahlen', 'person'], ['Stimme', 'f', 'Stimmen', 'person'], ['Versprechen', 'n', 'Versprechen', 'person'],
  ['Hochzeit', 'f', 'Hochzeiten', 'person'], ['Geburtstag', 'm', 'Geburtstage', 'person'], ['Runde', 'f', 'Runden', 'person'], ['Gerede', 'n', '-', 'person'],
  // Abstraktes
  ['Ziel', 'n', 'Ziele', 'abstrakt'], ['Plan', 'm', 'Pläne', 'abstrakt'], ['Vorhaben', 'n', 'Vorhaben', 'abstrakt'], ['Frage', 'f', 'Fragen', 'abstrakt'],
  ['Antwort', 'f', 'Antworten', 'abstrakt'], ['Meinung', 'f', 'Meinungen', 'abstrakt'], ['Regel', 'f', 'Regeln', 'abstrakt'], ['Brauch', 'm', 'Bräuche', 'abstrakt'],
  ['Spruch', 'm', 'Sprüche', 'abstrakt'], ['Witz', 'm', 'Witze', 'abstrakt', 'Witzes'], ['Geheimnis', 'n', 'Geheimnisse', 'abstrakt', 'Geheimnisses'], ['Schuld', 'f', 'Schulden', 'abstrakt'],
  ['Rat', 'm', '-', 'abstrakt'], ['Idee', 'f', 'Ideen', 'abstrakt'], ['Sache', 'f', 'Sachen', 'abstrakt'], ['Geschichte', 'f', 'Geschichten', 'abstrakt'],
  ['Neuigkeit', 'f', 'Neuigkeiten', 'abstrakt'], ['Erinnerung', 'f', 'Erinnerungen', 'abstrakt'], ['Glaube', 'mw', '-', 'abstrakt', 'Glauben'], ['Zufall', 'm', 'Zufälle', 'abstrakt'],
  ['Mühe', 'f', 'Mühen', 'abstrakt'], ['Fortschritt', 'm', 'Fortschritte', 'abstrakt'], ['Erfolg', 'm', 'Erfolge', 'abstrakt'], ['Ärgernis', 'n', 'Ärgernisse', 'abstrakt', 'Ärgernisses'],
  ['Kleinigkeit', 'f', 'Kleinigkeiten', 'abstrakt'], ['Ordnung', 'f', '-', 'abstrakt'], ['Ehrlichkeit', 'f', '-', 'abstrakt'], ['Geduld', 'f', '-', 'abstrakt'],
];

const GEN_ES = /(s|ß|x|z|sch)$/;
// Ausgebaute Einträge: Grundform → { lemma, g, pl, kat, gen, obl }
export const NOMEN = Object.fromEntries(ROH.map(([lemma, g0, pl, kat, extra]) => {
  const schwach = g0 === 'mw', g = schwach ? 'm' : g0;
  const gen = schwach ? `${extra}${lemma === 'Gedanke' || lemma === 'Glaube' ? 's' : ''}` : extra ?? (g === 'f' ? lemma : `${lemma}${GEN_ES.test(lemma) ? 'es' : 's'}`);
  return [lemma, { lemma, g, pl: pl === '-' ? null : pl, kat, gen, obl: schwach ? extra : null }];
}));
export const nomen = (lemma) => NOMEN[lemma] ?? null;
export const nomenIn = (kat) => Object.values(NOMEN).filter((x) => x.kat === kat);
export const ANZAHL_NOMEN = ROH.length;
