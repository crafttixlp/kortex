"""Steuerung: verbindet das Gehirn über TCP mit einem Körper (siehe ../SCHNITTSTELLE.md).

Start:  python -m kortex.steuerung --tagebuch leben.db --fernziel besiegt:ender_dragon
"""
import argparse
import json
import os
import socket
import time
from pathlib import Path

from .gehirn import Gehirn
from .grundwissen import Grundwissen
from .umgang import Umgang

GEDULD = 10         # so viele Häppchen einer langen Handlung, bevor sie als gescheitert gilt
NOTFALL = 0.3       # unter diesem Leben wird eine riskante Handlung abgebrochen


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
        self.f = self.s.makefile("r", encoding="utf-8")

    def lies(self):
        z = self.f.readline()
        if not z:
            raise ConnectionError("Körper hat die Verbindung beendet")
        return json.loads(z)

    def sende(self, **m):
        self.s.sendall((json.dumps(m, ensure_ascii=False) + "\n").encode())


def warte_auf(l, typ):
    while True:
        m = l.lies()
        if m.get("typ") == typ:
            return m


def fuehre_aus(l, g, nr, faehigkeit, argumente, ereignisse):
    """Eine Handlung schicken und auf Ergebnis und frische Wahrnehmung warten."""
    l.sende(typ="aktion", id=nr, faehigkeit=faehigkeit, argumente=argumente)
    ergebnis, abgebrochen = None, False
    while True:
        m = l.lies()
        if m["typ"] == "ereignis":
            ereignisse.append({"art": m["art"], "daten": m.get("daten")})
        elif m["typ"] == "ergebnis" and m.get("id") == nr:
            ergebnis = m
        elif m["typ"] == "wahrnehmung":
            if ergebnis:                        # die frische Wahrnehmung nach dem Ergebnis
                return ergebnis, m
            leben = m["ich"].get("leben")
            if (not abgebrochen and g.bisher not in ("leben", "hunger") and leben is not None
                    and leben < NOTFALL and leben < g.lage.get("leben", 1)):
                l.sende(typ="abbruch", id=nr)
                abgebrochen = True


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


def lebe(host="127.0.0.1", port=4711, fernziele=(), tagebuch=None, saat=0, schritte=None, sag=print, grundwissen=None):
    l = Leitung(host, port)
    hallo = warte_auf(l, "hallo")
    if "optionen" in hallo:                     # dieser Körper hat es mit jemandem zu tun, nicht mit Dingen
        return begleite(l, Umgang(hallo, saat, tagebuch=tagebuch), schritte, sag)
    g = Gehirn(hallo, fernziele, saat, tagebuch=tagebuch, grundwissen=grundwissen)
    g.wahrnehmen(warte_auf(l, "wahrnehmung"))
    n = 0
    while schritte is None or n < schritte:
        n += 1
        handlung, faehigkeit, argumente = g.entscheide()
        sag(f"{g.nr:6d} leben {g.lage.get('leben', 1):.2f} hunger {g.lage.get('hunger', 1):.2f} | {handlung} | {g.warum}")
        ereignisse = []
        for teil in range(GEDULD):
            ergebnis, m = fuehre_aus(l, g, f"{os.getpid()}-{g.nr}-{teil}", faehigkeit, argumente, ereignisse)
            leben = m["ich"].get("leben")
            if (not (ergebnis.get("grund") or "").startswith("noch_nicht") or (leben is not None and leben < NOTFALL)
                    or any(x["art"] == "tod" for x in ereignisse)):
                break                           # fertig, sonst geht dieselbe Handlung weiter
        g.erlebe(handlung, ergebnis, m, ereignisse)
    return g


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default="127.0.0.1")
    p.add_argument("--port", type=int, default=4711)
    p.add_argument("--tagebuch", default="leben.db")
    p.add_argument("--fernziel", action="append", default=[], help="Fakt, z. B. besiegt:ender_dragon")
    p.add_argument("--schritte", type=int)
    p.add_argument("--grundwissen", help="Startwissen für ein neues Leben (siehe grundwissen.py)")
    a = p.parse_args()
    wissen = Grundwissen.aus_bytes(Path(a.grundwissen).read_bytes()) if a.grundwissen else None
    lebe(a.host, a.port, [(z, 1) for z in a.fernziel], a.tagebuch, schritte=a.schritte, grundwissen=wissen)
