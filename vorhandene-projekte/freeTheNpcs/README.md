# freeTheNpcs

Kleinfeld ist ein kleines Dorf, dessen Bewohner aus sich selbst leben sollen: Sie haben Bedürfnisse, einen Charakter und ein Gedächtnis, und alles, was geschieht, geschieht, weil jemand es wollte.

Das vollständige Konzept steht in [docs/KONZEPT.md](docs/KONZEPT.md).

## Stand

Etappe 11 von 16. Bisher gebaut:

- Der Kern rechnet ohne Darstellung (`src/core`). Dieselbe Welt kann später in 2D, in 3D oder ganz ohne Bild laufen.
- Jedes Ereignis hat einen Urheber, einen Grund und einen Verweis auf seine Ursache. Daraus entsteht die Ursachenkette.
- Der Spielstand wird im Browser gespeichert und lässt sich als Datei sichern und laden.
- Mit derselben Startzahl verläuft ein Dorf exakt gleich. Das ist die Grundlage für Tests.
- Bewohner merken sich Erlebnisse, vergessen Unwichtiges und fassen nachts zusammen.
- Zwischen allen Bewohnern wachsen Beziehungen aus Zuneigung, Vertrauen und Vertrautheit. Freunde suchen einander auf.
- Small Talk Engine: Der Sprachkern in `src/core/sprache` lässt Bewohner ohne Sprachmodell reden. Zahlen entscheiden weiter, mit welcher Absicht jemand spricht (grüßen, plaudern, klagen, loben, tratschen, sich erinnern, sticheln, überzeugen). Die Engine wählt dazu einen echten Inhalt aus dem, was der Bewohner weiß und fühlt, geht auf das zuvor Gesagte ein, baut den Satz mit eigener deutscher Grammatik und gibt jedem Bewohner einen eigenen Tonfall. Sie ändert nur den Wortlaut, nie Zahlen; `Sprache: einfach` schaltet auf die alten Satzbausteine zurück.
- Bewohner fassen Vorhaben: Sie laden jemanden ein oder kaufen ein Geschenk. Der andere sagt nach eigenen Zahlen zu oder ab, Treffen können auch platzen. Jeder Schritt verweist auf seine Ursache.
- Bewohner besitzen Dinge, die sie kaufen und verschenken.
- Bewohner lernen aus Erfahrung: Wer versetzt wurde, lädt denjenigen seltener ein. Wer hungrig war, isst früher. Wer falsche Gerüchte hörte, glaubt dem Erzähler weniger.
- Bewohner probieren Tätigkeiten aus (Angeln, Gärtnern, Zeichnen, Backen, Musizieren, Schach, Lesen, Spazieren), finden ein Hobby, werden mit Übung besser und bringen einander etwas bei.
- Bewohner haben Haltungen zu fünf Themen und versuchen einander zu überzeugen. Ob das gelingt, hängt von Vertrauen, Zuneigung, Ansehen und Sturheit ab. Stimmung steckt an, und wer jemanden schätzt, nimmt ihn zum Vorbild.
- Bewohner haben Gefühle mit Anlass, setzen sich Ziele, bilden einen eigenen Tagesablauf und haben eine Lebensgeschichte aus echten Erlebnissen.
- Im Dorf entsteht ein Ruf durch das, was erzählt wird. Bewohner stellen Dinge her, tauschen sie und laden zu Festen ein. Die Dorfchronik hält Wichtiges dauerhaft fest.
- Bewohner verkaufen, feilschen und leihen sich Geld. Das Geld bleibt dabei erhalten und jede Buchung hat einen Grund.
- Macht und Glaube: Ehrgeizige stellen sich nach drei Tagen Wahlkampf zur Wahl als Dorfstimme, die Amtszeit dauert 30 Tage, die Dorfkasse zahlt Feste und Hilfe, und Versprechen werden gehalten oder gebrochen. Aus starken Zufällen erfinden Bewohner kleine Dorfglauben, geben sie im Gespräch weiter, feiern Andachten oder wenden sich wieder ab.
- Recht und Ordnung: Wen etwas wiederholt stört (Schulden, Versetzen, Spott, nächtlicher Lärm, ein Griff in die Kasse), schlägt eine Dorfregel vor und wirbt dafür; das Dorf stimmt am Marktplatz ab, höchstens vier Regeln gelten. Verstöße zählen nur, wenn jemand sie sieht oder darunter leidet. Zeugen übersehen, ermahnen, erzählen weiter oder melden; die Dorfstimme verlangt höchstens eine kleine Buße oder eine Entschuldigung und kann Freunde ungleich behandeln.
- Geheimnisse und Lügen: Aus echten Vorkommnissen (Schulden, absichtlich Versetzte, Griff in die Kasse, gebrochene Versprechen, heimliche Zuneigung oder Abneigung, Misserfolge) entstehen Geheimnisse. Wer vertraut (ab 60), erzählt sie weiter an Vertraute, die sie meist bewahren, selten verraten. Bei Nachfragen lügen manche nach eigener Ehrlichkeit, und Lügen fliegen auf, wenn jemand das Gegenteil erlebt oder die Wahrheit von einem Vertrauteren hört.
- Lebensläufe: 4 bis 12 Bewohner altern (ein Dorfjahr dauert 24 Tage), verlieben sich, werden Paare, bekommen Kinder und sterben im Alter (die Natur ist die Urheberin); Erbe, Trauerfeier und Zuzug von außen entstehen aus eigenen Zahlen. `node tools/report.js 240 2 24` zeigt den Block „Lebensläufe“.
- Gesundheit, Berufe und Tiere: Bewohner werden krank und wieder gesund, Freunde pflegen einander. Wer fleißig ist, wird befördert; Unzufriedene kündigen, manche gründen einen eigenen Stand. Wer einsam ist oder Tiere mag, nimmt einen Hund oder eine Katze auf.
- Kultur, Dorffragen und Träume: Bewohner erfinden Redewendungen, Witze, Lieder und Bräuche; was oft weitergegeben wird, wird Dorfgut. Bewohner werfen Fragen auf, die alle betreffen (Park, Markttag, Beitrag, Abendruhe, Dorffest), werben dafür und stimmen ab; das Ergebnis verändert das Dorf. Nachts träumen sie von dem, was sie beschäftigt, und erzählen morgens davon.
- Du als Bewohner (wählbar): Mit „Als Bewohner einziehen“ bekommst du ein Haus, Geld, Bedürfnisse und kannst arbeiten, ein Hobby üben, dir Geld leihen, dich zur Wahl stellen oder Regeln brechen. Ohne das bleibst du Besucher.
- Menschlicher: Erinnerungen verblassen, werden ausgeschmückt und beim Erzählen jedes Mal etwas anders; wer dabei war, widerspricht oder berichtigt. Bewohner zögern, wenn zwei Wünsche gleich stark sind, bereuen später oder reden sich die Wahl schön. Jeder hat ein Selbstbild aus einigen Sätzen, denkt abends über den Tag nach und ändert sich langsam.
- Menschlicher, Teil 2: Wetter und Tagesform färben den Tag, jeder Bewohner hat zwei bis drei Eigenheiten, die andere mit der Zeit bemerken, Bewohner vermuten, was andere von ihnen halten (und irren sich manchmal), und tun gelegentlich aus einer Laune heraus etwas Untypisches, das sie begründen können.
- Menschlicher, Teil 3 (abschaltbar, `Menschlicher, Teil 3` in den Einstellungen): Bewohner merken, wie lange sie dich nicht gesprochen haben, begrüßen dich anders, erzählen aus echten Erinnerungen, was inzwischen war, und werden bei langer Abwesenheit etwas kühler. Wer Nahestehende lange nicht sieht, vermisst sie und sucht sie auf; Kränkungen werden je nach Wesen unterschiedlich lange nachgetragen, im Gespräch angesprochen und vergehen durch Entschuldigung oder Wiedergutmachung oder verhärten. Kindheit (Zuwendung, Streit, Armut, Verlust, Lob) hinterlässt eine Prägung, die Verhalten und Gespräche leicht färbt. Nach Tod, Trennung, Jobverlust oder schwerer Krankheit durchläuft ein Bewohner Schock, Rückzug und Rückkehr (Beistand verkürzt, Alleinsein verlängert, Essen und Schlafen bleiben gesichert). Je nach Gegenüber (Kind, Amt, enger Freund, Fremder, Rivale) tritt jeder anders auf.
- Dinge, Sehen und Hören, Körpergefühl (zwei Schalter in den Einstellungen): Bänke, Feuerstellen, Brunnen und andere Dinge in der Welt werden bemerkt, aus Bedürfnis oder Neugier genutzt, werden Lieblingsding, sind manchmal besetzt (warten, ausweichen, Streit) und werden anderen abgeschaut. Bewohner sehen im Blickkegel und hören ringsum (Verdecktes und Schlafendes nehmen sie nicht wahr), spüren Kälte, Nässe, Schmerz, Dunkelheit und Lärm, suchen Wärme, Ruhe oder Gesellschaft, behalten Orte mit Körpergefühl ("am Brunnen in der Abendsonne") als Lieblingsplatz und reden darüber. Die Minecraft-Anzeige kann Dinge, Sicht und Messwerte an den Kern melden (`docs/MINECRAFT.md`, Abschnitt 9).
- Jahreslauf (Schalter „Jahreslauf“ in den Einstellungen): vier Jahreszeiten färben Wetter, Tageslicht, Kälte und Stimmung; Bewohner ernten, angeln und sammeln aus eigener Lust, legen Vorrat an, teilen, verkaufen und bitten um Essen, heizen mit Holz; sie schlagen Feiertage vor, die jedes Jahr wiederkehren, und bauen gemeinsam Bank, Brunnendach, Steinofen, Steg, Spielgerät oder Vorratsschuppen (auch gescheitert). Der Inspektor zeigt Jahreszeit, Vorrat, Feiertage und die Baustelle auf der Karte; in Minecraft gibt `minecraft/lib/bauwerk.js` die Blockliste eines Bauwerks (gebaut wird dort noch nichts).
- Rauschmittel (abschaltbar): Dorfwein, Rauchkraut und Mondtau werden von Bewohnern hergestellt, verkauft und aus eigenem Antrieb genommen. Rausch, Kater, Gewöhnung, Sucht, Entzug und Rückfall haben Folgen für Gesundheit, Arbeit, Beziehungen und Ruf; Freunde sprechen ihre Sorge an und begleiten durch den Entzug, das Dorf kann Regeln beschließen.
- `node tools/report.js 60 2` zeigt, was nach 60 Tagen im Dorf entstanden ist.

