"""Eigene Beispielsätze: merken, sofort anwenden und die kleinen Netze damit üben.

Alles liegt in derselben Datei wie das Gedächtnis. Ein eigener Satz gilt sofort, wenn er genauso wieder vorkommt.
Damit Kortex auch ähnliche Sätze besser versteht, müssen die Netze geübt werden (dafür braucht es numpy).
"""
import importlib.util
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
import threading
import zlib
from pathlib import Path

from sprechen.finder import Finder
from sprechen.lesen import Gelesen
from sprechen.netz import Netz
from sprechen.verstehen import Versteher, Verstanden
from sprechen.woerter import Woerter

HIER = Path(__file__).resolve().parent
OFT = 8                             # so oft zählt ein eigener Satz beim Üben gegenüber einem mitgelieferten
SCHLECHTER = 0.01                   # so viel darf er bei den Kontrollsätzen höchstens verlieren


def schluessel(text):
    return " ".join(re.findall(r"\w+", text.lower()))


class Ablage:
    """Eigene Sätze und Dinge, die einen Neustart überstehen"""

    def __init__(self, pfad):
        self.db = sqlite3.connect(pfad)
        self.db.execute("CREATE TABLE IF NOT EXISTS eigene_saetze(schluessel TEXT PRIMARY KEY, daten TEXT NOT NULL)")
        self.db.execute("CREATE TABLE IF NOT EXISTS ablage(name TEXT PRIMARY KEY, daten TEXT NOT NULL)")
        self.db.execute("CREATE TABLE IF NOT EXISTS texte(name TEXT PRIMARY KEY, zahl INTEGER NOT NULL, daten BLOB NOT NULL)")
        self.db.commit()

    def saetze(self):
        return {k: json.loads(d) for k, d in self.db.execute("SELECT schluessel, daten FROM eigene_saetze ORDER BY rowid")}

    def merke_satz(self, s):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO eigene_saetze VALUES(?,?)", (schluessel(s["text"]), json.dumps(s, ensure_ascii=False)))

    def loesche_satz(self, text):
        with self.db:
            self.db.execute("DELETE FROM eigene_saetze WHERE schluessel=?", (schluessel(text),))

    def texte(self):
        """[(name, Zahl der Wörter)]"""
        return self.db.execute("SELECT name, zahl FROM texte ORDER BY rowid").fetchall()

    def inhalte(self):
        return [zlib.decompress(d).decode() for d, in self.db.execute("SELECT daten FROM texte ORDER BY rowid")]

    def merke_text(self, name, text):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO texte VALUES(?,?,?)", (name, len(re.findall(r"[^\W\d_][\w-]*", text)), zlib.compress(text.encode())))

    def loesche_text(self, name):
        with self.db:
            self.db.execute("DELETE FROM texte WHERE name=?", (name,))

    def lies(self, name, sonst=None):
        z = self.db.execute("SELECT daten FROM ablage WHERE name=?", (name,)).fetchone()
        return json.loads(z[0]) if z else sonst

    def setze(self, name, wert):
        with self.db:
            self.db.execute("INSERT OR REPLACE INTO ablage VALUES(?,?)", (name, json.dumps(wert, ensure_ascii=False)))

    def zu(self):
        self.db.close()


class EigenerVersteher(Versteher):
    """Wie sonst, aber ein eigener Beispielsatz geht vor"""

    def __init__(self, ablage):
        super().__init__(netz=netz(ablage.lies("netz")), finder=finder(ablage.lies("finder")))
        self.eigene = ablage.saetze()
        if s := ablage.lies("gelesen"):
            self.w.gelesen(s)

    def kennt(self, text):
        return schluessel(text) in self.eigene

    def verstehe(self, text, frage=None):
        s = self.eigene.get(schluessel(text))
        if s:
            return Verstanden(s["art"], [tuple(f) for f in s["fakten"]], s["thema"])
        return super().verstehe(text, frage)


def netz(d):
    return Netz(d) if d else Netz.lade()


def finder(d):
    return Finder(d) if d else Finder.lade()


def numpy_da():
    return importlib.util.find_spec("numpy") is not None


