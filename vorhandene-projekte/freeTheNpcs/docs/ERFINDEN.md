# Erfinden: Bewohner lernen völlig Neues

Zwei Wege führen zu einer **Erfindung**, beide enden in derselben Form (`src/core/erfindung-form.js`, `pruefeErfindung`):

1. **Bausteine** (`src/core/erfinden.js`, ohne Sprachmodell): Ein Bewohner setzt aus einem Baukasten (Stoffe, Handgriffe, Orte, Anlässe) etwas Neues zusammen.
2. **Sprachmodell** (`src/llm/erfinden.js`): Das Modell denkt sich aus der Lage des Bewohners etwas in Worten aus und liefert dieselbe Form als JSON.

## Form
`{ art, name, verb, ort, solo, wirkung: { fun, social, energy, hunger }, ware: { name, preis } | null, grund }`
- `art`: hobby, rezept, brauch, spiel, handwerk. `ort`: relax (Park), social (Marktplatz), eat (Bäckerei), sleep (zu Hause), work.
- `ware`: wird nur beschrieben (der Name erscheint in der Beschreibung des Erfinders, der Preis ist ein Richtwert ohne Wirkung). Die Ware wird im Dorf **nicht** gehandelt: Handel und Wirtschaft kennen nur die festen Waren aus `economy.js` (`BASE`).
- `verb`, `name`, `grund`: dritte Person ohne geschlechtliche Pronomen (auch gebeugt: sein/seinen/ihrem/ihnen …, Groß/Klein egal), z. B. „baut Flöße am Teich“. `wirkung` je Stunde, Grenzen in `ERF_WIRKUNG`, Summe der positiven Werte höchstens 34.
- Im Dorf gespeichert als `state.erfindungen[]` mit zusätzlich `{ id, erfinder, t, quelle: 'bausteine' | 'modell', teile, kenner: [Namen], uebungen, stunden, verbessert, verbessertT, vergessen, ereignis }`:
  `uebungen` und `stunden` zählen das Ausüben, `verbessert` (Anzahl) und `verbessertT` (Zeit der letzten Verbesserung, erst nach der ersten) das Verbessern, `vergessen` ist die Zeit des Vergessens oder `null`, `ereignis` die Kennung des Ereignisses der Erfindung. Die Kennung `erf-N` ist die höchste vorhandene Zahl plus eins.
- Je Bewohner `n.erfinden.kann[id]`: Übungsstand (tries, liking, skill, xp, last, seit, aufgegeben, erfinder, von, ereignis).

## Deckel und Tempo
- Höchstens 80 Einträge in `state.erfindungen` (`ERF_DECKEL.erfindungen`): Vor dem Aufnehmen geht die älteste, die niemand mehr kann (vergessen, aufgegeben oder nie geübt und verfallen), samt ihren Übungsständen. Wird sie von jemandem noch gekonnt, bleibt sie; ist dann kein Platz, wird die neue abgelehnt (`voll`).
- Höchstens 12 Übungsstände je Bewohner (`ERF_DECKEL.kannJe`): Aufgegebenes zuerst, dann das am längsten nicht Geübte; die neue und die gerade ausgeübte bleiben. Der Bewohner steht dann nicht mehr unter den `kenner`; kennt es niemand, gilt es als vergessen.
- Tempo (4 in 7 Tagen im Dorf, je Bewohner 1 in 6 Tagen) gilt auch für Ideen des Sprachmodells in `nimmErfindung` (abgelehnt mit `tempo` oder `pause`); zusätzlich das Tagesbudget `erfindenBudget` (3).

## Grundsätze
- Alles passiert, weil ein Bewohner es wollte: jede Erfindung hat Erfinder und Grund und ein Ereignis (`emit`).
- Schalter `state.settings.erfinden` (`an`/`aus`). Ohne Angabe im Kern `aus` und bitgleich zum Stand davor; die Ansicht schaltet `an`.
- Zufall nur über `withX` (eigener Strom), nie aus dem Hauptstrom. Keine geschlechtlichen Pronomen für Bewohner.

## Bausteine (Stufe 1)
- Baukasten `BAUSTEINE` (Stoffe, Handgriffe, Kochgriffe, Brauchgriffe, Orte, Anlässe); `kombinationen()` zählt rund 400 gültige Kombinationen.
- Wer erfindet: einmal pro Nacht wächst die Lust (Langeweile, Neugier, freie Zeit); Kinder nicht; je Bewohner höchstens eine in 6 Tagen, im Dorf höchstens 4 in 7 Tagen (gemessen etwa 2 je Woche).
- Ausüben: Erfindungen tragen sich als zusätzliche Tätigkeiten ein (`zusatzTaetigkeit` in hobbies.js, `activity(id)` findet sie). In `decide` kann statt des Hobbys eine bekannte Erfindung gewählt werden, `doHobby` übt sie über `uebeErfindung`. Können und Zuneigung stehen in `n.erfinden.kann`, nicht in `n.hobbies`.
- Weitergeben beim Zusehen und im Gespräch (Vertrauen, Zuneigung oder Neugier nötig), Verbessern bei oft und gern Geübtem, Aufgeben bei Abneigung; kennt sie niemand mehr gern, ist sie `vergessen` (bleibt gespeichert).
