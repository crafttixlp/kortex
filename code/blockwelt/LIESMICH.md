# Blockwelt und Neugier (26.12.2026)

Nur Python-Standardbibliothek.

- `neugier.py`: das Modul fuer das Gehirn. `Neugier()` nimmt die beste Fassung (`neu_lernbar_probe`), Schnittstelle steht oben in der Datei.
- `welt.py`: Kammern mit Tueren, 49x49 Felder, Sicht 6. Lernbare, triviale, rauschende, flimmernde Bloecke.
- `versuch.py abstimmen|pruefen`: Abstimmen auf Welten 10000-10015 (Mischung "gemischt"), Pruefen auf Welten 0-99 (rund 45 Min. auf 4 Kernen).
- `koerper_server.py [port] [seed]`: Blockwelt als Koerper nach `../SCHNITTSTELLE.md` v0.2 (Faehigkeiten erkunden, gehe_zu, benutzen; Port 4711); `koerper_server.py test` prueft das ueber TCP.
- `abgestimmt.json`, `abstimmen.txt`, `pruefen.txt`: Werte und Ergebnisse.

## Neugier
Wert einer Blockart = Anteil neuer Lagen x Lernbarkeit^2 x Vertrauen. Ziel = Wert / (1 + Weg/4).
Lernbarkeit = Trefferquote beim Wiedersehen ueber Zufallsniveau. Vertrauen sinkt, wenn man fast nie etwas wiedersieht.

## Grenzen
- "Wissen" ist eine Tabelle (Blockart, Zustand) -> Gegenstand; nichts wird verallgemeinert.
- Keine Bedürfnisse, Gefahren, Werkzeuge; Bloecke bleiben stehen. Kein Beleg fuer Minecraft.
- Neugier je Blockart: in Minecraft muss "Art" sinnvoll gewaehlt werden.
- `vertrauen` = 1 lag am Rand des Abstimmgitters.

**Seit 29.12.2026 liegt der Code gepackt in `kortex/archiv/versuche-code.tar.xz`** (Anleitung: `kortex/archiv/LIESMICH.md`). Hier stehen nur noch Texte und Ergebnisse.
