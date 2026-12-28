# Was der Körper schickt und zurückbekommt

`hallo()` meldet zusätzlich `"gespraech": "rede"` und die Fähigkeit `baue`. `wahrnehmung()` meldet zusätzlich `"gefuehle": {"müde", "hunger", "weh"}`, je 0 bis 1. Beides macht `Plaudern`. `gespraech.py` braucht nur `math` und `random`, also auch in Pyodide lauffähig.

Alle Ereignisse haben die Form `{"art": "gehoert", "daten": {"wer", "melodie", "worte", ...}}`; `z.sage(satz, melodie, **mehr)` baut sie.

| melodie | mehr | Beispiel | was geschieht |
|---|---|---|---|
| `frage` | `an="ich"`, `blick` wenn gezeigt wird | "wo ist der ball" | danach `g.gespraech.antworte()`: Liste von Worten oder None. In `G.eben["inhalt"]` stehen `art`, `ding`, `wert` |
| `lob` | | "genau" | die letzte Antwort war richtig |
| `tadel` | | "nein" | sie war falsch |
| `antwort` | `an="ich"`, `fuer="ich"`, `blick` | "neben dem ofen" | so hätte er antworten können, gleich nach `tadel` |
| `antwort` | `an="ich"`, `blick` | "das ist ein drachen" | Antwort auf seine eigene Frage |
| `anteil` | `an="ich"` | "oh schön" | freundliche Reaktion auf sein Erzählen |
| `abwehr` | `an="ich"` | "jetzt nicht" | er lässt diesen Menschen eher in Ruhe |
| `erzaehlen` | `blick` wenn es um ein Ding im Zimmer geht | "ich habe dich gemacht" | passt es zu etwas Erlebtem, lernt er die Worte; sonst merkt er es sich als `gehört` in `G.taten` |

`g.entscheide()` kann `("rede:...", "rede", {"worte": [...], "blick": ding oder mensch})` liefern: Blick auf ein Ding heißt, er fragt danach; Blick auf einen Menschen heißt, er erzählt ihm etwas. `z.handle("rede", a)` bekommt das ganze `a`. Auf der Seite soll nicht `Plaudern._angesprochen` antworten, sondern der Mensch.

Nach der Prüfung oder bei einem Neustart `G.offen = None` setzen, sonst beantwortet er eine alte Frage.

## Umzug des Beigebrachten
Fassung 4 der Seite kennt keine Gespräche, beim ersten Umzug ist also nichts mitzunehmen. Danach liegt Beigebrachtes in:
- Gemerktes: `taten` (mit `her`: "erlebt" oder "gehört"). Enthält innere Namen der Dinge.
- Zähler, die sich addieren lassen: `sagt`, `mich`, `gestellt`, `bezug` und `antw` (jeweils `.je`, `.alle`), `in_antwort`, `leer`, `saetze`, `auf`, `rahmen`, `nach`, `nach2`, `zahl`, `steht_fuer`, `schafft`, `fragen`, `leute`. In `saetze` und `sagt["wer"]` stehen innere Namen der Menschen.
- Nicht addierbar, weil aus Irrtum gelernt: `fragt.kraft`, `gleich.kraft`, `profil`, `daneben`. Am besten die Fragen und Rückmeldungen des Menschen mitschreiben und beim Umzug noch einmal abspielen.

## Der rote Faden
Er hält zwei Schritte. Lebt Kortex nach seiner Antwort länger allein weiter, versteht er "und der andere?" nicht mehr.