def punkte(v, saetze):
    """0 bis 1: Art, Thema und Fakten richtig, gemessen wie in pruefen/verstehen_messen.py"""
    from verstehen_messen import f1
    p = 0
    for s in saetze:
        e = v.verstehe(s["text"], s.get("frage_davor"))
        p += (e.art == s["art"]) + (e.thema == s["thema"]) + f1(e.fakten, s["fakten"], v.w)
    return p / 3 / max(1, len(saetze))


class Lesen:
    """Liest im Hintergrund alle Texte. Er behält nur Wissen über Wörter, nie den Inhalt als Tatsache."""

    def __init__(self):
        self.laeuft, self.ergebnis, self.fehler, self.nochmal = False, None, "", None

    def beginne(self, texte):
        if self.laeuft:
            self.nochmal = texte
            return
        self.laeuft, self.fehler = True, ""
        threading.Thread(target=self._lies, args=(texte,), daemon=True).start()

    def _lies(self, texte):
        try:
            while texte is not None:
                self.nochmal = None
                g = Gelesen(Woerter())
                for t in texte:
                    g.lies(t)
                self.ergebnis = g.werte_aus()
                texte = self.nochmal
        except Exception as e:                      # der Chat soll weiterlaufen
            self.fehler = f"Das Lesen ist abgebrochen. ({type(e).__name__}: {e})"
        finally:
            self.laeuft = False


class Ueben:
    """Übt im Hintergrund. Übernommen wird das Ergebnis nur, wenn er bei den Kontrollsätzen nicht schlechter wird."""

    def __init__(self):
        self.text, self.laeuft, self.ergebnis, self.prozess, self.ende = "", False, None, None, False

    def beginne(self, eigene, bisher):
        if self.laeuft:
            return
        self.laeuft, self.text = True, "Er übt. Das dauert ein paar Minuten, du kannst inzwischen weiterreden."
        threading.Thread(target=self._uebe, args=(eigene, bisher), daemon=True).start()

    def _uebe(self, eigene, bisher):
        try:
            self._rechne(eigene, bisher)
        except Exception as e:                      # der Chat soll weiterlaufen
            self.text = f"Das Üben ist abgebrochen, es bleibt alles beim Alten. ({type(e).__name__}: {e})"
        finally:
            self.laeuft = False

    def _rechne(self, eigene, bisher):
        daten = HIER / "daten"
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            (d / "eigene.jsonl").write_text("".join(json.dumps({"frage_davor": None, **s}, ensure_ascii=False) + "\n" for s in eigene for _ in range(OFT)), encoding="utf-8")
            alle = [str(daten / n) for n in ("alt.jsonl", "neu.jsonl", "ein.jsonl")] + [str(d / "eigene.jsonl")]
            for was, dateien in (("netz", [*alle, str(daten / "fragen_als_art.jsonl")]), ("finder", alle)):
                self.prozess = subprocess.Popen([sys.executable, "-m", "sprechen.ueben", was, str(d / f"{was}.json"), *dateien], cwd=HIER,
                                                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
                fehler = self.prozess.communicate()[1]
                if self.ende:
                    return
                if self.prozess.returncode:
                    raise RuntimeError((fehler.strip().splitlines() or ["unbekannter Fehler"])[-1])
            neu = {w: json.loads((d / f"{w}.json").read_text()) for w in ("netz", "finder")}
        kontrolle = [json.loads(z) for z in (daten / "kontrolle.jsonl").read_text(encoding="utf-8").splitlines()]
        alt_v, neu_v = (Versteher(netz=netz(x["netz"]), finder=finder(x["finder"])) for x in (bisher, neu))
        a, n = punkte(alt_v, kontrolle), punkte(neu_v, kontrolle)
        ea, en = punkte(alt_v, eigene), punkte(neu_v, eigene)
        zahlen = f"Deine Sätze: {ea:.0%} vorher, {en:.0%} jetzt. Andere Sätze zur Kontrolle: {a:.0%} vorher, {n:.0%} jetzt."
        if n < a - SCHLECHTER:
            self.text = f"Nicht übernommen, weil er andere Sätze schlechter verstehen würde. {zahlen}"
        else:
            self.ergebnis, self.text = neu, f"Fertig geübt und übernommen. {zahlen}"

    def beende(self):
        self.ende = True
        if self.prozess and self.prozess.poll() is None:
            self.prozess.kill()
