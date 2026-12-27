# Projekt: Künstliches Gehirn (Arbeitstitel „Kortex“)

Du baust mit mir ein eigenständiges Projekt: ein dauerhaft laufendes, lernendes künstliches Gehirn nach dem Vorbild des Menschen. Lies diesen Auftrag ganz, bevor du etwas tust. Lies danach den Forschungsbericht `Bericht.md` (gleicher Inhalt mit Schaubild: `Bericht.pdf`). Einzelheiten und Quellen stehen in `forschungsnotizen/`. Antworte auf Deutsch, kurz und ohne Wiederholungen.

## 1. Was ich mir vorstelle

Ein Gehirn, das nicht nur antwortet, sondern lebt: Es nimmt wahr, fühlt, erinnert sich, denkt von selbst, will etwas, probiert aus, irrt sich, schläft, träumt und wird mit der Zeit jemand Eigenes.

- Es läuft ständig weiter, auch wenn niemand mit ihm redet.
- **Das Gehirn entscheidet, ein Sprachmodell (LLM) ist nur das Sprachzentrum.** Es versteht Texte und formuliert Sätze. Es entscheidet nicht, was gefühlt, gewollt oder getan wird.
- Es hat Eigensinn. Persönlichkeit, Vorlieben und Ziele entstehen aus Erfahrung und werden nicht fertig hineingeschrieben.
- Es versteht 3D-Welten wie Minecraft: Es kann sich vorstellen, was passiert, bevor es handelt.
- Verschiedene „Körper“ docken an dasselbe Gehirn an: Chat-Personen, Minecraft-Figuren, später anderes.
- Ein Gehirn darf wachsen. Kein künstlicher Deckel, aber Ungenutztes wird im Schlaf abgebaut.

Ehrlichkeit gehört dazu: Wir bauen Funktionen nach, keine Nervenzellen, und behaupten nicht, dass es wirklich fühlt.

## 2. Aufbau

Jeder Bereich ist ein eigenes Modul mit klarer Schnittstelle, einzeln testbar und einzeln abschaltbar.

| Bereich | Aufgabe |
|---|---|
| Thalamus | sammelt Reize, wählt aus, was wichtig ist |
| Arbeitsgedächtnis | wenige Plätze, um die Inhalte konkurrieren; der Gewinner wird allen Bereichen mitgeteilt |
| Hippocampus | Erlebnisse schnell speichern, nach Bedeutung, Ort, Zeit und Gefühl wiederfinden; innere Landkarte |
| Großhirnrinde | festigt langsam Wissen und Begriffe aus vielen Erlebnissen |
| Weltmodell | sagt voraus, was als Nächstes passiert (Abschnitt 3) |
| Amygdala | Gefühle, färbt Erinnerungen und Aufmerksamkeit |
| Hypothalamus | Bedürfnisse wie Energie, Nähe, Neugier, Sicherheit |
| Basalganglien | Gewohnheiten, Auswahl von Handlungen, Lernen aus Belohnung |
| Stirnhirn | Ziele, Pläne, Impulse bremsen, sich selbst prüfen |
| Selbstmodell | wer bin ich, was kann ich, wie sicher bin ich |
| Modell anderer | was jemand vermutlich weiß, will und fühlt |
| Sprachzentrum | LLM über austauschbare Anbindung |
| Botenstoffe | regeln Lerntempo, Neugier und Geduld der anderen Bereiche |
| Schlaf | Erlebnisse wiederholen, festigen, vergessen, neu verknüpfen, träumen |

**Takt:** schnell (Reflexe und Wahrnehmung), mittel (Gedanken und Entscheidungen), langsam (Stimmung und Ziele), Schlaf. Das LLM darf keinen Takt aufhalten.

**Vorgaben aus der Forschung (Stand Dezember 2026), Abweichungen bitte begründen:**

