"""Schalter: jeder Bereich von Kortex einzeln an und aus. Die einzige Liste dafür.

Hier steht zu jedem Schalter: Standard, Bedeutung, wie man ihn auf der Kommandozeile und in einstellungen.txt setzt, was er
braucht und was Messungen ergaben. kortex/steuerung.py, pterodactyl/start.py und SCHALTER.md richten sich danach.

python kortex/schalter.py                     schreibt SCHALTER.md neu
python kortex/schalter.py server              zeigt die Einstellungen eines Profils

pterodactyl/start.py lädt diese Datei allein, ohne den Kern. Darum hier nur die Standardbibliothek.
"""
import sys
from dataclasses import dataclass, field, fields, replace
from pathlib import Path

BESTANDEN, VERFEHLT, OFFEN = "bestanden", "verfehlt", "offen"


def _s(standard, was, uebung=OFFEN, server=OFFEN, befund="", **weg):
    """Ein Schalter.
    standard   Wert im Kern, also in Übungswelten; zugleich das Profil "versuch"
    uebung, server, befund   was Messungen in Übungswelten und auf dem echten Server ergaben (Einzelheiten in HUERDEN.md)
    befehl     Angabe für kortex.steuerung; damit gilt der Wert `gesetzt`, ohne sie `sonst`
    umgebung   Name in einstellungen.txt: "ja", bei je="nummern" die Nummern der Kortexe ("2,4").
               Ohne `befehl` liest die Steuerung ihn selbst.
    braucht    wirkt nur, wenn diese Schalter auch an sind"""
    return field(default=standard, metadata={"was": was, "uebung": uebung, "server": server, "befund": befund,
                                             "gesetzt": True, "sonst": False, "je": "ja", "befehl": "", "umgebung": "", "braucht": (), **weg})


