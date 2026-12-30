# Ballast: Entbehrliches hergeben, wenn der Besitz voll ist

Festgelegt am 28.12.2026, 03:15 UTC, vor der Messung. Eingestellt mit den Saaten 1000 bis 1015.

Anlass (Server, R3): Kortex8 baute Eisenerz ab und bekam nichts, weil alle 36 Plätze voll waren.

Welt: Werkwelt „voll“ mit 36 Plätzen (`eng`), 4 Tage, frische Saaten 135000 bis 135059.
Vergleich: `eng+ballast` gegen `eng+zaehlt` (Verhalten bisher). Belegt = gepaarte 95-%-Spanne ohne 0.

Bestanden, wenn alles gilt:
1. Verlorener Ertrag belegt weniger.
2. Stufen, Steinspitzhacke nicht belegt schlechter, Tode nicht belegt mehr.
3. Es gibt nie etwas her, solange mehr als zwei Plätze frei sind (Test), und ohne die Fähigkeit im Körper entscheidet es genau wie vorher (Test).

„Hilft auf dem Weg zum Eisen“ sage ich nur, wenn Stufen oder Eisenbarren belegt besser sind.

Zweiter Schalter `voll_zaehlt=False` (Gelungenes ohne Ertrag bei vollem Besitz zählt nicht gegen die Handlung), gemessen ohne ballast: `eng` gegen `eng+zaehlt`. Bleibt nur, wenn Stufen, Steinspitzhacke oder Eisenbarren belegt besser sind.

## Ergebnis (28.12.2026, 60 Leben je Fassung, nur Übungswelt)

`ballast` gegen bisher: Verlorener Ertrag 0 statt 11,8 je Tag, Stufen 6,55 statt 5,22 [+0,83, +1,87], Stein 92 statt 70 % [+12, +33], Steinspitzhacke 83 statt 53 % [+18, +42], Eisenbarren 35 statt 17 % [+5, +32], Eisenspitzhacke 10 statt 3 % [+0, +15] (nicht belegt), Tode 0,72 statt 0,91 je Tag [-0,28, -0,09]. Hürde bestanden.
`voll_zaehlt=False`: Stufen +0,18 [-0,18, +0,57], nichts belegt. Schalter wieder entfernt.
Nachtrag nach der Messung: Weiß es noch gar nicht, was eine Handlung bringt, zählt die Möglichkeit aus „braucht“. An 135000 bis 135007 geprüft: gleich viele Handlungen in jedem Leben, die Zahlen gelten also weiter.
Auf dem Server ungeprüft. Dort war nur einer von zehn Kortexen ganz voll, der Nutzen dürfte kleiner sein.
Saaten 135000 bis 135059 verbraucht.

# Prüfung auf dem Testserver (festgelegt am 28.12.2026, 15:50 UTC, vor dem Lauf)

**Kein Vergleichsversuch.** Nachgezählt in den Tagebüchern vom Server (`regeln/a1` bis `a4`): Nur 1 von 20 neuen Leben hatte in seiner Stunde jemals höchstens zwei freie Plätze, und nur 3 von 321 gelungenen Abbauten fielen auf ein volles Inventar. In 15 älteren Leben (R3, besitz2, Kortex4) waren es 5 Leben und 69 von 8.600. Ein Vergleich mit und ohne könnte dort nichts belegen. Die Übungswelt füllt das Inventar viel schneller, ihre Zahlen (83 statt 53 %) gelten für den Server also nicht.

Geprüft wird deshalb nur, ob es funktioniert und nicht schadet: 30 Minuten, BALLAST=1,2,3,4,5, kein anderer Versuch gleichzeitig. Kurz nach dem Start bekommt jeder über die Konsole des Testservers ein volles Inventar:
`give <Name> dirt 1280`, `oak_button 320`, `birch_slab 320`, `wooden_hoe 3`, `wooden_pickaxe 1`, `stone_pickaxe 1`, `crafting_table 1`, `cobblestone 8`; nach 15 Minuten noch einmal.
Aus diesen Leben kein „wissen“, und danach das Gedächtnis von vorher zurückspielen.

Bestanden, wenn alles gilt (aus Tagebuch und Protokoll):
1. Mindestens 20-mal wegwerfen, von mindestens drei Kortexen, mindestens 90 % davon ok.
2. Nie bei mehr als zwei freien Plätzen, nie die beste Spitzhacke, Axt, Schaufel oder das beste Schwert.
3. Mindestens 60 % der gelungenen Abbauten bringen Beute (R3: 74 % mit Platz, 4 % bei vollem Inventar). Bei weniger als 20 gelungenen Abbauten bleibt der Punkt offen.
4. Kein Kreislauf: Ab 5 Minuten nach jedem Füllen sind höchstens 10 % der Handlungen Wegwerfen.
5. Kein Absturz.
Dann bleibt BALLAST überall an, als Schutz. „Hilft auf dem Weg zum Eisen“ ist damit nicht belegt. Nischen für Werkbank, Ofen und Truhe werden gezählt, ohne Hürde.

## Ergebnis der Funktionsprüfung (29.12.2026, 06:11 bis 06:43 UTC, R15, Server 3): nicht bestanden, BALLAST bleibt aus
Aus den fünf Tagebüchern und dem Protokoll in `pterodactyl/server-stand/ballast/`:
1. **Verfehlt.** 2058-mal versucht, 1604 ok = 78 % (verlangt 90 %). Fast alle Fehlschläge bei Kortex5 (450-mal server_lehnt_ab), bei den anderen vier 376 von 379 ok.
2. Nie das beste Werkzeug hergegeben: erfüllt. Freie Plätze nicht am Tagebuch nachgezählt, der Körper sperrt das selbst.
3. Beute bei 190 von 243 gelungenen Abbauten = 78 %: erfüllt.
4. **Verfehlt.** Ab 5 Minuten nach dem Füllen: Kortex5 89 %, Kortex 49 %, Kortex2 und Kortex4 je 4 %, Kortex3 nicht bestimmbar.
5. Kein Absturz: erfüllt.

Ursache: Das Weggeworfene kommt zurück. Nach 975 von 1604 gelungenen Würfen hatte er bis zu fünf Handlungen später wieder mehr davon. Kortex5 stand bei 1634 von 1679 Würfen auf demselben Block. Der Kern prüft nicht, ob das Wegwerfen etwas nützt, und wirft weiter.
Vermutet, nicht geprüft: server_lehnt_ab entsteht, wenn er es schon vor dem Nachzählen wieder aufhebt.
Vorschlag, nicht gebaut: (a) Kern: Kommt Weggeworfenes zurück, ruht das Wegwerfen dort immer länger. (b) Körper: in eine freie Richtung werfen und danach ein paar Blöcke weggehen. Danach dieselbe Prüfung wiederholen.
