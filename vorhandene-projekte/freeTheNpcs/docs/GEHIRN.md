# Das lernende Gehirn: Schalter und Grenzen

Code: `src/core/gehirn/` (Einstieg `index.js`). Das Gehirn sitzt auf dem Instinkt (`actions.js`) und ordnet dessen Nutzenwerte nur um. Es zeigt Mechanismen (Lernen, Vorhersage, Aufmerksamkeit), keinen Beweis für Erleben.

## Schalter

| Einstellung | Werte | Wirkung |
| --- | --- | --- |
| `state.settings.gehirn` | `'lernend'` (Standard), `'aus'` | Bei `'aus'` läuft alles genau wie ohne Gehirn. |
| `state.settings.eigensinn` | `'an'`, sonst aus | Das Gelernte wirkt deutlich stärker, eigene Tätigkeiten treten selbst zur Wahl an. Ohne den Schalter entsteht kein Feld und der Verlauf bleibt gleich. |

**Im Spiel haben die Bewohner Eigensinn:** Die Brücke (`npm run bruecke`, also auch Minecraft) schaltet ihn standardmäßig ein, auch für geladene Spielstände; `BRUECKE_EIGENSINN=aus` schaltet ihn ab. Die Web-Ansicht schaltet ihn für neue Dörfer ein.

**Im Kern bleibt der Standard aus.** Die Bilanztests sind auf den Verlauf ohne Eigensinn geeicht. Als Standard im Kern verschob Eigensinn mehrere davon knapp über ihre Schranken (ausprobiert im November 2026):

- Dorfgut entsteht etwas seltener (nach 120 Tagen in 8 statt mindestens 9 von 12 Dörfern), weil mehr Zeit in eigene Tätigkeiten fließt.
- Wer vertieft ist, übersieht Vorbeigehende etwas weniger deutlich öfter als sonst (0,46 bis 0,50 gegen 0,25 bis 0,28 statt 0,53 bis 0,55 gegen 0,24 bis 0,27).
- Ein Gehirn braucht im Spielstand rund 8,2 KB statt bis 6,5 KB (seit Weltmodell Fassung 2 rund 12 KB).
- Einzelne Bewohner sammeln etwas mehr Lehren (19 statt höchstens 18 in 60 Tagen).

**Keine Bremsen für Arbeit und Gesellschaft (so gewollt):** Mit Eigensinn darf das Gelernte einen Bewohner auch stärker zur Arbeit ziehen, und eine eigene Tätigkeit darf Plaudern verdrängen. Wer arbeiten will, arbeitet; wer keine Freunde hat, muss sich selbst welche suchen. Gemessen ohne Bremsen: Einzelne werden reicher als die bisherige Dorfgrenze von 600 € (bis 647 € in 150 Tagen), das Sparziel wird häufiger erreicht (43 von 47 statt rund 82 %), und die Zeit beim Plaudern sinkt von 4 % auf 3 %; gemeinsames Dorfgut entsteht dadurch seltener. Die älteren Schutzregeln des Gehirns gelten weiter (Not geht vor; bei Kontakten unter 30 wird Plaudern nicht abgelernt).

## Was Eigensinn ändert