@dataclass
class Schalter:
    """Jeder Bereich einzeln abschaltbar, um zu messen, ob er etwas bringt."""
    gedaechtnis: bool = _s(True, "merkt sich, wo es etwas gesehen hat")
    beduerfnisse: bool = _s(True, "spürt Hunger, Gefahr und anderes und kümmert sich darum")
    weltmodell: bool = _s(True, "lernt, was eine Handlung braucht und bewirkt, und plant damit")
    neugier: bool = _s(True, "probiert von sich aus Neues")
    planung: bool = _s(True, "plant mehrere Schritte hintereinander")
    bremse: bool = _s(True, "lässt, was es wahrscheinlich umbringt")
    vorsicht: bool = _s(True, "Neugier hält Abstand zu Gefährlichem")
    satt: bool = _s(True, "satt gescheitertes Essen spricht nicht gegen das Essen")
    satt_genau: bool = _s(True, "... und auch nicht dafür, dass dabei etwas gefehlt hätte",
        BESTANDEN, OFFEN, "Kein Maß belegt schlechter (27.12.)")
    billig_zuerst: bool = _s(True, "billigste Zutat zuerst holen, kein Pendeln")
    aufmerksamkeit: bool = _s(True, "reagiert mitten in einer Handlung auf Plötzliches, wenn der Körper es meldet",
        BESTANDEN, OFFEN, "Weniger Tode; mit dem Wagemut zusammen verfehlt (27.12.)",
        befehl="--ohne-aufmerksamkeit", gesetzt=False, sonst=True)
    gedankenstrom: str = _s("an", "\"\" aus, \"still\" denkt, redet aber nicht mit",
        BESTANDEN, OFFEN, "Kleiner Nutzen: Ziele früher erreicht, Meilensteine nicht belegt",
        befehl="--gedankenstrom", gesetzt="an", sonst="")
    netze: str = _s("wachsend", "\"\" aus, \"wachsend\" nur wo Regeln versagen, \"immer\" überall (Vergleich)")
    selbstbild: bool = _s(True, "kennt den eigenen Irrtum und berichtigt mit dem Wagemut zusammen die Schätzungen",
        VERFEHLT, OFFEN, "Kennt sich besser, allein kein belegter Nutzen (27.12.)")
    verblassen: float = _s(0.9, "so viel zählt früheres Gelingen im Selbstbild noch, wenn ein gleicher Fall dazukommt; 1 = wie bisher",
        BESTANDEN, OFFEN, "An echten Tagebüchern nur nachgespielt (27.12.)")
    wagemut: object = _s("allein", "True, False oder \"allein\": nur, solange die Aufmerksamkeit nicht mitläuft. Leben zuerst; wie viel Gefahr es annimmt, hängt davon ab, wie sehr es etwas will",
        BESTANDEN, OFFEN, "Weniger Tode (27.12.)")
    ruhen: bool = _s(True, "Gescheitertes ruht immer länger, Greifbares bekommt ein paar ernsthafte Versuche",
        BESTANDEN, OFFEN, "Gemeinsam mit notsuche gemessen (27.12.)")
    notsuche: bool = _s(True, "weiß es gegen eine Not kein Mittel, sucht es gezielt danach (nur wo der Körper \"hilft\" meldet)",
        BESTANDEN, OFFEN, "Gemeinsam mit ruhen gemessen (27.12.)")
    stillstand: bool = _s(True, "was mehrmals nacheinander gar nichts ändert, lässt es, bis sich etwas ändert",
        OFFEN, OFFEN, "Fehlerbehebung ohne Hürde, in der Übungswelt wirkungslos (27.12.)")
    pruefend: bool = _s(True, "überprüft vermutete Voraussetzungen auch, wenn es aus Neugier plant",
        BESTANDEN, OFFEN, "Gemeinsam mit zufall_pruefen gemessen (27.12.)")
    zufall_pruefen: bool = _s(True, "was bloß zufällig daneben stand, hält es nicht für nötig",
        BESTANDEN, OFFEN, "Gemeinsam mit pruefend gemessen (27.12.)")
    oeffner: bool = _s(True, "lernt aus dem, was der Körper als möglich meldet, was dafür nötig ist",
        BESTANDEN, OFFEN, "Findet öfter zum Stein zurück (27.12.)")
    braucht: bool = _s(True, "plant mit dem, was der Körper als nötig meldet (\"braucht\")",
        BESTANDEN, OFFEN, "Mehr Stufen (27.12.)")
    rezeptwahl: bool = _s(True, "gibt es mehrere Rezepte für dasselbe, plant es mit dem, das am leichtesten geht",
        OFFEN, OFFEN, "Ohne Hürde, nur an Server-Tagebüchern nachgerechnet (28.12.)")
    werkzeugsinn: bool = _s(True, "will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet)",
        BESTANDEN, OFFEN, "Öfter eine Eisenspitzhacke (27.12.)")
    bedrohung: bool = _s(True, "ist ein Angreifer nah, zuerst: fliehen, wehren oder weitermachen (nur wo der Körper sagt, womit)",
        BESTANDEN, VERFEHLT, "Übung: eine von zwei Hürden bestanden; Server zweimal versucht (28.12.)",
        befehl="--bedrohung", umgebung="BEDROHUNG", je="nummern")
    fernschuss: bool = _s(True, "nach einem Treffer zählt auch ein entfernter Feind als Angreifer",
        BESTANDEN, VERFEHLT, "Server nur zusammen mit bedrohung geprüft (28.12.)",
        braucht=("bedrohung",))
    geht_genau: bool = _s(True, "was laut Körper jetzt nicht geht, versucht es jetzt nicht, auch wenn es schon einmal klappte",
        BESTANDEN, OFFEN, "Weniger vergebliche Handlungen (27.12.)")
    geht_streng: bool = _s(True, "... auch nicht, wenn es ein Rezept kennt, aber keinen Weg zum Material",
        BESTANDEN, OFFEN, "Kein Schaden, praktisch ohne Wirkung (27.12.)")
    folge_pruefen: bool = _s(True, "was zur Art der Handlung nicht passt (Hinstellen bringt etwas ein), muss sich erst wiederholen",
        BESTANDEN, OFFEN, "Server: weniger Wiederholungen, aber der Körper war auch neu (28.12.)")
    geduld: bool = _s(True, "was mehrmals hintereinander scheiterte, ruht immer länger, bis das Fehlende da ist",
        BESTANDEN, OFFEN, "Server: weniger Wiederholungen, aber der Körper war auch neu (28.12.)")
    hoehen: bool = _s(True, "lernt aus Toden, welche Höhen gefährlich sind, und geht nicht aus bloßer Neugier dorthin",
        BESTANDEN, OFFEN, "Weniger Tode in gefährlicher Tiefe (28.12.)")
    heimkehr: bool = _s(True, "merkt sich je Höhe, wie oft es von dort lebend heimkam, und geht nicht aus Neugier in eine Falle",
        BESTANDEN, OFFEN, "Server nur vorher und nachher verglichen, ohne Hürde (28.12.)",
        braucht=("hoehen",))
    muede: bool = _s(False, "spürt Müdigkeit, wo der Körper \"wach\" meldet; was dagegen hilft, lernt es (aus: weniger Tode, aber weniger weit)",
        VERFEHLT, OFFEN, "Weniger Tode, aber weniger Meilensteine (28.12.)",
        befehl="--muede")
    sicher: float = _s(0, "spürt bis so viele Ticks voraus, woran es Gefahr merkt (gelernt), und will dann dorthin, wo es sicherer ist (0 = aus; Hürde bestanden mit 2400, noch aus)",
        BESTANDEN, OFFEN, "3. Fassung mit Unterschlupf; Server-Versuch verschoben (28.12.)",
        befehl="--sicher", gesetzt=2400, sonst=0, umgebung="SICHER", je="nummern")
    langeweile: bool = _s(True, "was es selbst für tödlich hält, kommt erst nach allem Langweiligen",
        BESTANDEN, OFFEN, "Kleine Welt, dort ohne Tode (28.12.)",
        befehl="--langeweile")
    schmerz: float = _s(200.0, "so viele Sekunden zählt Schaden, der nicht tötet, je ganzes Leben beim Planen und bei der Neugier (0 = gar nicht)",
        BESTANDEN, VERFEHLT, "Server: 6,5 statt 6,9 Tode je Stunde, nicht belegt (30.12.)",
        befehl="--schmerz", gesetzt=200.0, sonst=0.0, umgebung="SCHMERZ", je="nummern")
    erwachen: bool = _s(True, "rechnet das Aufwachen nach dem Tod nicht der nächsten Handlung an",
        OFFEN, OFFEN, "Fehlerkorrektur, nur Test, keine Messung")
    ballast: bool = _s(True, "gibt bei fast vollem Besitz her, was am wenigsten nützt (nur wo der Körper \"hilft: platz\" meldet)",
        BESTANDEN, VERFEHLT, "Server-Prüfung 29.12.: 78 statt 90 Prozent; dort im Körper aus")
    muster: bool = _s(True, "schätzt Unbekanntes nach Ähnlichem ein (nur zusammen mit begriffe belegt)",
        BESTANDEN, OFFEN, "Nur zusammen mit begriffe belegt",
        befehl="--begriffe")
    hand: bool = _s(False, "lernt, was ein Griff bewirkt, je nachdem, was er dabei hält, und nimmt es dafür in die Hand (nur wo der Körper \"haelt\" und \"hand\" meldet)",
        VERFEHLT, OFFEN, "Findet mehr, kommt in der Serverwelt aber weniger weit (30.12.)",
        befehl="--hand", umgebung="HAND", je="nummern")
    personen: bool = _s(True, "erkennt andere am Namen, lernt aus dem, was sie tun, und kann etwas geben (nur wo der Körper Namen meldet)",
        BESTANDEN, VERFEHLT, "Server: Hürde beim Schenken knapp verfehlt (28.12.)",
        befehl="--personen", umgebung="PERSONEN")
    besitz: bool = _s(True, "lernt, wann es Ärger bringt, sich etwas zu nehmen (nur wo der Körper \"nimmt_aus\" meldet)",
        BESTANDEN, OFFEN, "Spätere Prüfungen der Scheu knapp verfehlt (28.12.)",
        braucht=("personen",))
    rufe: bool = _s(False, "lernt aus den Folgen, was ein Zuruf mitten in der Handlung heißt (nur mit personen)",
        BESTANDEN, OFFEN, "Nur Übungswelt (29.12.)",
        umgebung="RUFE", braucht=("personen",))
    benennen: bool = _s(False, "lernt, welche Worte zu welcher seiner Handlungen gehören, auch zu später dazugekommenen (nur mit folgen)",
        BESTANDEN, OFFEN, "Nur Übungswelt (29.12.)",
        umgebung="BENENNEN", braucht=("folgen",))
    folgen: bool = _s(False, "entscheidet selbst, ob es einer Bitte folgt, je nachdem, was es mit der Person erlebt hat (nur mit personen)",
        BESTANDEN, OFFEN, "Nur Übungswelt, ohne volles Gehirn (29.12.)",
        umgebung="FOLGEN", braucht=("personen",))
    mitgefuehl: bool = _s(True, "scheut sich, anderen anzutun, was ihm selbst wehtat (nur mit besitz)",
        BESTANDEN, OFFEN, "In der zweiten Messung (28.12.)",
        umgebung="MITFUEHLEN", braucht=("besitz",))
    regeln: str = _s("", "findet selbst Regeln über Eigenschaften und prüft sie, bevor es sie benutzt (nur mit uebertragen): \"\" aus, \"an\", \"bewährt\" dazu viele kleine Gewichte, die sich ebenso bewähren müssen",
        BESTANDEN, VERFEHLT, "Übung in der zweiten Fassung; Server 28.12.",
        befehl="--regeln", gesetzt="bewährt", sonst="", umgebung="REGELN", je="nummern", braucht=("uebertragen",))
    uebertragen: str = _s("", "überträgt Gelerntes nach Eigenschaften, die der Körper meldet: \"\" aus, \"an\", Vergleich: \"gleich\" (alle zählen gleich)",
        VERFEHLT, OFFEN, "Findet harmlose, verkannte Dinge seltener (27.12.)",
        befehl="--uebertragen", gesetzt="an", sonst="", umgebung="UEBERTRAGEN", je="nummern")
    worte: bool = _s(False, "lernt Wörter durch Erleben, wenn der Körper meldet, was gesagt wird",
        BESTANDEN, OFFEN, "Nur Wortwelt (27.12.)")
    sagen: bool = _s(False, "... und sagt selbst etwas, wenn etwas nicht klappt; nur mit worte und wenn der Körper sprechen kann",
        VERFEHLT, OFFEN, "Teilhürde Üben mit freien Sätzen verfehlt (28.12.)",
        braucht=("worte",))
    tipps: str = _s("", "probiert aus, was ihm jemand rät: \"\" aus, \"an\", Vergleich: \"blind\" (glaubt alles, prüft nichts)",
        BESTANDEN, OFFEN, "Eigene Rätselwelt, nie in Minecraft geprüft (28.12.)",
        befehl="--tipps", gesetzt="an", sonst="", umgebung="TIPPS")
    begriffe: str = _s("und", "eigene Begriffe: \"\" aus, \"und\"",
        BESTANDEN, OFFEN, "Nur zusammen mit muster belegt",
        befehl="--begriffe", gesetzt="und", sonst="")


