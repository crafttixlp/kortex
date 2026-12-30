"""Steuerung: verbindet das Gehirn über TCP mit einem Körper (siehe ../SCHNITTSTELLE.md).

Start:  python -m kortex.steuerung --tagebuch leben.db --fernziel besiegt:ender_dragon
"""
import argparse
import json
import os
import socket
import time
from pathlib import Path

from .aufmerksamkeit import REAKTION
from .gehirn import Gehirn, Schalter
from .grundwissen import Grundwissen
from .rufe import INNEHALTEN, WEITER, Rufe
from .umgang import Umgang

try:
    from chat.deuten import ton
except ImportError:                             # ohne den Chat-Teil hört er zu, versteht aber keinen Ton heraus
    def ton(_):
        return 0.0

GEDULD = 10         # so viele Häppchen einer langen Handlung, bevor sie als gescheitert gilt
NOTFALL = 0.3       # unter diesem Leben wird eine riskante Handlung abgebrochen


def bewerte(m):
    """Chat ist Erfahrung, kein Befehl: Von einem Text bleibt nur, ob er freundlich oder böse klang, wenn er Kortex galt."""
    d = m.get("daten") or {}
    if m["art"] == "von_person" and d.get("was") == "text":
        gilt_mir = d.get("gemeint") == "ich" or d.get("gemeint") == "offen" and d.get("nah")
        d["wert"] = (d["klang"] if d.get("klang") else ton(d.get("text"))) if gilt_mir else 0.0     # klang: Es hat nachgefragt, wie es gemeint war
        d["mir"] = bool(gilt_mir)
    return {"art": m["art"], "daten": m.get("daten")}


class Leitung:
    def __init__(self, host, port):
        for versuch in range(60):               # der Körper darf später starten
            try:
                self.s = socket.create_connection((host, port))
                break
            except ConnectionRefusedError:
                if versuch == 59:
                    raise
                time.sleep(1)
        self.hoert = None                       # bekommt jede Nachricht mit, auch mitten in einer Handlung
        self.f = self.s.makefile("r", encoding="utf-8")

    def lies(self):
        z = self.f.readline()
        if not z:
            raise ConnectionError("Körper hat die Verbindung beendet")
        m = json.loads(z)
        if self.hoert:
            self.hoert(m)
        return m

    def sende(self, **m):
        self.s.sendall((json.dumps(m, ensure_ascii=False) + "\n").encode())


def warte_auf(l, typ):
    while True:
        m = l.lies()
        if m.get("typ") == typ:
            return m


def reagiere(l, nr, reaktion, vorfall, ereignisse, vorher):
    """Die Handlung ist abgebrochen: ausweichen oder nachsehen. -> (ergebnis, wahrnehmung)"""
    art, ziel = reaktion
    ab = len(ereignisse)
    l.sende(typ="aktion", id=nr, faehigkeit=REAKTION[art], argumente={"signal": ziel} if ziel else {})
    ergebnis = None
    while True:
        m = l.lies()
        if m["typ"] == "ereignis":
            ereignisse.append(bewerte(m))
        elif m["typ"] == "ergebnis" and m.get("id") == nr:
            ergebnis = m
        elif m["typ"] == "wahrnehmung" and ergebnis:
            alt = vorher.get("inventar") or {}
            vorfall["schaden"] += schaden_in(ereignisse[ab:])
            vorfall["fund"] = art == "hin" and any(n > alt.get(k, 0) for k, n in (m.get("inventar") or {}).items())
            return ergebnis, m


def schaden_in(ereignisse):
    return sum((x.get("daten") or {}).get("menge") or 0 for x in ereignisse if x["art"] == "schaden")


