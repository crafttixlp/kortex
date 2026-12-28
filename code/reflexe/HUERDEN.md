# Hürden für geübte Reflexe (festgelegt am 27.12.2026, vor der Messung)

Eingestellt nur mit Saaten 170000 bis 170099. Gemessen mit acht neuen Lernenden (Saaten 171000 bis 171007), jeder übt je Fertigkeit 200.000 Stürze.
Geübt: Höhen 4-12, 16-24, 32-50, 70-120; Ping 0-20, 40-70, 110-160 ms; fest, halbe Stufe, Laub, Wasser, Nether, Schnee; Hand zittert in 30 % der Bewegungen.
Gemessen an nie Geübtem: Höhen 12-16, 24-32, 50-70, dazu 120-200; Ping 20-40, 70-110, 160-200; Seelensand und Truhe; Hand zittert in 10 %. Je Vergleich dieselben 4000 Stürze.
"Möglich" ist eine Steuerung, die alle Regeln kennt. "belegt" = 95-%-Bereich über die acht Lernenden (Bootstrap) schließt 0 aus.

1. **Wasser**: unverletzt in mindestens 90 % der möglichen Fälle, belegt öfter als feste Zeitregel (beste beim Üben), Zufall und Dauerklicken.
2. **Boot** (Höhen 12-16 und 24-32, Ping 0-40, weil es sonst nicht möglich ist): mindestens 85 % der möglichen Fälle, belegt öfter als dieselben drei.
3. **Behalten**: Danach übt er Boot, dann Wasser nur noch unter neuen Bedingungen (Ping 200-260, Höhen 4-12, 60.000 Stürze). Wasser an Altem (geübte Bedingungen) verliert höchstens 2 Punkte. Mit und ohne Auffrischen (3 von 10 Stürzen aus Altem) gemessen; übernommen wird, was besteht.
4. **Weitergeben**: Aus der Datei geladen trifft ein neuer Kortex ohne einen Sturz dieselben Entscheidungen, auch in Node (Ziel: gleich in mindestens 99,9 % von 5000 Lagen).
5. **Wählen**: Hat er Eimer und Boot, nimmt er, was sein Gefühl höher schätzt. Belegt öfter unverletzt als immer Wasser und immer Boot (Ping 0-40, geübte und fremde Untergründe, Höhen 4-70).
Nur zum Einordnen: die fertig programmierte Abstandsregel (bester Abstand beim Üben).

## Ergebnis (`ergebnisse/2026-12-27-reflexe.*`)
1. **Bestanden.** An nie Geübtem 94,7 % unverletzt, möglich 96,5 (Anteil 98 %, schlechtester Lernender 95 %). Zeitregel 0, Zufall 31, Dauerklicken 50. Höher als je geübt (120-200): 83,3 %, gleichauf mit Dauerklicken (83,4).
2. **Zum Teil verfehlt.** 35,6 von möglichen 38,4 % (Anteil 93 %), klar besser als Zeitregel (0) und Zufall (6), aber schlechter als stures Dauerklicken (38,0; -2,4 [-2,5, -2,4]). Beim Boot schadet Dauerklicken nicht, ein Timing gibt es kaum zu lernen.
3. **Bestanden mit Auffrischen**: -0,2 Punkte [-0,4, +0,1], schlechtester -0,7. Ohne Auffrischen -0,7 an Geübtem, an Fremdem bis -6,9. Boot üben ändert Wasser nicht, weil jede Fertigkeit ihr eigenes Netz hat (so gebaut, kein Messergebnis).
4. **Bestanden**: 5000 von 5000 Entscheidungen je Fertigkeit gleich in Python und Node.
5. **Bestanden**: 71,4 % unverletzt, immer Wasser 62,1, immer Boot 27,5, im Nachhinein Bestes 71,8.
Zum Einordnen: programmierte Abstandsregel 91,3 % beim Wasser (Geübtes +3,4 [+2,1, +4,3]), beim Boot gleichauf.
Lernkurve Wasser (Fremdes): 57 % nach 1.000, 68 % nach 10.000, 90 % nach 30.000 Stürzen. Boot: fertig nach 10.000.

Gegenprobe (`gegenprobe.js`, das Körper-Modul mit Mineflayers Fallphysik und eigenem Server-Nachbau, je 1000 Stürze): Wasser 98 bis 99 %, Boot bis 12 Blöcke 97 %, ohne Reflexe 0 %. Kein echter Server.
"Möglich" ist eine gute Vergleichssteuerung, kein bewiesenes Höchstmaß (bei 120-200 lag das Geübte 0,8 darüber).
Saaten 170000-170099, 171000-171007, 172000-172001, 173000 und 175000 verbraucht.
