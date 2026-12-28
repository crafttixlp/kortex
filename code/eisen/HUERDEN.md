# Hürden für den Weg von Holz bis Eisen (festgelegt am 27.12.2026, vor der Messung)

Anlass: Auf dem echten Server kam er nie über die Holzspitzhacke hinaus. Der Körper meldete keinen Stein und konnte nicht schmelzen. Im Kern lernte er wegen `geht_genau` nicht mehr, was eine Handlung braucht.
Eingestellt mit den Saaten 1000 bis 1011. Gemessen in der neuen Werkwelt (`pruefen/werkwelt.py`: Werkbank und Ofen hinstellen, graben, Werkzeug nutzt sich ab, jede sechste Handlung scheitert) mit 130000 bis 130039, je 4 Tage, und in der kargen Welt mit 130100 bis 130139, je 4 Tage. Stein, Graben und Schmelzen haben dort alle Fassungen. "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
`oeffner`: lernt aus "geht", was eine Handlung möglich macht. `braucht`: plant mit dem gemeldeten Rezeptbedarf. `werkzeugsinn`: will zuerst haben, was dem Namen nach etwas Neues öffnen könnte.

1. oeffner wird Standard, wenn er gegen "jetzt" nach Verlust des Werkzeugs belegt öfter zum Stein zurückfindet und Stufen und Tode in beiden Welten nirgends belegt schlechter sind.
2. braucht wird Standard, wenn oeffner+braucht gegen oeffner belegt mehr Stufen hat und nicht belegt mehr Tode.
3. werkzeugsinn wird Standard, wenn er gegen oeffner+braucht belegt mehr Stufen oder belegt öfter eine Eisenspitzhacke bringt und nicht belegt mehr Tode, auch in der kargen Welt.
4. Ziel: Die übernommene Fassung hat gegen "jetzt" belegt öfter Stein- und Eisenspitzhacke.

Ergebnis (`ergebnisse/2026-12-27-werk*`): alle vier bestanden, alle drei Schalter sind Standard.
1: nach Verlust 0,90 statt 0,35-mal zurück zum Stein [+0,23, +0,88], Stufen +0,95 [+0,57, +1,35], Tode -0,23 je Tag [-0,40, -0,06]. In der kargen Welt nichts belegt anders.
2: Stufen +3,0 [+2,5, +3,5] gegen oeffner allein, Tode nicht belegt anders.
3: Eisenspitzhacke in 25 statt 7 % der Leben [+3, +33 Punkte], Stufen und Tode gleich, aber etwas mehr Vergebliches (+1,4 Punkte [+0,4, +2,5]).
4: Steinspitzhacke in 93 statt 5 % der Leben, Eisenspitzhacke in 25 statt 0 % [+12, +40 Punkte].
Nachtrag: `werkzeugsinn` wirkt nur, wenn der Körper "geht" meldet (sonst nicht gemessen); an zwei gemessenen Saaten gegengeprüft, gleiches Ergebnis.
Grenzen: nur Übungswelt, Netze und Vorsicht wie auf dem Server, Begriffe und Gedankenstrom aus. Alle Fassungen hatten dort Stein, Graben und Schmelzen. Rechenzeit je Entscheidung 9,2 statt 6,3 ms. Nicht gemessen: mit Grundwissen (das Beobachtete steht nicht darin) und zusammen mit den Personen. Saaten 130000-130039 und 130100-130139 sind verbraucht.
