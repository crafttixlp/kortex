# Gedankenstrom: Kortex denkt immer weiter

Kopie des gemeinsamen Kerns vom 27.12.2026 (mit Aufmerksamkeit, Selbstbild, Wagemut), dazu `kortex/strom.py` und Änderungen in `kortex/gehirn.py`
(Schalter `gedankenstrom`, `denke()`, Einbau in `_verarbeite` und `_neugierig`). Seit 27.12.2026 abschaltbar in `../gemeinsam` eingebaut; hier wird das Grübeln weiter verbessert. Die dritte Messung belegt einen kleinen Nutzen des Grübelns selbst (früher am Ziel), Lernen aus Gedankenerfolg nicht (siehe HUERDEN.md).

## Wie er denkt
- Neben jeder Handlung laufen drei Gedanken; `gehirn.denke()` denkt ohne Handlung weiter (zählt im Tagebuch, gleiches Denken nach Neustart).
- Gedanken sind Fakten, keine Sätze. Jeder folgt aus dem vorigen: wieso -> erinnerung an Ähnliches, das klappte -> vermutung, was fehlt.
- Neue Dinge lösen einen Einfall aus (was könnte ich damit machen?), Tod und Schmerz einen Schreck. Neues unterbricht, danach geht der alte Faden weiter. Oft Gedachtes ermüdet.
- Eine Vermutung gibt der Handlung Reiz und wird erst beim Ausprobieren bestätigt oder verworfen. Bei großer Not reden Gedanken nicht mit.
- Kennt keine Minecraft-Namen, nutzt aber Ähnlichkeit von Namen (iron in iron_ingot und iron_pickaxe).
- `GENUG = 9` ist auf die Übungswelt eingestellt und dürfte dort helfen, weil Rezepte bis zu 9 Stück brauchen.

## Prüfen
    python pruefen/test_strom.py
    python pruefen/messen_strom.py <saat> <anzahl> <schritte> aus~,an~,zufall~,stur~ datei.jsonl
    python pruefen/auswerten_strom.py ergebnisse/*.jsonl
Mitlesen: `../uebersetzer/pruefen/leben.py ../gedankenstrom <saat> <schritte>` oder die Handyseite (siehe `../uebersetzer/LIESMICH.md`).