# Einstellungen, die nicht den Kern schalten, sondern Körper, Post oder Spielchat: Name -> (je, Bedeutung)
EINSTELLUNGEN = {
    "POST": ("ja", "schreibt von sich aus, zu lesen im Live-Panel; dafür denkt es still mit"),
    "SPIELCHAT": ("ja", "antwortet im Spielchat und schreibt von sich aus; nur mit PERSONEN, denkt dafür still mit"),
    "ANSAGEN": ("ja", "versteht im Spielchat, was ihm jemand ansagt (was wem gehört, was er lassen soll)"),
    "ZURUFE": ("ja", "versteht Zurufe im Spielchat"),
    "HILFE": ("ja", "versteht im Spielchat Hilfsangebote und \"ja oder nein?\""),
    "BITTEN": ("ja", "hört auf Bitten im Spielchat"),
    "ELTERN": ("ja", "hört auf ein Elternteil, das ihm sagt, was es gerade tut; nur mit BENENNEN"),
    "RAT": ("ja", "nimmt im Spielchat Rat an"),
    "JETZT": ("ja", "beantwortet Fragen nach dem, was gerade ist"),
    "VERSTEHEN": ("nummern", "versteht, von wem ein Satz handelt, und fragt nach; nur mit SPIELCHAT"),
    "BESITZ": ("ja", "Körper meldet, wer welche Kiste benutzt; nur mit PERSONEN"),
    "WERKZEUG": ("nummern", "Körper meldet, welches Werkzeug ein Block braucht; nie zusammen mit UEBERTRAGEN oder REGELN"),
    "BALLAST": ("nummern", "Körper kann bei fast vollem Inventar etwas wegwerfen"),
    "EXTRA": ("liste", "weitere Fähigkeiten des Körpers, mit Komma getrennt"),
    "STOPP": ("ja", "\"stopp\" im Spielchat hält den Körper kurz an; nur mit PERSONEN"),
    "AUFMERKSAMKEIT": ("ja", "Körper meldet Plötzliches"),
    "MITSCHREIBEN": ("ja", "Körper schreibt Blockänderungen fürs Weltmodell mit"),
    "SPIELER_ANGREIFEN": ("ja", "nein: greift Spieler nie an"),
    "GRUNDWISSEN": ("nummern", "nur diese bekommen für ein neues Leben Startwissen; leer: alle"),
    "ZWISCHENZIELE": ("liste", "Fakten mit Komma getrennt; gelten, bis er sie einmal erreicht hat"),
}

