# Seite „Bei Kortex zu Hause“
Der Mensch nimmt den Platz der simulierten Eltern ein und ist immer Mama. Kern und Welt aus `../namen/`. `worte`, `sagen`, `mitfuehlen` und `gespraech` sind nur hier an. Gespräche: aus `../gespraech/` (SCHNITTSTELLE.md).
- `stube.py`: Brücke, wer wann dran ist. Er nimmt hier immer die wahrscheinlichste Deutung (bei den Eltern probiert er). „und dann“ zerlegt die Seite, nicht Kortex.
- Training: `gefuehle_dazu.py 1002 12000 kortex.pkl`. Einstell-Saat 1002, aus vier ausgesucht, kein Durchschnitt. (`gefuehle_dazu.py`, `wege_dazu.py` und `trainiere.py` gehören zu früheren Fassungen und laufen nur mit dem Stand am Tag `vor-aufraeumen`.)
- „Ich bin traurig“: Was dir hilft, entscheidest du mit den Knöpfen. Bei den anderen entscheidet es `familie.py`.
- `bauen.py <npm pyodide 0.29.4> kortex.pkl <ziel>`: baut den Ordner. `pruefen.mjs`, `umzug.mjs`: Durchläufe in Chrome (Pfade anpassen).
- Gelerntes liegt nur in der IndexedDB des Browsers, Schlüssel `zuhause-6`. Neue Fassung: Schlüssel erhöhen, `altN.b64` aus dem veröffentlichten Stand machen (Worte und Sprechen), dann rechnet `uebernimm()` Beigebrachtes zum neuen Stand dazu. Die inneren Namen der Dinge werden dabei übersetzt, das Zimmer ist danach neu. `altN.b64` macht `alt_machen.py`. Umzug von 1 bis 5 auf 6 im Browser geprüft, auch Beigebrachtes aus Gesprächen (`gespraeche()` in stube.py).
- Plätze: x -1 links bis 1 rechts, z -1 hinten bis 1 vorne, aus Sicht des Bildschirms.
- Fassung 5 (28.12.): Fragen erkennt die Seite am Fragezeichen oder Fragewort (`FRAGEWORT`), "kannst du ..." ist eine Bitte (`BITTE`). `kortex.pkl` = `gespraech/seite/kortex-mit-reden.pkl`, Fassung 4 liegt in `kortex-fassung4.pkl`.
- Änderung in `heim/kortex/gespraech.py` gegenüber `gespraech/`: `GANZ` in `deute()`. Einen Satz, den er als Ganzes kennt, deutet er auch mitten im Gespräch gleich. Vorher zog der Faden "wie geht es dir" zu "sehen" (0 von 60 auf der Seite). Einzelne Fragen und Nachfragen blieben gleich (Saaten 150546-150548).
- `fragen_zaehlen.py`: Fragen über die Brücke, je bis 60, mitten im Gespräch: wo 56, Farbe 55, Name 58, Größe 55, stimmt das 60, warum 60, Gefühl 31, "was hast du gemacht" 28 von 46. Ein Kortex, keine Hürde. Gefühlsfragen extra zu üben (Saat 150545) machte andere Fragen schlechter, verworfen.
- Fassung 6 (28.12.): Höhe und Richtungen (`heim/welt/hoehe.py`, Zahlen in `heim/HOEHE-HUERDEN.md`). Training: `heim/pruefen/hoehe_dazu.py kortex-fassung5.pkl 1002 3200 <ziel> alles`. "nachoben" zerlegt die Seite in zwei Worte, nicht Kortex.

