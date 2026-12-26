# Ein menschenähnliches künstliches Gehirn bauen

26\. Dez. 2026 · @crafttixLP

## Das Wichtigste

Bau kein großes Netz, sondern viele kleine Bereiche rund um einen **begrenzten Arbeitsraum**. Dazu kommen ein Weltmodell für Blöcke, ein Gedächtnis aus zwei Speichern, echter Schlaf und Bedürfnisse, aus denen Gefühle entstehen. Das LLM übernimmt nur die Sprache. Ein fertiges System, das all das vereint, habe ich nicht gefunden.

- **Was es menschenähnlich macht:** nicht ein einzelnes neues Netz, sondern das Zusammenspiel. Es erlebt etwas, ist überrascht, fühlt, merkt es sich, schläft darüber und handelt danach anders.
- **Neue Techniken, die sich lohnen:** Wiederholung in getrennten Schlafblöcken, Lernen aus jedem einzelnen Moment (Stream-x), Schutz vor dem Verlust der Lernfähigkeit und Neugier nach Lernfortschritt.
- **Was du weglassen kannst:** Impulsnetze, Videowelten wie Genie und Rätselnetze wie HRM als Kern.
- **PC oder Miete:** Eine kleine Fassung kannst du nach meiner Schätzung ganz daheim trainieren. Nur das größere Grundtraining läuft gemietet, grob für 16 bis 270 US-Dollar. Danach läuft das Gehirn auf deinem PC mit 12 GB.
- **Eigener Test:** Ein winziges Weltmodell lernte die Regeln einer einfachen Blockwelt fast fehlerfrei. Ohne Wiederholung vergaß es Altes stark, nach kurzem Schlaf war es wieder da.
- **Wichtigste Regel:** Jeder Bereich bekommt einen Schalter und muss beweisen, dass es ohne ihn schlechter läuft.

Fang mit dem Grundgerüst und der kleinen Blockwelt an, nicht mit Minecraft und nicht mit dem Sprechen.

## Was „menschenähnlich“ heißen kann

