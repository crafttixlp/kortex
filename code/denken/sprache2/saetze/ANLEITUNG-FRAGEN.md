# Anleitung: Fragen an "Kortex" schreiben und beschriften

Kortex ist ein kleines lernendes Programm, das in einer Blockwelt wie Minecraft lebt (Holz hacken, Werkzeug bauen, Tiere, Monster, essen, sterben und neu anfangen) und mit dem Leute auf Deutsch chatten.
Schreibe Fragen und Aufforderungen an ihn, wie echte Leute sie tippen: frei formuliert, 2 bis 20 Wörter, Umgangssprache, Dialekt, Tippfehler, oft ohne Fragezeichen, manchmal als Aufforderung ("erzähl mal ..."), manchmal mit Vorrede ("hey, sag mal ..."). Keine Schablonen, keine Serien nach gleichem Muster, nichts zweimal.

Eine JSON-Zeile je Nachricht (UTF-8, .jsonl): {"text": "...", "absicht": "kann", "was": null}

absicht, genau eine:
- wer: wer oder was er ist, Name, Mensch oder Programm, wie er funktioniert
- geht: wie es ihm geht, ob er Hunger hat, verletzt ist
- jetzt: was er gerade macht, wo er ist, was er um sich sieht
- vorhaben: was er vorhat, will, sein Ziel, was als Nächstes kommt
- erlebt: was er erlebt, getan, geschafft hat, was passiert ist, ob oder woran er gestorben ist, Geschichten
- kann: was er kann, worin er gut ist, ob er etwas Bestimmtes kann ("kannst du brot backen")
- kann_nicht: was ihm schwerfällt, was nicht klappt, wo er unsicher ist, Fehler
- warum: Grund für etwas, das er tut oder das schiefging
- besitz: was er dabei hat, ob er etwas hat, wie viel
- wie: wie man etwas macht, bekommt, herstellt, was man dafür braucht
- gelernt: was er gelernt hat, Neues weiß
- gefahr: was gefährlich ist, wovor er sich fürchtet oder in Acht nimmt
- personen: wen er kennt, was er über andere Leute weiß, wer ihm etwas getan oder gegeben hat, Freunde
- ueber_mich: was er über die fragende Person weiß, ob er sich an sie erinnert
- was_ist: was ein Ding oder Wort ist, ob er es kennt
- meinung: was er mag, findet, sein Lieblings-...
- anderes: alles andere (Wetter, Wissen über die echte Welt, Witze, Bitten)
was: das Ding, um das es geht, klein, Einzahl, Grundform ("eisen", "zombie", "spitzhacke", bei was_ist das Wort), sonst null.

Alle Absichten sollen vorkommen, erlebt/jetzt/vorhaben/kann/kann_nicht/warum/wie/besitz etwas öfter.
