# Übersetzer: Kortex' Fakten -> einfache deutsche Sätze, wächst mit

Kein Sprachmodell, nur Python-Standardbibliothek. Der Kern wird nur gelesen, nie verändert. Weltnamen stehen nur in `woerter/`.

    w = Woerterbuch(["woerter/minecraft.json"], "gelernt.json")     # gelernt.json: das Dazugelernte
    u = Uebersetzer(w)
    u.sage({"art": "regel", "handlung": "abbauen:stone", "braucht": {"hat:wooden_pickaxe": 1}, "bringt": {"hat:cobblestone": 2}, "sicher": 0.9})

## Gedanken
Fakten wie im Kern: `hat:x`, `nahe:x`, `in:x`, `besiegt:x`, `nacht`, `hungrig`, `leben`, `hunger`, dazu `begriff:x`.

| art | Felder |
|---|---|
| lage | fakten {fakt: zahl} |
| vorhaben | ziel, menge oder ausprobieren (Handlung), schritte [Handlung] in Reihenfolge |
| erlebnis | handlung, ok, aenderung, oft, tod |
| regel | handlung, braucht, bringt, sicher 0..1 (unter 0,5 "nur eine Vermutung", unter 0,8 "das glaube ich") |
| gefahr | handlung, risiko 0..1 |
| frage | handlung, warum (true: warum ging es nicht?) |
| wissen | wer, thema, wert |
| wieso, erinnerung (an, braucht), vermutung (braucht), ratlos, einsicht, bestaetigt, widerlegt, schreck (tod) | handlung; Gedankenstrom, siehe `../gedankenstrom/kortex/strom.py` |
| einfall | ding, wozu, spaeter, nochmal |

## Wie es wächst
- `w.fragen()`: was am häufigsten gefehlt hat, zuerst.
- `w.lerne_wort(name, text)`: versteht "der Kolben", "das ist ein Kolben"; gibt eine Rückfrage zurück, wenn der Artikel unklar ist.
- Teile lernt es selbst: birch_log = Birkenholz, also birch_door = Birkentür. Gesagtes schlägt Mitgeliefertes, Mitgeliefertes schlägt Erschlossenes.
- `lerne_handlung`, `lerne_ort`, `merke_begriff` (von Kortex gebildet, wird umschrieben) und `nenne_begriff`.
- Unbekanntes steht in „Anführungszeichen“, nie geraten.

Zum Sprechen nutzbar: `u.tun`, `u.ist`, `u.wenn`, `w.wort(x).sag(fall, n)`.

## Prüfen
    python pruefen/test_uebersetzer.py
    python pruefen/leben.py ../gemeinsam 1003 1500      # Übungsleben mitlesen
    python pruefen/wachsen.py <items.json von minecraft-data>

## Grenzen
- Lernt Wörter, keine neuen Satzformen. Eine neue Gedankenart braucht neuen Code.
- Erschlossene Wörter klingen richtig, heißen im Spiel aber manchmal anders.
- `gedanken.py` liest Vorhaben, Erlebnisse, Regeln und Gefahren und, wenn der Kern einen hat, den Gedankenstrom (`Mitleser.strom()`). Ergebnisloses Grübeln über dasselbe zeigt es nur einmal.
- Noch nicht an Chat oder echtes Minecraft angeschlossen.

## Seite zum Mitlesen und Beibringen (`seite/`)
https://claude.ai/artifact/5eohLF2YW1P65FNwhgJzYd (slug 25abd9e6-c1ce-442b-94d4-be0ca0a81746, nur für Le sichtbar)
- Kern und Übungswelt kommen aus `../gedankenstrom`, der Python-Start aus `../ausprobieren`. Bauen: `python seite/bauen.py <npm-Paket pyodide 0.29.4> <ziel>`, dann alle Dateien veröffentlichen (Fähigkeit `db` ist angemeldet).
- Gesagte Wörter liegen in der Datenbank der Seite, Sammlung `woerter`, je {name, text, t}. Übernehmen: `db_list` mit `woerter`, dann nach t geordnet `w.lerne_wort(name, text)`. Das passiert nicht von selbst.
- `w.lohnend(namen)`: welches Wort die meisten weiteren erschließt. `woerter/gegenstaende.json`: Namen aus minecraft-data 1.21.1.