- Die gelernte Verschiebung darf größer sein (Deckel 0,40 statt 0,22, Anteil 0,9 statt 0,6). Mit nachgewiesener Treffsicherheit wächst sie weiter (siehe unten: bis Deckel 0,60 und Anteil 3,9).
- Eigene Regeln wirken stärker (0,11 statt 0,07) und es dürfen mehr sein (4 statt 2).
- Mehr eigene Begriffe (6 statt 4) und mehr erinnerte Fälle (4 statt 2).
- **Weltmodell mit Lage** (`welt.js`, `welt.nu = 17`): Die Vorhersage sieht zusätzlich Ort, allein oder unter Leuten und die Tageszeit. Dazu sagt sie voraus, wie sich das übrige Wohlbefinden ändert (Stimmung, Wärme, Sinn), nicht nur die vier Bedürfnisse. Die Vorstellung vor einer Entscheidung rechnet damit.
- **Eigene Bedürfnisse zählen** (`erleben.js`): Selbst entdeckte Bedürfnisse (`n.entd.bed`) drücken aufs Wohlbefinden, solange sie ungestillt sind. So lernt das Gehirn, auch sie zu stillen.
- **Eigene Werte für Entdecktes** (`lernen.js`, `g.ek`): Erkennt ein Bewohner ein selbst entdecktes Konzept wieder, lernt er, welche Handlung ihm dabei besser bekommt als sonst, und neigt künftig dazu (höchstens ±0,08; höchstens 8 Konzepte je Bewohner). Wird es deutlich, entsteht einmal je Konzept ein Ereignis `einsicht` („… hat für sich gemerkt: Bei „Stillhungernis“ tut Essen besonders gut“) mit Erinnerung. Braucht `settings.entdecken = 'an'`.
- **Eigene Tätigkeiten als eigene Wahl** (`src/core/eigentat.js`, `g.eh`): Bisher gab es acht feste Handlungen; ein Hobby oder eine Erfindung kam erst zum Zug, wenn „Hobby“ schon gewonnen hatte. Jetzt tritt jede Tätigkeit, die ein Bewohner sich zu eigen gemacht hat (sein Hobby, eigene und gelernte Erfindungen, Tätigkeiten mit guter Erfahrung; höchstens 6), selbst gegen die festen Handlungen an. Ihr Wert ist die Lust auf genau diese Tätigkeit plus das, was das Gehirn über sie gelernt hat (besser oder schlechter als Freizeit sonst, −0,12 bis +0,15), bei Selbsterfundenem +0,04. Gewinnt sie, steht im Ereignis „… → Honig-Nussbrot (eigene Wahl)“ mit dem Grund „entscheidet sich aus eigenem Antrieb …“. Ausgeführt wird sie über den Weg von „Hobby“ (Ort, Üben, Können). Nur in freier Zeit; wer hungrig, müde oder ohne Geld ist, bleibt bei den festen Handlungen. Kein Zufall.
- **Eigene Dorfregeln** (siehe unten).
- **Weltmodell Fassung 2** (`welt.js`, `welt.v = 2`, nur mit Eigensinn): Das bisherige Weltmodell sagte die Folgen einer Handlung nur etwa 13 % besser voraus als der bloße Durchschnitt je Handlung. Zwei Gründe: Die Gewichte waren in ganzen Hundertsteln gespeichert, kleine Lernschritte gingen beim Runden verloren; und ein fester kleiner Lernschritt braucht sehr viele Erlebnisse. Fassung 2 lernt wie ein sorgfältiger Statistiker: Je Handlung merkt sie sich, wie sicher sie bei jedem Eingang schon ist, lernt Unbekanntes schnell und gut Bekanntes behutsam (rekursive kleinste Quadrate). Sie sieht dazu die genaue Uhrzeit (als Kreis, damit 23 Uhr und 1 Uhr nah beieinander liegen) und die Bedürfnisse im Quadrat (wer sehr hungrig ist, isst mehr). Gewichte in Tausendsteln, feste Größe (8 Handlungen × 20 Eingänge). Beim Einschalten übernimmt sie, was das alte Modell über Bedürfnisse, Ort und Leute wusste. Kosten: Ein Gehirn braucht mit Eigensinn nach 120 Tagen rund 12,4 KB statt 8,7 KB im Spielstand, weil Fassung 2 sich die Sicherheit je Eingang merkt.
- **Mehr Einfluss mit Erfahrung** (`welt.e`, `lernen.js`): Das Weltmodell vergleicht laufend seinen eigenen Fehler mit dem Fehler des bloßen Durchschnitts. Ist es nachweislich mindestens 20 % besser (und hat genug erlebt), steigt seine Stufe Schritt für Schritt (0,01 je Erlebnis, bis 1); ist es weniger als 10 % besser, fällt sie dreimal so schnell. Mit der Stufe wächst, wie stark das Gelernte umordnen darf: Deckel von 0,40 bis 0,60, Anteil von 0,9 bis 3,9. Das Mehr gilt nur, wenn das Weltmodell bei keiner möglichen Handlung vorhersieht, dass man darüber hungrig würde (voll erst, wenn man danach noch über 60 läge). So verdrängt die größere Freiheit keine Mahlzeit; welche Handlung gewinnt, bleibt frei (keine Bremse für Arbeit oder Geselligkeit).
- Die Schutzregeln bleiben: Bei Not wird das Gelernte gedämpft; Essen, Schlafen, Gesellschaft, Arbeit bei Geldnot und Krankenpflege werden nie abgelernt. Die Summe aller Verschiebungen bleibt null.