- **Arbeitsraum:** wenige Plätze, Wettbewerb, Meldung an alle. Er ist die Mitte des Systems.
- **Hippocampus:** rohe Erlebnisse nie löschen. Fakten und Zusammenfassungen sind eine zusätzliche Schicht mit Verweis auf die Quelle. Suche: Wörter plus Bedeutung, danach neu sortieren.
- **Bedürfnisse:** Belohnung ist, wenn ein Mangel kleiner wird (Keramati und Gutkin 2014): D = (Σ|Sollwert − Istwert|^n)^(1/m), Belohnung = D vorher − D nachher.
- **Stimmung:** gleitender Mittelwert der Überraschung δ = r − v (Eldar u. a. 2016), mit Grenzen und Rückkehr zum Normalwert. Einzelne Gefühle entstehen darüber aus Bewertung: Was ist passiert, wer war schuld, kann ich etwas tun?
- **Neugier:** Lernfortschritt statt bloßer Überraschung, sonst bleibt es am Zufall hängen.
- **Handeln:** Lernen aus jedem Moment (Stream-x, mit offiziellem Code) plus ein kleiner Gewohnheitsteil.
- **Schlaf:** Neues und Altes in getrennten, abwechselnden Blöcken wiederholen. Auch das Handeln wiederholen, nicht nur das Weltmodell. Träume markieren und nie als Tatsache speichern. Danach Aufwachtest, bei Verschlechterung zurück zum gesicherten Stand.
- **Dauerlernen:** Gegen den Verlust der Lernfähigkeit kaum benutzte Einheiten neu starten (Continual Backprop). Tote Einheiten und Gewichtsgrößen mitprotokollieren.
- **Persönlichkeit und Bild von anderen** liegen als Werte und Karteikarten im Gehirn, nicht im LLM.
- **Nicht als Kern verwenden:** Impulsnetze, HRM/TRM, Titans/HOPE, Video-Weltmodelle wie Genie. Als Nebenversuch erlaubt: Predictive Coding, Continuous Thought Machine, Monty.

**Antrieb zum Lernen:** Jeder Bereich sagt voraus und lernt aus dem Fehler. Überraschung steuert Aufmerksamkeit, Neugier und wie stark etwas gespeichert wird.

## 3. Weltmodell (World Model) für 3D-Welten

Das Gehirn lernt ein inneres Modell der Welt und benutzt es, um im Kopf auszuprobieren.

**Eingabe:** zuerst strukturierte Daten statt Bilder, also Blöcke rund um die Figur, Gegenstände, Lebewesen, eigene Lage, Inventar und die eigene Handlung. Bilder sind eine spätere Ausbaustufe.

**Was es können soll, in dieser Reihenfolge:**

1. **Vorhersagen:** Was ändert sich im nächsten Schritt? Sand fällt, Wasser fließt, abgebaute Blöcke verschwinden, es wird Nacht.
2. **Folgen verstehen:** Was passiert, wenn *ich* das tue?
3. **Objekte behalten:** Hinter der Wand ist noch die Kuh, auch wenn ich sie nicht sehe.
4. **Raum verstehen:** Landkarte, Wege, Höhlen, innen und außen, Wiederfinden.
5. **Vorstellen:** mehrere Schritte im Kopf durchspielen und den besten Plan wählen.
6. **Neugier:** dorthin gehen, wo die Vorhersage unsicher ist und etwas zu lernen ist, nicht zu reinem Rauschen.
7. **Übertragen:** Gelerntes in einer neuen, unbekannten Welt nutzen.

**Ansatz:** kleines Netz, das aus der Umgebung und der eigenen Handlung vorhersagt, **welche Zellen sich ändern**. Feste Blöcke stehen in einer gewöhnlichen 3D-Landkarte mit „zuletzt gesehen“, das Netz muss sie nicht lernen. Mehrere Vorhersageköpfe zeigen, wo es unsicher ist. Als Vorbild dienen DreamerV3 und Transformer-Weltmodelle auf Craftax (Dedieu u. a. 2025, Simulus).

**Messregel:** Zähle nur Zellen, die sich ändern. Vergleiche immer mit „nichts ändert sich“ und mit einer einfachen Tabelle aus Block, Block darunter, Block darüber und Handlung. Ein erster Versuch dazu liegt in `kortex-versuch/`: Blockwelt, Netz, beide Vergleiche und ein Vergessens-Test. Er zeigt, dass der Weg in einer einfachen Welt funktioniert, mehr nicht.

**Welten über eine gemeinsame Schnittstelle** (`beobachten`, `handeln`, `zurücksetzen`):

- zuerst eine eigene, sehr schnelle kleine Blockwelt ohne Grafik zum Trainieren und Messen
- danach Minecraft Java 1.21.1 auf einem lokalen Testserver
- später weitere 3D-Welten

## 4. Was es schon gibt

