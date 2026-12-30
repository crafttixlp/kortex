# Was ein Ding in der Hand bewirkt (Versuch vom 28.12.2026)

**Seit 30.12.2026 im Kern** (Schalter `hand`, Standard aus): `../../gemeinsam/kortex/haende.py`, Hürde und Messung in der Serverwelt (verfehlt: findet mehr, kommt aber weniger weit) am Ende von `../../gemeinsam/HUERDEN.md`. `kern.patch` ist nur noch der alte Stand und passt nicht mehr. Darunter die Notiz von damals.

`kern.patch` gegen `gemeinsam/` vom 28.12. ca. 21:15 UTC (`patch -p1` im Ordner), noch NICHT eingebaut. Schalter `hand`, Standard aus; ausgeschaltet entscheidet der Kern genau wie vorher (2000 Entscheidungen verglichen).

- Neu: `kortex/haende.py`, `pruefen/handwelt.py`, `hand_messen.py`, `test_haende.py`. Baut auf keinem der Schalter auf, die am 29.12. entfallen.
- Weltmodell merkt sich zusätzlich "griff:ziel|ding". Im Plan kommt "in_hand:<ding>" zuletzt. Gilt nur, wo der Körper am Argument "haelt": true und in "ich" "hand" meldet.
- Gelernt: welches Ding an welchem Ziel was bewirkt. Vorgegeben: dass es bei diesen Griffen auf die Hand ankommen kann, und wie ausdauernd er probiert (HOFFNUNG, ANFANG).

| Hürde | Ergebnis (40 frische Welten) | |
|---|---|---|
| Finden, mindestens +1,0 | 2,15 statt 0,17 von 5, +1,98 [+1,68, +2,27] | bestanden |
| Planen, mindestens 50 % | 1. Lauf 47,5 % statt 0 % | verfehlt |
| Planen, Wiederholung nach Fehler in der Prüfung (siehe HUERDEN.md) | 95 % statt 0 %, +0,95 [+0,88, +1,00] | bestanden |
| Kein Schaden, wo nichts wirkt | Stufen +0,17 [-0,30, +0,68], Tode -0,11 [-0,24, +0,02] | bestanden |

Grenzen: Nur Übungswelt. Dort wirken etwa 7 Paare, jede fünfte Handlung ist ein Griff. Auf dem Server hat er meist nur 0 bis 4 Dinge und findet darum wohl langsamer. Nicht geprüft zusammen mit gedankenstrom, begriffe, muster, tipps, uebertragen, regeln.

Nächste Schritte: 1. Einbau mit dem Kern-Thread (nach dem Aufräumen, Patch dann neu erzeugen). 2. Messen mit den Schaltern des Servers. 3. Der Körper meldet "haelt": true bei benutzen und nutzen_auf (zugesagt). 4. Erst danach Testserver.
Saaten verbraucht: 136000-136039, 137000-137039. Eingestellt mit 1000-1015.