## Fassung 10 (30.12.2026): Namen
Auf Les Ja, obwohl eine Hürde verfehlt ist (Bitten ohne Ruf gelten ihm nur zu 93,4 statt 95 %); Nachfragen "und der andere?" schwächer (90 auf 76 %). Zahlen: namen/NAMEN-HUERDEN.md.
Welt und Kern aus wortwelt/namen/ (HEIM=heim5 beim Bauen). kortex10.pkl = namen/ergebnis/N150664.pkl. Je Szene zwei Leute oder Tiere mit eigenem Namen. "Ich heiße X" und "du heißt X" lehrt er wie Zeigen. Glaubt er, ein anderer sei gemeint, fragt die Seite nach ("Ja, dich, Kortex!"), daraus lernt er.
Nach der Messung geändert, nicht neu gemessen: Beim Namennennen nimmt er keinen Rahmen, der eine Tat nennt (gespraech.py _fuelle, verhört: "du gibst Mama"). Betrifft nur den Wortlaut.
Umzug aus Fassung 8 und 9 im Browser geprüft (u10.mjs). Beim nächsten Umzug: uebernimm() und alt_machen.py übertragen Gelerntes über Namen (worte.namen, gespraech "wessen") noch nicht, nur hiess. kern.json ist fast 32 MB groß, die Grenze je Datei sind 32 MiB: vor Fassung 11 aufteilen oder verkleinern.

Nachtrag 30.12.: Le schrieb "Nein ich heiße crafttixLP", und er kannte "nein" nicht. Jetzt trennt stube.py ein führendes "Nein" ab (wirkt wie der Knopf) und versteht "mein Name ist", "hallo ich heiße" und Spielernamen (Schreibweise in z.geschrieben). Regeln der Seite, nicht gelernt.

## Fassung 9 (28.12.2026): laut zählen, nachfragen
Wunsch von Le: "zähl so weit wie du kannst". Welt und Kern aus wortwelt/namen/ (HEIM=heim5 beim Bauen, Namen darin AUS). kortex9.pkl = Fassung 8 + 2400 + 1000 Handlungen ("reden", weil er "Haus" fast mit der Kiste verwechselte).
Gemessen an 4 Verläufen, kein Hürdenlauf: laut zählen 88-98 %, in ungeübten Satzformen 76-100 (die Formen kannte ich beim Einstellen); auf der Seite der Verlauf mit 92 und 100. "Zähl rückwärts" versteht er nicht, er zählt vorwärts. Tassen und Eimer zählt er manchmal zusammen.
Nachfragen (stube.py, RATEN und BLIND) ist eine Regel der Seite, nicht gelernt. Gelernt ist danach das neue Wort: Lob nach der umformulierten Bitte lehrt auch den ersten Satz.
Umzug aus Fassung 8 im Browser geprüft (auch vorgezähltes "elf" bleibt).

## Fassung 8 (28.12.2026): Mehrzahl und Zahlen bis 10
Knopf "Zählen", Ziffern und "2 + 3", Vorzählen lehrt weitere Zahlen. Welt und Kern aus wortwelt/zahlen/ (HEIM=heim3 beim Bauen). kortex8.pkl = Saat 1004, 4800 Handlungen mit "alles" von Fassung 7 aus (1005 rechnete besser, antwortete aber auf "Was hast du gemacht?" nur zu 20 % richtig). Umzug aus Fassung 3 und 7 im Browser geprüft, alt7.b64 neu.

## Fassung 7 (28.12.2026): Garten
Knopf "Nach draußen", 21 neue Dinge und Tiere, sechs neue Tätigkeiten (werfen, pflanzen, hacken, schieben, austrinken, abbauen), "komm zu mir", Tippfehler. Welt: heim/welt/draussen.py, Zahlen: heim/GARTEN-HUERDEN.md.
kortex.pkl = Saat 1002, 6400 Handlungen mit "alles" von Fassung 6 aus. alt6.b64 enthält zusätzlich "sinne" (Lernen aus Irrtum), uebernimm() zählt auch das dazu. Umzug aus Fassung 1 bis 6 im Browser geprüft.
Schwach: fragt man nach etwas, das nicht da ist, nimmt er etwas Ähnliches. Die Seite sagt dazu "Gerade nicht da".
