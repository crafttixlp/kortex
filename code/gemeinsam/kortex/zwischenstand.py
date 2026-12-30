"""Zwischenstand: der gelernte Zustand als Datei neben dem Tagebuch, damit ein Neustart nur den Rest nachspielen muss.

Das Tagebuch bleibt immer die Wahrheit. Ein Zwischenstand entsteht nie aus dem laufenden Gehirn, sondern aus einem Doppel, das
nur bekommt, was im Tagebuch steht. So ist er genau das, was volles Nachspielen ergäbe. Passt etwas nicht oder ist die Datei
kaputt, wird alles nachgespielt. Wer vergessen werden will: Tagebuch.loesche entfernt auch die Zwischenstände.

Datei <tagebuch>.<handlungen>.zwischenstand: eine Zeile JSON (der Kopf), dann der Zustand (pickle).
"""
import glob
import hashlib
import io
import json
import os
import pickle
import platform
from dataclasses import asdict
from pathlib import Path

from . import neugier

FORMAT = 1
JE = 500                        # so viele Handlungen liegen zwischen zwei Zwischenständen
BEHALTEN = 2
ENDUNG = ".zwischenstand"
NICHT = ("tagebuch", "zwischenstand")   # gehört zum laufenden Programm, nicht zum Gelernten


def _summe(b):
    return hashlib.sha256(b).hexdigest()


def _kern():
    """Prüfsumme über alles, was aus Erlebnissen Gelerntes macht"""
    try:
        from numpy import __version__ as numpy
    except ImportError:
        numpy = None
    h = hashlib.sha256(f"{platform.python_version()} {numpy}".encode())
    for p in sorted(Path(__file__).parent.glob("*.py")):
        h.update(p.name.encode() + b"\0" + p.read_bytes() + b"\0")
    return h.hexdigest()


KERN = _kern()                  # gleich beim Start: Später könnte schon eine neuere Fassung auf der Platte liegen


def _paket():
    """Commit, aus dem das Server-Paket gebaut wurde (legt werkzeuge/paket.py bei), sonst "" """
    try:
        return (Path(__file__).resolve().parents[2] / "COMMIT.txt").read_text("utf-8").strip()
    except OSError:
        return ""


PAKET = _paket()


def dateien(tagebuch):
    """Alle Zwischenstände dieses Tagebuchs, der neueste zuerst -> [(Handlungen, Pfad)]"""
    vorn, o = f"{tagebuch}.", []
    for p in glob.glob(glob.escape(vorn) + "*" + ENDUNG):
        if (n := p[len(vorn):-len(ENDUNG)]).isdecimal():
            o.append((int(n), p))
    return sorted(o, reverse=True)


def _nebendatei(tagebuch):
    return f"{tagebuch}{ENDUNG}.neu"


def loesche_alle(tagebuch):
    for p in [_nebendatei(tagebuch), *(p for _, p in dateien(tagebuch))]:
        Path(p).unlink(missing_ok=True)


class _Leser(pickle.Unpickler):
    """pickle könnte beim Laden beliebigen Code starten. Hier darf es nur eigene Klassen und Zahlenfelder bauen."""
    ERLAUBT = {("collections", "deque"), ("collections", "Counter"), ("numpy", "ndarray"), ("numpy", "dtype"),
               ("numpy._core.multiarray", "_reconstruct"), ("numpy._core.multiarray", "scalar"), ("numpy._core.numeric", "_frombuffer"),
               ("numpy.core.multiarray", "_reconstruct"), ("numpy.core.multiarray", "scalar"), ("numpy.core.numeric", "_frombuffer")}

    def find_class(self, modul, name):
        if (modul, name) in self.ERLAUBT:
            return super().find_class(modul, name)
        if modul.startswith(__package__ + ".") and "." not in name:
            x = super().find_class(modul, name)
            if isinstance(x, type) and x.__module__ == modul:
                return x
        raise pickle.UnpicklingError(f"{modul}.{name} gehört nicht in einen Zwischenstand")


def _gleiche_plaetze(plaetze):
    """Die Neugier merkt sich Fakten als Bits, deren Stellen für das ganze Programm gelten. -> passen die gespeicherten dazu?"""
    kurz, lang = sorted((neugier.PLATZ, plaetze), key=len)
    if any(lang.get(k) != p for k, p in kurz.items()):
        return False
    neugier.PLATZ.update(plaetze)
    return True