Wird Eigensinn wieder ausgeschaltet, verschwinden `g.es`, `g.ek` und `g.eh`. Das erweiterte Weltmodell (auch Fassung 2) bleibt erhalten.

Weltmodell Fassung 2 und mehr Einfluss, gemessen über 150 Tage mit Eigensinn und Entdecken (November 2026). „Besser als der Durchschnitt“: um wie viel kleiner der Vorhersagefehler ist als bei der bloßen Vorhersage „wie im Mittel bei dieser Handlung“ (alle fünf Vorhersagen: vier Bedürfnisse und übriges Wohlbefinden; jeder Bewohner lernt für sich, beide Seiten erst ab dem ersten Erlebnis). Geänderte Entscheidungen ab Tag 100; Hunger-Phasen: wie oft ein Bewohner unter 20 Hunger fällt (wieder gezählt erst nach über 30).

| Startzahl | Fassung | besser als der Durchschnitt (ganzer Lauf / ab Tag 100) | nur Bedürfnisse | geänderte Entscheidungen (je Bewohner) | Hunger-Phasen | Zeit hungrig | Bedürfnisse im Mittel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | bisher | 13 % / 14 % | 17 % | 8,9 % (6 bis 12 %) | 137 | 2,3 % | 73,3 |
| 3 | neu | 29 % / 34 % | 34 % | 12,0 % (7 bis 17 %) | 135 | 2,3 % | 71,0 |
| 7 | bisher | 14 % / 15 % | 17 % | 10,4 % (0 bis 17 %) | 157 | 1,9 % | 65,4 |
| 7 | neu | 29 % / 30 % | 34 % | 11,7 % (8 bis 19 %) | 156 | 3,4 % | 66,9 |

Das übrige Wohlbefinden (Stimmung, Wärme, Sinn) bleibt schwer vorherzusagen (neu etwa 2 % besser als der Durchschnitt, bisher 9 % schlechter). Rechenzeit: etwa 7 bis 15 % mehr je Tag. Ein schwächerer Hungerschutz (volles Mehr schon ab vorhergesagtem Hunger 45 statt 60) hob die geänderten Entscheidungen auf 13 bis 19 % im Mittel, aber auch die Hunger-Phasen um 50 bis 80 %. Mit dem gewählten Schutz bleibt es bei 12 % im Mittel und 17 bis 19 % bei den erfahrensten Bewohnern.

Gemessen über 150 Tage mit Entdecken und Erfinden an (vor Fassung 2):

| Startzahl | Eigensinn | Entscheidungen, die das Gelernte ändert | Bedürfnisse im Mittel | Hunger-Phasen |
| --- | --- | --- | --- | --- |
| 3 | aus | 2 bis 6 % | 68,9 | 26 |
| 3 | an | 1 bis 9 % | 69,0 | 24 |
| 7 | aus | 3 bis 7 % | 66,9 | 45 |
| 7 | an | 3 bis 11 % | 70,8 | 20 |

Eigene Wahl, gemessen über 100 Tage mit Entdecken und Erfinden an:

| Startzahl | Eigensinn | eigene Wahl | Hobby sonst | Zeit mit Hobby | Zeit mit Arbeit | Bedürfnisse im Mittel |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | aus | 0 | 455 | 6 % | 11 % | 66,9 |
| 3 | an | 262 | 271 | 7 % | 11 % | 67,8 |
| 7 | aus | 0 | – | 5 % | 11 % | 65,4 |
| 7 | an | 177 | 327 | 6 % | 11 % | 67,2 |

Am häufigsten gewählt wurden eigene Erfindungen (Honig-Beerenkuchen, Kastanienschnitzen am Teich, Honig-Nussbrot) und Hobbys (Angeln, Musizieren).

Stufe 5 wird mit Entdecken in beiden Fällen erreicht (seit PR 29 zählt selbst Entdecktes als Schöpfung). Ohne Entdecken und Erfinden bleibt es ohne Eigensinn bei Stufe 3, mit Eigensinn bei Stufe 4 (Startzahl 3, 300 Tage).

## Eigene Dorfregeln

Code: `src/core/recht-eigen.js`. Bisher gab es sieben feste Regelarten (Nachtruhe, Schuldenfrist, Kein Spott …). Mit Eigensinn denken sich die Bewohner zusätzlich eigene Regeln aus, und zwar aus dem, was sie selbst erleben:

