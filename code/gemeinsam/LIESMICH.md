# Kortex: ein Kern für Minecraft, Chat und mehr

Kopie des Gehirnkerns (`../gehirn`, unverändert) mit zwei neuen Teilen: **Umgang** und **Aufmerksamkeit** (unten). Er ist für Welten, in denen jemand reagiert, statt dass Dinge geschehen.
Der Kern kennt keine Chat- und keine Minecraft-Begriffe; Tests prüfen das. Nur Python 3.12 oder neuer nötig.

| Datei | Aufgabe | Idee aus dem Stammtisch | neu gemacht |
|---|---|---|---|
| kortex/umgang.py | verbindet die Teile, alles steht im Tagebuch | engine.js, hirn.js | Neustart ergibt denselben Zustand |
| kortex/wahl.py | lernt, was bei wem in welcher Lage ankommt | hirn.js (Netz, Regeln) | zählt vom Allgemeinen zum Besonderen statt Netz |
| kortex/nachfragen.py | fragt nach dem, was es noch nicht weiß | (neu) | Neues x Lernbarkeit², höchstens 2 vergebliche Fragen je Thema |
| kortex/erinnerung.py | findet alte Gespräche wieder | klug.js (finde) | nur, wenn alle Anwesenden damals dabei waren |
| kortex/melden.py | entscheidet in Gruppen, ob es etwas sagt | engine.js (würfelt) | lernt es je Gruppe; wer es anspricht, bekommt immer eine Antwort |
| kortex/probe.py | testet Regeln mit und ohne | klug.js (ergebnis) | strengere Grenze |
| chat/ | Stile, Lage erkennen, Reaktion deuten, Anweisung ans Sprachmodell | hirn.js, mind.js | sagt dazu, wie sicher die Deutung ist |

Das Gehirn für Minecraft (`Gehirn`) steht seit dem 30.12.2026 in fünf Dateien, ohne geändertes Verhalten:

| Datei | Inhalt |
|---|---|
| kortex/gehirn.py | baut die Teile zusammen, nimmt wahr, öffentliche Schnittstelle |
| kortex/schalter.py | die einzige Liste aller Schalter, siehe unten; `Schalter` (weiter auch über `kortex.gehirn` erreichbar, das brauchen gespeicherte Zustände) |
| kortex/erleben.py | was eine Handlung brachte, geht an alle Bereiche, die daraus lernen |
| kortex/auswahl.py | welche Handlung als Nächstes kommt und ob sie das Risiko wert ist |
| kortex/erkunden.py | was es aus Neugier, auf einen Tipp hin oder in der Not ausprobiert |

## Schalter an einer Stelle (30.12.2026)
`kortex/schalter.py` sagt zu jedem Schalter Standard, Bedeutung, Kommandozeile, Name in einstellungen.txt, was er braucht und was Messungen ergaben. `steuerung.py` und `pterodactyl/start.py` lesen das dort, `SCHALTER.md` wird daraus erzeugt (`python kortex/schalter.py`).
- Neuer Schalter: ein Feld mit `_s(...)`. `befehl` und `umgebung` nur, wenn man ihn auf dem Server setzen können soll. Danach `SCHALTER.md` neu erzeugen, sonst schlägt `test_schalter.py` an.
- Profile: `profil("versuch")` ist der Kern mit seinen Standards, `profil("server")` das Gehirn von Server 1. Neues misst man am besten als `profil("server", neu=True)` gegen `profil("server")`. Ändert sich etwas auf Server 1, dann auch `PROFILE`.
- Das Tagebuch hält in der Tabelle `start` fest, womit er denkt: Prüfsumme des Kerns, Commit des Pakets, Welt, Saat, Ziele, wirksame Schalter, Einstellungen. Eine Zeile kommt mit dem ersten Erlebnis nach einem Start dazu, aber nur, wenn sich etwas geändert hat. Lesen: `Tagebuch(pfad).starts()`. Alte Tagebücher haben die Tabelle nicht und laden wie bisher.

