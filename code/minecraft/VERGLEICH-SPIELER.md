# Vergleich: Spieler-Interaktionen (1.21.1) und Kortex-Körper

Stand 28.12.2026, Code in `src/`. "Geht" heißt: im Server-Protokoll als gelungen gesehen. "Gebaut, ungeprüft" heißt: nur mit Attrappen oder gar nicht geprüft. Alles mit `EXTRA=` ist neu, aus und noch auf keinem Server.

geht (auf dem Server gesehen): **18** · gebaut, ungeprüft: **27** · fehlt: **26** · braucht er nicht: **10** (von 81 Punkten)

| Abschnitt | Punkt | Stand | Womit | Grenze |
|---|---|---|---|---|
| 2 Bewegung | Gehen | geht (auf dem Server gesehen) | gehe_zu, erkunden (Wegsuche) |  |
| 2 Bewegung | Sprinten, springen, Sprint-Springen | gebaut, ungeprüft | Wegsuche entscheidet selbst, nicht einzeln wählbar |  |
| 2 Bewegung | Schleichen | fehlt |  | mineflayer kann es (setControlState sneak) |
| 2 Bewegung | Kriechen (1 Block hoch) | fehlt |  | Wegsuche plant keine 1 Block hohen Gänge |
| 2 Bewegung | Leitern klettern | gebaut, ungeprüft | Wegsuche kennt Leitern | nur Wegsuche, kein eigener Griff |
| 2 Bewegung | Ranken klettern, Leiter setzen | gebaut, ungeprüft | EXTRA=leiter | Gerüste fehlen |
| 2 Bewegung | Schwimmen und auftauchen | gebaut, ungeprüft | befreien.js; im Protokoll nicht als eigene Handlung sichtbar | Tauchen nicht wählbar |
| 2 Bewegung | Elytren, Rakete, Dreizack-Sog, Windkugel, Enderperle zum Versetzen | fehlt |  | elytraFly gibt es, Steuerung wäre Eigenbau |
| 2 Bewegung | Besondere Untergründe (Eis, Honig, Pulverschnee …) | gebaut, ungeprüft | Physik von mineflayer, nichts Eigenes | Physik bildet nicht alles nach |
| 2 Bewegung | Kreativflug | braucht er nicht |  |  |
| 3 Kamera | Umsehen und Ziel anvisieren | geht (auf dem Server gesehen) | steckt in abbauen, angreifen usw. |  |
| 3 Kamera | Fernrohr | fehlt |  |  |
| 3 Kamera | Ansicht, F1, F5, Kürbissicht | braucht er nicht |  |  |
| 4 Blöcke | Abbauen mit passendem Werkzeug | geht (auf dem Server gesehen) | abbauen, graben |  |
| 4 Blöcke | Verzauberungen und Effekte beim Abbauen | braucht er nicht | wirkt von selbst |  |
| 4 Blöcke | Feuer ausschlagen | fehlt |  |  |
| 4 Blöcke | Blöcke setzen | geht (auf dem Server gesehen) | platzieren |  |
| 4 Blöcke | Ausrichtung wählen, stapeln (Stufen, Kerzen) | fehlt |  | mineflayer: nur über Blickrichtung und Klickfläche |
| 4 Blöcke | Pflanzen setzen | gebaut, ungeprüft | benutzen mit Samen in der Hand (EXTRA=nutzen) |  |
| 4 Blöcke | Wasser und Lava mit Eimer setzen | gebaut, ungeprüft | EXTRA=nutzen | Zielen nur in Blickrichtung |
| 4 Blöcke | Portal, Golem, Leuchtfeuer bauen | fehlt |  | aus Einzelblöcken, Ausrichtung am Platz fehlt |
| 5 Blöcke benutzen | Türen, Falltüren, Zauntore, Hebel, Knöpfe | gebaut, ungeprüft | benutzen; EXTRA=tueren macht sie sichtbar |  |
| 5 Blöcke benutzen | Verstärker, Komparator, Tageslichtsensor, Leitung | gebaut, ungeprüft | benutzen (Blöcke werden noch nicht gemeldet) |  |
| 5 Blöcke benutzen | Truhe und Fass: ausräumen, füllen | geht (auf dem Server gesehen) | truhe_leeren, truhe_fuellen |  |
| 5 Blöcke benutzen | Einzelne Dinge nehmen und legen | gebaut, ungeprüft | EXTRA=truhe_einzeln | immer 1 Stück |
| 5 Blöcke benutzen | Endertruhe, Shulker, Trichter, Werfer, Spender, Crafter | fehlt |  | openContainer geht für die meisten |
| 5 Blöcke benutzen | Bücherregal, Krug, Blumentopf | gebaut, ungeprüft | benutzen | Blöcke werden noch nicht gemeldet |
| 5 Blöcke benutzen | Werkbank | geht (auf dem Server gesehen) | herstellen: alle Rezepte der Server-Version, die mit dem Besitz gerade gehen |  |
| 5 Blöcke benutzen | Ofen | geht (auf dem Server gesehen) | herstellen (Holzkohle gesehen) | Räucher- und Schmelzofen fehlen |
| 5 Blöcke benutzen | Lagerfeuer, Komposter, Kessel | gebaut, ungeprüft | benutzen | meist mit Gegenstand in der Hand |
| 5 Blöcke benutzen | Zaubertisch, Amboss | fehlt |  | mineflayer: openEnchantmentTable, openAnvil |
| 5 Blöcke benutzen | Braustand, Schleifstein, Schmiedetisch, Steinsäge, Webstuhl, Kartentisch, Lesepult, Leuchtfeuer | fehlt |  | keine fertigen Funktionen, Fensterklicks selbst bauen |
| 5 Blöcke benutzen | Schlafen im Bett | gebaut, ungeprüft | schlafen; nie als "ok" im Protokoll gesehen |  |
| 5 Blöcke benutzen | Glocke, Notenblock, Plattenspieler, Kuchen, Beeren, Seelenanker, Endportalrahmen, Tresor, Drachenei, Leitstein | gebaut, ungeprüft | benutzen | viele Blöcke werden noch nicht gemeldet |
| 5 Blöcke benutzen | Schild beschriften | fehlt |  | updateSign gibt es |
| 6 Items auf Blöcke | Axt, Schaufel, Hacke, Schere, Flasche, Feuerzeug, Knochenmehl, Wabe, Farbstoff, Tinte, Pinsel | gebaut, ungeprüft | ausruesten + benutzen (EXTRA=nutzen) | Pinsel und Flasche brauchen Halten, ungeklärt |
| 7 Items | Essen | geht (auf dem Server gesehen) | essen |  |
| 7 Items | Trinken, Milch, Trank | fehlt |  | bot.consume kann es |
| 7 Items | Werfen: Schneeball, Ei, Perle, Flasche, Wurftrank | gebaut, ungeprüft | EXTRA=nutzen (nutzen, nutzen_auf) |  |
| 7 Items | Bogen, Dreizack | gebaut, ungeprüft | nutzen_auf, EXTRA=nutzen | feste Spannzeit 1,2 s, kein Vorhalten |
| 7 Items | Armbrust, Rakete | fehlt |  | Laden und Abschießen getrennt nötig |
| 7 Items | Angeln | gebaut, ungeprüft | nutzen: auswerfen und einholen | kein Warten auf den Biss (bot.fish könnte das) |
| 7 Items | Karte, Kompass, Uhr, Horn, Buch schreiben, Bündel | fehlt |  | writeBook gibt es; Bündel in 1.21.1 aus |
| 7 Items | Rüstung anlegen | geht (auf dem Server gesehen) | ausruesten |  |
| 7 Items | Totem in der Hand | fehlt |  | nur Nebenhand-Griff fehlt |
| 7 Items | Spawn-Ei | braucht er nicht | Kreativ |  |
| 8 Kampf | Schlagen, angreifen | geht (auf dem Server gesehen) | angreifen (wartet die Aufladung ab: ungeprüft) |  |
| 8 Kampf | Kritisch, Rückstoß, Schwung, Streitkolben | fehlt |  | nicht gezielt steuerbar |
| 8 Kampf | Fliehen | geht (auf dem Server gesehen) | fliehen |  |
| 8 Kampf | Schild | fehlt | nutzen hält nur 1,2 s die Haupthand | Nebenhand: activateItem(true) |
| 8 Kampf | Pfeilsorte wählen, Feuerball zurückschlagen | fehlt |  |  |
| 8 Kampf | TNT, Kristall, Lava als Waffe | fehlt | nur aus Einzelschritten |  |
| 9 Mobs | Anlocken, füttern, züchten, zähmen | gebaut, ungeprüft | nutzen_auf (EXTRA=nutzen) |  |
| 9 Mobs | Scheren, melken, bürsten, mit Eimer fangen | gebaut, ungeprüft | nutzen_auf |  |
| 9 Mobs | Anleinen, benennen, satteln, Teppich, Truhe auf Esel, Sitzen lassen | gebaut, ungeprüft | nutzen_auf | Leine an Zaun: benutzen |
| 9 Mobs | Mit Dorfbewohner handeln | gebaut, ungeprüft | EXTRA=handeln (nutzen_auf zum Ansehen) | 1 Handel je Aktion |
| 9 Mobs | Piglin tauschen, Allay, Golem reparieren, Zombiedorfbewohner heilen, Creeper zünden | gebaut, ungeprüft | nutzen_auf, nutzen |  |
| 10 Reiten | Aufsteigen, absteigen | gebaut, ungeprüft | nutzen_auf, absteigen (EXTRA=nutzen) |  |
| 10 Reiten | Pferd, Kamel, Schwein, Schreiter lenken, Boot rudern, Lore | fehlt |  | moveVehicle gibt nur Tasten weiter, Fahrzeugphysik fehlt |
| 11 Objekte | Rahmen, Rüstungsständer, Gemälde | fehlt |  | nutzen_auf findet sie noch nicht (nicht als Wesen gemeldet) |
| 11 Objekte | Endkristall setzen und sprengen | fehlt |  |  |
| 11 Objekte | Gegenstände, Erfahrung, Pfeile aufsammeln | geht (auf dem Server gesehen) | nach abbauen und Jagd; sonst durch Berühren | kein eigener Griff zum Hingehen |
| 12 Inventar | Gegenstand in die Hand | geht (auf dem Server gesehen) | ausruesten |  |
| 12 Inventar | Fallen lassen (Stapel) | gebaut, ungeprüft | wegwerfen, nur bei fast vollem Inventar (EXTRA=wegwerfen) | einzeln fehlt |
| 12 Inventar | Zuwerfen an andere | geht (auf dem Server gesehen) | geben |  |
| 12 Inventar | Haupt- und Nebenhand tauschen | fehlt |  | einfach nachzubauen |
| 12 Inventar | Stapel teilen, verteilen, verschieben | braucht er nicht | für Craften und Truhe nicht nötig |  |
| 12 Inventar | Craften 2x2 und 3x3 | geht (auf dem Server gesehen) | herstellen | |
| 12 Inventar | Reparieren, Leder färben, Karten, Feuerwerk | fehlt |  |  |
| 12 Inventar | Fortschritte, Statistiken | braucht er nicht |  |  |
| 13 Redstone | Hebel, Knopf | gebaut, ungeprüft | benutzen (EXTRA=tueren) |  |
| 13 Redstone | Druckplatte, Stolperdraht, Schiene | gebaut, ungeprüft | durch Darüberlaufen |  |
| 14 Passiv | Hunger, Schaden, Erfahrung, Spawns | braucht er nicht | passiert von selbst; Leben, Hunger, Tod werden gemeldet | Erfahrungsstand wird nicht gemeldet |
| 15 Dimensionen | Nether- und End-Portal, Enderdrache | fehlt |  | Portal betreten ungeprüft |
| 15 Dimensionen | Tod und Wiedereinstieg | geht (auf dem Server gesehen) | automatisch |  |
| 16 Mehrspieler | Chat lesen und schreiben, Namen | geht (auf dem Server gesehen) | Spielchat |  |
| 16 Mehrspieler | Befehle, /msg | braucht er nicht | Befehle absichtlich nicht |  |
| 16 Mehrspieler | Spieler angreifen, Dinge zuwerfen | geht (auf dem Server gesehen) | angreifen, geben |  |
| 16 Mehrspieler | Gesten (Ducken, Springen) | fehlt |  |  |
| 17 Modi | Kreativ, Zuschauer, Befehlsblöcke | braucht er nicht |  |  |
| 18 System | F-Tasten, Debug, Menüs | braucht er nicht |  |  |