- Wer ruht, schläft, arbeitet oder in etwas Leises vertieft ist und dabei von jemandem in der Nähe gestört wird (Plaudern, Musik oder eine andere laute Tätigkeit), merkt sich das: was gestört hat, wo und zu welcher Tageszeit (nachts, morgens, tagsüber, abends). Es zählt nur, wenn es wirklich trifft: Der Gestörte ist müde oder lustlos, oder mag den Störer ohnehin nicht. Gute Freunde nehmen es hin. Je Tag zählt ein Erlebnis einmal, höchstens 6 solche Erinnerungen je Bewohner, nach 30 Tagen vergessen.
- Wer dasselbe in 30 Tagen an mindestens zwei Tagen erlebt hat, kann eine Regel vorschlagen, etwa „Kein Musizieren am Marktplatz abends“ („Abends ist am Marktplatz kein Musizieren erlaubt“). Danach läuft alles wie bei den festen Regeln: werben, abstimmen (Mehrheit, höchstens 4 Regeln), Verstöße mit Zeugen, Ermahnung, Buße (nachts und morgens) oder Entschuldigung (tagsüber und abends), Aufheben.
- Für die Abstimmung zählt: Wer selbst gestört wurde, ist eher dafür; wer genau das dort oft selbst tut, eher dagegen.
- Gegen eine gültige eigene Regel verstößt, wer die Tätigkeit dort zu dieser Zeit tut (je Tag und Regel höchstens einmal). Regeltreue Bewohner verzichten eher darauf, wenn der Ort vorher feststeht (Plaudern am Marktplatz, ein Hobby an seinem gewohnten Ort).
- Höchstens 8 eigene Regelarten sind im Spielstand; eine, die 40 Tage weder gilt noch vorgeschlagen ist, wird vergessen. Kein Zufall dabei.

Gemessen über 150 Tage (Startzahl 3 und 7, Eigensinn an): In Dorf 7 kamen zwei eigene Vorschläge auf („Kein Plaudern bei den Häusern abends“, beschlossen 4:1, danach zwei Verstöße; „Kein Plaudern bei den Häusern nachts“, verlaufen). In Dorf 3 gab es keinen, weil dort fast nie jemand Ruhendes nah genug an Lärm war. Eigene Regeln sind also selten, wie im echten Dorf.

## Vorhaben über mehrere Tage (nur mit Eigensinn)

Sonst denkt das Gehirn nur einen Schritt voraus. Mit Eigensinn nimmt sich ein Bewohner im Schlaf aus eigener Erfahrung höchstens zwei Vorhaben für die nächsten Tage vor (`src/core/gehirn/vorhaben.js`, Feld `g.vh`, höchstens eins neu je Nacht, danach zwei Tage Pause):

| Vorhaben | entsteht, wenn | Messgröße | passende Handlung |
| --- | --- | --- | --- |
| Geld sparen | mehrere Nächte unter 60 € und jetzt unter 80 € | Geld, Ziel +30 bis +60 € | Arbeiten |
| mit X befreundet werden | eine vertraute Person, noch keine Freundschaft, mindestens 4 gute Erlebnisse mit ihr in einer Woche (oder ein eigener Begriff, in dem Plaudern mit ihr guttat) | Zuneigung, Ziel +10 | Plaudern (mehr, wenn X in der Nähe ist) |
| Tätigkeit meistern | gute Erfahrung damit (`g.eh`, Wert ab 8) | Können, Ziel je nach Stand +11 bis +28 | Hobby, die Tätigkeit selbst zieht bei der eigenen Wahl etwas mehr |
| mehr unter Leute / mehr Ruhe | eine eigene Regel oder ein Begriff sagt, dass Plaudern unter Leuten oder Ruhe guttut (oder allein geht es oft schlecht) | Anteil der Handlungen, Ziel +5 Punkte | Plaudern bzw. Ausruhen |

Die Frist ist 5 bis 15 Tage. Jede Nacht wird gemessen. Ist das Ziel erreicht, kommt ein Ereignis („… hat das Vorhaben „Geld sparen“ geschafft.“), Stolz, der ins Wohlbefinden und damit ins Lernen eingeht, und eine Erinnerung; bei einer Tätigkeit steigt zusätzlich ihr gelernter Wert ein wenig. Ist die Frist um und schon die Hälfte erreicht, wird das Vorhaben einmal neu angesetzt; sonst gibt der Bewohner es auf (Ereignis, Erinnerung). Jedes Scheitern macht diese Art seltener (bis zu fünf Fehlschläge werden gezählt, jeder Erfolg tilgt einen). Die Wahl ist ohne Zufall.