## Zwischenstände (eingebaut am 30.12.2026)
`kortex/zwischenstand.py`: Die Steuerung legt alle 500 Handlungen und beim Beenden `leben.db.<Handlungen>.zwischenstand` neben das Tagebuch, die letzten zwei bleiben. Der nächste Start lädt den neuesten und spielt nur den Rest nach.
- Das Tagebuch bleibt die Wahrheit. Passen Kern, Schalter, Körper, Ziele oder Tagebuch nicht oder ist die Datei kaputt, spielt er alles nach. Nach jeder Änderung am Kern dauert der erste Start also so lange wie früher. Die Dateien darf man jederzeit löschen.
- Gespeichert wird nie das laufende Gehirn, sondern ein Doppel, das nur bekommt, was im Tagebuch steht. Das kostet rund 30 MB Arbeitsspeicher je Kortex.
- `Tagebuch.loesche` (Vergessen) löscht alle Zwischenstände mit. Geladen werden nur eigene Klassen, trotzdem nie fremde Dateien danebenlegen.
- `Gehirn(...)` allein schreibt keine, nur mit `zwischenstand=True`. Auswertungen lassen neben fremden Tagebüchern also nichts liegen.
- Gemessen an einem echten Tagebuch (212 MB, 62.000 Handlungen): Start 0,1 statt 42 Sekunden, die nächsten 700 Entscheidungen gleich. Prüfen: `python pruefen/test_zwischenstand.py`

Weggelassen, bis ein Nutzen gemessen ist: Gefühle, Träume, Stufen, eigene Wörter, Ziele.

## Aufmerksamkeit (eingebaut am 27.12.2026)
`kortex/aufmerksamkeit.py`: Taucht mitten in einer Handlung etwas auf, kommen nur die drei stärksten Signale auf die Bühne; Kortex macht weiter oder weicht aus. Er lernt je Signal, ob es gefährlich, nützlich oder egal ist, aber nicht aus dem eigenen Tod.
- An ist es von selbst, wirkt aber nur, wenn der Körper `reaktionen` meldet (`SCHNITTSTELLE-AUFMERKSAMKEIT.md`). Sonst verhält sich Kortex genau wie vorher. Aus: `--ohne-aufmerksamkeit` oder `Schalter(aufmerksamkeit=False)`.
- Das Gelernte steht im Tagebuch und ist nach einem Neustart wieder da.
- Messung (nur Übungswelt): 1,16 gegen 1,57 Tode je 1000 Handlungen, siehe `../aufmerksamkeit/LIESMICH.md`.
- Ohne Hinlaufen (48 neue Welten): 0,74 Tode je 1000 gegen 0,96 ohne Aufmerksamkeit (nur knapp belegt) und 0,77 mit Hinlaufen, weniger Abbrüche (55 statt 72 % der Vorfälle).
- Offen: Diese Fassung lief noch nie auf dem echten Server.
- Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-aufmerksamkeit/`

## Selbstbild und Wagemut (eingebaut am 27.12.2026)
`kortex/selbstbild.py`: Vor jeder Handlung legt sich Kortex fest, wie wahrscheinlich sie gelingt, und lernt danach seinen üblichen Irrtum. `g.selbst.erzaehle()` gibt das Selbstbild in Sätzen aus.
Wagemut (`auswahl.py`): Angeschlagen erholt er sich zuerst. Je mehr er etwas will oder braucht, desto mehr Todesgefahr nimmt er an, höchstens 50 %. In Not reizt ihn Unbekanntes mehr als Bekanntes.
- Gemessen in 60 neuen Übungswelten je Art: Vorhersagefehler etwa halbiert, rund ein Drittel bis fast die Hälfte weniger Tode, gleich viele Meilensteine. Der Nutzen kommt vom Wagemut, nicht vom Selbstbild allein.
- Mit Aufmerksamkeit zusammen kam er belegt weniger weit als mit ihr allein. Standard `wagemut="allein"`: Achtet Kortex auf Signale, lernt das Selbstbild nur mit; `wagemut=True` erzwingt beides. `pruefen/zusammenspiel.py`
- `g.selbst.fakten()`: das Selbstbild als Fakten fürs Sprechen.
- Nicht gemessen: Wagemut ohne Selbstbild auf frischen Saaten, zusammen mit Grundwissen, und in Minecraft.
- `satt_genau` behebt einen Denkfehler: Satt gescheitertes Essen erklärte er mit fehlenden Dingen und verhungerte mit Brot in der Tasche.
- Saaten 50000-50059 und 50100-50159 sind verbraucht. Prüfen: `python pruefen/test_selbstbild.py`

### Abgleich mit dem echten Server (eingebaut am 27.12.2026, 21 UTC)
- `verblassen` (0,9): Früheres Gelingen zählt immer weniger, weil Körper und Welt sich ändern. `Schalter(verblassen=1)` = wie vorher.
- `g.selbst.todesgefahr(leben, fähigkeit)`: wie oft er in diesem Zustand starb. `g.selbst.befinden(leben)`: wie es ihm geht, als Fakt fürs Sprechen. Er handelt noch nicht danach.
- `fakten()` hat neu `zuletzt` (Quote der letzten Zeit) und `wandel` ("besser", "schlechter"). `urteil` und `neigung` gelten für zuletzt, `klappt` weiter für alle Versuche.
- Gemessen an 20.797 neuen Handlungen aus zehn Tagebüchern: Fehler beim Gelingen 0,128 statt 0,141, bei allen zehn kleiner. Unter 20 % Leben sagt er 9,6 % Todesgefahr je Handlung (bisher 2,8), eingetreten sind 11,5 %.
- Prüfen: `python pruefen/nachspielen.py <tagebücher neu> <tagebücher alt>`. Hürden: `../selbstbild/HUERDEN.md`. Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-verblassen/`

