# Vorschlag für v0.3: Umgang

Ergänzt `../SCHNITTSTELLE.md`, gleiche Leitung (JSON je Zeile). Ein Körper mit `optionen` im `hallo` bekommt den Umgang, einer mit `faehigkeiten` den Gehirnkern.

Körper -> Kortex
- `hallo`: {typ, version, welt, optionen:[name], vermutung?:{lage:{option:wert}}, themen?:[name]}
- `anlass`: {typ, id, wer, kreis?:[alle Anwesenden], lage?, text?, erlaubt?:[option], fragen?:bool, runde?:name, gemeint?:"ich"|"andere"|"offen"}. Nur mit `runde` darf Kortex still bleiben (`antwort` mit wahl:null). Eine `rueckmeldung` darauf bewertet das Stillsein.
- `rueckmeldung`: {typ, id, wert:-1..1, sicher?:0..1}
- `wissen`: {typ, wer, thema, wert, auf_frage?}
- `text`: {typ, wer, kreis?, text}, nur merken
- `regel`: {typ, regel}, Vorschlag zum Prüfen
- `vergiss`: {typ, wer}, löscht endgültig (nur mit Tagebuch)

Kortex -> Körper, nur nach `anlass`
- `antwort`: {typ, id, wahl, erwartet, nachfrage, wissen:{thema:wert}, erinnerungen:[{wer,text}], regeln:[text], probe, warum}