## Ausprobieren

Voraussetzung ist [Node.js](https://nodejs.org) ab Version 22.

```
npm start
```

Danach im Browser `http://localhost:8080` öffnen.

## Brücke (Kern als eigenes Programm)

`npm run bruecke` startet den Kern als eigenes Programm (WebSocket auf `ws://127.0.0.1:8765`); Ansichten verbinden sich damit, die Zielplattform ist Minecraft (nächster Abschnitt). Godot ist gestrichen: das Projekt in `godot/` und [docs/GODOT.md](docs/GODOT.md) bleiben nur als Altbestand liegen und werden nicht weiterentwickelt; das Protokoll steht in `src/bruecke/protokoll.js`. Rund um die Uhr auf einem eigenen Server: [docs/SERVER.md](docs/SERVER.md).

## Minecraft

Dieselbe Brücke kann auch Minecraft (Java Edition) bedienen: Im Ordner `minecraft/` schickt `npm start` jeden Bewohner als eigenen Bot auf einen Minecraft-Server. Der Kern entscheidet weiter alles, Minecraft zeigt es nur. Anleitung: [docs/MINECRAFT.md](docs/MINECRAFT.md).

## Sprachmodell
Das Dorf läuft vollständig ohne Sprachmodell. Zahlen entscheiden, was gesagt wird; ein Modell darf nur einen schon feststehenden Satz umformulieren und deinen Freitext einer festen Absicht zuordnen, nie Zahlen ändern.

Mit Schlüssel starten: `ANTHROPIC_API_KEY=… npm start` (optional `LLM_MODEL=…`). Der Schlüssel bleibt auf deinem Rechner im lokalen Server und erreicht nie den Browser.

Kostenlos geht es über [OpenRouter](https://openrouter.ai): unter der Karte „Kostenloses Sprachmodell über OpenRouter“ öffnen, den eigenen Schlüssel eintragen und eines der kostenlosen Modelle wählen. Der Schlüssel bleibt nur im Browser. Kostenlose Modelle haben Tageslimits; ist das Limit erreicht, sprechen die Bewohner wieder mit Satzbausteinen. Der echte Aufruf ist noch nicht gegen OpenRouter erprobt.

Drei Stufen (Auswahl unter der Karte, gespeichert im Browser): `ohne` (Standard, keine Aufrufe), `sparsam` (nur wichtige Zeilen) und `voll` (jede Gesprächszeile). Ohne Schlüssel sind `sparsam` und `voll` gesperrt; Freitext wird dann über einfache Stichwortregeln verstanden.

## Tests

```
npm test
```

## Aufbau

| Ordner | Inhalt |
| --- | --- |
| `src/core` | Welt, Simulation, Ereignisprotokoll, Spielstand. Kein Zugriff auf den Browser. |
| `src/view2d` | Kartenansicht von oben und Inspektor. Dient als Prüfansicht, bis die 3D-Welt steht. |
| `tests` | Automatische Tests für den Kern. |
| `tools` | Kleiner Webserver zum Ausprobieren. |
| `prototype` | Die ursprüngliche Demo in einer Datei, als Vergleich. |
| `docs` | Konzept und Entscheidungen. |