# Benannte Zusammenstellungen. "versuch": der Kern mit seinen Standards, wie in den Übungswelten.
# "server": was auf Server 1 läuft (Stand 30.12.2026). Ändert sich das dort, dann auch hier.
# MITSCHREIBEN fehlt mit Absicht: Es war nur für den Datenlauf am 30.12. an.
PROFILE = {
    "versuch": None,
    "server": dict.fromkeys(("PERSONEN", "POST", "SPIELCHAT", "BESITZ", "TIPPS", "ANSAGEN", "ZURUFE", "HILFE", "BITTEN",
                             "RUFE", "FOLGEN", "BENENNEN", "SPIELER_ANGREIFEN"), "ja"),
}


def liste():
    """-> {Name des Schalters: alles, was hier über ihn steht}"""
    return {f.name: {**f.metadata, "standard": f.default} for f in fields(Schalter)}


def umgebungsnamen():
    """Alle Namen, die in einstellungen.txt etwas schalten"""
    return {e["umgebung"] for e in liste().values() if e["umgebung"]} | set(EINSTELLUNGEN)


def gewaehlt(name, umgebung, nr):
    """Gilt diese Einstellung für Kortex Nummer nr? "ja" gilt für alle, "2,4" nur für diese."""
    wert = umgebung.get(name) or ""
    je = {e["umgebung"]: e["je"] for e in liste().values() if e["umgebung"]}.get(name) or EINSTELLUNGEN[name][0]
    return str(nr) in wert.replace(" ", "").split(",") if je == "nummern" else wert.lower() == "ja"


