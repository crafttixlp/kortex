# Kortex: gemischtes Denken und Sprechen ohne Sprachmodell (Versuch, 27.12.2026)

**Stand: in `../gemeinsam` eingebaut (27.12.2026). Dieser Ordner bleibt als Versuch mit Daten, Seite und Hürden.**

Kopie von `../gemeinsam` (vor dem Einbau der Aufmerksamkeit) mit zwei neuen Teilen. Deutsch gibt es nur am Eingang und am Ausgang, dazwischen stehen Fakten wie `Le · mag · gitarre`.

## Sprechen (`sprechen/`)
| Datei | Aufgabe |
|---|---|
| verstehen.py | Nachricht -> Art, Fakten, Thema (Regeln + Muster + kleines Netz) |
| woerter.py, woerter.json, haeufig.txt | Grundformen, Kategorien, Zahlenmuster für Unbekanntes und Tippfehler |
| netz.py, netz.json, ueben.py | kleines Netz: schätzt Art und Thema; Üben braucht numpy, Rechnen nicht |
| plaudern.py | Gespräch: fragt nach fremden Wörtern, merkt sich Fakten, nutzt den Kern für Stil und Nachfragen |
| antworten.py | Satzbausteine; Kortex behauptet nichts Erlebtes oder Gemochtes |

    python -m sprechen --name Alex --tagebuch chat.db --gedanken
    python pruefen/test_sprechen.py
    python pruefen/verstehen_messen.py daten/messen2.jsonl sprechen/netz.json
    python -m sprechen.ueben sprechen/netz.json daten/lernen.jsonl daten/einstellen.jsonl daten/messen_neu.jsonl

Seite: `python seite/bauen.py <npm-Paket pyodide 0.29.4> <ziel>`, prüfen mit `node pruefen/seite_pruefen.mjs <ziel> "Satz"`.

## Denken in der Übungswelt (`kortex/`)
Schalter `stufen` (planung.gesamt, gehirn._bleib_dran), `muster` (muster.py), `begriffe="und"` (aus ../begriffe), `netze`.

    python pruefen/denken_messen.py 1000 8 5000 "standard,stufen~" werte.jsonl
    python pruefen/denken_auswerten.py werte.jsonl stufen~:standard~

## Grenzen
- Alle Übungs- und Testsätze hat Claude geschrieben. Nach der Messung kamen kleine Korrekturen dazu (Monatsnamen, "nicht" ist keine Nichte); auf denselben 577 Sätzen blieb das Ergebnis bei 0,728.
- Verschachtelte Sätze, Ironie und Bezüge auf frühere Sätze ("die", "das") versteht er nicht. Fakten über andere Leute merkt er sich nicht.
- Er lernt neue Wörter, aber noch keine neuen Satzformen.
- Ergebnisse stehen in HUERDEN-CHAT.md und HUERDEN-DENKEN.md.
