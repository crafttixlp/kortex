# Offenes Entdecken

Grundsatz: In jeder Kernfunktion sollen Bewohner selbst neue Kategorien finden, benennen, lernen und weitergeben. Feste Listen sind nur die Startausstattung. Der Kern verspricht dabei kein echtes Erleben; er zeigt Mechanismen, die Verhalten sichtbar prägen.

Schalter: `state.settings.entdecken = 'an'`. Ohne Angabe oder mit `'aus'` ändert das Modul nichts (kein Feld, kein Ereignis, bitgleich). Die Schicht zieht keinen Zufall; Wörter und gerechnete Ausgänge entstehen per Hash.

## Die gemeinsame Schicht (`src/core/entdecken/schicht.js`)

1. **Erfahrung**: Ein Bereich liefert einen Merkmalsvektor (Werte 0 bis 1).
2. **Häufung**: Der Bewohner ordnet die Erfahrung der nächsten eigenen Häufung zu oder legt eine neue an (höchstens 6 je Bereich).
3. **Entdeckung**: Wiederholt sich eine Häufung oft genug, über mehr als einen Tag und eng genug, wird sie ein Konzept: eigenes Wort (`wort.js`), Bedeutung aus den vorherrschenden Merkmalen, gelernte Wertung. Ereignis `entdeckung`.
4. **Wiedererkennen**: Das Konzept wirkt über seinen Bereich, je nach Bereich anders (siehe „Was wirkt worauf“ unten). Nur selbst Erlebtes (`eigen`) wirkt auf die Wahl, nie nur Gehörtes; je Bereich zählen die vier stärksten (nach Wertung mal Stärke, bei Gleichstand in Anlegereihenfolge).
5. **Weitergeben** (`teilen.js`): Im Gespräch erklärt ein Bewohner Eigenes. Wer es selbst kennt, erkennt es sofort; sonst gilt es als nur gehört, bis er es selbst erlebt (Ereignis `wiedererkannt`). Zwei Wörter für dasselbe konkurrieren (`wortstreit`).
6. **Dorfwissen und Vergessen**: Kennt es mehr als die Hälfte der Erwachsenen, wird es Dorfwissen. Ungenutztes verblasst.

## Selbst besser werden

Jeder Bewohner hat je Bereich eine Schärfe (0 bis 1), die mit Übung wächst. Anfänger nehmen grob wahr und werfen Ähnliches zusammen, Geübte unterscheiden fein. Dazu probiert jeder eigene Wege aus (genau hinsehen, ausprobieren, vergleichen, fragen, beobachten) und merkt sich, welcher am meisten bringt. Ereignis `geschaerft`.

## Bereiche

| Bereich | Datei | Was entsteht |
| --- | --- | --- |
| Empfindung | `b-empfindung.js` | eigene Körper- und Sinnesempfindungen aus Wetter, Licht, Lärm, Hunger, Schmerz und `n.koerper` |
| Gefühl | `b-gefuehl.js` | eigene Mischgefühle |
| Bedürfnis | `b-beduerfnis.js` | eigene Bedürfnisse, die wachsen, wenn sie fehlen |
| Wert | `b-wert.js` | was einem Bewohner wichtig ist |
| Gewohnheit | `b-ablauf.js` | bewährte Abfolgen von Handlungen |
| Ort | `b-ort.js` | eigene Plätze |
| Beziehungsart | `b-beziehung.js` | eigene Sorten von Beziehungen |
| Brauch | `b-brauch.js` | bemerkte Treffen werden zur Absicht |
| Welt | `b-welt.js` | Sorten für alles, was eine Ansicht meldet (Blöcke, Dinge, Tiere, Wesen) |
| Können | `koennen.js` | Abläufe, gelernt durch Vormachen und Üben |

## Was wirkt worauf

Alle Wirkungen auf die Wahl der Handlung (`entdeckenWahl`, vor der Wahl in `actions.js`) sind klein: je Wirkung höchstens etwa 0,06 auf den Nutzenwert, Summe je Bereich gedeckelt. Not geht vor: bei Hunger unter 25 darf nichts gegen das Essen wirken (nichts anderes steigt, Essen sinkt nicht), bei Energie unter 30 ebenso für das Schlafen; dann wird die Verschiebung zurückgenommen. Die Hunger- und Energiewerte stehen in `n.needs`.