## Wenige Grundgriffe statt vieler Einzelfähigkeiten

Es gibt sie jetzt als drei: `benutzen {block}`, `nutzen_auf {wesen}`, `nutzen {gegenstand}`. Was in der Hand ist, wählt `ausruesten`.

- Dafür: deckt Eimer, Schere, Knochenmehl, Feuerzeug, Füttern, Melken, Türen und Hebel ab. Die Wahlen wachsen nur durch Addieren (Blöcke + Wesen + Dinge, grob 100), nicht durch Malnehmen. Ein Griff "Ding auf Ziel" mit beidem wäre bei 30 Dingen und 40 Zielen rund 1200 Wahlen.
- Dagegen: Er muss zwei Schritte verbinden. Und der Kern lernt bisher nicht, dass es darauf ankommt, was er in der Hand hält. Der Körper meldet `ich.hand`; der Kern müsste daraus eine Tatsache wie `in_hand:shears` machen. Ohne das lernt er diese Wirkungen kaum.

## Vorgeschlagene Reihenfolge

1. Kern: `in_hand` als Tatsache (sonst nützen die neuen Griffe wenig).
2. Auf dem Testserver nacheinander prüfen: wegwerfen, Kisten einzeln, Türen und Leitern, dann nutzen, dann handeln.
3. Räucher- und Schmelzofen.
4. Schild (Nebenhand), Trinken, Schleichen, Angeln mit Biss.
5. Boot und Reiten (Eigenbau), Zaubertisch, Amboss.
6. Brauen, Portal, Nether, Drache.