## Gedankenstrom (eingebaut am 27.12.2026)
`kortex/strom.py`: Kortex denkt neben jeder Handlung weiter, erinnert sich an Ähnliches und vermutet, was fehlt. Vermutungen reizen ihn, bis er sie ausprobiert hat. Bei Hunger und Gefahr reden sie nicht mit. `gehirn.denke()` denkt ohne Handlung weiter.
- An ist er in `Gehirn` von selbst, aus mit `Schalter(gedankenstrom="")`. In der Steuerung (Minecraft) ist er vorerst aus, an mit `--gedankenstrom`.
- Gemessen in 60 neuen Übungswelten je Art: Er kommt früher voran, Tode gleich, mehr Meilensteine nicht belegt.
- Das Grübeln selbst nützt, aber wenig: In je 120 neuen Übungswelten erreichte er seine Ziele belegt früher als mit dem einfachen Trick "mit neuen Dingen alles nie Gelungene nochmal probieren" (damals als Vergleich eingebaut, inzwischen entfernt; frueh +0,04 in beiden Welten). Mehr Meilensteine oder weniger Tode sind nicht belegt. Der Trick steckt jetzt mit im Strom.
- Gemessen wurde vor Zahlenmustern, Begriffen und Personen; mit dem heutigen Kern liefen nur die Tests.
- Nicht gemessen: zusammen mit Aufmerksamkeit in der Plotzwelt, mit Grundwissen, in Minecraft.
- Einzelheiten, Hürden und Werte: `../gedankenstrom/`. Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-gedankenstrom/`, vor dem besseren Grübeln: `../sicherung/gemeinsam-2026-12-27-vor-gruebeln/`. Prüfen: `python pruefen/test_strom.py`

## Ruhen, Notsuche und Körperwissen (eingebaut am 27.12.2026)
Anlass: Auf dem echten Server hackte er nie Holz und hungerte.
- `ruhen`: Nie Gelungenes ruht nach jedem Fehlschlag doppelt so lange; ein neuer Ort allein weckt es nicht. Was in Reichweite ist, bekommt trotzdem bis zu drei ernsthafte Versuche. Ein Tod mit wenig Leben macht die Handlung nicht tödlich.
- `notsuche`: Weiß er gegen Hunger kein Mittel, probiert er zuerst, was laut Körper dagegen hilft (`"hilft": ["hunger"]` bei der Fähigkeit im `hallo`).
- `geht_genau`: Was der Körper über `"geht"` ausschließt, versucht er jetzt nicht, auch wenn es früher klappte.
- `stillstand`: Was mehrmals nacheinander nichts ändert, lässt er, bis sich etwas ändert; einen leeren Ort vergisst er.
- `zufall_pruefen`, `pruefend`: Was bloß zufällig daneben stand, hält er nicht für nötig, und Vermutungen überprüft er auch beim Planen aus Neugier.
- `oeffner`, `braucht`, `werkzeugsinn`: Lernt durch Zusehen aus `"geht"`, was eine Handlung möglich macht, plant mit gemeldetem Rezeptbedarf und will zuerst haben, was wohl Neues öffnet (siehe SCHNITTSTELLE-KOERPERWISSEN.md).
- `bedrohung` (an, auf dem Server nur mit `--bedrohung`): Ist ein Angreifer nah, entscheidet er zuerst: fliehen, wehren oder weitermachen. Was weniger Leben kostet, lernt er je Angreifer (`kortex/bedrohung.py`). Wirkt nur, wenn der Körper mit `hilft: ["bedrohung"]` sagt, womit. In der Übungswelt rund ein Drittel weniger Tode, auf dem Server ungeprüft.
- `fernschuss` (an, nur mit `bedrohung`): Nach einem Treffer zählt jeder Feind bis 16 Blöcke als Angreifer, sonst nur unter 6 Blöcken.
- `geht_streng` (an): Was der Körper gerade ausschließt, versucht er auch bei bekanntem Rezept nicht, solange er keinen Weg zum Material weiß.
- `folge_pruefen` (an): Bringt eine Handlung etwas ein, das er schon anderswoher kennt und das zu ihrer Art nicht passt (Hinstellen), muss es sich wiederholen. Sonst genügt ein Mal.
- `geduld` (an): Was dreimal hintereinander scheiterte, ruht immer länger, bis das Fehlende da ist. Scheitert der Weg zu einem Ort zweimal, kommt ein anderer dran.
- `ballast` (an): Ist der Besitz fast voll, gibt er her, was am wenigsten nützt, nie Essen und nie aus Neugier (`kortex/ballast.py`). Wirkt nur, wenn der Körper `hilft: ["platz"]` meldet. Hürde und Zahlen: `../eisen/ballast/HUERDEN.md`.
- `hoehen` (an): Lernt aus Toden, in welcher Höhe es öfter stirbt und wohin eine Fähigkeit führt, und geht nicht aus bloßer Neugier dorthin (`kortex/gegend.py`). Welt dazu: `pruefen/tiefwelt.py`. Auf dem Server vermutlich nur wenig Wirkung, solange der Körper unten nicht hinauskommt (HUERDEN.md).
- `erwachen` (an): Satt und gesund nach dem Tod zählt nicht als Wirkung der nächsten Handlung.
- `heimkehr` (an, nur mit `hoehen`): Merkt sich je Höhe, wie oft es von dort lebend heimkam, und geht aus Neugier seltener dorthin, von wo es kaum heimkommt. Lernt auch aus alten Tagebüchern. In Übungswelten belegt weniger Tode, auf dem Server ungeprüft (HUERDEN.md).
- `langeweile` (an): Was er selbst für tödlich hält, kommt erst nach allem Langweiligen dran. Im echten Betrieb nur mit `--langeweile`.
- `schmerz` (200): Schaden, der nicht tötet, zählt beim Planen und bei der Neugier wie verlorene Zeit, umso mehr, je weniger Leben da ist. In Übungswelten weniger Tode. Im echten Betrieb nur mit `--schmerz`.
- `muede` (aus, `--muede`): Müdigkeit, wenn der Körper `wach` meldet; dass Schlafen hilft, lernt er. Belegt weniger Tode, aber weniger weit. Messung: `pruefen/beduerfnis_messen.py`, Test: `pruefen/test_beduerfnisse.py`.
- `sicher` (0 = aus, gemessen mit 2400, `kortex/sicherheit.py`): Lernt, bei welchen Zeichen es öfter wehtut, und will dann dorthin, wo es sicherer ist. 3. Fassung: mit Unterschlupf (`pruefen/hortwelt.py`) belegt weniger Tode, ohne Unterschlupf kein Unterschied. Hürde bestanden (HUERDEN.md). Noch aus: Der Minecraft-Körper kann sich noch nicht verschanzen. Für den Server gibt es `--sicher`. Stand davor: `../sicherung/gemeinsam-2026-12-28-vor-sicherheit3/`.
- Körperwissen: `"geht": {fähigkeit: [argumente]}` in der Wahrnehmung sagt, was gerade sicher möglich ist (leere Liste = nichts). Nie Gelungenes außerhalb davon probiert er nicht.
- Gemessen in kargen Übungswelten: Körperwissen bringt am meisten (7,7 statt 2,9 Meilensteine), Notsuche und Ruhen senken dazu die Tode etwa auf die Hälfte. Ohne Körperwissen ist kein Gewinn bei den Meilensteinen belegt.
- Prüfen: `python pruefen/test_not.py`, messen: `pruefen/not_messen.py`. Saaten 50200-50247 und 50300-50363 sind verbraucht.

## Zahlenmuster und eigene Begriffe (eingebaut am 27.12.2026)
`kortex/muster.py` schätzt Unbekanntes nach ähnlichen Namen ein. `kortex/begriffe.py` bildet Und-Begriffe: Lagen, die zusammen gefährlich sind.
- An sind beide in `Gehirn` von selbst, aus mit `Schalter(muster=False, begriffe="")`. In der Steuerung (Minecraft) sind sie vorerst aus, an mit `--begriffe`.
- Gemessen in 120 neuen Übungswelten je Art: Drache in 56 statt 44 % der Leben, 10,8 statt 10,4 von 12 Meilensteinen, Tode gleich. Zusammen mit Gedankenstrom und Notsuche (80 Welten je Art): Meilensteine 11,0 statt 10,6 belegt, Drache 64 statt 59 % nicht belegt.
- Einzeln ist kein Nutzen belegt, nur zusammen. Kortex rechnet damit etwa anderthalbmal so lange.
- Nicht gemessen: in Minecraft, mit Grundwissen, mit Aufmerksamkeit in der Plotzwelt. Saaten 80000-80079, 81000-81119 und 82000-82079 sind verbraucht.
- Hürden und Werte: `../denken/HUERDEN-DENKEN.md`, `ergebnisse/2026-12-27-denken-*`. Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-begriffen/`

