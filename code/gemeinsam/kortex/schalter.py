"""Schalter: jeder Bereich von Kortex einzeln an und aus."""
from dataclasses import dataclass


@dataclass
class Schalter:
    """Jeder Bereich einzeln abschaltbar, um zu messen, ob er etwas bringt."""
    gedaechtnis: bool = True
    beduerfnisse: bool = True
    weltmodell: bool = True
    neugier: bool = True
    planung: bool = True
    bremse: bool = True
    vorsicht: bool = True       # Neugier hält Abstand zu Gefährlichem
    satt: bool = True           # satt gescheitertes Essen spricht nicht gegen das Essen
    satt_genau: bool = True     # ... und auch nicht dafür, dass dabei etwas gefehlt hätte
    billig_zuerst: bool = True  # billigste Zutat zuerst holen, kein Pendeln
    aufmerksamkeit: bool = True # reagiert mitten in einer Handlung auf Plötzliches, wenn der Körper es meldet
    gedankenstrom: str = "an"   # "" aus, "still" denkt, redet aber nicht mit
    netze: str = "wachsend"     # "" aus, "wachsend" nur wo Regeln versagen, "immer" überall (Vergleich)
    selbstbild: bool = True     # kennt den eigenen Irrtum und berichtigt mit dem Wagemut zusammen die Schätzungen
    verblassen: float = 0.9     # so viel zählt früheres Gelingen im Selbstbild noch, wenn ein gleicher Fall dazukommt; 1 = wie bisher
    wagemut: object = "allein"  # True, False oder "allein": nur, solange die Aufmerksamkeit nicht mitläuft. Leben zuerst; wie viel Gefahr es annimmt, hängt davon ab, wie sehr es etwas will
    ruhen: bool = True          # Gescheitertes ruht immer länger, Greifbares bekommt ein paar ernsthafte Versuche
    notsuche: bool = True       # weiß es gegen eine Not kein Mittel, sucht es gezielt danach (nur wo der Körper "hilft" meldet)
    stillstand: bool = True     # was mehrmals nacheinander gar nichts ändert, lässt es, bis sich etwas ändert
    pruefend: bool = True       # überprüft vermutete Voraussetzungen auch, wenn es aus Neugier plant
    zufall_pruefen: bool = True # was bloß zufällig daneben stand, hält es nicht für nötig
    oeffner: bool = True        # lernt aus dem, was der Körper als möglich meldet, was dafür nötig ist
    braucht: bool = True        # plant mit dem, was der Körper als nötig meldet ("braucht")
    rezeptwahl: bool = True     # gibt es mehrere Rezepte für dasselbe, plant es mit dem, das am leichtesten geht
    werkzeugsinn: bool = True   # will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet)
    bedrohung: bool = True      # ist ein Angreifer nah, zuerst: fliehen, wehren oder weitermachen (nur wo der Körper sagt, womit)
    fernschuss: bool = True     # nach einem Treffer zählt auch ein entfernter Feind als Angreifer
    geht_genau: bool = True     # was laut Körper jetzt nicht geht, versucht es jetzt nicht, auch wenn es schon einmal klappte
    geht_streng: bool = True    # ... auch nicht, wenn es ein Rezept kennt, aber keinen Weg zum Material
    folge_pruefen: bool = True  # was zur Art der Handlung nicht passt (Hinstellen bringt etwas ein), muss sich erst wiederholen
    geduld: bool = True         # was mehrmals hintereinander scheiterte, ruht immer länger, bis das Fehlende da ist
    hoehen: bool = True         # lernt aus Toden, welche Höhen gefährlich sind, und geht nicht aus bloßer Neugier dorthin
    heimkehr: bool = True       # merkt sich je Höhe, wie oft es von dort lebend heimkam, und geht nicht aus Neugier in eine Falle
    muede: bool = False         # spürt Müdigkeit, wo der Körper "wach" meldet; was dagegen hilft, lernt es (aus: weniger Tode, aber weniger weit)
    sicher: float = 0           # spürt bis so viele Ticks voraus, woran es Gefahr merkt (gelernt), und will dann dorthin, wo es sicherer ist (0 = aus; Hürde bestanden mit 2400, noch aus)
    langeweile: bool = True     # was es selbst für tödlich hält, kommt erst nach allem Langweiligen
    schmerz: float = 200.0      # so viele Sekunden zählt Schaden, der nicht tötet, je ganzes Leben beim Planen und bei der Neugier (0 = gar nicht)
    erwachen: bool = True       # rechnet das Aufwachen nach dem Tod nicht der nächsten Handlung an
    ballast: bool = True        # gibt bei fast vollem Besitz her, was am wenigsten nützt (nur wo der Körper "hilft: platz" meldet)
    muster: bool = True         # schätzt Unbekanntes nach Ähnlichem ein (nur zusammen mit begriffe belegt)
    hand: bool = False          # lernt, was ein Griff bewirkt, je nachdem, was er dabei hält, und nimmt es dafür in die Hand (nur wo der Körper "haelt" und "hand" meldet)
    personen: bool = True       # erkennt andere am Namen, lernt aus dem, was sie tun, und kann etwas geben (nur wo der Körper Namen meldet)
    besitz: bool = True        # lernt, wann es Ärger bringt, sich etwas zu nehmen (nur wo der Körper "nimmt_aus" meldet)
    rufe: bool = False          # lernt aus den Folgen, was ein Zuruf mitten in der Handlung heißt (nur mit personen)
    benennen: bool = False      # lernt, welche Worte zu welcher seiner Handlungen gehören, auch zu später dazugekommenen (nur mit folgen)
    folgen: bool = False        # entscheidet selbst, ob es einer Bitte folgt, je nachdem, was es mit der Person erlebt hat (nur mit personen)
    mitgefuehl: bool = True    # scheut sich, anderen anzutun, was ihm selbst wehtat (nur mit besitz)
    regeln: str = ""            # findet selbst Regeln über Eigenschaften und prüft sie, bevor es sie benutzt (nur mit uebertragen): "" aus, "an", "bewährt" dazu viele kleine Gewichte, die sich ebenso bewähren müssen
    uebertragen: str = ""       # überträgt Gelerntes nach Eigenschaften, die der Körper meldet: "" aus, "an", Vergleich: "gleich" (alle zählen gleich)
    worte: bool = False         # lernt Wörter durch Erleben, wenn der Körper meldet, was gesagt wird
    sagen: bool = False         # ... und sagt selbst etwas, wenn etwas nicht klappt; nur mit worte und wenn der Körper sprechen kann
    tipps: str = ""             # probiert aus, was ihm jemand rät: "" aus, "an", Vergleich: "blind" (glaubt alles, prüft nichts)
    begriffe: str = "und"       # eigene Begriffe: "" aus, "und"
