Du schreibst Beispielsätze für "Kortex", ein Programm, das ohne Sprachmodell Deutsch lernt. Schau NICHT in andere Dateien oder Code, nur in diese Anleitung und die Vorlage, die dir genannt wird.
Sätze klingen wie echte, lockere Chatnachrichten von Menschen am Handy: umgangssprachlich, oft klein geschrieben, verschiedene Altersgruppen, ab und zu österreichisch oder norddeutsch. Keine Wiederholungen derselben Redewendung zwischen Familien.

## Teil 1: Familien (familien.jsonl)
Eine Familie ist eine ungewöhnliche Art, etwas über sich zu sagen, die ein einfaches Programm nicht versteht (Redewendung, Umschreibung, Bruchstück). Die Stelle mit dem Wort ist austauschbar.
Eine Zeile JSON je Familie:
{"satz": "ohne kaffee geht bei mir gar nix", "erklaerung": "ich meine, ich mag kaffee", "fakt": ["mag", "kaffee"],
 "test": [["ohne musik geht bei mir gar nix", ["mag","musik"]], ["ohne schokolade geht bei mir echt gar nix", ["mag","schokolade"]], ["ohne tee geht bei mir gar nix", ["mag","tee"]]],
 "aehnlich": [["ohne brille geht bei mir gar nix", null], ["ohne dich geht hier gar nix", null]]}
- fakt: [Beziehung, Wort]. Beziehungen: mag, mag_nicht, macht (Hobby, Sport, Tätigkeit), hat (Tier, Ding, Familie), ist (Beruf, Eigenschaft), will (Wunsch, Ziel), wohnt (Ort). Wort klein, Grundform, genau ein Wort, das auch im Satz steht. Alle Beziehungen sollen vorkommen, nicht nur mag.
- erklaerung: wie die Person es danach einfacher sagt, mal mit "ich meine", "das heißt", "also", mal mit "nein, ...", mal nur der einfache Satz. Das Wort muss vorkommen.
- test: drei Sätze derselben Form mit ANDEREN Wörtern derselben Art, dabei mindestens einer leicht abgewandelt (Füllwort dazu oder weg).
- aehnlich: zwei Sätze, die ähnlich anfangen oder klingen, aber den Fakt NICHT hergeben. Fakt null, oder der richtige andere Fakt.

## Teil 2: Berichtigungen (sagen.jsonl)
In der Vorlage steht je Zeile, was Kortex über einen Fakt gesagt hat. Schreib, wie ein Mensch ihn berichtigt, damit es natürlicher klingt:
{"nr": 1, "korrektur": "so sagt man das nicht, sag lieber: du spielst gitarre"}
- Nur "korrektur" schreiben, nr übernehmen. Einleitungen abwechseln ("man sagt ...", "sag besser ...", "richtig heißt es ...", "so sagt man das: ...").
- Der bessere Satz redet die Person mit "du" an und enthält das Wort.
- Etwa jede sechste Berichtigung ist heikel: Sie enthält zusätzlich etwas, das nur für diesen Fall stimmt ("sag lieber: du spielst seit drei jahren gitarre").