- **freeTheNpcs** (JavaScript): lernende Dorfbewohner mit Netz, Begriffen, eigenen Regeln, Gefühlen, Vorhaben, Schlaf und Weltmodell für Bedürfnisse, dazu eine Minecraft-Anbindung. Lies vor allem `docs/GEHIRN.md` und `src/core/gehirn/`.
- **Stammtisch** (Android-App): Chat-Personen mit einer angepassten Fassung davon. Lies `assets/mind.js`, `hirn.js`, `leben.js`, `klug.js`.
- **Hanvil:** mein eigenes Sprachmodell, das ich selbst trainiere. Es könnte später das Sprachzentrum werden.

freeTheNpcs und Stammtisch liegen als Kopie in `vorhandene-projekte/`. Nach Hanvil fragst du mich. Übernimm bewährte Ideen, nicht blind den Code. Ändere in diesen Projekten nichts.

**Was wir dabei gelernt haben:**

- Kleine Sprachmodelle werden schlechter, wenn sie zu viele Anweisungen bekommen. Gib dem LLM nur das Ergebnis des Gehirns in wenigen Zeilen.
- Ohne genug Neugier probiert ein Netz vieles nie aus. In einem Test wurden in 40 Tagen nie Witze versucht.
- Ein Weltmodell muss immer gegen einfache Vergleiche gemessen werden, sonst merkt man nicht, dass es kaum etwas gelernt hat.

## 5. Technik

- **PC:** CachyOS Linux, RTX 4070 Super (12 GB VRAM), i7-14700K, 64 GB RAM. Hier läuft und lernt das Gehirn im Alltag. Alles muss in 12 GB passen.
- **Gemietete Grafikkarte:** nur für das Grundtraining des großen Weltmodells, und erst wenn die kleine Fassung daheim die Vergleiche schlägt. Regelmäßig sichern, Abbruch vorher testen, keine privaten Chats oder API-Keys auf gemietete Maschinen.
- **Später:** Dauerbetrieb auf meinem Server möglich, deshalb Training und Betrieb trennen. Der Betrieb soll dort notfalls ohne Grafikkarte laufen, dann mit kleinerem Sprachmodell.
- **Sprache:** Python 3.12 oder 3.13 mit aktuellem PyTorch, außer du hast einen guten Grund dagegen.
- **Vorschlag für Teile:** SQLite mit sqlite-vec als Speicher, BGE-M3 auf dem Prozessor für die Bedeutungssuche, Mineflayer für Minecraft, Rerun für die Ansicht, Qwen3.5-9B oder Gemma 4 12B über Ollama als Sprachzentrum. Prüfe vorher, ob es Neueres gibt.
- **LLM:** austauschbar (Ollama lokal oder API). Alles muss auch ohne LLM laufen und testbar sein.
- **Zustand:** jederzeit speicherbar, nach Absturz oder Neustart lebt dasselbe Gehirn weiter. Automatische Sicherungen mit Versionsnummer.
- **Mehrere Gehirne** gleichzeitig, sauber getrennt.
- **Anbindung:** lokale Schnittstelle, über die Apps Reize schicken und Handlungen abholen. Standardmäßig nur vom eigenen Rechner erreichbar. Die Mistress-App spricht schon Protokoll v1, siehe `anschluss/PROTOKOLL.md`. Bleib dazu verträglich oder sag mir vorher, was sich ändern muss.
- API-Keys nie in den Code oder ins Repo.

## 6. Live-Ansicht

Eine lokale Webseite, auf der ich dem Gehirn zusehen kann:

- welcher Bereich gerade aktiv ist
- Gedankenstrom, Gefühle, Bedürfnisse, Ziele
- was es erwartet hat und was wirklich passiert ist
- in 3D: links die echte Welt, rechts was es sich vorstellt
- warum es sich so entschieden hat
- Knöpfe: anhalten, schneller, schlafen lassen, sichern

## 7. Etappen

Nach jeder Etappe läuft etwas, das ich ausprobieren kann. Die nächste beginnt erst, wenn die Messung bestanden ist und ich zustimme.

