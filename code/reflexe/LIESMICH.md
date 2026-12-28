# Reflexe: Kortex übt schnelle Abläufe selbst

Er fällt in einer nachgerechneten Fallwelt, bis Eimer- und Boot-Landung sitzen. Kein Timing ist einprogrammiert: Er bekommt nur Sinne (Abstand, Tempo, Verzögerung, was in der Hand ist, wann er zuletzt klickte) und am Ende das Ergebnis. Echte Tode kostet das nicht.

| Datei | Aufgabe |
|---|---|
| fallwelt.py | Fallwelt, Regeln und Quellen in REGELN.md |
| lernen.py | Lernverfahren, gleich für jede Fertigkeit; speichern und laden |
| ueben.py | `python ueben.py reflexe.json eimer`: übt (numpy nötig, 100.000 Stürze in rund 20 s), übernimmt nur Besseres |
| wissen/reflexe.json | Geübtes. Kopiert = sofort gekonnt |
| src/reflexe.js | schnelle Ebene für den Körper, 20-mal je Sekunde |
| pruefen/ | messen.py, auswerten.py, gleich.py, gegenprobe.js |

## Einbau in den Körper (noch nicht geschehen)
    const { reflexe, lade } = require('./reflexe')
    const r = reflexe(bot, lade(datei), (art, daten) => ...)
- `beginn`: laufende Handlung abbrechen. Solange `r.aktiv`, dürfen Atem-Reflex, Wegsuche und Fliehen nicht steuern.
- `ende`: {art, fall, heil, gefuehl, klicks}, für Protokoll und Gehirn.
- `r.aus = true` schaltet ab; bei einem Fehler schaltet es sich selbst ab.
- Eimer oder Boot muss in der Schnellleiste liegen. Er nimmt, wobei er das bessere Gefühl hat.
- Nach dem Boot sitzt er darin: aussteigen muss der Körper danach selbst.

Ergebnisse und Grenzen: HUERDEN.md. Auf keinem echten Server gelaufen.
