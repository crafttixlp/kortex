# Schalter von Kortex

Erzeugt aus `kortex/schalter.py` mit `python kortex/schalter.py`. Nicht von Hand ändern.

- **Versuch**: Standard im Kern, gilt in den Übungswelten. In Messungen: `profil("versuch")`.
- **Server**: gilt auf Server 1. In Messungen: `profil("server")`, mit einem Unterschied `profil("server", hand=True)`.
- **fett**: Server und Versuch sind verschieden.
- Übung und Echt: Ergebnis der Messung in Übungswelten und auf dem echten Server, Einzelheiten in HUERDEN.md.

| Schalter | Versuch | Server | setzen | braucht | Übung | Echt | Befund | Bedeutung |
|---|---|---|---|---|---|---|---|---|
| gedaechtnis | an | an |  |  | offen | offen |  | merkt sich, wo es etwas gesehen hat |
| beduerfnisse | an | an |  |  | offen | offen |  | spürt Hunger, Gefahr und anderes und kümmert sich darum |
| weltmodell | an | an |  |  | offen | offen |  | lernt, was eine Handlung braucht und bewirkt, und plant damit |
| neugier | an | an |  |  | offen | offen |  | probiert von sich aus Neues |
| planung | an | an |  |  | offen | offen |  | plant mehrere Schritte hintereinander |
| bremse | an | an |  |  | offen | offen |  | lässt, was es wahrscheinlich umbringt |
| vorsicht | an | an |  |  | offen | offen |  | Neugier hält Abstand zu Gefährlichem |
| satt | an | an |  |  | offen | offen |  | satt gescheitertes Essen spricht nicht gegen das Essen |
| satt_genau | an | an |  |  | bestanden | offen | Kein Maß belegt schlechter (27.12.) | ... und auch nicht dafür, dass dabei etwas gefehlt hätte |
| billig_zuerst | an | an |  |  | offen | offen |  | billigste Zutat zuerst holen, kein Pendeln |
| aufmerksamkeit | an | an | `--ohne-aufmerksamkeit` |  | bestanden | offen | Weniger Tode; mit dem Wagemut zusammen verfehlt (27.12.) | reagiert mitten in einer Handlung auf Plötzliches, wenn der Körper es meldet |
| gedankenstrom | an | **still** | `--gedankenstrom` |  | bestanden | offen | Kleiner Nutzen: Ziele früher erreicht, Meilensteine nicht belegt | "" aus, "still" denkt, redet aber nicht mit |
| netze | wachsend | wachsend |  |  | offen | offen |  | "" aus, "wachsend" nur wo Regeln versagen, "immer" überall (Vergleich) |
| selbstbild | an | an |  |  | verfehlt | offen | Kennt sich besser, allein kein belegter Nutzen (27.12.) | kennt den eigenen Irrtum und berichtigt mit dem Wagemut zusammen die Schätzungen |
| verblassen | 0,9 | 0,9 |  |  | bestanden | offen | An echten Tagebüchern nur nachgespielt (27.12.) | so viel zählt früheres Gelingen im Selbstbild noch, wenn ein gleicher Fall dazukommt; 1 = wie bisher |
| wagemut | allein | allein |  |  | bestanden | offen | Weniger Tode (27.12.) | True, False oder "allein": nur, solange die Aufmerksamkeit nicht mitläuft. Leben zuerst; wie viel Gefahr es annimmt, hängt davon ab, wie sehr es etwas will |
| ruhen | an | an |  |  | bestanden | offen | Gemeinsam mit notsuche gemessen (27.12.) | Gescheitertes ruht immer länger, Greifbares bekommt ein paar ernsthafte Versuche |
| notsuche | an | an |  |  | bestanden | offen | Gemeinsam mit ruhen gemessen (27.12.) | weiß es gegen eine Not kein Mittel, sucht es gezielt danach (nur wo der Körper "hilft" meldet) |
| stillstand | an | an |  |  | offen | offen | Fehlerbehebung ohne Hürde, in der Übungswelt wirkungslos (27.12.) | was mehrmals nacheinander gar nichts ändert, lässt es, bis sich etwas ändert |
| pruefend | an | an |  |  | bestanden | offen | Gemeinsam mit zufall_pruefen gemessen (27.12.) | überprüft vermutete Voraussetzungen auch, wenn es aus Neugier plant |
| zufall_pruefen | an | an |  |  | bestanden | offen | Gemeinsam mit pruefend gemessen (27.12.) | was bloß zufällig daneben stand, hält es nicht für nötig |
| oeffner | an | an |  |  | bestanden | offen | Findet öfter zum Stein zurück (27.12.) | lernt aus dem, was der Körper als möglich meldet, was dafür nötig ist |
| braucht | an | an |  |  | bestanden | offen | Mehr Stufen (27.12.) | plant mit dem, was der Körper als nötig meldet ("braucht") |
| rezeptwahl | an | an |  |  | offen | offen | Ohne Hürde, nur an Server-Tagebüchern nachgerechnet (28.12.) | gibt es mehrere Rezepte für dasselbe, plant es mit dem, das am leichtesten geht |
| werkzeugsinn | an | an |  |  | bestanden | offen | Öfter eine Eisenspitzhacke (27.12.) | will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet) |
| bedrohung | an | **aus** | `--bedrohung`, `BEDROHUNG=Nummern` |  | bestanden | verfehlt | Übung: eine von zwei Hürden bestanden; Server zweimal versucht (28.12.) | ist ein Angreifer nah, zuerst: fliehen, wehren oder weitermachen (nur wo der Körper sagt, womit) |
| fernschuss | an | an |  | bedrohung | bestanden | verfehlt | Server nur zusammen mit bedrohung geprüft (28.12.) | nach einem Treffer zählt auch ein entfernter Feind als Angreifer |
| geht_genau | an | an |  |  | bestanden | offen | Weniger vergebliche Handlungen (27.12.) | was laut Körper jetzt nicht geht, versucht es jetzt nicht, auch wenn es schon einmal klappte |
| geht_streng | an | an |  |  | bestanden | offen | Kein Schaden, praktisch ohne Wirkung (27.12.) | ... auch nicht, wenn es ein Rezept kennt, aber keinen Weg zum Material |
| folge_pruefen | an | an |  |  | bestanden | offen | Server: weniger Wiederholungen, aber der Körper war auch neu (28.12.) | was zur Art der Handlung nicht passt (Hinstellen bringt etwas ein), muss sich erst wiederholen |
| geduld | an | an |  |  | bestanden | offen | Server: weniger Wiederholungen, aber der Körper war auch neu (28.12.) | was mehrmals hintereinander scheiterte, ruht immer länger, bis das Fehlende da ist |
| hoehen | an | an |  |  | bestanden | offen | Weniger Tode in gefährlicher Tiefe (28.12.) | lernt aus Toden, welche Höhen gefährlich sind, und geht nicht aus bloßer Neugier dorthin |
| heimkehr | an | an |  | hoehen | bestanden | offen | Server nur vorher und nachher verglichen, ohne Hürde (28.12.) | merkt sich je Höhe, wie oft es von dort lebend heimkam, und geht nicht aus Neugier in eine Falle |
| muede | aus | aus | `--muede` |  | verfehlt | offen | Weniger Tode, aber weniger Meilensteine (28.12.) | spürt Müdigkeit, wo der Körper "wach" meldet; was dagegen hilft, lernt es (aus: weniger Tode, aber weniger weit) |
| sicher | 0 | 0 | `--sicher`, `SICHER=Nummern` |  | bestanden | offen | 3. Fassung mit Unterschlupf; Server-Versuch verschoben (28.12.) | spürt bis so viele Ticks voraus, woran es Gefahr merkt (gelernt), und will dann dorthin, wo es sicherer ist (0 = aus; Hürde bestanden mit 2400, noch aus) |
| langeweile | an | **aus** | `--langeweile` |  | bestanden | offen | Kleine Welt, dort ohne Tode (28.12.) | was es selbst für tödlich hält, kommt erst nach allem Langweiligen |
| schmerz | 200,0 | **0,0** | `--schmerz`, `SCHMERZ=Nummern` |  | bestanden | verfehlt | Server: 6,5 statt 6,9 Tode je Stunde, nicht belegt (30.12.) | so viele Sekunden zählt Schaden, der nicht tötet, je ganzes Leben beim Planen und bei der Neugier (0 = gar nicht) |
| erwachen | an | an |  |  | offen | offen | Fehlerkorrektur, nur Test, keine Messung | rechnet das Aufwachen nach dem Tod nicht der nächsten Handlung an |
| ballast | an | an |  |  | bestanden | verfehlt | Server-Prüfung 29.12.: 78 statt 90 Prozent; dort im Körper aus | gibt bei fast vollem Besitz her, was am wenigsten nützt (nur wo der Körper "hilft: platz" meldet) |
| muster | an | **aus** | `--begriffe` |  | bestanden | offen | Nur zusammen mit begriffe belegt | schätzt Unbekanntes nach Ähnlichem ein (nur zusammen mit begriffe belegt) |
| hand | aus | aus | `--hand`, `HAND=Nummern` |  | verfehlt | offen | Findet mehr, kommt in der Serverwelt aber weniger weit (30.12.) | lernt, was ein Griff bewirkt, je nachdem, was er dabei hält, und nimmt es dafür in die Hand (nur wo der Körper "haelt" und "hand" meldet) |
| personen | an | an | `--personen`, `PERSONEN=ja` |  | bestanden | verfehlt | Server: Hürde beim Schenken knapp verfehlt (28.12.) | erkennt andere am Namen, lernt aus dem, was sie tun, und kann etwas geben (nur wo der Körper Namen meldet) |
| besitz | an | an |  | personen | bestanden | offen | Spätere Prüfungen der Scheu knapp verfehlt (28.12.) | lernt, wann es Ärger bringt, sich etwas zu nehmen (nur wo der Körper "nimmt_aus" meldet) |
| rufe | aus | **an** | `RUFE=ja` | personen | bestanden | offen | Nur Übungswelt (29.12.) | lernt aus den Folgen, was ein Zuruf mitten in der Handlung heißt (nur mit personen) |
| benennen | aus | **an** | `BENENNEN=ja` | folgen | bestanden | offen | Nur Übungswelt (29.12.) | lernt, welche Worte zu welcher seiner Handlungen gehören, auch zu später dazugekommenen (nur mit folgen) |
| folgen | aus | **an** | `FOLGEN=ja` | personen | bestanden | offen | Nur Übungswelt, ohne volles Gehirn (29.12.) | entscheidet selbst, ob es einer Bitte folgt, je nachdem, was es mit der Person erlebt hat (nur mit personen) |
| mitgefuehl | an | **aus** | `MITFUEHLEN=ja` | besitz | bestanden | offen | In der zweiten Messung (28.12.) | scheut sich, anderen anzutun, was ihm selbst wehtat (nur mit besitz) |
| regeln | aus | aus | `--regeln`, `REGELN=Nummern` | uebertragen | bestanden | verfehlt | Übung in der zweiten Fassung; Server 28.12. | findet selbst Regeln über Eigenschaften und prüft sie, bevor es sie benutzt (nur mit uebertragen): "" aus, "an", "bewährt" dazu viele kleine Gewichte, die sich ebenso bewähren müssen |
| uebertragen | aus | aus | `--uebertragen`, `UEBERTRAGEN=Nummern` |  | verfehlt | offen | Findet harmlose, verkannte Dinge seltener (27.12.) | überträgt Gelerntes nach Eigenschaften, die der Körper meldet: "" aus, "an", Vergleich: "gleich" (alle zählen gleich) |
| worte | aus | aus |  |  | bestanden | offen | Nur Wortwelt (27.12.) | lernt Wörter durch Erleben, wenn der Körper meldet, was gesagt wird |
| sagen | aus | aus |  | worte | verfehlt | offen | Teilhürde Üben mit freien Sätzen verfehlt (28.12.) | ... und sagt selbst etwas, wenn etwas nicht klappt; nur mit worte und wenn der Körper sprechen kann |
| tipps | aus | **an** | `--tipps`, `TIPPS=ja` |  | bestanden | offen | Eigene Rätselwelt, nie in Minecraft geprüft (28.12.) | probiert aus, was ihm jemand rät: "" aus, "an", Vergleich: "blind" (glaubt alles, prüft nichts) |
| begriffe | und | **aus** | `--begriffe` |  | bestanden | offen | Nur zusammen mit muster belegt | eigene Begriffe: "" aus, "und" |

