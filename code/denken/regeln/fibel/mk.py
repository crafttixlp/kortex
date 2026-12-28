import json,collections
D={}
D['du']="""
ich schlafe lange|du schläfst lange
ich lese ein buch|du liest ein buch
ich fahre nach berlin|du fährst nach berlin
ich habe einen hund|du hast einen hund
ich bin heute müde|du bist heute müde
ich muss jetzt gehen|du musst jetzt gehen
ich arbeite im büro|du arbeitest im büro
ich warte auf den bus|du wartest auf den bus
ich rede mit meiner mutter|du redest mit deiner mutter
ich finde meinen schlüssel nicht|du findest deinen schlüssel nicht
ich bade das baby|du badest das baby
ich lese die zeitung|du liest die zeitung
ich reise gern ans meer|du reist gern ans meer
ich tanze mit dir|du tanzt mit mir
ich sitze auf dem sofa|du sitzt auf dem sofa
ich heize das zimmer|du heizt das zimmer
ich lächle oft|du lächelst oft
ich sammle alte münzen|du sammelst alte münzen
ich bügle mein hemd|du bügelst dein hemd
ich wandere in den bergen|du wanderst in den bergen
ich füttere meine katze|du fütterst deine katze
ich ändere meinen plan|du änderst deinen plan
ich stehe früh auf|du stehst früh auf
ich kaufe im supermarkt ein|du kaufst im supermarkt ein
ich rufe dich morgen an|du rufst mich morgen an
ich ziehe meine jacke an|du ziehst deine jacke an
ich räume mein zimmer auf|du räumst dein zimmer auf
ich sehe abends fern|du siehst abends fern
ich schlafe schnell ein|du schläfst schnell ein
ich lade dich ein|du lädst mich ein
ich nehme den regenschirm mit|du nimmst den regenschirm mit
ich fange morgen an|du fängst morgen an
ich möchte klavier lernen|du möchtest klavier lernen
ich habe pizza gegessen|du hast pizza gegessen
ich bin nach hause gelaufen|du bist nach hause gelaufen
ich will ein eis essen|du willst ein eis essen
ich kann gut schwimmen|du kannst gut schwimmen
ich darf heute lange aufbleiben|du darfst heute lange aufbleiben
ich soll mein zimmer putzen|du sollst dein zimmer putzen
ich mag meinen neuen lehrer|du magst deinen neuen lehrer
ich werde bald arzt|du wirst bald arzt
ich weiß die antwort|du weißt die antwort
ich esse einen apfel|du isst einen apfel
ich gebe dir das geld|du gibst mir das geld
ich helfe meinem vater|du hilfst deinem vater
ich nehme ein taxi|du nimmst ein taxi
ich spreche sehr gut englisch|du sprichst sehr gut englisch
ich treffe meine freunde|du triffst deine freunde
ich vergesse oft meine brille|du vergisst oft deine brille
ich werfe den ball|du wirfst den ball
ich sterbe vor hunger|du stirbst vor hunger
ich trete gegen den ball|du trittst gegen den ball
ich halte deine hand|du hältst meine hand
ich rate dir davon ab|du rätst mir davon ab
ich laufe jeden morgen|du läufst jeden morgen
ich trage meinen koffer|du trägst deinen koffer
ich wasche mir die haare|du wäschst dir die haare
ich backe einen kuchen|du backst einen kuchen
ich fange den fisch|du fängst den fisch
ich schlage die sahne|du schlägst die sahne
ich grabe ein loch|du gräbst ein loch
ich lasse mein auto stehen|du lässt dein auto stehen
ich stoße mich am tisch|du stößt dich am tisch
ich empfehle dir diesen film|du empfiehlst mir diesen film
ich stehle keine äpfel|du stiehlst keine äpfel
ich befehle meinem hund nichts|du befiehlst deinem hund nichts
ich breche die schokolade|du brichst die schokolade
ich steche mir in den finger|du stichst dir in den finger
ich erschrecke bei lautem donner|du erschrickst bei lautem donner
ich messe den tisch|du misst den tisch
ich gehe gern ins kino|du gehst gern ins kino
ich komme aus köln|du kommst aus köln
ich wohne in einer kleinen stadt|du wohnst in einer kleinen stadt
ich trinke meinen kaffee schwarz|du trinkst deinen kaffee schwarz
ich koche heute suppe|du kochst heute suppe
ich spiele mit meinem bruder|du spielst mit deinem bruder
ich male ein bild|du malst ein bild
ich singe im chor|du singst im chor
ich schreibe meiner oma|du schreibst deiner oma
ich höre gern musik|du hörst gern musik
ich kaufe mir neue schuhe|du kaufst dir neue schuhe
ich suche mein handy|du suchst dein handy
ich brauche deine hilfe|du brauchst meine hilfe
ich liebe meine familie|du liebst deine familie
ich lerne für die prüfung|du lernst für die prüfung
ich frage den verkäufer|du fragst den verkäufer
ich antworte dir später|du antwortest mir später
ich öffne das fenster|du öffnest das fenster
ich zeichne einen baum|du zeichnest einen baum
ich rechne die aufgabe|du rechnest die aufgabe
ich atme tief ein|du atmest tief ein
ich begegne meinem nachbarn|du begegnest deinem nachbarn
ich miete eine wohnung|du mietest eine wohnung
ich schneide das brot|du schneidest das brot
ich leide unter der hitze|du leidest unter der hitze
ich sende dir ein foto|du sendest mir ein foto
ich reite auf einem pferd|du reitest auf einem pferd
ich biete dir meinen platz an|du bietest mir deinen platz an
ich heiße anna|du heißt anna
ich grüße meine nachbarin|du grüßt deine nachbarin
ich putze mir die zähne|du putzt dir die zähne
ich setze mich neben dich|du setzt dich neben mich
ich niese sehr laut|du niest sehr laut
ich gieße die blumen|du gießt die blumen
ich schließe die tür ab|du schließt die tür ab
ich küsse mein kind|du küsst dein kind
ich beiße in den apfel|du beißt in den apfel
ich klettere auf den baum|du kletterst auf den baum
ich feiere meinen geburtstag|du feierst deinen geburtstag
ich segle über den see|du segelst über den see
ich wechsle das thema|du wechselst das thema
ich freue mich auf den sommer|du freust dich auf den sommer
ich beeile mich sehr|du beeilst dich sehr
ich erinnere mich an dich|du erinnerst dich an mich
ich fühle mich nicht gut|du fühlst dich nicht gut
ich wünsche mir ein fahrrad|du wünschst dir ein fahrrad
ich ärgere mich über meinen chef|du ärgerst dich über deinen chef
ich interessiere mich für kunst|du interessierst dich für kunst
ich dusche mich kalt|du duschst dich kalt
ich steige in den zug ein|du steigst in den zug ein
ich hole dich am bahnhof ab|du holst mich am bahnhof ab
ich mache das licht aus|du machst das licht aus
ich höre mit dem rauchen auf|du hörst mit dem rauchen auf
ich bringe meine schwester mit|du bringst deine schwester mit
ich gehe heute abend aus|du gehst heute abend aus
ich komme bald zurück|du kommst bald zurück
ich werfe den müll weg|du wirfst den müll weg
ich lese dir etwas vor|du liest mir etwas vor
ich gebe meine hausaufgaben ab|du gibst deine hausaufgaben ab
ich sehe heute gut aus|du siehst heute gut aus
ich fahre um acht los|du fährst um acht los
ich trockne mein haar|du trocknest dein haar
ich rette den kleinen vogel|du rettest den kleinen vogel
ich schütte den saft aus|du schüttest den saft aus
ich binde mir die schuhe|du bindest dir die schuhe
ich lande in hamburg|du landest in hamburg
ich verstehe mein problem|du verstehst dein problem
ich denke oft an dich|du denkst oft an mich
ich bleibe bei mir zu hause|du bleibst bei dir zu hause
ich sehe mich im spiegel|du siehst dich im spiegel
ich habe meinen pass vergessen|du hast deinen pass vergessen
ich bin in meinem garten|du bist in deinem garten
ich muss meine oma besuchen|du musst deine oma besuchen
ich habe gut geschlafen|du hast gut geschlafen
ich werde dir schreiben|du wirst mir schreiben
ich kann dich nicht hören|du kannst mich nicht hören
ich will mein geld zurück|du willst dein geld zurück
ich gehe mit meinem hund spazieren|du gehst mit deinem hund spazieren
ich lerne meinen text auswendig|du lernst deinen text auswendig
ich drehe mich um|du drehst dich um
ich merke mir den namen|du merkst dir den namen
ich nähe einen knopf an|du nähst einen knopf an
ich rudere ans ufer|du ruderst ans ufer
ich paddle über den fluss|du paddelst über den fluss
ich schüttle den baum|du schüttelst den baum
ich klingle an der tür|du klingelst an der tür
ich zittere vor kälte|du zitterst vor kälte
ich flüstere dir etwas zu|du flüsterst mir etwas zu
ich schwitze in meinem pullover|du schwitzt in deinem pullover
ich tausche mein zimmer|du tauschst dein zimmer
ich pflanze eine rose|du pflanzt eine rose
ich schenke dir meine uhr|du schenkst mir deine uhr
ich zahle meine miete|du zahlst deine miete
ich schwimme im see|du schwimmst im see
ich fliege nach spanien|du fliegst nach spanien
ich rieche an der rose|du riechst an der rose
ich ziehe bald um|du ziehst bald um
ich verliere nie meinen mut|du verlierst nie deinen mut
ich gewinne das spiel|du gewinnst das spiel
ich beginne mit meiner arbeit|du beginnst mit deiner arbeit
ich springe ins wasser|du springst ins wasser
ich rufe meinen hund|du rufst deinen hund
ich liege in meinem bett|du liegst in deinem bett
ich stehe neben dir|du stehst neben mir
ich lüge dich nie an|du lügst mich nie an
ich schiebe mein rad|du schiebst dein rad
ich hebe die kiste hoch|du hebst die kiste hoch
ich schreie ganz laut|du schreist ganz laut
ich tue mein bestes|du tust dein bestes
ich kenne deinen bruder|du kennst meinen bruder
ich nenne dir meinen namen|du nennst mir deinen namen
ich renne zur haltestelle|du rennst zur haltestelle
ich streite mit meinem freund|du streitest mit deinem freund
ich pfeife ein lied|du pfeifst ein lied
ich greife nach meiner tasse|du greifst nach deiner tasse
ich schweige lieber|du schweigst lieber
ich steige auf die leiter|du steigst auf die leiter
ich bitte dich um rat|du bittest mich um rat
ich betrete mein büro|du betrittst dein büro
ich blase die kerze aus|du bläst die kerze aus
ich fresse wie ein löwe|du frisst wie ein löwe
ich laufe schnell weg|du läufst schnell weg
ich rutsche auf dem eis aus|du rutschst auf dem eis aus
ich mische die karten|du mischst die karten
ich schmelze die butter|du schmilzt die butter
ich helfe dir beim umzug|du hilfst mir beim umzug
ich ärgere meine schwester|du ärgerst deine schwester
ich lächle dich an|du lächelst mich an
ich angle am teich|du angelst am teich
ich bastle mit meinen kindern|du bastelst mit deinen kindern
"""
D['frage']="""
du gehst gern ins kino|gehst du gern ins kino?
du hast einen hund|hast du einen hund?
du bist heute müde|bist du heute müde?
du schläfst lange|schläfst du lange?
du liest ein buch|liest du ein buch?
du fährst nach berlin|fährst du nach berlin?
du stehst früh auf|stehst du früh auf?
du kaufst heute ein|kaufst du heute ein?
du rufst mich morgen an|rufst du mich morgen an?
du möchtest klavier lernen|möchtest du klavier lernen?
du hast pizza gegessen|hast du pizza gegessen?
du kannst gut schwimmen|kannst du gut schwimmen?
du isst gern fisch|isst du gern fisch?
du hilfst deinem vater|hilfst du deinem vater?
du sprichst deutsch|sprichst du deutsch?
du nimmst den bus|nimmst du den bus?
du wohnst in köln|wohnst du in köln?
du trinkst deinen kaffee schwarz|trinkst du deinen kaffee schwarz?
du spielst fußball|spielst du fußball?
du kommst mit uns|kommst du mit uns?
du siehst abends fern|siehst du abends fern?
du magst deinen lehrer|magst du deinen lehrer?
du weißt die antwort|weißt du die antwort?
du musst jetzt gehen|musst du jetzt gehen?
du willst ein eis|willst du ein eis?
du darfst lange aufbleiben|darfst du lange aufbleiben?
du arbeitest heute|arbeitest du heute?
du wartest schon lange|wartest du schon lange?
du findest deine brille nicht|findest du deine brille nicht?
du tanzt gern|tanzt du gern?
du sammelst briefmarken|sammelst du briefmarken?
du wanderst im urlaub|wanderst du im urlaub?
du räumst dein zimmer auf|räumst du dein zimmer auf?
du hörst mir zu|hörst du mir zu?
du liebst deine familie|liebst du deine familie?
du brauchst meine hilfe|brauchst du meine hilfe?
du bist nach hause gelaufen|bist du nach hause gelaufen?
du freust dich auf den sommer|freust du dich auf den sommer?
du fühlst dich nicht gut|fühlst du dich nicht gut?
du erinnerst dich an mich|erinnerst du dich an mich?
du wäschst dein auto|wäschst du dein auto?
du backst einen kuchen|backst du einen kuchen?
du läufst jeden morgen|läufst du jeden morgen?
du gibst mir das salz|gibst du mir das salz?
du vergisst mich nicht|vergisst du mich nicht?
du triffst heute deine freunde|triffst du heute deine freunde?
du holst mich ab|holst du mich ab?
du bringst kuchen mit|bringst du kuchen mit?
du lädst uns ein|lädst du uns ein?
du schreibst deiner oma|schreibst du deiner oma?
du kochst heute abend|kochst du heute abend?
du hast gut geschlafen|hast du gut geschlafen?
du gehst mit dem hund raus|gehst du mit dem hund raus?
du hast hunger|hast du hunger?
du bist schon fertig|bist du schon fertig?
du kennst meinen bruder|kennst du meinen bruder?
du verstehst die frage|verstehst du die frage?
du fährst mit dem rad|fährst du mit dem rad?
du putzt dir die zähne|putzt du dir die zähne?
du wirst bald vater|wirst du bald vater?
"""
D['weil']="""
ich bin heute müde|weil ich heute müde bin
ich habe einen hund|weil ich einen hund habe
ich gehe gern ins kino|weil ich gern ins kino gehe
ich stehe früh auf|weil ich früh aufstehe
ich möchte klavier lernen|weil ich klavier lernen möchte
ich muss noch arbeiten|weil ich noch arbeiten muss
ich habe pizza gegessen|weil ich pizza gegessen habe
der hund ist krank|weil der hund krank ist
wir fahren in den urlaub|weil wir in den urlaub fahren
meine schwester hat geburtstag|weil meine schwester geburtstag hat
er liest gern bücher|weil er gern bücher liest
sie kommt heute an|weil sie heute ankommt
das wetter ist schön|weil das wetter schön ist
die sonne scheint|weil die sonne scheint
es regnet stark|weil es stark regnet
mein vater kocht das essen|weil mein vater das essen kocht
die kinder schlafen schon|weil die kinder schon schlafen
ich kaufe heute ein|weil ich heute einkaufe
du rufst mich an|weil du mich anrufst
der zug fährt gleich ab|weil der zug gleich abfährt
wir sehen abends fern|weil wir abends fernsehen
ich kann nicht schlafen|weil ich nicht schlafen kann
er will arzt werden|weil er arzt werden will
sie hat ihren schlüssel verloren|weil sie ihren schlüssel verloren hat
die katze sitzt am fenster|weil die katze am fenster sitzt
mein bruder spielt fußball|weil mein bruder fußball spielt
ihr seid zu spät|weil ihr zu spät seid
ich freue mich auf dich|weil ich mich auf dich freue
das kind hat hunger|weil das kind hunger hat
die oma backt einen kuchen|weil die oma einen kuchen backt
der bus kommt nicht|weil der bus nicht kommt
ich räume mein zimmer auf|weil ich mein zimmer aufräume
wir haben keine zeit|weil wir keine zeit haben
du bist mein freund|weil du mein freund bist
er ist nach hause gegangen|weil er nach hause gegangen ist
meine mutter arbeitet im krankenhaus|weil meine mutter im krankenhaus arbeitet
die blumen brauchen wasser|weil die blumen wasser brauchen
ich lerne für die prüfung|weil ich für die prüfung lerne
sie zieht bald um|weil sie bald umzieht
der laden ist geschlossen|weil der laden geschlossen ist
ich darf nicht rauchen|weil ich nicht rauchen darf
wir wollen früh losfahren|weil wir früh losfahren wollen
mein auto ist kaputt|weil mein auto kaputt ist
er trinkt keinen kaffee|weil er keinen kaffee trinkt
die nachbarn feiern eine party|weil die nachbarn eine party feiern
ich habe lange gewartet|weil ich lange gewartet habe
das essen schmeckt gut|weil das essen gut schmeckt
du hast mir geholfen|weil du mir geholfen hast
der winter ist kalt|weil der winter kalt ist
unser lehrer ist sehr nett|weil unser lehrer sehr nett ist
ich sehe schlecht|weil ich schlecht sehe
sie spricht drei sprachen|weil sie drei sprachen spricht
wir sind sehr glücklich|weil wir sehr glücklich sind
das baby weint die ganze nacht|weil das baby die ganze nacht weint
mein onkel wohnt in wien|weil mein onkel in wien wohnt
ich muss zum zahnarzt gehen|weil ich zum zahnarzt gehen muss
er steht spät auf|weil er spät aufsteht
die straße ist glatt|weil die straße glatt ist
ich nehme den schirm mit|weil ich den schirm mitnehme
ihr macht zu viel lärm|weil ihr zu viel lärm macht
sie möchte tanzen lernen|weil sie tanzen lernen möchte
der akku ist leer|weil der akku leer ist
meine eltern kommen zu besuch|weil meine eltern zu besuch kommen
ich fühle mich nicht wohl|weil ich mich nicht wohl fühle
es ist schon dunkel|weil es schon dunkel ist
wir haben den zug verpasst|weil wir den zug verpasst haben
die suppe ist zu heiß|weil die suppe zu heiß ist
ich esse kein fleisch|weil ich kein fleisch esse
er hat viel geld gespart|weil er viel geld gespart hat
mein freund lädt mich ein|weil mein freund mich einlädt
der himmel ist grau|weil der himmel grau ist
ich will gesund bleiben|weil ich gesund bleiben will
sie ist im garten|weil sie im garten ist
wir gehen heute aus|weil wir heute ausgehen
du kannst gut singen|weil du gut singen kannst
die schule fängt bald an|weil die schule bald anfängt
ich vermisse meine heimat|weil ich meine heimat vermisse
das licht ist noch an|weil das licht noch an ist
mein chef ruft gerade an|weil mein chef gerade anruft
ich bin beim sport gewesen|weil ich beim sport gewesen bin
die milch ist sauer|weil die milch sauer ist
er kann nicht kommen|weil er nicht kommen kann
wir müssen sparen|weil wir sparen müssen
ich liebe den frühling|weil ich den frühling liebe
der arzt hat heute frei|weil der arzt heute frei hat
sie sieht sehr müde aus|weil sie sehr müde aussieht
meine tochter wird heute sechs|weil meine tochter heute sechs wird
ich habe mein handy vergessen|weil ich mein handy vergessen habe
unsere heizung funktioniert nicht|weil unsere heizung nicht funktioniert
ich fahre lieber mit dem rad|weil ich lieber mit dem rad fahre
"""
W="""der hund|den hund
der mann|den mann
der baum|den baum
der ball|den ball
der zug|den zug
der alte turm|den alten turm
der kleine junge|den kleinen jungen
der rote apfel|den roten apfel
der große see|den großen see
der neue lehrer|den neuen lehrer
die katze|die katze
die lampe|die lampe
die blaue vase|die blaue vase
die alte kirche|die alte kirche
die junge frau|die junge frau
das haus|das haus
das kind|das kind
das kleine boot|das kleine boot
das neue auto|das neue auto
das rote fahrrad|das rote fahrrad
ein hund|einen hund
ein stern|einen stern
ein vogel|einen vogel
ein brief|einen brief
ein großer fisch|einen großen fisch
ein kleiner frosch|einen kleinen frosch
ein alter mann|einen alten mann
ein schwarzer koffer|einen schwarzen koffer
ein bunter drachen|einen bunten drachen
eine blume|eine blume
eine brücke|eine brücke
eine alte lampe|eine alte lampe
eine kleine maus|eine kleine maus
eine schöne insel|eine schöne insel
ein buch|ein buch
ein pferd|ein pferd
ein kleines haus|ein kleines haus
ein altes schloss|ein altes schloss
ein weißes schaf|ein weißes schaf
mein bruder|meinen bruder
mein vater|meinen vater
mein neuer nachbar|meinen neuen nachbarn
mein schlüssel|meinen schlüssel
meine schwester|meine schwester
meine alte schule|meine alte schule
mein zimmer|mein zimmer
mein neues handy|mein neues handy
dein onkel|deinen onkel
dein garten|deinen garten
dein hut|deinen hut
dein alter teddy|deinen alten teddy
deine mutter|deine mutter
deine neue jacke|deine neue jacke
dein bett|dein bett
dein schönes kleid|dein schönes kleid
kein löwe|keinen löwen
kein parkplatz|keinen parkplatz
kein freier stuhl|keinen freien stuhl
keine wolke|keine wolke
kein licht|kein licht
der bär|den bären
der student|den studenten
der polizist|den polizisten
ein elefant|einen elefanten
ein mensch|einen menschen
der herr|den herrn
der könig|den könig
der schnelle hase|den schnellen hasen
ein junger arzt|einen jungen arzt
die gelbe blume|die gelbe blume
das große schiff|das große schiff
ein dicker kater|einen dicken kater
eine lange schlange|eine lange schlange
ein grünes blatt|ein grünes blatt
mein kleiner cousin|meinen kleinen cousin
der bunte schmetterling|den bunten schmetterling
ein runder tisch|einen runden tisch
die weiße wand|die weiße wand
das warme feuer|das warme feuer
ein hoher berg|einen hohen berg"""
D['wen']="\n".join("das ist "+a+"|ich sehe "+b for a,b in (l.split('|') for l in W.split('\n')))
V="""ein hund|hunde
eine katze|katzen
ein baum|bäume
ein haus|häuser
ein kind|kinder
ein buch|bücher
ein auto|autos
eine blume|blumen
ein apfel|äpfel
ein tisch|tische
ein stuhl|stühle
ein bett|betten
eine tür|türen
ein fenster|fenster
ein schlüssel|schlüssel
ein löffel|löffel
eine gabel|gabeln
ein messer|messer
ein teller|teller
eine tasse|tassen
ein glas|gläser
eine flasche|flaschen
ein topf|töpfe
eine pfanne|pfannen
ein schrank|schränke
ein sofa|sofas
eine lampe|lampen
ein bild|bilder
eine uhr|uhren
ein spiegel|spiegel
ein teppich|teppiche
ein kissen|kissen
eine decke|decken
ein handtuch|handtücher
eine seife|seifen
eine bürste|bürsten
ein kamm|kämme
ein hemd|hemden
eine hose|hosen
ein rock|röcke
ein kleid|kleider
eine jacke|jacken
ein mantel|mäntel
ein schuh|schuhe
ein stiefel|stiefel
eine socke|socken
eine mütze|mützen
ein hut|hüte
ein gürtel|gürtel
ein schal|schals
ein handschuh|handschuhe
eine brille|brillen
ein ring|ringe
eine kette|ketten
ein koffer|koffer
eine tasche|taschen
ein rucksack|rucksäcke
ein ball|bälle
eine puppe|puppen
ein spiel|spiele
ein roller|roller
ein fahrrad|fahrräder
ein zug|züge
ein bus|busse
ein schiff|schiffe
ein boot|boote
ein flugzeug|flugzeuge
ein motorrad|motorräder
ein wagen|wagen
eine straße|straßen
eine brücke|brücken
ein weg|wege
ein platz|plätze
eine stadt|städte
ein dorf|dörfer
ein land|länder
eine kirche|kirchen
eine schule|schulen
ein turm|türme
ein schloss|schlösser
eine burg|burgen
ein garten|gärten
ein park|parks
ein wald|wälder
ein berg|berge
ein fluss|flüsse
ein see|seen
eine insel|inseln
ein stein|steine
eine wolke|wolken
ein stern|sterne
ein blatt|blätter
ein ast|äste
eine wurzel|wurzeln
eine wiese|wiesen
ein feld|felder
ein vogel|vögel
ein fisch|fische
ein pferd|pferde
eine kuh|kühe
ein schwein|schweine
ein schaf|schafe
eine ziege|ziegen
ein huhn|hühner
ein hahn|hähne
eine ente|enten
eine gans|gänse
eine maus|mäuse
eine ratte|ratten
ein hase|hasen
ein fuchs|füchse
ein wolf|wölfe
ein bär|bären
ein löwe|löwen
ein tiger|tiger
ein elefant|elefanten
ein affe|affen
eine giraffe|giraffen
ein zebra|zebras
ein frosch|frösche
eine schlange|schlangen
eine biene|bienen
eine fliege|fliegen
eine spinne|spinnen
eine ameise|ameisen
ein käfer|käfer
eine birne|birnen
eine banane|bananen
eine kirsche|kirschen
eine pflaume|pflaumen
eine erdbeere|erdbeeren
eine zitrone|zitronen
eine orange|orangen
eine tomate|tomaten
eine gurke|gurken
eine kartoffel|kartoffeln
eine zwiebel|zwiebeln
eine karotte|karotten
eine nuss|nüsse
ein ei|eier
ein brot|brote
ein brötchen|brötchen
ein kuchen|kuchen
eine torte|torten
eine wurst|würste
eine suppe|suppen
ein saft|säfte
ein mann|männer
eine frau|frauen
ein junge|jungen
ein mädchen|mädchen
ein baby|babys
ein bruder|brüder
eine schwester|schwestern
ein vater|väter
eine mutter|mütter
eine tochter|töchter
ein sohn|söhne
ein onkel|onkel
eine tante|tanten
ein freund|freunde
eine freundin|freundinnen
eine lehrerin|lehrerinnen
ein lehrer|lehrer
ein arzt|ärzte
ein bäcker|bäcker
ein student|studenten
eine hand|hände
ein fuß|füße
ein arm|arme
ein bein|beine
ein auge|augen
ein ohr|ohren
eine nase|nasen
ein zahn|zähne
ein finger|finger
ein kopf|köpfe
ein herz|herzen
ein knie|knie
ein heft|hefte
ein stift|stifte
ein brief|briefe
eine zeitung|zeitungen
ein lied|lieder
ein wort|wörter
eine frage|fragen
ein handy|handys
ein radio|radios
ein foto|fotos
ein kino|kinos
ein hotel|hotels
ein museum|museen
ein nest|nester
ein zelt|zelte
ein korb|körbe
eine kerze|kerzen
ein eimer|eimer
ein hammer|hämmer
ein nagel|nägel
eine leiter|leitern"""
rows=[l.split('|') for l in V.split('\n')][:200]
D['viele']="\n".join(a+"|zwei "+b for a,b in rows)
out=[]
for art,t in D.items():
    for l in t.strip().split('\n'):
        a,b=l.split('|'); out.append((art,a,b))
need={'du':200,'frage':60,'weil':90,'wen':80,'viele':200}
c=collections.Counter(o[0] for o in out)
print(c, len([l for l in V.split('\n')]), len({a.split()[1] for a,b in rows}), len({(o[0],o[1]) for o in out})==len(out))
have=collections.Counter(); 
with open('fibel.jsonl','w') as f:
    for art,a,b in out:
        have[art]+=1
        if have[art]<=need[art]: f.write(json.dumps({"art":art,"von":a,"zu":b},ensure_ascii=False)+"\n")
chk=[json.loads(l) for l in open('fibel.jsonl')]
print(collections.Counter(x['art'] for x in chk))
bad=[x for x in chk if not 2<=len(x['von'].split())<=9 or not 2<=len(x['zu'].split())<=9 or x['von']!=x['von'].lower() or x['zu']!=x['zu'].lower()]
print(bad)
