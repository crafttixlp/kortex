# Schnittstelle Gehirn <-> Körper (v0.2)

Gehirn und Körper sind getrennte Prozesse. Austausch: JSON, eine Nachricht je Zeile (UTF-8), über TCP, nur localhost. Der Körper ist der Server (Standard-Port 4711), das Gehirn verbindet sich.
Jede Welt (Blockwelt, Minecraft) ist ein Körper mit denselben Nachrichten.

## Körper -> Gehirn
- `hallo`: {typ, version:"0.2", welt, sichtweite, faehigkeiten:[{name, argumente:[{name, art, werte?}]}]}
- `wahrnehmung`: {typ, t, ich:{pos:[x,y,z], leben, hunger, dimension}, inventar:{name:anzahl}, bloecke:[{name,pos}], wesen:[{id,art,pos,leben}], tageszeit}
- `ergebnis`: {typ, id, ok, grund, t, fehlt?}
- `ereignis`: {typ, art, t, daten} (schaden, tod, gegenstand, besiegt)

## Gehirn -> Körper
- `aktion`: {typ, id, faehigkeit, argumente:{name:wert}}
- `abbruch`: {typ, id}

## Neu in v0.2
- **Argument-`art`**: `block` (Blockname), `wesen` (Art, z. B. "villager"; der Körper nimmt das nächste), `gegenstand` (Name), `ort` ([x,y,z]). Höchstens ein Argument je Fähigkeit.
- **`werte`**: Liste erlaubter Werte. Pflicht bei `gegenstand`, wenn das Gehirn den Namen nicht vorher sehen kann (z. B. herstellbare Dinge). Nur sinnvolle Namen, Richtwert höchstens 80.
- **Reihenfolge**: Nach `hallo` kommt eine `wahrnehmung`. Nach jedem `ergebnis` kommt sofort eine frische `wahrnehmung`; erst danach entscheidet das Gehirn neu. Dazwischen darf der Körper jederzeit weitere schicken (Richtwert 1 bis 2 je Sekunde).
- **Immer nur eine Aktion zugleich.** Auch ein `abbruch` endet mit einem `ergebnis` (ok:false, grund:"abgebrochen").
- **`ergebnis.ok`** heißt: das Beabsichtigte ist eingetreten. "Kein solcher Block in Reichweite" ist ok:false, kein Absturz.
- **`fehlt`** (freiwillig): {name:anzahl}, falls der Körper weiß, was gefehlt hat.
- **`bloecke`**: nur Auffälliges und Nützliches, je Name die nächsten 1 bis 3, Richtwert höchstens 60 Einträge.
- **`besiegt`**: daten:{art}. **`tod`**: danach meldet der Körper die laufende Aktion mit ok:false, grund:"tod" und schickt nach dem Wiederbeleben eine `wahrnehmung`.
- **`bloecke[].zustand`** (freiwillig): sichtbarer Zustand als Text oder Zahl, z. B. Wachstumsstufe. Der Gehirnkern ignoriert ihn vorerst.
- **`gegenstand`** (freiwillig): daten:{name, block?, zustand?, pos?}, woher ein Gegenstand kam.
- **`schaden`**: daten:{menge} in 0..1.
- **`haelt`** (freiwillig, am Argument, bisher bei `benutzen` und `nutzen_auf`): true heißt, was dabei geschieht, kann daran liegen, was die Figur gerade in der Hand hält. Welches Ding was bewirkt, sagt der Körper nicht. Bei solchen Handlungen behält er das Gewählte in der Hand. Das Gehirn nutzt es nur mit dem Schalter `hand` und nur, wenn auch `ich.hand` gemeldet wird. (`haelt` in `stopp.js` ist etwas anderes: Dort hält die Figur an.)
- **`ich.hand`** (freiwillig): Name des Dings in der Hand, "" = leere Hand.
- **Lange Handlungen** enden nach höchstens 60 s. Ist noch nichts entschieden: ok:false, grund beginnt mit "noch_nicht" (auch "noch_nichts_…"). Das Gehirn schickt dieselbe Handlung dann bis zu 10-mal weiter und lernt erst aus dem Endergebnis.
- **t und tageszeit**: t in Spielticks (20 je Sekunde), tageszeit 0..1 (0 = Sonnenaufgang, ab 0,54 Nacht).

Regeln: leben und hunger sind 0..1 (1 = voll/satt). Unbekanntes Feld = ignorieren. Fehlender Wert = null, nie geraten.
Änderungen nur im Thread "Kortex-Gehirn planen und bauen"; andere Threads melden dort Bedarf.