| Etappe | Inhalt | Bestanden, wenn |
|---|---|---|
| 0 | Plan, Schnittstellen, Entscheidungen | ich den Plan freigebe |
| 1 | Takt, Ereignisprotokoll, Speichern, einfache Live-Ansicht | es 24 Stunden läuft und 100 harte Abbrüche ohne Verlust übersteht |
| 2 | Blockwelt und kleines Weltmodell | es in unbekannten Welten beide Vergleiche schlägt, auch über 5 und 20 Schritte |
| 3 | Hippocampus und Großhirnrinde | es nach 30 Tagen mindestens 80 % eigener Testfragen findet und höchstens 5 % erfindet (der Test läuft nebenher, Etappe 4 darf nach 3 guten Tagen beginnen) |
| 4 | Bedürfnisse, Gefühle, Arbeitsraum, Botenstoffe | jeder Bereich das Verhalten messbar verändert, wenn man ihn abschaltet |
| 5 | Handeln, Vorstellen, Neugier | es Aufgaben mit Vorstellung mindestens 20 Prozentpunkte öfter löst als ohne |
| 6 | Schlaf und Dauerlernen | Altes höchstens um 10 % sinkt und es besser ist als ohne Schlaf |
| 7 | großes Grundtraining auf gemieteter Karte | es das kleine Modell in unbekannten Welten schlägt |
| 8 | Minecraft | es nach Hause findet, eine Nacht überlebt, eine Spitzhacke baut und Gelerntes in einer neuen Welt nutzt |
| 9 | Sprache, Stammtisch, mehrere Gehirne, Hanvil testen | mindestens 20 Personen es im Blindtest einem reinen Chatbot vorziehen |

## 8. So arbeiten wir

- **Messen statt behaupten.** Zu jeder Fähigkeit gehört ein Test mit Vergleich, mehreren Startwerten und Testdaten, die nicht im Training waren. Schalte Bereiche einzeln ab und zeig, ob sie wirklich etwas bringen. Was nichts bringt, fliegt raus. 2026 fand eine Prüfung eines KI-Agenten, dass 18 von 25 „kognitiven Modulen“ das Ergebnis nie erreichten. Das darf uns nicht passieren: Jeder Bereich bekommt vom ersten Tag an einen Schalter.
- **Lege Hürden vor dem Bauen fest** und ändere sie nicht nachträglich, damit es besser aussieht.
- **Sag mir ehrlich, wenn etwas nicht klappt** oder nur so aussieht, als wäre es schlau. Täusche nichts mit fest eingebauten Sätzen oder dem LLM vor.
- **Klein anfangen.** Erst die einfachste Fassung, die funktioniert, dann ausbauen.
- **Erkläre Fachbegriffe kurz.** Ich kann ein wenig Python und Java, bin aber kein KI-Forscher.
- **Teile Aufgaben auf**, wenn Helfer verfügbar sind: kleine Modelle für Einfaches, große nur für Schwieriges.
- **Halte `STAND.md` aktuell** (was läuft, was gemessen wurde, was als Nächstes kommt) und `ENTSCHEIDUNGEN.md` (was und warum), damit eine neue Sitzung sofort weitermachen kann.
- **Frag vorher**, bevor du etwas löschst, Geld ausgibst, etwas veröffentlichst oder länger als eine Stunde trainierst.
- **Grenzen des Gehirns:** Es handelt nur in den Welten und Apps, die ich anschließe. Kein eigener Zugriff auf Dateien, Shell oder Internet, und es ändert seinen eigenen Programmcode nicht. Anhalten geht immer.
- **Umgang mit Menschen:** Es drängt niemanden zum Bleiben, macht keine Schuldgefühle und gibt sich auf Nachfrage immer als KI zu erkennen.

## 9. Dein erster Schritt

Schreib noch keinen Code. Mach Etappe 0:

1. Fass in höchstens 10 Sätzen zusammen, was du verstanden hast.
2. Stell mir höchstens 5 Fragen, die den Aufbau wirklich verändern.
3. Lies die vorhandenen Projekte und den Versuch in `kortex-versuch/`. Prüfe, ob es seit Dezember 2026 etwas Neues gibt, das den Plan ändert.
4. Leg mir einen Plan vor: Ordnerstruktur, Schnittstellen zwischen den Bereichen, Größe und Trainingsbedarf des Weltmodells (klein daheim, groß gemietet), die größten Risiken und Etappe 1 im Detail.
5. Sag offen, was an meiner Vorstellung unrealistisch ist, und schlag vor, was am nächsten herankommt.

Warte dann auf mein Okay.
