# Aufmerksamkeit (Versuch, 27.12.2026)

Kopie des gemeinsamen Kerns mit einem neuen Teil `kortex/aufmerksamkeit.py`. Der bisherige Kern in `../gemeinsam` ist unverändert.
Bühne mit drei Plätzen: Was plötzlich auftaucht, bewirbt sich gegen die laufende Sache. Schmerz ist der einzige Reflex.
Nur was auf der Bühne steht, bestimmt die Reaktion und wird für den Ausgang verantwortlich gemacht; das Weltmodell gibt dann der laufenden Handlung nicht die Schuld.
Die Aufmerksamkeit lernt nicht aus dem Tod (Entscheidung des Nutzers). Das übrige Gehirn lernt weiter wie bisher daraus.

## Ergebnis (Hürden in HUERDEN.md)
- Ganze Leben (60 Welten): 1,16 Tode je 1000 Handlungen gegen 1,57 bisher (-0,41 [-0,66, -0,16]) und 1,54 nur mit Reflex (-0,38 [-0,71, -0,06]). Meilensteine ohne belegten Unterschied (9,87 gegen 9,98).
- Nur Vorfälle (500 Welten): besser als zufällige Plätze (klar), als unbegrenzte Plätze (klein) und als ein einziger Platz.
- Er wird ruhiger: Abbrüche von 76 % auf 59 % der Vorfälle.
- Verfehlt: Die sich entwickelnde Ablenkbarkeit ist etwas schlechter als eine feste. Das Lernen je Signal macht ihn auch so ruhiger.

## Grenzen
- Die Plotzwelt habe ich selbst erfunden: Häufigkeit, Gefahren und Vorwarnung sind Annahmen. Kein Minecraft, kein Chat.
- Im Standard bewerben sich nur die laufende Sache, Signale und Schmerz (siehe zweiter Versuch).
- Er ist noch schreckhaft: In 36 % der Vorfälle weicht er umsonst aus.
- Noch nicht im Tagebuch: Nach einem Neustart wäre das Gelernte der Aufmerksamkeit weg. Der Minecraft-Körper kann "ausweichen" und "zuwenden" noch nicht.

## Prüfen
    python pruefen/test_aufmerksamkeit.py
    python pruefen/schnell.py 1000 48 800 buehne,fest,zufall vergleich
    python pruefen/messen_a.py 1000 24 3000 buehne,aus,reflex
Saaten 60000-60059 und 61000-61499 sind verbraucht.

## Zweiter Versuch: Ziele, Bedürfnisse und Erinnerungen auf der Bühne (verfehlt)
`VolleBuehne` in `kortex/aufmerksamkeit.py`, bleibt aus. Welt "@" = Gefahr hängt von der Lage ab.
- Kein Nutzen: 1,46 Tode je 1000 gegen 1,23 ohne (60 Welten, Unterschied nicht belegt). Der kleine Vorteil je Vorfall kommt nur daher, dass Furcht bei wenig Leben nicht wächst (`ruhig`), nicht vom Wettbewerb.
- Erinnerungen an einzelne Erlebnisse machen ängstlicher und je Vorfall belegt etwas schlechter, auch wo die Lage zählt. Vermutung: Bei Gefahr weicht er aus und erfährt so nie, dass nichts gekommen wäre.
- Nur geprüft, ob die Bühne beim Reagieren auf Plötzliches hilft, nicht beim Planen zwischen den Handlungen. Dort wählt weiter der Kern das Ziel.
Saaten 62000-62499 und 63000-63059 sind verbraucht.

**Seit 29.12.2026 liegt der Code gepackt in `kortex/archiv/versuche-code.tar.xz`** (Anleitung: `kortex/archiv/LIESMICH.md`). Hier stehen nur noch Texte und Ergebnisse.