class Zwischenstand:
    def __init__(self, tagebuch, umstaende, schalter):
        """umstaende: alles außer dem Tagebuch, wovon das Gelernte abhängt (Körper, Ziele, Saat)"""
        self.tagebuch, self.nr, self.doppel = tagebuch, None, None      # nr: so viele Handlungen stecken im neuesten eigenen
        self.passend = {"format": FORMAT, "kern": KERN, "schalter": asdict(schalter),
                        "umstaende": _summe(json.dumps(umstaende, sort_keys=True).encode())}

    def _pfad(self, nr):
        return f"{self.tagebuch.pfad}.{nr}{ENDUNG}"

    def _kopf(self, nr):
        return {**self.passend, "nr": nr, "geburt": self.tagebuch.geburt(), "letztes": self.tagebuch.summe(nr - 1) if nr else ""}

    def _lies(self, nr, pfad):
        with open(pfad, "rb") as f:
            kopf, inhalt = json.loads(f.readline()), f.read()
        if nr and not self.tagebuch.summe(nr - 1):
            raise ValueError("so weit reicht das Tagebuch nicht")
        for k, v in self._kopf(nr).items():
            if kopf.get(k) != v:
                raise ValueError(f"{k} ist anders")
        if kopf["inhalt"] != _summe(inhalt):
            raise ValueError("beschädigt")
        plaetze, zustand = _Leser(io.BytesIO(inhalt)).load()
        if zustand["nr"] != nr:
            raise ValueError("nr ist anders")
        if not _gleiche_plaetze(plaetze):
            raise ValueError("in diesem Programm denkt schon ein anderer")
        return zustand

    def lade(self, g, sag=None):
        """Setzt g auf den neuesten passenden Zwischenstand. -> gelang es? Sonst bleibt g, wie es war."""
        for nr, pfad in dateien(self.tagebuch.pfad):
            try:
                zustand = self._lies(nr, pfad)
            except Exception as e:              # was auch immer damit nicht stimmt: Das Tagebuch weiß alles
                if sag:
                    sag(f"Hinweis: Zwischenstand {os.path.basename(pfad)} gilt nicht ({e}).")
                continue
            g.__dict__.update(zustand)
            g._binde()
            self.nr = nr
            return True
        return False

    def schreibe(self, g):
        """g muss allein aus dem Tagebuch entstanden sein."""
        besitz = g.besitz
        try:
            if besitz:
                besitz.moegen = None            # führt zurück zum Gehirn, setzt _binde neu
            inhalt = pickle.dumps((neugier.PLATZ, {k: v for k, v in g.__dict__.items() if k not in NICHT}), 5)
        finally:
            g._binde()
        kopf = json.dumps({**self._kopf(g.nr), "inhalt": _summe(inhalt)}, ensure_ascii=False).encode()
        pfad = self.tagebuch.pfad
        neben = _nebendatei(pfad)
        with open(neben, "wb") as f:
            f.write(kopf + b"\n" + inhalt)
            f.flush()
            os.fsync(f.fileno())
        os.replace(neben, self._pfad(g.nr))
        self.nr = g.nr
        for _, p in [x for x in dateien(pfad) if x[0] > g.nr] + [x for x in dateien(pfad) if x[0] <= g.nr][BEHALTEN:]:
            Path(p).unlink(missing_ok=True)     # höhere Nummern stammen von einem anderen Tagebuch

    def beginne(self, g):
        """Ab jetzt lebt ein Doppel von g mit, das nur das Tagebuch kennt. Daraus entstehen die nächsten Zwischenstände."""
        if self.nr is None or g.nr > self.nr:
            self._versuche(self.schreibe, g)
        if self.nr is not None:
            self._versuche(self._verdopple, g)

    def folge(self, erlebnis):
        """erlebnis: so, wie es im Tagebuch steht"""
        if self.doppel:
            self._versuche(self._lerne, json.loads(erlebnis))
        if self.doppel and self.doppel.nr % JE == 0:
            self.sichere()

    def _lerne(self, e):
        doppel, self.doppel = self.doppel, None     # soll das Programm mittendrin enden, zählt ein halb gelerntes Doppel nicht
        doppel._verarbeite(e)
        self.doppel = doppel

    def sichere(self):
        if self.doppel and self.nr != self.tagebuch.anzahl():
            self._versuche(self._sichere)

    def _verdopple(self, g):
        doppel = g.__class__.__new__(g.__class__)
        doppel.__dict__.update(self._lies(self.nr, self._pfad(self.nr)), tagebuch=None, zwischenstand=None)
        doppel._binde()
        self.doppel = doppel

    def _sichere(self):
        if not os.path.exists(self._pfad(self.nr)):     # vielleicht wurde etwas vergessen, das im Doppel noch steht
            raise ValueError("der letzte wurde gelöscht")
        for e in self.tagebuch.alle(self.doppel.nr):
            self._lerne(e)
        self.schreibe(self.doppel)

    def _versuche(self, tu, *args):
        """Klappt etwas nicht, zum Beispiel weil die Platte voll ist, geht das Leben weiter, und der nächste Start dauert länger."""
        try:
            tu(*args)
        except Exception as e:
            self.doppel = None                  # erst nach dem nächsten Start wieder
            print(f"Hinweis: keine Zwischenstände mehr ({type(e).__name__}: {e}).", flush=True)