| Bereich | Wirkung |
| --- | --- |
| Empfindung | Gefühle: eine gute löst Freude aus, eine schlechte Ärger (bei Dunkel Angst). Wahl: eine gute hebt `relax` (bis 0,08), eine schlechte mit Kälte, Nässe, Hitze oder Dunkel hebt `relax` um die Hälfte. |
| Gefühl | Bemerkt wird ein Gefühl ab 0,25 mit einem zweiten ab 0,10. Gefühle: ein gutes Mischgefühl löst kleine Freude aus (höchstens 2 Punkte). Keine Wirkung auf die Wahl. |
| Bedürfnis | Dauerzustand `n.entd.bed`: der Pegel wächst stündlich, zieht die stillende Handlung (bis +0,1) und drückt ab 0,8 einmal am Tag aufs Gemüt; wird er wieder erlebt, sinkt er. |
| Wert | Wahl: hebt passende Handlungen (höchstens +0,06 je Handlung). |
| Gewohnheit | Wahl: wer die erste Handlung einer guten Gewohnheit ausführt, neigt zur zweiten (bis +0,07), bei schlechtem Wert weniger (bis -0,05). |
| Ort | Wahl: bei schlechter Laune zieht ein guter eigener Platz zu `relax` (sonst `wander`), bis +0,06. |
| Beziehungsart | Wahl: ist jemand im Umkreis von 90, zu dem eine selbst entdeckte Beziehungsart mit gelernter Wertung passt, hebt (gut) oder drückt (schlecht) das `social` (je Person bis 0,05, insgesamt bis 0,06). |
| Brauch | Wahl: ein guter Brauch zur passenden Zeit hebt `social` (bis +0,08). |
| Welt | Wahl: wer etwas üben will (`n.entd.will`) und nichts Dringendes hat (Hunger und Energie mindestens 40), zieht zu `hobby`, `relax` oder `wander` (bis +0,05; die mit dem höchsten Nutzen). Was er in den letzten zwei Stunden wahrgenommen und aus Erfahrung als gut oder schlecht gelernt hat, hält oder drückt die laufende Handlung (bis ±0,05). Was man mit einer Sache tun kann (`tun`), und die Sorten wirken nur auf Wort und Bericht. |
| Können | Keine Wirkung auf die Wahl außer über `n.entd.will` (siehe Welt); sonst Stolz beim Gelingen und Weitergeben im Gespräch. |

Neuer Bereich: `registriereBereich({ id, art, namen, frag, merkmale(state, n), ... })`, siehe Kommentar in `schicht.js`.

## Welt, Vorzeigen, Vormachen

- `meldeWelt(state, n, { schluessel, art, eig, tat, folge })`: Eine Ansicht meldet, was der Bewohner wahrnimmt oder getan hat. Der Kern kennt keine Liste; unbekannte Eigenschaften werden angenommen (höchstens 12 weitere). Der Bewohner lernt je Sache, was man damit tun kann und wie es ausgeht, und überträgt Wissen auf Ähnliches.
- `spielerZeigt(state, n, { schluessel, eig, name, tat })`: Der Spieler zeigt und benennt etwas. Das Wort sitzt erst nach eigenem Erleben fest.
- `spielerMachtVor(state, n, { name, schritte })`: Der Spieler macht einen Ablauf vor (bauen, Wasser-Eimer-Sprung). Der Bewohner behält erst einen Teil, übt, scheitert, wird genauer und kann es schließlich. Meister zeigen es anderen und wandeln es ab (`erweitert`).
- `naechsterVersuch` und `versuche`: Eine Ansicht mit Händen (`settings.haende = 'ansicht'`) führt Versuche wirklich aus und meldet den Ausgang. Sonst rechnet der Kern.

## Sprachmodell (freiwillig)

`src/llm/entdecken.js` gibt einer Entdeckung einen schöneren Namen und eine Deutung. Nur Wortlaut, ein Versuch je Entdeckung (auch bei Fehler oder Zeitüberschreitung wird nicht neu versucht), streng geprüft. Die Deutung (`kon.deutung`) erscheint in der Beschreibung für Inspektor und Brücke (`describeEntdecken`, `entdeckenDaten`). Deutungen mit geschlechtlichen Pronomen (auch gebeugt, in jeder Schreibweise) werden verworfen.

## Zustand

`n.entd` (Häufungen, Schärfe, Wege, Weltwissen, Können), `state.entdeckungen`, `state.koennen`, `state.weltEig`. Alles reines JSON mit festen Deckeln, keine eigene Spielstand-Version (nur freiwillige Felder). Weitere Felder, alle nur bei `'an'`:

- `state.entdStd`: letzte Spielstunde, in der `entdeckenTakt` gewirkt hat (je Stunde einmal).
- `state.entdeckenStats`: Zahl der Entdeckungen je Bereich seit Beginn (`{ [bereich]: Zahl }`), nur zum Zählen.
- `state.entdeckungNr`: Zähler für die Konzept-Ids (`e1`, `e2`, ...).
- `state.koennenNr`: Zähler für die Ablauf-Ids (`k1`, `k2`, ...).

`eigen` bei einem Konzept heißt: selbst erlebt (selbst entdeckt oder mit eigener Häufung wiedererkannt). Der Deckel je Bereich (`konzepteJe`, 4; Bereiche mit `max` weichen ab) zählt nur das; jeder Weg, der `eigen` setzt, fragt vorher den Deckel. Vergisst ein Bewohner ein Konzept, löst sich auch seine Häufung davon.