## Weitere Einstellungen in einstellungen.txt

Sie schalten nicht den Kern, sondern Körper, Post und Spielchat.

| Name | Wert | Server | Bedeutung |
|---|---|---|---|
| POST | ja | ja | schreibt von sich aus, zu lesen im Live-Panel; dafür denkt es still mit |
| SPIELCHAT | ja | ja | antwortet im Spielchat und schreibt von sich aus; nur mit PERSONEN, denkt dafür still mit |
| ANSAGEN | ja | ja | versteht im Spielchat, was ihm jemand ansagt (was wem gehört, was er lassen soll) |
| ZURUFE | ja | ja | versteht Zurufe im Spielchat |
| HILFE | ja | ja | versteht im Spielchat Hilfsangebote und "ja oder nein?" |
| BITTEN | ja | ja | hört auf Bitten im Spielchat |
| ELTERN | ja |  | hört auf ein Elternteil, das ihm sagt, was es gerade tut; nur mit BENENNEN |
| RAT | ja |  | nimmt im Spielchat Rat an |
| JETZT | ja |  | beantwortet Fragen nach dem, was gerade ist |
| VERSTEHEN | nummern |  | versteht, von wem ein Satz handelt, und fragt nach; nur mit SPIELCHAT |
| BESITZ | ja | ja | Körper meldet, wer welche Kiste benutzt; nur mit PERSONEN |
| WERKZEUG | nummern |  | Körper meldet, welches Werkzeug ein Block braucht; nie zusammen mit UEBERTRAGEN oder REGELN |
| BALLAST | nummern |  | Körper kann bei fast vollem Inventar etwas wegwerfen |
| EXTRA | liste |  | weitere Fähigkeiten des Körpers, mit Komma getrennt |
| STOPP | ja |  | "stopp" im Spielchat hält den Körper kurz an; nur mit PERSONEN |
| AUFMERKSAMKEIT | ja |  | Körper meldet Plötzliches |
| MITSCHREIBEN | ja |  | Körper schreibt Blockänderungen fürs Weltmodell mit |
| SPIELER_ANGREIFEN | ja | ja | nein: greift Spieler nie an |
| GRUNDWISSEN | nummern |  | nur diese bekommen für ein neues Leben Startwissen; leer: alle |
| ZWISCHENZIELE | liste |  | Fakten mit Komma getrennt; gelten, bis er sie einmal erreicht hat |