Bei der Wahl bekommt eine passende Handlung einen kleinen Zuschlag (0,04, mit X in der Nähe 0,08, gedeckelt bei 0,06 je Handlung). Der Zuschlag geht in das vorhandene Umordnen ein: die Summe bleibt null, in Not wird er gedämpft wie alles Gelernte. Es gibt keine eigene Bremse für Arbeit oder Geselligkeit. Ohne Eigensinn entsteht kein Feld; wird Eigensinn abgeschaltet, verschwindet `g.vh`.

Gemessen über 150 Tage mit Eigensinn, Entdecken und Erfinden an:

| Startzahl | Vorhaben | geschafft | aufgegeben | neu angesetzt | Hunger-Phasen ohne / mit Vorhaben | Bedürfnisse im Mittel ohne / mit |
| --- | --- | --- | --- | --- | --- | --- |
| 3 | 76 | 28 | 43 | 12 | 98 / 130 | 70,1 / 68,2 |
| 7 | 72 | 27 | 43 | 6 | 130 / 113 | 70,6 / 71,2 |

Geschafft wurden in beiden Läufen zusammen 21-mal „Geld sparen“, 18-mal „mit X befreundet werden“, 7-mal „Tätigkeit meistern“, 6-mal „mehr unter Leute“ und 3-mal „mehr Ruhe“. Beispiele: „Jonas nimmt sich vor, in den nächsten 12 Tagen Geld zu sparen (von 41 € auf 100 €).“, nach 8 Tagen geschafft (114 €); „Otto hat das Vorhaben „mit Mara befreundet werden“ geschafft.“ (Zuneigung 15 → 29). Hunger-Phasen zählen, wie oft die Sattheit eines Bewohners unter 20 fällt. Über acht Startzahlen (1 bis 8) sind es im Mittel 113 statt 123 Hunger-Phasen und 70,2 statt 70,0 bei den Bedürfnissen. Die Unterschiede dabei folgen in beide Richtungen aus dem auseinanderlaufenden Verlauf, nicht aus einer festen Wirkung.

## Ausbesserungen aus der Durchsicht (wirken mit Eigensinn)

Diese Korrekturen ändern den Verlauf. Damit der geeichte Standardverlauf bitgleich bleibt, gelten sie nur mit Eigensinn, also im Spiel:

- Ungenutzte Einheiten fallen wirklich weg. Die Nutzung wird feiner gezählt (`net.nv = 2`, beim Einschalten umgerechnet). In der groben Zählung blieb der Wert durch Runden bei 25 hängen, weit über der Grenze zum Wegfallen. Eben gewachsene Einheiten sind drei Nächte geschützt und lernen ihren Ausgang schneller.
- Eigenständigkeit: Mit Eigensinn zählt der Anteil eigener Regeln ab vier eigenen Regeln voll (ohne Eigensinn weiter am festen Teiler 3 bei Deckel 2).
- Eine widerlegte Regel kann zehn Tage lang nicht ins Gegenteil kippen.
- Ein bewährter Einfall wird eine eigene Regel und wirkt danach auf die Wahl.

Immer gilt: Rat des Spielers versteht „nachmittags“ nicht mehr als „mittags“ und „morgen“ allein nicht als Tageszeit; das Gehörte hat einen Deckel.

## Gehirn ohne Deckel (mit Eigensinn)

Mit Eigensinn wächst das Gehirn so weit, wie die Erlebnisse es tragen: kein fester Deckel mehr für Einheiten im Netz, Begriffe und Regeln. Kinder wachsen weiter mit dem Alter. Weg fällt nur, was widerlegt wird, ungenutzt bleibt oder verblasst.

Gemessen (Startzahlen 1 bis 3, 300 Tage): je Bewohner im Mittel 20 bis 30 Einheiten (vorher höchstens 8), 17 bis 23 Begriffe (vorher 6) und 11 bis 16 Regeln (vorher 4). Die Laufzeit blieb gleich, der Spielstand ebenso (1,5 bis 1,8 MB). Ohne Eigensinn ändert sich nichts.

## Grenzen heute