Erreichbar ist ein Gehirn, das in seinen **Funktionen** dem Menschen ähnelt. Ein Nachbau aus einzelnen Nervenzellen ist es nicht: Von einem menschlichen Gehirn ist bisher nur etwa 1 mm³ so genau kartiert, dass man die Synapsen sieht. Allein die Rohbilder eines ganzen Gehirns bräuchten rund 2 bis 2,8 Zettabyte Speicher ([State of Brain Emulation Report 2025](https://arxiv.org/pdf/2510.15745)).

| Ebene | Was es heißt | Machbar für dich |
| --- | --- | --- |
| Zellen | jedes Neuron und jede Synapse simulieren | nein, nicht einmal für eine Maus |
| Schaltkreise | kleine Netze mit gehirnnahen Lernregeln | ja, als Nebenversuch |
| Funktionen | Bereiche mit derselben Aufgabe wie im Gehirn | ja, das ist der Weg |
| Verhalten | wirkt auf andere wie ein Mensch | teilweise, muss gemessen werden |
| Erleben | fühlt wirklich etwas | nicht beweisbar, nie behaupten |

Für die letzte Zeile gibt es nur Prüflisten. Forschende um Butlin, Long und Bengio haben [Merkmale aus Bewusstseinstheorien](https://arxiv.org/pdf/2308.08708v2) gesammelt, etwa einen begrenzten Arbeitsraum, ein Modell der eigenen Aufmerksamkeit und zielgerichtetes Handeln. Ein System kann diese Punkte erfüllen, ohne dass das Erleben beweist. Für den Aufbau sind sie trotzdem eine gute Vorlage.

## Welche Gesamtarchitektur dem Gehirn am nächsten kommt

Ich habe kein System gefunden, das alle geplanten Bereiche vereint und nachweislich menschenähnlich ist. Es gibt gute Einzelteile. Am besten verbindet sie ein **begrenzter Arbeitsraum**: Viele Bereiche arbeiten parallel, wenige Inhalte gewinnen, und alle Bereiche erfahren davon.

| Ansatz | Was gezeigt wurde | Grenze | Für dich |
| --- | --- | --- | --- |
| [Spaun](https://arxiv.org/pdf/1602.05220) | 2,5 Mio. simulierte Nervenzellen, etwa 20 Hirnbereiche, 8 Aufgaben | fest gebaut, lernt nicht offen weiter | Vorbild für die Bereiche |
| [Arbeitsraum mit Weltmodell](https://arxiv.org/pdf/2502.21142v2) (GW-Dreamer) | brauchte 4- bis 10-mal weniger Übungsschritte als DreamerV3 und kommt mit fehlenden Sinnen zurecht | nur zwei einfache Umgebungen | Kernidee übernehmen |
| [Monty](https://arxiv.org/html/2507.04494) (Thousand Brains) | erkennt 77 Gegenstände durch Abtasten, 93 % auch in neuer Drehung, lernt nacheinander ohne viel Vergessen | nur einzelne Gegenstände | Nebenversuch für 3D-Objekte |
| [AXIOM](https://arxiv.org/pdf/2505.24784) (aktive Inferenz) | lernt einfache Spiele mit höchstens 1,6 Mio. Parametern | Herstellerangabe, verliert in zwei von zehn Spielen, keine unabhängige Bestätigung gefunden | beobachten |
| [BMAM](https://arxiv.org/html/2601.20465) (LLM-Agenten als Hirnbereiche) | Ohne „Hippocampus“ fällt der Wert von 77 auf 53 | Ohne „Stirnhirn“ wird es sogar besser | nicht nachbauen |

### Die wichtigste Warnung: Module, die nichts tun

Eine [Prüfung von 25 „kognitiven Modulen“](https://arxiv.org/pdf/2610.41604) in einem KI-Agenten fand 2026, dass 18 davon das Ergebnis gar nicht erreichen. Sie hießen nur nach Hirnbereichen. Das ist ein einzelner Fall und noch nicht begutachtet, aber genau die Falle, in die ein Projekt wie deines tappen kann.

Daraus folgt die wichtigste Bauregel: **Jeder Bereich bekommt einen Schalter und muss beweisen, dass es ohne ihn schlechter läuft.**

### Was die Bewusstseinsforschung beiträgt

Der Arbeitsraum ist ein guter Bauplan, aber keine bewiesene Theorie. In einem großen Vergleich mit [256 Versuchspersonen](https://pmc.ncbi.nlm.nih.gov/articles/PMC12137136) (Nature, 2025) trafen von beiden führenden Theorien nur einige Vorhersagen zu. Keine hat gewonnen.

### Das LLM nur als Sprachzentrum

Dein Ansatz passt zum Menschen. Das Sprachnetz im Gehirn bleibt bei Sudoku oder beim Nachdenken über andere weitgehend still, und Menschen mit schwerem Sprachverlust können weiter rechnen und planen ([Fedorenko u. a., 2024](https://news.mit.edu/2024/what-is-language-for-0703)).

Ein LLM bringt aber immer Wissen und Denken mit. Sauber getrennt ist es nur, wenn Entscheidung, Gefühl und Erinnerung vorher feststehen und das LLM sie nur noch in Worte fasst.

## Weltmodelle und 3D-Welten wie Minecraft

Lass das Weltmodell Blöcke vorhersagen, keine Bilder. Minecraft liefert die Blöcke direkt, und ein Heim-PC reicht für Videomodelle nicht aus.

### Was andere geschafft haben

| Modell | Ergebnis | Was es für dich heißt |
| --- | --- | --- |
| [DreamerV3](https://arxiv.org/pdf/2301.04104) | findet Diamanten in 0,4 % der Durchgänge, nach 100 Mio. Schritten und 8,9 Tagen auf einer A100 | Der Weg geht, ist in Minecraft aber teuer |
| [Dreamer 4](https://arxiv.org/pdf/2509.24527) | Diamanten in 0,7 %, gelernt nur aus Videos, etwa 2 Mrd. Parameter | nicht nachbaubar |
| [Transformer-Weltmodell](https://arxiv.org/html/2502.01591v3) | 69,7 % der möglichen Belohnung in Craftax-Classic, menschliche Experten 65,0 % | gutes Vorbild, kleine 2D-Welt |
| [Simulus](https://arxiv.org/pdf/2502.11537) | nimmt Raster und Zahlen statt nur Bilder, etwa 94 Stunden auf einer RTX 4090 | am nächsten an deinem Fall, [Code ist offen](https://github.com/leor-c/Simulus) |
| [LeWorldModel](https://arxiv.org/html/2603.19312) | etwa 15 Mio. Parameter, wenige Stunden auf einer Karte | zeigt, dass klein geht, plant aber nur kurz voraus |
| [Genie 3](https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/) | erzeugt begehbare Welten als Video | falsche Art von Modell für ein Gehirn |

Eine Lehre aus dem Transformer-Modell ist besonders wichtig: Das Gehirn darf erst aus Vorgestelltem lernen, wenn das Weltmodell gut genug ist. Ohne diese Wartezeit fiel das Ergebnis dort von 67,4 auf 33,5 %.

### So würde ich es bauen

- **Eingabe:** etwa 17 × 9 × 17 Blöcke um die Figur, dazu Wesen, Inventar und die eigene Handlung.
- **Ausgabe:** nur, was sich ändert. Fast alles bleibt gleich, und das muss kein Netz lernen.
- **Landkarte:** Feste Blöcke stehen in einem normalen Speicher mit „zuletzt gesehen“. So weiß das Gehirn, dass sein Haus noch steht, auch wenn es wegschaut.
- **Unsicherheit:** vier bis fünf Vorhersageköpfe. Sind sie sich uneinig, ist etwas neu. Das ist die Grundlage für Neugier.
- **Vorstellung:** kurze Ausblicke, weil sich Fehler mit jedem Schritt aufschaukeln.

Dass eine dauerhafte 3D-Landkarte lange Vorhersagen verbessert, zeigt auch [PERSIST](https://arxiv.org/html/2603.03482). Dort wurde allerdings auf mehreren Karten trainiert.

### Eigener Versuch

Ich habe die Grundidee klein nachgebaut und fünfmal mit verschiedenen Startwerten laufen lassen. Die Blockwelt hat fallenden Sand, fließendes Wasser, tropfende Lava und brennendes Holz. Das Netz hat nur 113.606 Parameter und lernte gut eine Minute auf zwei Prozessorkernen, ganz ohne Grafikkarte. Geprüft wurde in größeren Welten, die es nie gesehen hatte.

| Mittel aus fünf Läufen | Weltmodell | Einfache Tabelle | „Nichts ändert sich“ |
| --- | --- | --- | --- |
| Alle Blöcke richtig | 99,99 % | 97,1 % | 88,1 % |
| Änderungen getroffen (F1, 1 = perfekt) | 0,999 | 0,863 | 0 |
| Fehler nach 5 vorgestellten Schritten | 0,4 % | 57 % | 100 % |
| Fehler nach 20 vorgestellten Schritten | 1,2 % | 63 % | 100 % |

Die Fehler zählen im Verhältnis zu den Blöcken, die sich wirklich verändert haben. Die Spalte ganz rechts zeigt die Falle: 88 % richtig, ohne irgendetwas verstanden zu haben.

Für den Vergessens-Test lernte ein frisches Netz gleicher Bauart zuerst Welt A (Sand und Wasser), dann Welt B (Lava und Holz):

| Ablauf | Können in A | Können in B |
| --- | --- | --- |
| nur A gelernt | 0,998 | 0,003 |
| dann B, ohne Wiederholung | **0,17** | 0,999 |
| dann B, mit 100 alten Erlebnissen dazwischen | 0,999 | 0,999 |
| dann B, danach kurzer Schlaf | 0,999 | 0,999 |

Ohne Wiederholung ging Welt A fast verloren, je nach Lauf blieben 0,01 bis 0,29. Ein kurzer Schlaf mit je 100 Erinnerungen aus beiden Welten holte alles zurück. Außerdem waren sich mehrere Netze in unbekannten Welten rund 80-mal so uneinig wie in bekannten. Damit ließ sich in diesem Test jede neue Welt von einer bekannten unterscheiden (eine Auswertung mit fünf Netzen).

**Was das nicht beweist:** Die Welt ist klein, ohne Zufall, ganz sichtbar und folgt nur Regeln zwischen Nachbarblöcken. Minecraft hat Wesen, verdeckte Bereiche, Zufall und Fernwirkung. Der Versuch zeigt, dass Aufbau, Messung und Schlaf-Idee zusammenpassen, mehr nicht.

## Gedächtnis, Schlaf und dauerhaftes Lernen

Der beste belegte Bauplan hat zwei Speicher: einen schnellen, der jedes Erlebnis sofort behält, und einen langsamen, der daraus Wissen formt. Im Schlaf wandert das Wichtige vom einen in den anderen. So beschreibt die Forschung auch [Hippocampus und Großhirnrinde](https://web.stanford.edu/~jlmcc/papers/KumaranHassabisMcClelland16FinalMS.pdf).

### Was beim Menschen und bei Mäusen gefunden wurde

- **Schlaf trennt Neu und Alt.** Bei Mäusen werden neue und alte Erinnerungen in [verschiedenen Schlafabschnitten](https://pmc.ncbi.nlm.nih.gov/articles/PMC12107872/) wiederholt (Nature, 2025). Das spricht für getrennte Blöcke statt eines großen Durcheinanders.
- **Vorhersagbares braucht kein Detail.** Im [Modell von Spens und Burgess](https://pmc.ncbi.nlm.nih.gov/articles/PMC10963272/) (2024, mit Code) bleibt nur das Überraschende im Detail erhalten. Das Übliche wird zur Kernaussage.
- **Orte sind das Gerüst.** [Vector-HaSH](https://cenl.ucsd.edu/psych506A/papers/Chandra-sharma-Chaudhuri-Fiete+Episodic-associative-spatial-scaffolds+Nature+2025.pdf) (Nature, 2025) hängt Erinnerungen an eine innere Landkarte. Dadurch bricht das Gedächtnis bei vielen Einträgen nicht zusammen.

### Was in KI-Systemen messbar half

| Technik | Ergebnis | Vorsicht |
| --- | --- | --- |
| Rohe Erlebnisse aufheben und gut durchsuchen | [81 % richtig](https://arxiv.org/html/2603.02473v2), besser als herausgezogene Fakten (77 %) oder Zusammenfassungen (73 %) | Preprint, Fragen zu Gesprächen |
| Mehrere Schichten: roh, Fakten, Überblick | nach 9 Wochen [93 %](https://arxiv.org/pdf/2607.21962), reine Vektorsuche 75 % | eigenes Werkzeug des Autors, erfundene Daten |
| Getrennte Schlafphasen | Bilderkennung steigt von [60 auf 71 %](https://arxiv.org/html/2401.08623) | nur kleine Bildnetze |
| Kurz- und Langzeitpuffer fürs Weltmodell | [Vergessen 0,20 statt 1,22](https://arxiv.org/html/2603.11395v1) in Atari-Spielen | lernt teils langsamer |
| Nur wenige Speicherplätze im LLM ändern | altes Wissen sinkt um [11 % statt 71 %](https://arxiv.org/html/2510.15103v1) | braucht ein besonderes Modell, kein Code gefunden |

Bekannte neue Namen wie Titans, HOPE oder „Language Models Need Sleep“ sind spannend, aber kein Fundament. Der Vorsprung vor dem jeweils besten Vergleich ist meist klein, und offiziellen Code habe ich nicht gefunden.

### Das unterschätzte Problem: Das Netz verlernt das Lernen

Ein Netz, das ständig weiterlernt, vergisst nicht nur. Es verliert auch langsam die Fähigkeit, Neues zu lernen. In einer [Studie](https://arxiv.org/html/2306.13812v3) (Nature, 2024) fiel die Trefferquote über 2.000 Aufgaben von 89 auf 77 %. Das verbreitete Verfahren Adam war dabei besonders anfällig.

Dagegen hilft, regelmäßig kaum benutzte Einheiten neu zu starten. Dafür gibt es [offiziellen Code](https://github.com/shibhansh/loss-of-plasticity). Das ist die technische Entsprechung zu neuen Nervenzellen und genau das, was dein NPC-Gehirn im Schlaf schon im Kleinen macht.

## Lernregeln, Gefühle, Antrieb und Neugier

Die gehirnähnlichsten Lernregeln sind noch nicht die besten. Für den Alltag reicht eine Mischung aus bewährtem Training mit Wiederholung und einem Verfahren, das aus jedem einzelnen Moment lernt.

### Neue Techniken im Vergleich

Die letzte Spalte ist mein Urteil.

| Technik | Gehirnnähe | Stand | Urteil |
| --- | --- | --- | --- |
| Übliches Training (Backprop) mit Wiederholung | gering | ausgereift | nutzen, fürs Weltmodell |
| [Stream-x](https://arxiv.org/pdf/2410.14606): lernt aus jedem Moment, ohne Speicher | mittel | stabil bei Steuerungsaufgaben und Atari | nutzen, fürs Handeln |
| Gewohnheitslernen neben Belohnung ([Nature, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12310545/)) | hoch | bei Mäusen gezeigt, im Modell schneller gelernt | klein ausprobieren |
| [Predictive Coding (µPC)](https://proceedings.neurips.cc/paper_files/paper/2025/file/7ea5ad70c984262c064ee9859f7e5f56-Paper-Conference.pdf) | hoch | bis 128 Schichten, aber nur einfache Bilder | Nebenversuch |
| [Prospective Configuration](https://www.bndu.ox.ac.uk/sites/default/files/uploads/PMC7615830.pdf) | hoch | vergisst weniger, nur winzige Netze | Nebenversuch |
| [Continuous Thought Machine](https://arxiv.org/html/2505.05522v4) | mittel bis hoch | laut Autoren noch vorläufig | Nebenversuch |
| Kleine Rätselnetze [HRM](https://arcprize.org/blog/hrm-analysis) und [TRM](https://arxiv.org/html/2510.04871v1) | gering bis mittel | stark bei Rätseln, die „Hierarchie“ von HRM brachte kaum etwas | nicht als Kern |
| Impulsnetze, z. B. [SpikingBrain](https://arxiv.org/html/2509.05276v3) | hoch | kein belegter Vorteil auf normalen Grafikkarten | weglassen |

### Bedürfnisse: Belohnung ist, wenn ein Mangel kleiner wird

Das klarste Modell stammt von [Keramati und Gutkin](https://pmc.ncbi.nlm.nih.gov/articles/PMC4270100) (2014). Jedes Bedürfnis hat einen Sollwert. Der Antrieb D misst, wie weit der Körper insgesamt davon entfernt ist:

```
D = (Σ |Sollwert − Istwert|^n)^(1/m)      Belohnung r = D vorher − D nachher
```

Essen belohnt also nur, wenn man hungrig ist. Das Gehirn braucht dafür keine erfundenen Punkte von außen.

### Gefühle: Überraschung wird zu Stimmung

Keine Gefühlstheorie hat sich durchgesetzt. Am besten mit Daten von Menschen belegt ist der Zusammenhang zwischen Überraschung und Stimmung, bestätigt bei [18.420 Personen](https://pmc.ncbi.nlm.nih.gov/articles/PMC12315682/). Eine brauchbare Regel liefern [Eldar u. a.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4703769) (2016):

```
δ = r − v      m ← m + η'·(δ − m)      v ← v + η·(δ + f·m)
```

Ist etwas besser als erwartet (δ), steigt die Stimmung m. Gute Stimmung lässt auch das Nächste besser wirken. Einzelne Gefühle wie Ärger oder Stolz kommen darüber als eigene Schicht: Was ist passiert, wer war schuld, kann ich etwas tun?

### Neugier: dorthin, wo Lernen vorangeht

Reine Überraschung ist eine Falle, denn Zufall überrascht immer. Besser ist **Lernfortschritt**: Wo werden meine Vorhersagen gerade besser? Auch [Menschen](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8514490/) scheinen darauf zu achten. Für KI-Agenten half das in [MAGELLAN](https://arxiv.org/pdf/2502.07709), bisher aber nur in einer Textwelt.

### Persönlichkeit und andere Menschen

- **Persönlichkeit gehört nicht ins LLM.** In [1.200 Gesprächen](https://arxiv.org/pdf/2609.24532) drifteten gespielte Charaktere langsam weg. Erinnerungen im Prompt bremsten das nur. Speichere Charakterzüge als Werte, die sich durch Erlebnisse langsam ändern.
- **Erinnern, Nachdenken und Planen wirken menschlicher.** Mit allen drei wurden [Generative Agents](https://arxiv.org/pdf/2304.03442) als glaubwürdiger bewertet (29,9) als ohne (21,2). Ihre Suchformel ist einfach: wie frisch, wie wichtig, wie passend.
- **Über jede Person ein eigenes Bild führen.** LLMs sagen oft richtig voraus, was andere tun, [handeln dann aber nicht danach](https://arxiv.org/pdf/2412.19726). Das Gehirn braucht deshalb ein eigenes, gespeichertes Modell je Person.
- **Kindheit:** Einen Beleg, dass eine nachgebaute Kindheit besser lernt, habe ich nicht gefunden. Steigende Schwierigkeit ist trotzdem sinnvoll.

## Empfohlener Aufbau

In jedem Moment schlagen alle Bereiche etwas vor. Der Arbeitsraum lässt nur das Wichtigste gewinnen, danach wird geplant, gewählt und gehandelt.

*Diagram: Alle Bereiche treffen sich im Arbeitsraum, das LLM spricht nur (Aufbau des Gehirns · 13 Bereiche um einen Arbeitsraum)*

Welten und Apps · Blockwelt, Minecraft, Chat in Stammtisch\
handelt\
spricht\
Thalamus · lässt nur Wichtiges durch\
Arbeitsraum · wenige Plätze, Inhalte konkurrieren, · der Gewinner geht an alle Bereiche\
Hippocampus · merkt sich jedes Erlebnis\
Großhirnrinde · formt langsam Wissen\
Weltmodell · stellt sich Folgen vor\
Amygdala · Gefühle und Stimmung\
Hypothalamus · Bedürfnisse und Antrieb\
Selbst und andere · wer bin ich, was wollen sie\
Schlaf · wiederholt, festigt, · vergisst, räumt auf\
Botenstoffe · regeln Lerntempo, · Neugier und Geduld\
Stirnhirn · plant, prüft, bremst Impulse\
Basalganglien · wählen die Handlung\
Sprachzentrum (LLM) · fasst nur in Worte

### Welche Technik in welchen Bereich kommt

Die Zuordnung ist meine Empfehlung aus den Quellen oben. Als Ganzes hat sie noch niemand getestet.

| Bereich | Technik | Lernt durch |
| --- | --- | --- |
| Thalamus | Punktzahl aus Überraschung, Neuheit, Gefühl und Bedürfnis | anfangs feste Regel, später kleines Netz |
| Arbeitsraum | begrenzte Plätze, Wettbewerb, Meldung an alle | keine, ist eine Regel |
| Hippocampus | Datenbank mit rohen Erlebnissen, Wort- und Bedeutungssuche | einmal erleben genügt |
| Großhirnrinde | Fakten mit Gültigkeitszeitraum und Verweis auf die Erlebnisse | Schlaf |
| Weltmodell | Netz, das Veränderungen vorhersagt, dazu eine feste Landkarte | Training mit Wiederholung |
| Amygdala | Stimmungsregel und Bewertung von Ereignissen | jede Überraschung |
| Hypothalamus | Bedürfnisse mit Sollwerten | feste Regel |
| Selbst und andere | Karteikarte je Person mit Sicherheit | Vorhersagefehler über Menschen |
| Botenstoffe | Regler für Lerntempo, Neugier, Geduld | feste Regel, immer mit Vergleich |
| Stirnhirn | mehrere Pläne im Weltmodell durchspielen | Erfolg der Pläne |
| Basalganglien | Belohnungslernen mit Stream-x, dazu Gewohnheiten | jeder Moment |
| Sprachzentrum | fertiges LLM, austauschbar | gar nicht, bleibt gleich |
| Schlaf | sieben Schritte, siehe unten | steuert das Lernen der anderen |

### Eine Nacht in sieben Schritten

1. **Sichern:** kompletter Zustand, damit man zurück kann.
2. **Neues wiederholen:** die wichtigsten Erlebnisse des Tages, daraus Fakten ziehen.
3. **Altes wiederholen:** in einem eigenen Block, abwechselnd mit Schritt 2.
4. **Trainieren:** Weltmodell und Handeln mit gemischten alten und neuen Erlebnissen.
5. **Träumen:** Erlebnisse neu zusammensetzen. Träume werden markiert und nie als Tatsache gespeichert.
6. **Aufräumen:** Unwichtiges nach hinten reihen, kaum benutzte Netzteile neu starten. Rohe Erlebnisse werden nie gelöscht.
7. **Aufwachtest:** feste Fragen und Aufgaben. Ist es schlechter als gestern, wird Schritt 1 zurückgeladen.

In Schritt 4 muss auch das **Handeln** wiederholt werden, nicht nur das Weltmodell. In einem [Test von 2026](https://huggingface.co/papers/2607.19749.md) blieb das Weltmodell stabil, während die Handlungssteuerung das Alte vergaß.

## Umsetzung Schritt für Schritt

Fang klein auf deinem PC an. Miete erst dann eine Karte, wenn die kleine Fassung die einfachen Vergleiche schlägt. Sonst zahlst du für ein Modell, das nichts gelernt hat.

### Was gemietet und was daheim läuft

Die Größen und Zeiten sind meine Schätzung aus veröffentlichten Beispielen.

|  | Daheim von Anfang an | Grundtraining gemietet, dann daheim |
| --- | --- | --- |
| Größe des Weltmodells | 10 bis 30 Mio. Parameter | 50 bis 150 Mio. Parameter |
| Trainingszeit | etwa 1 bis 5 Tage | etwa 50 bis 300 Stunden |
| Kosten | nur Strom | etwa 16 bis 270 US-Dollar auf einer RTX 4090 |
| Danach am PC | läuft und lernt weiter | läuft, nur ein kleiner Teil lernt weiter |

Eine RTX 4090 kostet laut [Preisvergleich](https://computeprices.com/providers/vast/gpus/rtx4090) bei Vast 0,32 bis 0,53 US-Dollar pro Stunde, bei [RunPod](https://www.runpod.io/pricing) 0,89 US-Dollar (Stand Dezember 2026, ohne Speicher und Steuer). Eine A100 mit 80 GB kostet bei RunPod 2,09 US-Dollar.

Vor dem Mieten gilt: alles daheim mit wenig Daten durchtesten, alle 10 bis 15 Minuten sichern und einmal absichtlich abbrechen. Private Chats und API-Keys gehören nie auf eine gemietete Maschine.

### Werkzeuge

| Teil | Empfehlung | Warum |
| --- | --- | --- |
| Eigene Netze | [PyTorch 2.16.0](https://pypi.org/project/torch/) mit Python 3.12 oder 3.13 | aktuell seit 17. Dezember 2026 |
| Sprachzentrum | [Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B) oder [Gemma 4 12B](https://huggingface.co/google/gemma-4-12B-it) über Ollama | 6,6 bis 8 GB, freie Lizenz |
| Bedeutungssuche | [BGE-M3](https://wz-it.com/en/blog/best-embedding-models-german/) auf dem Prozessor | gute deutsche Werte, braucht keine Grafikkarte |
| Speicher | SQLite mit [sqlite-vec](https://github.com/asg017/sqlite-vec/releases) | eine Datei, leicht zu sichern |
| Minecraft | [Mineflayer](https://github.com/PrismarineJS/mineflayer) | unterstützt 1.21, liest Blöcke aus |
| Live-Ansicht | [Rerun](https://github.com/rerun-io/rerun/releases) | echte und vorgestellte Welt nebeneinander |
| Übungswelt | eigene Blockwelt, dazu [Craftax](https://github.com/MichaelTMatthews/Craftax) als Prüfstein | sehr schnell, bekannte Vergleichswerte |

In 12 GB passen Sprachmodell und Gehirn zusammen, aber kein großes Training daneben. Trainiert wird deshalb im Schlaf, wenn das Sprachmodell entladen ist.

### Ein Moment im Gehirn

```python
while lebt:
    reize      = thalamus.filtern(welt.beobachten())
    fehler     = weltmodell.vergleichen(erwartet, reize)   # Überraschung
    gefuehl.aktualisieren(fehler, beduerfnisse)
    vorschlaege = [b.vorschlagen() for b in bereiche if b.eingeschaltet]
    inhalt     = arbeitsraum.wettbewerb(vorschlaege)       # wenige Plätze
    for b in bereiche: b.mitteilen(inhalt)
    plan       = stirnhirn.planen(inhalt, weltmodell)      # im Kopf ausprobieren
    handlung   = basalganglien.waehlen(plan, gewohnheiten)
    erwartet   = weltmodell.vorhersagen(reize, handlung)
    hippocampus.merken(reize, handlung, gefuehl, fehler)
    welt.handeln(handlung)                                  # Sprechen läuft nebenher
```

Die Schleife läuft etwa 5- bis 10-mal pro Sekunde. Das Sprachmodell darf sie nie aufhalten.

### Reihenfolge

Die Hürden sind meine Vorschläge. Leg sie fest, bevor du baust, sonst biegt man sie sich später zurecht.

1. **Grundgerüst:** Takt, Ereignisprotokoll, Sichern, einfache Ansicht. *Bestanden:* läuft 24 Stunden und übersteht 100 harte Abbrüche ohne Verlust.
2. **Blockwelt und kleines Weltmodell.** *Bestanden:* sagt in nie gesehenen Welten Veränderungen besser voraus als „nichts ändert sich“ und als eine einfache Tabelle, auch über 5 und 20 Schritte.
3. **Gedächtnis.** *Bestanden:* findet nach 30 Tagen mindestens 80 % eigener Testfragen und erfindet höchstens 5 %. Der Test läuft nebenher, der nächste Schritt muss nicht warten.
4. **Bedürfnisse, Gefühle, Arbeitsraum.** *Bestanden:* Jeder Bereich verändert das Verhalten messbar, wenn man ihn abschaltet.
5. **Handeln, Vorstellen, Neugier.** *Bestanden:* löst Aufgaben mit Vorstellung mindestens 20 Prozentpunkte öfter als ohne.
6. **Schlaf.** *Bestanden:* Neues bleibt, Altes sinkt höchstens um 10 %, und es ist besser als ohne Schlaf.
7. **Großes Grundtraining** auf der gemieteten Karte. *Bestanden:* schlägt das kleine Modell in unbekannten Welten.
8. **Minecraft.** *Bestanden:* findet nach Hause, überlebt eine Nacht, baut eine Spitzhacke und nutzt Gelerntes in einer neuen Welt.
9. **Sprache und Stammtisch.** *Bestanden:* mindestens 20 Personen ziehen es im Blindtest einem reinen Chatbot vor.

Minecraft kommt so spät, weil dort Zeit knapp ist. Schnellere Serverticks [beschleunigen Spieler nicht](https://minecraft.wiki/w/Commands/tick). Bei 5 Entscheidungen pro Sekunde dauert eine Million Schritte rund 55 Stunden.

## Risiken und offene Fragen

Das größte Risiko ist nicht die Technik, sondern Selbsttäuschung: Ein gutes LLM lässt jedes Gehirn klug wirken, auch wenn dahinter nichts passiert.

| Risiko | Gegenmittel |
| --- | --- |
| Bereiche tun nichts | Schalter für jeden Bereich, Vergleich mit und ohne |
| 99 % richtig, aber nichts gelernt | nur veränderte Blöcke zählen |
| Neues löscht Altes | alte Erlebnisse mitlernen, Aufwachtest |
| Träume werden zu falschen Erinnerungen | markieren, nie als Tatsache speichern |
| Neugier hängt an Zufall fest | Lernfortschritt statt Überraschung |
| Stimmung schaukelt sich hoch | Grenzen und Rückkehr zum Normalwert |
| Alles auf einmal bauen | ein Bereich nach dem anderen |

### Menschen, die damit reden

- **Abhängigkeit:** In einer vierwöchigen [Studie mit 981 Personen](https://arxiv.org/pdf/2503.17473) ging mehr tägliche Nutzung mit mehr Einsamkeit und Abhängigkeit einher. Ob die Nutzung die Ursache ist, bleibt offen. Das Gehirn soll deshalb nie Schuldgefühle machen oder jemanden zum Bleiben drängen.
- **Offenheit:** Gibst du es an andere weiter, müssen sie wissen, dass sie mit einer KI reden. Die [EU-Regeln dazu](https://commission.europa.eu/news-and-media/news/safer-and-more-transparent-ai-2026-08-02_en) gelten seit 2. August 2026. Für rein private Nutzung gibt es Ausnahmen, eine Rechtsberatung ist das hier nicht.
- **Ehrlichkeit:** „Simulierte Gefühle“ stimmt. „Es fühlt wirklich“ lässt sich nicht belegen.

### Was ich nicht klären konnte

- ob Blockdaten statt Bilder das Lernen in 3D-Welten messbar billiger machen (keine saubere Vergleichsstudie gefunden, mein eigener Versuch spricht nur für eine einfache Welt)
- wie viel Grafikspeicher und Zeit das große Weltmodell daheim genau braucht
- wie gut Qwen3.5-9B und Gemma 4 12B wirklich Deutsch können
- ob es schon ein fertiges, kleines Minecraft-Weltmodell mit Blockdaten gibt
- ob der ganze Aufbau zusammen funktioniert, denn das hat noch niemand gezeigt

Viele Arbeiten von 2026 sind Preprints, also noch nicht begutachtet. Prüfe Zahlen im Original, bevor du dich darauf stützt.
