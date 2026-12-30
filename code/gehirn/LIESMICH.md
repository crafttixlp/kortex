# Kortex: Gehirnkern

Braucht nur Python 3.12 oder neuer, keine Grafikkarte. Mit `pip install numpy` legt er sich eigene kleine Netze an, ohne numpy läuft er ohne sie.

## Ausprobieren
    python pruefen/uebungswelt.py 7                      # Fenster 1: Übungswelt auf Port 4711
    python -m kortex.steuerung --tagebuch leben.db --fernziel besiegt:ender_dragon    # Fenster 2

Mit Minecraft: statt der Übungswelt `node start.js` in `../minecraft` starten. Strg+C hält an, der gleiche Befehl lebt weiter.
Das Tagebuch gehört auf die eigene Festplatte, nicht auf ein Netzlaufwerk.

## Teile (`kortex/`)
| Datei | Aufgabe | Schalter |
|---|---|---|
| lage.py | Wahrnehmung in Fakten übersetzen | |
| gedaechtnis.py | Tagebuch (alles, nie gelöscht) und Ortsgedächtnis | gedaechtnis |
| beduerfnisse.py | Leben und Hunger, Dringlichkeit | beduerfnisse |
| weltmodell.py | lernt, was Handlungen brauchen und bewirken | weltmodell |
| neugier.py | Neues x Lernbarkeit² | neugier |
| planung.py | rechnet vom Ziel rückwärts | planung |
| ziele.py | Bedürfnis, Fernziel oder Neugier? | |
| gehirn.py | verbindet alles, bremst Gefährliches | bremse |
| netze.py, merkmale.py | kleine Netze dort, wo Regeln versagen | netze |
| lernen.py | gemeinsamer Lernschritt für eigenes Leben und Grundwissen | |
| grundwissen.py | Erfahrungen mehrerer Kortexe als Startwissen | Option `--grundwissen` |
| steuerung.py | Verbindung zum Körper (`../SCHNITTSTELLE.md`) | |

## Mehrere Kortexe: gemeinsames Startwissen
    python -m kortex.grundwissen neu.wissen leben1.db leben2.db ...       # Tagebücher zusammenlegen, vorher die Kortexe anhalten
    python -m kortex.steuerung --tagebuch neues-leben.db --grundwissen neu.wissen --fernziel besiegt:ender_dragon

- Gilt nur für ein neues Tagebuch und wird darin gespeichert. Ein Neustart braucht die Datei nicht mehr.
- Enthält Regeln und Gefahren, keine Orte. Es passt nur zu der Welt, aus der es stammt (`welt` im `hallo`): Wissen aus der Übungswelt lehnt Minecraft ab.
- Immer aus allen Tagebüchern neu zusammenlegen. 20000 Erfahrungen brauchen beim Start einige zehn Sekunden.

## Prüfen
    python pruefen/test_grundwissen.py
    python pruefen/geteilt.py 100 20 5 "korrigiert~,,wissen~" werte.jsonl && python pruefen/auswerten.py werte.jsonl "wissen~=korrigiert~"
    python pruefen/test_kern.py
    python pruefen/messen.py 5000 20 5000                # etwa 20 Minuten auf 4 Kernen

**Seit 29.12.2026 liegt der Code gepackt in `kortex/archiv/versuche-code.tar.xz`** (Anleitung: `kortex/archiv/LIESMICH.md`). Hier stehen nur noch Texte und Ergebnisse.