- Acht Handlungen, vier Bedürfnisse, fünf Orte und 33 Merkmale sind fest. Neues entsteht über `src/core/entdecken/` (siehe ENTDECKEN.md), nicht im Netz selbst.
- Ohne Eigensinn sagt das Weltmodell nur die vier Bedürfnisse voraus; Ort, Leute und Tageszeit sieht die Vorstellung dann nicht.
- Eigene Tätigkeiten treten zwar selbst zur Wahl an (mit Eigensinn), werden aber über „Hobby“ ausgeführt: `n.action` bleibt eine der festen Handlungen, damit Ansichten, Sprache und Minecraft-Brücke unverändert weiterlaufen. Durch Vormachen Gelerntes (`n.entd.kann`) ist noch keine eigene Wahl, weil es eine Ansicht zum Ausführen braucht.
- Ohne Eigensinn sagt das Weltmodell die Folgen einer Handlung nur etwa 5 bis 15 % besser voraus als der bloße Durchschnitt je Handlung, mit Eigensinn (Fassung 2) etwa 30 %. Wie lange eine Handlung dauert, weiß es vorher nicht; das ist der größte Teil des Restfehlers.
- Mit Eigensinn ändert das Gelernte im Mittel etwa 12 % der Entscheidungen, bei den erfahrensten Bewohnern bis 19 %. Mehr ginge, kostet aber bisher Mahlzeiten (meist: schlafen statt essen).

## Eigene Bauwerke (mit Eigensinn)

Bisher gab es nur die sechs festen Bauwerke (`bau-werk-katalog.js`). Mit `settings.eigensinn = 'an'` erfinden Bewohner eigene (`src/core/bau-eigen.js`), und zwar aus einem echten, wiederholt erlebten Mangel:

- **Mangel merken:** Jede volle Stunde merkt sich jeder wache Erwachsene (`n.mangel`, höchstens 4 Stellen, Zellen von 80 Punkten, nach 6 Tagen vergessen), wo er draußen müde ist, friert, sich langweilt, ohne Vorrat hungrig ist, ohne Ziel umherstreift oder an seinem Hobby übt, und dort kein passendes Ding (`state.dinge`, 80 Punkte) steht.
- **Bauidee:** Wird eine Stelle mindestens 6-mal (beim Hobby-Üben 12-mal) an mindestens zwei Tagen erlebt, entsteht nachts eine Idee (`state.bauEigen[key]`, reines JSON, höchstens 8, höchstens 2 unfertige): Grundform aus fester Liste (`unterstand`, `sitzplatz`, `feuerstelle`, `werkplatz`, `spielplatz`, `lager`, `garten`, `turm`), Nutzungsarten passend zum Mangel, Name („Selins Werkplatz im Park“), Größe 1 bis 3 nach Häufigkeit (ab 14 und ab 28 Erlebnissen; jede Stufe kostet 2 Holz, 10 € und 2 Arbeitseinsätze mehr) und ein Platz nahe der Stelle (feste Suchfolge, nicht in Häusern, nicht auf anderen Dingen oder Bauten). Ereignis `bau-idee` mit Akteur und Grund („übt oft draußen und hat keinen festen Platz zum Werkeln (13-mal erlebt)“).
- **Bauen:** `bauwerk(state, key)` liefert feste (unverändert) und eigene Bauwerke. Der Wunsch des Erfinders hat die Stärke 0,4 bis 0,7 je nach Häufigkeit des Mangels; danach läuft alles wie bei den festen (Mitstreiter, Mittel, Bauzeit, feste Bauwerke zählen gegen `MAX_BAUTEN` (6), eigene gegen eine eigene Grenze `MAX_EIGEN_BAUTEN` (4), damit eigene Ideen nicht an den festen hängen bleiben; ohne Eigensinn zählen alle zusammen gegen `MAX_BAUTEN` wie bisher; `MAX_DINGE` gilt weiter für alles). Der Name der Baustelle wird auf 28 Zeichen gekürzt (Dinge-Prüfung).
- **Minecraft:** Die Dinge-Meldung trägt bei eigenen Bauwerken zusätzlich `bauArt` und `bauGroesse`; `bauwerkBloecke(key, fortschritt, { art, groesse })` und `bauwerkMaterial(key, info)` bilden daraus Blöcke ab (für feste Bauwerke ändert sich nichts).
- **Kein Zufall** (nur fester Zustand und Zeit), ohne Schalter kein Feld und ein bitgleicher Verlauf. Braucht außerdem `dinge` und `jahr` an (Standard).