def spielchat_an(umgebung):
    return gewaehlt("SPIELCHAT", umgebung, 1) and gewaehlt("PERSONEN", umgebung, 1)


def befehle_alle():
    """Alle Angaben für kortex.steuerung, die Schalter setzen -> {"--hand": Bedeutung}"""
    o = {}
    for e in liste().values():
        if e["befehl"]:
            o[e["befehl"]] = "; ".join(filter(None, (o.get(e["befehl"]), e["was"])))
    return o


def befehle(umgebung, nr):
    """einstellungen.txt -> die Angaben für kortex.steuerung, die Schalter setzen"""
    o = [e["befehl"] for e in liste().values() if e["befehl"] and e["umgebung"] and gewaehlt(e["umgebung"], umgebung, nr)]
    if not gewaehlt("POST", umgebung, nr) and "--tipps" in o:
        o.remove("--tipps")                     # Tipps kommen als Antwort auf Post
    return o


def aus_angaben(angaben, umgebung, post=False, spielchat=False):
    """Welche Schalter gelten für kortex.steuerung mit diesen Angaben ("--hand", ...) und dieser Umgebung?
    Was dort niemand setzen kann, behält seinen Standard. Vieles ist dort aus, solange es nur in Übungswelten geprüft ist."""
    o = {}
    for name, e in liste().items():
        if e["befehl"] or e["umgebung"]:
            an = e["befehl"] in angaben if e["befehl"] else umgebung.get(e["umgebung"]) == "ja"
            o[name] = e["gesetzt"] if an else e["sonst"]
    if o["regeln"]:                             # Regeln handeln von Eigenschaften
        o["uebertragen"] = "an"
    if not post:                                # Tipps kommen als Antwort auf Post
        o["tipps"] = ""
    if not o["gedankenstrom"] and (post or spielchat):
        o["gedankenstrom"] = "still"            # damit es etwas zu erzählen hat
    return Schalter(**o)