## Nachrichten der Brücke

Nur wenn im Kern `settings.entdecken` auf `"an"` steht (Start mit `BRUECKE_ENTDECKEN=an npm run bruecke`, dazu wahlweise `BRUECKE_HAENDE=ansicht`, oder Nachricht `einstellung`). Sonst antworten die neuen Nachrichten mit `fehler`, und der `stand` bleibt wie oben. Die Anzeige (Minecraft) kann so melden, was ein Bewohner wahrnimmt und was der Spieler zeigt oder vormacht. Der Kern bildet daraus selbst Sorten, Wörter und Können; er kennt keine Liste der Dinge vorab.

`wer` ist die id eines Bewohners (ganze Zahl) oder sein Name. Eigenschaften `eig` sind Zahlen von 0 bis 1, höchstens 24 je Nachricht; unbekannte Namen legt der Kern an (im ganzen Dorf höchstens 12 weitere).

| Nachricht | Beispiel | Wirkung |
| --- | --- | --- |
| `welt` | `{"typ":"welt","wer":0,"schluessel":"oak_log","art":"block","eig":{"hart":0.4,"brennbar":0.8},"tat":"abbauen","folge":0.5}` | Bewohner nimmt etwas wahr; mit `tat` und `folge` (-1 bis 1) auch, was man damit tun kann und wie es ausging. Keine Antwort. Dürfen auch zuschauende Clients schicken. |
| `zeigen` | `{"typ":"zeigen","wer":0,"schluessel":"diamond_ore","eig":{"selten":1,"hart":0.6},"name":"Glitzerstein"}` | Der Spieler zeigt und benennt etwas. Antwort `gezeigt` (`nimmt`, `name`, `sorte`). |
| `vormachen` | `{"typ":"vormachen","wer":0,"name":"Wasser-Sprung","schritte":[{"tat":"nehmen","ziel":"water_bucket"},{"tat":"springen","ziel":"nach vorn"},{"tat":"setzen","ziel":"water","wann":"kurz vor dem Boden","genau":true},{"tat":"aufheben","ziel":"water","nach":500}]}` | Der Spieler macht einen Ablauf vor (1 bis 64 Schritte; `ort` = `[dx, dy, dz]` relativ zum Start, `nach` = Millisekunden nach dem vorigen Schritt, `genau` = Timing zählt). Antwort `vorgemacht` (`ablauf.id`, `kennt` = behaltene Schritte). |
| `versuch` | `{"typ":"versuch","wer":0,"id":"k1","erfolg":true,"abweichung":-120}` | Die Anzeige hat einen Übungsversuch wirklich ausgeführt. Antwort `versucht` (`koennen`, `zeitgefuehl`, `versuche`). Dürfen auch zuschauende Clients schicken. |
| `einstellung` | `{"typ":"einstellung","entdecken":"an","haende":"ansicht"}` | `entdecken` `"an"` oder `"aus"`; `haende` `"ansicht"` (die Anzeige übt wirklich und meldet `versuch`) oder `"kern"` (der Kern rechnet die Versuche selbst). Antwort `einstellung` an alle. |

Im `stand` hat dann jeder Bewohner drei Felder mehr: `entdeckt` (selbst gefundene oder gelernte Begriffe: `wort`, `bedeutung`, `bereich`, `eigen`, `gemein`), `koennen` (Abläufe: `name`, `kennt`, `schritte`, `koennen` 0 bis 1, `versuche`, `erfolge`) und `ueben` (was der Bewohner als Nächstes üben will: `id`, `name`, `schritte`, `streuung` in ms, oder `null`).
```json
{"id":0,"name":"Mara", …,"entdeckt":[],"koennen":[{"id":"k1","name":"Wasser-Sprung","von":"Du","schritte":4,"kennt":2,"koennen":0,"zeitgefuehl":0,"versuche":0,"erfolge":0,"eigen":false}],"ueben":{"id":"k1","name":"Wasser-Sprung","schritte":[…],"vollstaendig":false,"streuung":400,"koennen":0}}
```
Was der Bewohner daraus lernt: eigene Sorten für Dinge mit ähnlichen Eigenschaften, Wörter (eigene, vom Spieler oder von anderen Bewohnern), was man mit einer Sache tun kann, und Abläufe, die mit Übung sicherer und zeitlich genauer werden. Das sind gerechnete Merkmale, kein echtes Erleben.

## Freie Körpersignale

Die Anzeige darf mit der Nachricht `koerper` zusätzlich Signale `x_<name>` (0 bis 1, im Dorf höchstens 6) melden, etwa `x_atemnot`. Der Bereich `empfindung` liest sie wie die festen Körperwerte (Kälte, Nässe, Schmerz, Licht, Lärm, Enge) und kann ihnen eigene Wörter geben. Der Kern kennt keine Liste vorab. Siehe `docs/MINECRAFT.md`, Abschnitt 9.
