# Versuch eigene Begriffe (27.12.2026): Hürde verfehlt

Saaten 40000 bis 40059 (verbraucht), Werte in `ergebnisse/2026-12-27.txt`. Unterschied = Und-Begriffe minus Standard, 95-%-Spanne.

| Welt | Meilensteine | Tode je 1000 | Drache |
|---|---|---|---|
| unscharf | +0,13 [-0,28, +0,60] | +0,12 [-0,13, +0,37] | 30 -> 33 von 60, +5 Punkte [-8, +20] |
| scharf | +0,17 [-0,03, +0,38] | +0,01 [-0,05, +0,06] | 37 -> 44 von 60, +12 Punkte [+3, +22] |

- Die Hürde verlangte einen belegten Nutzen in der unscharfen Welt. Den gibt es nicht.
- Mehr Drachen in der scharfen Welt sind auffällig, waren aber nicht als Hürde festgelegt und sind eines von sechs Maßen. Ohne eigene Bestätigung mit frischen Saaten zählt das nicht.
- Begriffe galten am Ende in 40 (unscharf) und 24 (scharf) von 60 Leben. Oft sinnvoll ("Gegner da, keine Kuh, Nacht"), manchmal Zufall ("keine Seerose dabei").
- Vermutung, nicht geprüft: In der unscharfen Welt decken die Netze dieselbe Aufgabe schon ab, denn Begriffe zählen nur, wo kein Netz mitredet.
- Oder-Begriffe ("eine von diesen Spitzhacken reicht") entstanden beim Einstellen praktisch nie, selbst wenn Spitzhacken kaputtgehen: Kortex macht sich die alte einfach neu. Die zwei gefundenen waren falsch. Nicht gemessen.
- Nicht geprüft: Zusammenspiel mit Grundwissen, Minecraft.

## Format der Begriffe
- Oder: Fakt `begriff:<nummer>` = 1 in der Lage, Teile in `gehirn.oder.teile` {name: (fakt, ...)}, eines davon reicht.
- Und: steht nicht als Fakt in der Lage. `gehirn.und.lagen` = [(kette, schäden)], kette = ((merkmal, grenze, darüber?), ...). darüber? = False heißt "nicht". `gehirn.und.lesbar()` gibt Text.

## Nachprüfung scharfe Welt (27.12.2026): nicht bestätigt
Saaten 40100 bis 40219 (verbraucht), Werte in `ergebnisse/2026-12-27-bestaetigung.txt`.
Drache 60 -> 66 von 120, +5 Punkte [-2, +12]. Meilensteine +0,17 [+0,00, +0,36], Tode je 1000 +0,06 [-0,01, +0,15].
Der Vorsprung aus der ersten Messung war also wohl zum großen Teil Glück. Ein kleiner Nutzen ist nicht ausgeschlossen, aber nicht belegt.
