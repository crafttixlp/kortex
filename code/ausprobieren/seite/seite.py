"""Verbindet Kortex mit der Ausprobier-Seite. Läuft im Browser (Pyodide) und zum Vergleich auch am Rechner.

kortex/ und chat/ sind unveränderte Kopien aus ../gemeinsam. Ersetzt ist nur der Speicher des Tagebuchs:
Zeilen im Browser statt einer SQLite-Datei.
"""
import json
import sys
import time
import types

if sys.platform == "emscripten":            # gibt es im Browser nicht und wird mit dem Speicher unten nicht gebraucht
    sys.modules.setdefault("sqlite3", types.ModuleType("sqlite3"))

from chat import deuten, stile                          # noqa: E402
from chat.gespraech import Gespraech                    # noqa: E402
from kortex import Gehirn, Umgang                       # noqa: E402
from kortex import umgang as _umgang                    # noqa: E402
from uebungswelt import Welt                            # noqa: E402

WER = "Du"


class Zeilen(list):
    """Eine leere Liste ist auch ein Tagebuch."""
    def __bool__(self):
        return True


class Speicher:
    """Tagebuch wie in kortex/gedaechtnis.py, aber im Arbeitsspeicher; die Seite sichert `zeilen`."""

    def __init__(self, zeilen):
        self.zeilen = zeilen

    def beginne(self, welt, grundwissen):
        return welt, grundwissen

    def schreibe(self, nr, erlebnis):
        self.zeilen.append(json.dumps(erlebnis, ensure_ascii=False, separators=(",", ":")))

    def alle(self):
        for z in list(self.zeilen):
            yield json.loads(z)

    def loesche(self, passt):
        self.zeilen[:] = [z for z in self.zeilen if not passt(json.loads(z))]


class Chat:
    def __init__(self, zeilen=(), uhr=time.time, kortex=None):
        if kortex is None:
            _umgang.Tagebuch = Speicher
            kortex = Umgang(stile.hallo(), tagebuch=Zeilen(zeilen))
        self.k = kortex
        self.g = Gespraech(self.k, lambda system, verlauf: "", uhr=uhr)

    def schreibe(self, text):
        self.g.nachricht(WER, text)
        a = self.g.letzte
        return {"wahl": a["wahl"], "erwartet": a["erwartet"], "nachfrage": a["nachfrage"], "lage": deuten.lage(text),
                "erinnerungen": [e["text"] for e in a["erinnerungen"]], "id": a["id"]}

    def bewerte(self, wert):
        """Knopf auf der Seite: eine eindeutige Rückmeldung zur letzten Antwort."""
        if self.g.offen:
            self.k.empfange({"typ": "rueckmeldung", "id": self.g.offen["id"], "wer": WER, "wert": wert, "sicher": 1.0})

    def vergiss(self):
        self.k.empfange({"typ": "vergiss", "wer": WER})
        self.g = Gespraech(self.k, self.g.schreibe, uhr=self.g.uhr)

    def stand(self, lage=""):
        """Was Kortex gerade über dich denkt, direkt aus dem Kern gelesen."""
        w, typen = self.k.wahl, [e["typ"] for e in self.k.tagebuch.alle()]
        return {"stile": {o: round(w.schaetze(o, lage, WER)[0], 4) for o in stile.ANSAGE},
                "anfang": stile.VERMUTUNG[lage], "erlaubt": stile.erlaubt(lage),
                "wissen": {t: v for (x, t), v in self.k.nachfragen.wissen.items() if x == WER},
                "gefragt": {t: v for (x, t), v in self.k.nachfragen.fragen.items() if x == WER},
                "nachrichten": typen.count("anlass"),
                "rueckmeldungen": typen.count("rueckmeldung")}


class Leben:
    """Ein Leben in der Übungswelt, Schleife wie in pruefen/messen.py."""

    def __init__(self, saat):
        self.welt = Welt(saat)
        self.g = Gehirn(self.welt.hallo(), [("besiegt:ender_dragon", 1)], saat)
        self.g.wahrnehmen(self.welt.wahrnehmung())
        self.n = 0

    def karte(self):
        return {d: [[p[0], p[2]] for p in o] for d, o in self.welt.orte.items()}

    def schritt(self):
        w, g = self.welt, self.g
        h, verb, a = g.entscheide()
        warum, art = g.warum, g.bisher
        erg, ereignisse = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, w.wahrnehmung(), ereignisse)
        self.n += 1
        return {"n": self.n, "tat": h, "art": art, "warum": warum, "ok": erg["ok"], "leben": w.leben, "hunger": w.hunger,
                "dim": w.dim, "pos": [w.pos[0], w.pos[2]], "inv": w.inv, "tode": w.tode, "nacht": w.nacht(),
                "tag": w.t // 24000 + 1, "tot": any(e["art"] == "tod" for e in ereignisse), "erreicht": list(w.erreicht),
                "gelernt": len(g.modell.wissen), "ziel": "besiegt:ender_dragon" in w.erreicht}


chat = leben = None


def rufe(name, *a):
    """Einziger Zugang für die Seite: Name und einfache Werte hinein, JSON heraus."""
    global chat, leben
    if name == "chat_start":
        chat = Chat(json.loads(a[0]))
        r = None
    elif name == "chat_zeilen":
        r = chat.k.tagebuch.zeilen
    elif name == "leben_start":
        leben = Leben(int(a[0]))
        r = leben.karte()
    elif name == "schritt":
        r = leben.schritt()
    else:
        r = getattr(chat, name)(*a)
    return json.dumps(r, ensure_ascii=False)