## Sprechen ohne Sprachmodell (eingebaut am 27.12.2026)
`sprechen/`: versteht deutsche Sätze als Fakten und antwortet mit Satzbausteinen.

    python -m sprechen --name Alex --tagebuch chat.db --gedanken

- Verstehen an 577 neuen Sätzen: 0,73 statt 0,60 mit den Stichwörtern aus `chat/`. Alle Sätze hat Claude geschrieben, kein Mensch.
- Einzelheiten: `../denken/LIESMICH.md`, `sprechen/HUERDEN.md`. Prüfen: `python pruefen/test_sprechen.py`

## Personen und Geben (eingebaut am 27.12.2026)
`kortex/bekannte.py`: erkennt andere am Namen, merkt sich, was es mit ihnen erlebt, und lernt je Person, was nach Geben, Angreifen und In-Ruhe-Lassen von ihr kommt. Nutzt `wahl.py` aus dem Umgang.
- Geben ist nicht vorgeschrieben: Zuerst gibt er aus Neugier Entbehrliches, danach nur dort weiter, wo mehr zurückkommt. Vorgegeben ist nur, was ihm guttut oder wehtut: brauchbare Dinge, Schläge, freundliche und böse Worte.
- Angreifen bleibt erlaubt. Wer ihm guttut, den greift er weniger gern an.
- Geschenktes und Schläge anderer rechnet er nicht mehr seiner eigenen Handlung an.
- Wirkt nur, wenn der Körper Namen meldet (`SCHNITTSTELLE-PERSONEN.md`). Im Kern an, aus mit `Schalter(personen=False)`; in der Steuerung (Minecraft) vorerst aus, an mit `--personen` und beim Körper `PERSONEN=ja`.
- Gemessen nur mit erfundenen Personen und fünf Kortexen in der Übungswelt: Er gibt vor allem Dankbaren und hört bei Stillen auf; Kortexe schlagen sich rund ein Fünftel seltener. Dass Geben ihn weiterbringt, ist nicht belegt.
- Der Ton im Chat wird nach Stichwörtern gedeutet (`chat/deuten.py`, muss dafür im Paket sein). Beibringen im Chat und Antworten kann er damit noch nicht.
- Prüfen: `python pruefen/test_personen.py`, messen: `pruefen/personen_messen.py`, `pruefen/gruppenwelt.py`. Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-personen/`

## Übertragen auf nie Gesehenes (eingebaut am 27.12.2026, aus)
`kortex/uebertragen.py`: Der Körper meldet Eigenschaften der Dinge (`SCHNITTSTELLE-EIGENSCHAFTEN.md`). Kortex lernt je Fähigkeit selbst, welche zählen, und vermutet für Unbekanntes Gelingen, Gefahr und nötiges Werkzeug. Es bleibt eine Vermutung: Das Weltmodell ändert sich nicht, nichts wird gesperrt, eigene Erfahrung geht vor.
- An mit `Schalter(uebertragen="an")` oder `--uebertragen`. Ohne gemeldete Eigenschaften ändert sich nichts.
- Gemessen in einem Land voller nie gesehener Dinge: erster Versuch gut in 56 bis 61 statt 43 %, weniger als halb so viele Tode. An echten Minecraft-Blöcken: Fehler der Vorhersage 0,09 statt 0,20.
- Aus, weil eine Hürde verfehlt ist: Harmloses, das gefährlich oder aussichtslos aussieht, findet er seltener (52 bis 54 statt 70 %).
- Nicht gemessen: in Minecraft selbst, zusammen mit Gedankenstrom, Begriffen, Personen oder Grundwissen. Saaten 100000-100059, 101000-101199 und 102000-102063 sind verbraucht.
- Prüfen: `python pruefen/test_uebertragen.py`

## Ausprobieren
    python -m chat --name Alex --tagebuch chat.db
Noch schreibt eine Attrappe. Ein echtes Sprachmodell wird über eine Funktion `schreibe(system, verlauf)` angeschlossen (`chat/gespraech.py`).
Minecraft läuft wie bisher über `python -m kortex.steuerung`; die Steuerung erkennt am `hallo`, welcher Teil gebraucht wird.

## Prüfen
    python pruefen/test_umgang.py
    python pruefen/test_aufmerksamkeit.py
    python pruefen/test_kern.py
    python pruefen/regelprobe.py
    python pruefen/uebungschat.py 1000 24 400 kortex,zufall werte.jsonl -     # statt - der assets-Ordner vom Stammtisch für den Vergleich

## Grenzen
- Gemessen nur mit erfundenen Nutzern, deren Vorlieben ich selbst festgelegt habe. Ob es bei echten Menschen besser ist, ist offen.
- Reaktionen werden noch nach Stichwörtern gedeutet, Antworten auf Nachfragen fast ungeprüft übernommen. Beides soll das Sprachmodell machen.
- `vergiss` löscht auch Nachrichten anderer aus gemeinsamen Gruppen.
- Neue Regeln muss noch jemand vorschlagen; Kortex prüft sie nur.
- Kennenlernen: Wer schon 10 Leute kennt, trifft es bei einer neuen Person in den ersten 50 Nachrichten etwas besser (0,287 statt 0,252). `pruefen/neue_person.py`
- Gruppen: `pruefen/uebungsgruppe.py`. Besser als Würfeln, aber nur knapp besser als "nur reden, wenn gemeint". Wer gemeint ist, erkennt es nur am Namen. Ein Kortex je Gruppe ist geprüft, mehrere noch nicht.
- Saaten 30000-30099, 31000-31199 und 32000-32199 sind verbraucht.

## Wörter durch Erleben (eingebaut am 27.12.2026, aus)
`kortex/worte.py`: Kortex hört Wörter als fremde Zeichenfolgen und lernt ihre Bedeutung daraus, wovon gerade die Rede ist, was getan wird und was wehtut. Bitten folgt er, nach Flucht und Not, vor allem anderen.
- An mit `Schalter(worte=True)`; wirkt nur, wenn der Körper "gehoert" meldet (`SCHNITTSTELLE-WORTE.md`). In der Minecraft-Steuerung gibt es noch keinen Schalter dafür.
- Gemessen nur in einer kleinen Wohnung mit simulierten Eltern (`../wortwelt/`), ohne Netze, Gedankenstrom, Muster und Begriffe: nie gehörte Bitten zu 77 % richtig (stures Zählen 12 %).
- Seit 28.12.2026 neue Fassung (Stufe 2): versteht auch fremde Satzformen (70 %), "nicht" (86 %) und "dies, aber nicht das" (63 %). `kortex/sprechen.py` lässt ihn selbst etwas sagen, wenn etwas nicht klappt, nur mit `Schalter(worte=True, sagen=True)`. Beides aus. Eine Teilhürde zum Training ist verfehlt; eingebaut auf Entscheidung des Koordinators, nicht des Nutzers. Einschalten erst, wenn der Nutzer zustimmt. Einzelheiten: `../wortwelt/stufe2/HUERDEN.md`. Stand davor: `../sicherung/gemeinsam-2026-12-28-vor-sagen/`
- Prüfen: `python pruefen/test_worte.py` (braucht `../wortwelt`). Hürden: `../wortwelt/HUERDEN.md`. Stand davor: `../sicherung/gemeinsam-2026-12-27-vor-worten/`

## Besitz

`kortex/besitz.py` (Schalter `besitz`): lernt aus Folgen, wann es Ärger bringt, sich etwas zu nehmen, und woran man das erkennt. Wirkt nur, wenn der Körper zu einer Fähigkeit `nimmt_aus` meldet (Minecraft: BESITZ=ja). Prüfen: `pruefen/test_besitz.py`, messen: `pruefen/besitz_messen.py`.

## Regeln selbst finden (Schalter `regeln`, eingebaut 28.12.2026, aus)
`kortex/regeln.py`, `kortex/bewaehrt.py`: Er vermutet Regeln über Eigenschaften, prüft sie an neuen Dingen und benutzt sie erst dann. An mit `--regeln` (schließt `--uebertragen` ein) oder `Schalter(uebertragen="an", regeln="bewährt")`, auf dem Server `REGELN=Nummern`. Nie zusammen mit `WERKZEUG`. Messungen: `../regeln/`. Prüfen: `python pruefen/test_regelfinden.py`, `python pruefen/test_bewaehrt.py`. Server-Versuch: Ende von `HUERDEN.md`.
## Tipps (28.12.2026, Schalter `tipps`, aus)

Antworten auf seine Post versteht Kortex als Rat, probiert ihn aus und vergisst ihn, wenn er nicht hilft. Kein Befehl: Es verschiebt nur die Neugier. Pläne, Hunger und Gefahr gehen vor.
- `post/tipps_lesen.py`: deutscher Satz zu Tipp (lass, spaeter, braucht, probier), ohne Sprachmodell. Was er nicht versteht, sagt er. `post/fach.py` erwidert jede Antwort und meldet später, ob der Tipp half (Nachrichten der Art `tipp`).
- `kortex/tipps.py`: ausprobieren und prüfen. Tipps stehen im Tagebuch (`tipps` am Erlebnis), daher gleiches Leben nach einem Neustart. `g.tipps.herkunft(handlung)`: "tipp" oder "selbst".
- An mit `Schalter(tipps="an")`, auf dem Server `--tipps` (nur mit `--post`), im Paket TIPPS=ja (Patch in `../post/tipps/`).
- Geben lässt er sich nicht raten: Das lernt er nur aus eigener Erfahrung (Wunsch des Nutzers).
- Prüfen: `pruefen/test_tipps.py`, messen: `pruefen/tipps_messen.py`, Sätze: `pruefen/tipps_saetze.py <saetze.json>`. Hürde und Ergebnis am Ende von `HUERDEN.md`.

## Zwischenziele und Rezeptwahl (28.12.2026)
- `Gehirn(zwischenziele=[("hat:furnace", 1), ...])`, auf dem Server `--zwischenziel` bzw. ZWISCHENZIELE im Paket: gelten wie ein Fernziel, bis er sie in diesem Leben einmal erreicht hat. Ohne Angabe wie vorher.
- `rezeptwahl` (an): Gibt es mehrere Rezepte für dasselbe (Eichen- oder Birkenbretter), merkt er sich alle und plant mit dem, das am leichtesten zu besorgen ist. Ohne das half Grundwissen in Minecraft beim Planen fast nie.
- Grundwissen aus diesem Stand (Feld `varianten`) kann ein älterer Kern nicht laden.
- Prüfen: `pruefen/test_zwischenziele.py`, `pruefen/test_rezeptwahl.py`. Messung, Server-Plan und Hürde: Ende von `HUERDEN.md`, Auswertung `pruefen/wissen_server.py`. Stand davor: `../sicherung/gemeinsam-2026-12-28-vor-zwischenzielen/`

## Übungswelt, so gefährlich wie der Server
`pruefen/serverwelt.py` ist nach echten Tagebüchern eingestellt (`server_profil.py`, geprüft mit `serverwelt_pruefen.py`, Hürde und Grenzen in HUERDEN.md). Neue Fähigkeiten zuerst dort messen: `python pruefen/serverwelt_messen.py <erste saat> <anzahl> <profil.json>`, Vergleich mit und ohne Schalter wie in `pruefen/rueckblick.py`.

`pruefen/gefahrenwelt.py` ist die Weiterführung: dazu Sturz, Ertrinken und Feuer, er gräbt so oft wie auf dem Server und kommt nicht mehr zu weit. Fünf von sechs Punkten der Prüfung erfüllt; Abbauen misslingt dort zu oft.
**Neue Schalter gegen das Profil vom Server messen** (Vergleichswert und Grenzen am Ende von HUERDEN.md): `python pruefen/gefahrenwelt_messen.py messen 56200 96 3 neu.jsonl server server,schalter=True`, dann `python pruefen/gefahrenwelt_messen.py zeigen neu.jsonl server,schalter=True server`. Prüfen: `pruefen/test_gefahrenwelt.py`.

## Was ein Ding in der Hand bewirkt (Schalter `hand`, eingebaut 30.12.2026, aus)
`kortex/haende.py`: Bei Griffen, die der Körper mit `"haelt": true` meldet, merkt er sich je Ziel und Ding in der Hand, was geschah ("griff:ziel|ding"), probiert Paare aus und plant damit ("in_hand:ding" kommt zuletzt). Was womit wirkt, steht nirgends. Ohne `haelt` und `ich.hand` ändert sich nichts.
- An mit `Schalter(hand=True)`, `--hand`, auf dem Server HAND=Nummern. Dort nur mit EXTRA=nutzen sinnvoll: Sonst bietet der Körper fast nur Werkzeug zum In-die-Hand-Nehmen an, und `nutzen_auf` fehlt.
- **Hürde in der Serverwelt verfehlt** (30.12.2026): findet mehr Wirkungen, kommt aber weniger weit. Nicht einschalten.
- Prüfen: `pruefen/test_haende.py`. Messen: `pruefen/hand_server.py` (Serverwelt), `pruefen/hand_messen.py` (alte Welt). Hürde und Ergebnis am Ende von `HUERDEN.md`, frühere Messung in `../eisen/hand/`.