def fuehre_aus(l, g, nr, faehigkeit, argumente, ereignisse, wach=False):
    """Eine Handlung schicken und auf Ergebnis und frische Wahrnehmung warten.
    wach: Der Körper kann ausweichen und nachsehen, also auf plötzliche Signale achten.
    -> (ergebnis, wahrnehmung, vorfall oder None)"""
    l.sende(typ="aktion", id=nr, faehigkeit=faehigkeit, argumente=argumente)
    ergebnis, abgebrochen, vorfall, unterbrochen, zuletzt = None, False, None, False, g.w
    leben_jetzt = g.lage.get("leben", 1)
    handlung = g.laeuft
    while True:
        m = l.lies()
        if m["typ"] == "ereignis":
            daten, schmerz = m.get("daten") or {}, 0.0
            if m["art"] == "signal":            # nur das erste je Handlung zählt
                if not wach or vorfall or not daten.get("namen"):
                    continue
                vorfall = {"buehne": g.aufmerksamkeit.waehle(daten["namen"]), "reaktion": None,
                           "schmerz": 0.0, "schaden": 0.0, "fund": False}
            else:
                ereignisse.append(bewerte(m))
                if (g.kommt or g.auftrag) and daten.get("folgt") and not str(daten.get("will")).startswith("lass") and not abgebrochen and not ergebnis:
                    l.sende(typ="abbruch", id=nr)       # es will jetzt lieber tun, worum es jemand bat
                    abgebrochen = unterbrochen = True
                if (g.bitten and daten.get("bitte") and daten.get("folgt") is not False and not abgebrochen and not ergebnis
                        and g.bitten.betrifft(daten["bitte"], handlung)):
                    l.sende(typ="abbruch", id=nr)       # darum gebeten: gleich lassen
                    abgebrochen = unterbrochen = True
                if m["art"] == "von_person" and (tat := g.hoere(daten, m.get("t", zuletzt["t"]), handlung)) not in (None, WEITER) and not abgebrochen and not ergebnis:
                    l.sende(typ="abbruch", id=nr)       # das Wort hieß für ihn bisher: aufhören
                    abgebrochen = unterbrochen = True
                if m["art"] != "schaden":
                    continue
                schmerz = daten.get("menge") or 0
                leben_jetzt -= schmerz
                if (g.bedrohung and faehigkeit not in g.wehr and not abgebrochen and not ergebnis and schmerz
                        and g.bedrohung.jemand_da(zuletzt)):
                    l.sende(typ="abbruch", id=nr)       # angegriffen: gleich neu entscheiden
                    abgebrochen = unterbrochen = True
                if not vorfall:
                    continue
                vorfall["schaden"] += schmerz
            if not vorfall["reaktion"] and not vorfall["schmerz"] and not ergebnis:
                vorfall["schmerz"] = schmerz
                vorfall["reaktion"] = g.aufmerksamkeit.reagiere(vorfall["buehne"], schmerz, leben_jetzt)
                if vorfall["reaktion"] and not abgebrochen:
                    l.sende(typ="abbruch", id=nr)
                    abgebrochen = True
        elif m["typ"] == "ergebnis" and m.get("id") == nr:
            ergebnis = m
        elif m["typ"] == "wahrnehmung":
            zuletzt = m
            if ergebnis:                        # die frische Wahrnehmung nach dem Ergebnis
                if vorfall and vorfall["reaktion"] and not any(x["art"] == "tod" for x in ereignisse):
                    ergebnis, m = reagiere(l, f"{nr}-r", vorfall["reaktion"], vorfall, ereignisse, m)
                if unterbrochen and not ergebnis["ok"] and not (vorfall and vorfall["reaktion"]):
                    vorfall = {"buehne": [], "reaktion": ("unterbrochen", None), "schmerz": 0.0, "schaden": 0.0, "fund": False}
                if ergebnis.get("grund") == "gestoppt" and not (vorfall and vorfall["reaktion"]):       # jemand rief "stopp": nicht gescheitert
                    vorfall = {"buehne": [], "reaktion": ("gestoppt", None), "schmerz": 0.0, "schaden": 0.0, "fund": False}
                return ergebnis, m, vorfall
            leben = m["ich"].get("leben")
            leben_jetzt = leben_jetzt if leben is None else leben
            if (not abgebrochen and g.bisher not in ("leben", "hunger") and leben is not None
                    and leben < NOTFALL and leben < g.lage.get("leben", 1)):
                l.sende(typ="abbruch", id=nr)
                abgebrochen = True


def halte_inne(l, g, m, ereignisse, handlung):
    """Er bleibt stehen, bis die Person etwas tut oder ein paar Sekunden um sind. -> die letzte Wahrnehmung"""
    bis = m["t"] + Rufe.PAUSE
    while m["t"] < bis and not any(x["art"] == "tod" for x in ereignisse):
        n = l.lies()
        if n["typ"] == "wahrnehmung":
            m = n
        elif n["typ"] == "ereignis" and n["art"] != "signal":
            ereignisse.append(bewerte(n))
            if n["art"] == "von_person":
                g.hoere(n["daten"], n.get("t", m["t"]), handlung)
            if n["art"] == "schaden" or n["art"] == "von_person" and n["daten"].get("wert"):
                bis = 0
    return m


def begleite(l, u, schritte, sag):
    """Umgang: auf jeden Anlass antworten, bis der Körper auflegt oder die Schritte verbraucht sind."""
    n = 0
    while schritte is None or n < schritte:
        try:
            a = u.empfange(l.lies())
        except ConnectionError:
            break
        if a:
            l.sende(**a)
            sag(f"{u.nr:6d} | {a['warum']}")
            n += 1
    return u