def aus_einstellungen(umgebung, nr=1):
    """einstellungen.txt -> die Schalter, die für Kortex Nummer nr wirklich gelten"""
    return aus_angaben(befehle(umgebung, nr), umgebung, gewaehlt("POST", umgebung, nr), spielchat_an(umgebung))


def profil(name, **anders):
    """profil("server", hand=True): das Gehirn vom Server mit einem einzigen Unterschied, der gemessen werden soll"""
    umgebung = PROFILE[name]
    return replace(Schalter() if umgebung is None else aus_einstellungen(umgebung), **anders)


def wirkungslos(s):
    """Was eigens eingeschaltet ist, aber nichts tut, weil ihm etwas fehlt -> ["regeln braucht uebertragen"]"""
    return [f"{name} braucht {b}" for name, e in liste().items() if getattr(s, name) and getattr(s, name) != e["standard"]
            for b in e["braucht"] if not getattr(s, b)]


def als_text():
    """SCHALTER.md"""
    def zeig(w):
        return {True: "an", False: "aus", "": "aus"}.get(w, str(w)) if isinstance(w, (bool, str)) else str(w).replace(".", ",")
    server, o = profil("server"), [
        "# Schalter von Kortex", "",
        "Erzeugt aus `kortex/schalter.py` mit `python kortex/schalter.py`. Nicht von Hand ändern.", "",
        "- **Versuch**: Standard im Kern, gilt in den Übungswelten. In Messungen: `profil(\"versuch\")`.",
        "- **Server**: gilt auf Server 1. In Messungen: `profil(\"server\")`, mit einem Unterschied `profil(\"server\", hand=True)`.",
        "- **fett**: Server und Versuch sind verschieden.",
        "- Übung und Echt: Ergebnis der Messung in Übungswelten und auf dem echten Server, Einzelheiten in HUERDEN.md.", "",
        "| Schalter | Versuch | Server | setzen | braucht | Übung | Echt | Befund | Bedeutung |", "|" + "---|" * 9]
    for name, e in liste().items():
        a, b = zeig(e["standard"]), zeig(getattr(server, name))
        setzen = ", ".join(f"`{x}`" for x in (e["befehl"], e["umgebung"] and e["umgebung"] + ("=Nummern" if e["je"] == "nummern" else "=ja")) if x)
        o.append(f"| {name} | {a} | {b if a == b else f'**{b}**'} | {setzen} | {', '.join(e['braucht'])} | {e['uebung']} | {e['server']} "
                 f"| {e['befund']} | {e['was']} |")
    o += ["", "## Weitere Einstellungen in einstellungen.txt", "", "Sie schalten nicht den Kern, sondern Körper, Post und Spielchat.", "",
          "| Name | Wert | Server | Bedeutung |", "|---|---|---|---|"]
    o += [f"| {n} | {je} | {PROFILE['server'].get(n, '')} | {was} |" for n, (je, was) in EINSTELLUNGEN.items()]
    return "\n".join(o) + "\n"


if __name__ == "__main__":
    if len(sys.argv) > 1:
        print("\n".join(f"{n}={w}" for n, w in (PROFILE[sys.argv[1]] or {}).items()))
        print(profil(sys.argv[1]))
    else:
        (Path(__file__).resolve().parent.parent / "SCHALTER.md").write_text(als_text(), "utf-8")
