"""Post: Was die Kortexe von sich aus schreiben (daten/post/NAME.jsonl), und die Antworten darauf.

Antworten kommen nach daten/post/NAME.antworten.jsonl. Kortex lernt daraus nur, wovon er schreibt. Sie steuern nichts.
"""
import json
import math
import os
import re
import threading
import time

from .sammler import Leser

JE_KORTEX = 50              # so viele Nachrichten bleiben je Kortex zu sehen
TEXT_MAX = 500
DATEI_MAX = 1_000_000       # mehr Antworten nimmt ein Fach nicht an
STEUERZEICHEN = re.compile(r"[\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069]+")


class Unbekannt(Exception):
    pass


class Voll(Exception):
    pass


def _saetze(leser):
    for zeile in leser.zeilen():
        try:
            m = json.loads(zeile)
        except (ValueError, RecursionError):
            continue
        if isinstance(m, dict) and type(m.get("id")) is int and type(m.get("t")) in (int, float) and math.isfinite(m["t"]):
            yield m


class Post:
    def __init__(self, daten, sammler):
        self.ordner, self.sammler = os.path.join(daten, "post"), sammler
        self.faecher = {}                       # Name -> (Leser der Nachrichten, Leser der Antworten, {id: Nachricht})
        self.schloss = threading.Lock()

    def runde(self):
        """Im Takt des Sammlers: nur das Neue lesen."""
        if not os.path.isdir(self.ordner):
            return
        with self.schloss:
            for k in list(self.sammler.alle.values()):
                name = k["name"]
                if name not in self.faecher:
                    self.faecher[name] = (Leser(self._pfad(name), laenge=3000), Leser(self._pfad(name, True), laenge=3000), {})
                nachrichten, antworten, da = self.faecher[name]
                for m in _saetze(nachrichten):
                    if isinstance(m.get("text"), str):
                        da[m["id"]] = {"id": m["id"], "t": m["t"], "text": m["text"][:TEXT_MAX], "wert": 0, "antwort": None}
                for a in _saetze(antworten):
                    self._merke(da, a)
                for i in sorted(da)[:-JE_KORTEX]:
                    del da[i]

    def _pfad(self, name, antworten=False):
        return os.path.join(self.ordner, name + (".antworten.jsonl" if antworten else ".jsonl"))

    @staticmethod
    def _merke(da, a):
        m = da.get(a["id"])
        if m:
            if a.get("wert") in (1, -1):
                m["wert"] = a["wert"]
            if isinstance(a.get("text"), str):
                m["antwort"] = a["text"][:TEXT_MAX]

    def liste(self):
        with self.schloss:
            alle = [{"nr": k["nr"], "name": k["name"], **m} for k in list(self.sammler.alle.values())
                    for m in self.faecher.get(k["name"], (0, 0, {}))[2].values()]
        return {"an": os.path.isdir(self.ordner), "alle": sorted(alle, key=lambda m: m["t"], reverse=True)}

    def antworte(self, m):
        """m = {nr, id, wert: 1 oder -1} oder {nr, id, text}. ValueError: ungültig, Unbekannt: gibt es nicht, Voll, OSError"""
        if not isinstance(m, dict) or type(m.get("nr")) is not int or type(m.get("id")) is not int:
            raise ValueError
        zeile = {"id": m["id"], "t": round(time.time(), 1)}
        if "text" in m:
            if not isinstance(m["text"], str):
                raise ValueError
            zeile["text"] = STEUERZEICHEN.sub(" ", m["text"]).strip()[:TEXT_MAX]
            if not zeile["text"]:
                raise ValueError
        elif type(m.get("wert")) is int and m["wert"] in (1, -1):
            zeile["wert"] = m["wert"]
        else:
            raise ValueError
        # Erst als Bytes fertig machen: Halbe Zeichen (einzelne Surrogate) fallen hier auf, nicht mitten im Schreiben.
        fertig = json.dumps(zeile, ensure_ascii=False).encode("utf-8") + b"\n"
        with self.schloss:
            k = self.sammler.alle.get(m["nr"])
            da = self.faecher.get(k["name"], (0, 0, {}))[2] if k else {}
            if m["id"] not in da:
                raise Unbekannt
            if zeile.get("wert") == da[m["id"]]["wert"]:
                return                          # zweimal dasselbe getippt
            pfad = self._pfad(k["name"], True)
            if os.path.exists(pfad) and os.path.getsize(pfad) > DATEI_MAX:
                raise Voll
            with open(pfad, "ab", buffering=0) as f:
                ab = f.tell()
                if f.write(fertig) != len(fertig):
                    f.truncate(ab)              # keine halbe Zeile stehen lassen
                    raise OSError("Platte voll")
            self._merke(da, zeile)