def oeffne_post(pfad, g, sag):
    """Schreibt von sich aus, ändert keine Entscheidung. Fehlt etwas dafür, lebt Kortex ohne Post."""
    try:
        from post import oeffne
        return oeffne(pfad, g, sag)
    except Exception as e:
        sag(f"       Post aus: {type(e).__name__}: {e}")


def oeffne_spielchat(name, l, g, tagebuch, sag):
    """Antwortet im Chat und schreibt von sich aus. Fehlt etwas dafür, lebt Kortex ohne Chat."""
    try:
        from spielchat import Spielchat
        c = Spielchat(g, name, l.sende, tagebuch, sag=sag)
        l.hoert = c.hoere
        return c
    except Exception as e:
        sag(f"       Spielchat aus: {type(e).__name__}: {e}")


def lebe(host="127.0.0.1", port=4711, fernziele=(), tagebuch=None, saat=0, schritte=None, sag=print, grundwissen=None,
         schalter=None, post=None, spielchat=None, zwischenziele=()):
    l = Leitung(host, port)
    hallo = warte_auf(l, "hallo")
    if "optionen" in hallo:                     # dieser Körper hat es mit jemandem zu tun, nicht mit Dingen
        return begleite(l, Umgang(hallo, saat, tagebuch=tagebuch), schritte, sag)
    g = Gehirn(hallo, fernziele, saat, schalter, tagebuch=tagebuch, grundwissen=grundwissen, zwischenziele=zwischenziele)
    wach = bool(g.aufmerksamkeit) and set(REAKTION.values()) <= set(hallo.get("reaktionen") or ())
    g.wahrnehmen(warte_auf(l, "wahrnehmung"))
    fach = oeffne_post(post, g, sag) if post else None
    chat = oeffne_spielchat(spielchat, l, g, tagebuch, sag) if spielchat else None
    n = 0
    while schritte is None or n < schritte:
        n += 1
        handlung, faehigkeit, argumente = g.entscheide()
        sag(f"{g.nr:6d} leben {g.lage.get('leben', 1):.2f} hunger {g.lage.get('hunger', 1):.2f} | {handlung} | {g.warum}")
        ereignisse, vorfall = [], None
        for teil in range(GEDULD):
            ergebnis, m, neu = fuehre_aus(
                l, g, f"{os.getpid()}-{g.nr}-{teil}", faehigkeit, argumente, ereignisse, wach)
            vorfall = neu or vorfall
            leben = m["ich"].get("leben")
            if (vorfall and vorfall["reaktion"] or not (ergebnis.get("grund") or "").startswith("noch_nicht") or (leben is not None and leben < NOTFALL)
                    or any(x["art"] == "tod" for x in ereignisse)):
                break                           # fertig, sonst geht dieselbe Handlung weiter
        if g.folgen and g.warum.startswith("bitte: ") and ergebnis["ok"]:
            m = halte_inne(l, g, m, ereignisse, handlung)       # getan: erst einmal sehen, was die Person dazu sagt
        if g.rufe and any(x["daten"].get("zuruf") == INNEHALTEN for x in ereignisse if x["art"] == "von_person") and not ergebnis["ok"]:
            m = halte_inne(l, g, m, ereignisse, handlung)
        if chat:
            ereignisse += chat.eltern(handlung, bool(ergebnis["ok"]) and not any(x["art"] == "tod" for x in ereignisse), m)
        g.erlebe(handlung, ergebnis, m, ereignisse, vorfall)
        if fach and (text := fach.nach(handlung, bool(ergebnis["ok"]) and not any(x["art"] == "tod" for x in ereignisse), ereignisse)):
            sag(f"       schreibt: {text}")
        if chat:
            chat.nach(handlung, bool(ergebnis["ok"]) and not any(x["art"] == "tod" for x in ereignisse), ereignisse)
        if vorfall and vorfall["reaktion"]:
            sag(f"       aufmerksam: {' '.join(filter(None, vorfall['reaktion']))} ({', '.join(vorfall['buehne'])})")
    return g


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=4711)
    p.add_argument("--tagebuch", default="leben.db")
    p.add_argument("--fernziel", action="append", default=[], help="Fakt, z. B. besiegt:ender_dragon")
    p.add_argument("--zwischenziel", action="append", default=[], help="Fakt, z. B. hat:furnace; gilt, bis es ihn in diesem Leben einmal erreicht hat")
    p.add_argument("--schritte", type=int)
    p.add_argument("--grundwissen", help="Startwissen für ein neues Leben (siehe grundwissen.py)")
    p.add_argument("--ohne-aufmerksamkeit", action="store_true", help="achtet nicht auf Plötzliches, wie früher")
    p.add_argument("--begriffe", action="store_true", help="eigene Begriffe und Ähnlichkeit; hier noch aus, weil nur in der Übungswelt geprüft")
    p.add_argument("--bedrohung", action="store_true", help="flieht oder wehrt sich, wenn ein Angreifer nah ist (Versuch; nur, wenn der Körper sagt, womit)")
    p.add_argument("--hingehen", action="store_true", help="plant bei starkem Hunger oder Schwäche auch, was erst woanders geht (Versuch)")
    p.add_argument("--auftauchen", action="store_true", help="will aus einer gefährlichen Höhe wieder heraus (Versuch)")
    p.add_argument("--enge", action="store_true", help="spürt, wenn es feststeckt, und versucht dann, was es erfahrungsgemäß fortbringt (Versuch)")
    p.add_argument("--muede", action="store_true", help="spürt Müdigkeit, wenn der Körper wach meldet; was hilft, lernt es (Versuch)")
    p.add_argument("--sicher", action="store_true", help="spürt, wo Gefahr droht, und will dorthin, wo es sicherer ist; hier noch aus, weil nur in der Übungswelt geprüft")
    p.add_argument("--schmerz", action="store_true", help="Schaden zählt auch, wenn er nicht tötet; hier noch aus, weil nur in der Übungswelt geprüft")
    p.add_argument("--langeweile", action="store_true", help="wählt nichts Tödliches, bloß weil sonst nichts zu tun ist; hier noch aus, bis die laufenden Versuche fertig sind")
    p.add_argument("--scheu", action="store_true", help="angeschlagen nicht aus Neugier zu Feinden (Versuch)")
    p.add_argument("--gedankenstrom", action="store_true", help="denkt immer weiter; hier noch aus, weil nur in der Übungswelt geprüft")
    p.add_argument("--regeln", action="store_true", help="findet selbst Regeln über Eigenschaften, prüft sie und benutzt sie dann; schließt --uebertragen ein (Versuch)")
    p.add_argument("--uebertragen", action="store_true", help="überträgt Gelerntes auf ähnliche, nie gesehene Dinge, wenn der Körper Eigenschaften meldet (Versuch)")
    p.add_argument("--personen", action="store_true", help="erkennt andere am Namen und kann ihnen etwas geben (nur, wenn der Körper Namen meldet)")
    p.add_argument("--post", help="Datei ORDNER/NAME.jsonl: schreibt dort hinein, was es erzählen möchte. Dafür denkt es still mit")
    p.add_argument("--tipps", action="store_true", help="probiert aus, was ihm jemand auf seine Post antwortet (nur mit --post)")
    p.add_argument("--spielchat", metavar="NAME", help="eigener Name im Spiel: antwortet im Chat und schreibt von sich aus (braucht --personen)")
    a, unbekannt = p.parse_known_args()
    if unbekannt:                               # alte Einstellungen dürfen ihn nicht umwerfen
        print(f"Hinweis: unbekannte Schalter werden übergangen: {' '.join(unbekannt)}", flush=True)
    wissen = Grundwissen.aus_bytes(Path(a.grundwissen).read_bytes()) if a.grundwissen else None
    lebe(a.host, a.port, [(z, 1) for z in a.fernziel], a.tagebuch, schritte=a.schritte, grundwissen=wissen,
         schalter=Schalter(tipps="an" if a.tipps and a.post else "", uebertragen="an" if a.uebertragen or a.regeln else "", regeln="bewährt" if a.regeln else "", personen=a.personen, mitgefuehl=os.environ.get("MITFUEHLEN") == "ja", rufe=os.environ.get("RUFE") == "ja", folgen=os.environ.get("FOLGEN") == "ja", benennen=os.environ.get("BENENNEN") == "ja", scheu=a.scheu, enge=a.enge, muede=a.muede, schmerz=200.0 if a.schmerz else 0.0, sicher=2400 if a.sicher else 0, langeweile=a.langeweile, auftauchen=a.auftauchen, hingehen=0.35 if a.hingehen else False, faehrte=a.hingehen, bedrohung=a.bedrohung, aufmerksamkeit=not a.ohne_aufmerksamkeit, gedankenstrom="an" if a.gedankenstrom else "still" if a.post or a.spielchat else "",
                          muster=a.begriffe, begriffe="und" if a.begriffe else ""), post=a.post, spielchat=a.spielchat, zwischenziele=[(z, 1) for z in a.zwischenziel])
