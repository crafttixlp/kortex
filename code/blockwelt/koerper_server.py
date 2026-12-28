"""Die Blockwelt als Koerper nach SCHNITTSTELLE.md (v0.2). Start: python3 koerper_server.py [port] [seed]
Selbsttest: python3 koerper_server.py test"""
import json, socket, sys, threading
from welt import Welt, Gedaechtnis, wege, pfad, SICHT

TICKS = 4                      # Spielticks je Schritt


class Koerper:
    def __init__(self, seed=0):
        self.welt = Welt(seed)
        self.ged = Gedaechtnis(self.welt.groesse)
        self.t = 0
        self.inventar = {}
        self.ged.schaue(self.welt)

    def hallo(self):
        def f(name, *a):
            return dict(name=name, argumente=[dict(name=a[0], art=a[1])] if a else [])
        return dict(typ="hallo", version="0.2", welt="blockwelt", sichtweite=SICHT,
                    faehigkeiten=[f("erkunden"), f("gehe_zu", "ort", "ort"), f("benutzen", "block", "block")])

    def wahrnehmung(self):
        x, y = self.welt.pos
        nah = sorted((abs(p[0] - x) + abs(p[1] - y), p) for p in self.welt.bloecke
                     if abs(p[0] - x) <= SICHT and abs(p[1] - y) <= SICHT)
        bloecke, je = [], {}
        for _, p in nah:
            a, z = self.welt.bloecke[p]
            je[a] = je.get(a, 0) + 1
            if je[a] <= 3 and len(bloecke) < 60:
                bloecke.append(dict(name=a, pos=[p[0], 0, p[1]], zustand=z))
        return dict(typ="wahrnehmung", t=self.t, ich=dict(pos=[x, 0, y], leben=1.0, hunger=1.0, dimension="blockwelt"),
                    inventar=self.inventar, bloecke=bloecke, wesen=[], tageszeit=None)

    def _laufe(self, davor, ziel):
        for q in pfad(davor, ziel):
            self.welt.pos = q
            self.ged.schaue(self.welt)
            self.t += TICKS

    def aktion(self, m):
        """Gibt die Antwortnachrichten zurueck."""
        grund, extra = None, []
        try:
            was, arg = m["faehigkeit"], m.get("argumente") or {}
            ziele, rand, davor = wege(self.welt, self.ged)
            if was == "erkunden":
                if rand is None:
                    grund = "alles_bekannt"
                else:
                    self._laufe(davor, rand[1])
            elif was == "gehe_zu":
                p = (int(arg["ort"][0]), int(arg["ort"][2]))
                stand = ziele[p][1] if p in ziele else p
                if stand in davor:
                    self._laufe(davor, stand)
                else:
                    grund = "kein_weg"
            elif was == "benutzen":
                passend = [(d, p) for p, (d, _) in ziele.items() if self.ged.bloecke[p] == arg["block"]]
                if not passend:
                    grund = "kein_block"
                else:
                    p = min(passend)[1]
                    self._laufe(davor, ziele[p][1])
                    art, zustand, g = self.welt.benutze(p)
                    self.t += TICKS
                    name = f"gegenstand_{g}"
                    self.inventar[name] = self.inventar.get(name, 0) + 1
                    extra = [dict(typ="ereignis", art="gegenstand", t=self.t,
                                  daten=dict(name=name, block=art, zustand=zustand, pos=[p[0], 0, p[1]]))]
            else:
                grund = "unbekannte_faehigkeit"
        except (KeyError, TypeError, ValueError, IndexError):
            grund = "falsche_argumente"
        if grund:
            self.t += 1
        return extra + [dict(typ="ergebnis", id=m.get("id"), ok=grund is None, grund=grund, t=self.t), self.wahrnehmung()]


def bediene(server, koerper):
    c, _ = server.accept()
    with c, c.makefile("rw", encoding="utf-8") as f:
        def sende(*ms):
            for m in ms:
                f.write(json.dumps(m) + "\n")
            f.flush()
        sende(koerper.hallo(), koerper.wahrnehmung())
        for zeile in f:
            m = json.loads(zeile)
            if m.get("typ") == "aktion":
                sende(*koerper.aktion(m))


def test():
    """Ein Gehirn mit dem Neugier-Modul steuert den Koerper ueber TCP."""
    from neugier import Neugier
    server = socket.create_server(("127.0.0.1", 0))
    faden = threading.Thread(target=bediene, args=(server, Koerper(1)), daemon=True)
    faden.start()
    n, gesehen, benutzt = Neugier(), {}, 0
    with socket.create_connection(server.getsockname()) as c, c.makefile("rw", encoding="utf-8") as f:
        lies = lambda: json.loads(f.readline())

        def tu(nr, was, **argumente):
            f.write(json.dumps(dict(typ="aktion", id=nr, faehigkeit=was, argumente=argumente)) + "\n")
            f.flush()
            ereignis = None
            while (m := lies())["typ"] != "ergebnis":
                ereignis = m
            return m["ok"], ereignis, lies()

        assert lies()["typ"] == "hallo"
        w = lies()
        for nr in range(200):
            x, _, y = w["ich"]["pos"]
            gesehen.update({tuple(b["pos"]): b["name"] for b in w["bloecke"]})
            arten = {}
            for p, a in gesehen.items():
                d = abs(p[0] - x) + abs(p[2] - y)
                arten[a] = min(d, arten.get(a, d))
            i = n.waehle(list(arten.items()), neugebiet=10)
            ok, e, w = tu(nr, "erkunden") if i == "neugebiet" else tu(nr, "benutzen", block=list(arten)[i])
            if ok and e:
                n.beobachte(e["daten"]["block"], e["daten"]["zustand"], e["daten"]["name"])
                benutzt += 1
    assert benutzt > 100, benutzt
    print(f"ok: {benutzt} Bloecke ueber TCP benutzt, {len(n.arten)} Blockarten")


if __name__ == "__main__":
    if sys.argv[1:] == ["test"]:
        test()
    else:
        port = int(sys.argv[1]) if len(sys.argv) > 1 else 4711
        bediene(socket.create_server(("127.0.0.1", port)), Koerper(int(sys.argv[2]) if len(sys.argv) > 2 else 0))
