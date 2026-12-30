"""Gedächtnis: Tagebuch (alle rohen Erlebnisse, nie gelöscht) und Ortsgedächtnis (wo war was)."""
import hashlib
import json
import math
import sqlite3

from .zwischenstand import loesche_alle


class Tagebuch:
    """SQLite-Datei. Jedes Erlebnis ist gesichert, bevor die nächste Entscheidung fällt."""

    def __init__(self, pfad):
        self.pfad = str(pfad)
        self.db = sqlite3.connect(pfad)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=FULL")
        self.db.execute("CREATE TABLE IF NOT EXISTS erlebnis(nr INTEGER PRIMARY KEY, daten TEXT NOT NULL)")
        self.db.commit()

    def beginne(self, welt, grundwissen):
        """Merkt sich beim ersten Start Welt und Grundwissen, damit ein Neustart genau dasselbe Leben fortsetzt.
        -> (welt, grundwissen dieses Lebens)"""
        self.db.execute("CREATE TABLE IF NOT EXISTS geburt(welt TEXT, grundwissen BLOB)")
        z = self.db.execute("SELECT welt, grundwissen FROM geburt").fetchone()
        if z:
            if grundwissen:
                print("Hinweis: Dieses Leben hat schon begonnen, neues Grundwissen gilt nur für ein neues Tagebuch.")
            if not z[1]:
                return z[0], None
            from .grundwissen import Grundwissen
            return z[0], Grundwissen.aus_bytes(z[1])
        if grundwissen and self.db.execute("SELECT 1 FROM erlebnis").fetchone():
            print("Hinweis: Dieses Leben hat schon begonnen, neues Grundwissen gilt nur für ein neues Tagebuch.")
            grundwissen = None
        if grundwissen and grundwissen.welt != welt:
            raise ValueError(f"Grundwissen aus {grundwissen.welt!r} passt nicht zu {welt!r}")
        if welt:
            self.db.execute("INSERT INTO geburt VALUES(?,?)", (welt, grundwissen.als_bytes() if grundwissen else None))
            self.db.commit()
        return welt, grundwissen

    def schreibe(self, nr, erlebnis):
        """-> der Text, wie er jetzt im Tagebuch steht"""
        text = json.dumps(erlebnis, ensure_ascii=False, separators=(",", ":"))
        self.db.execute("INSERT INTO erlebnis VALUES(?,?)", (nr, text))
        self.db.commit()
        return text

    def alle(self, ab=0):
        for (d,) in self.db.execute("SELECT daten FROM erlebnis WHERE nr >= ? ORDER BY nr", (ab,)):
            yield json.loads(d)

    def anzahl(self):
        return self.db.execute("SELECT coalesce(max(nr) + 1, 0) FROM erlebnis").fetchone()[0]

    def summe(self, nr):
        """Prüfsumme eines Erlebnisses, "" wenn es fehlt"""
        z = self.db.execute("SELECT daten FROM erlebnis WHERE nr = ?", (nr,)).fetchone()
        return hashlib.sha256(z[0].encode()).hexdigest() if z else ""

    def geburt(self):
        """Prüfsumme von Welt und Grundwissen dieses Lebens, "" wenn nichts davon festgehalten ist"""
        if not self.db.execute("SELECT 1 FROM sqlite_master WHERE name = 'geburt'").fetchone():
            return ""
        z = self.db.execute("SELECT welt, grundwissen FROM geburt").fetchone()
        return hashlib.sha256(str(z[0]).encode() + b"\0" + (z[1] or b"")).hexdigest() if z else ""

    def loesche(self, passt):
        """Entfernt Erlebnisse endgültig (nur auf Wunsch einer Person) und nummeriert den Rest neu."""
        loesche_alle(self.pfad)                 # zuerst: Darin stünde das Vergessene sonst weiter
        rest = [e for e in self.alle() if not passt(e)]
        self.db.execute("PRAGMA secure_delete=ON")
        with self.db:
            self.db.execute("DELETE FROM erlebnis")
            self.db.executemany("INSERT INTO erlebnis VALUES(?,?)", (
                (i, json.dumps(e, ensure_ascii=False, separators=(",", ":"))) for i, e in enumerate(rest)))
        self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        self.db.execute("VACUUM")
        self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")

    def zu(self):
        self.db.close()


class Ortsgedaechtnis:
    """Merkt sich, wo etwas zuletzt gesehen wurde, auch wenn es gerade nicht zu sehen ist."""

    JE_NAME = 12

    def __init__(self):
        self.orte = {}                  # (dimension, name) -> {pos: zuletzt gesehen}
        self.meide, self.nr = {}, 0     # (dimension, name, pos) -> (gescheiterte Wege, bis wann ein anderer Ort drankommt)

    def sieh(self, sicht, pos, dimension, t, weite):
        """sicht: [(name, pos)]. Was in Sichtweite sein müsste, aber fehlt, wird vergessen."""
        da = {(n, tuple(p)) for n, p in sicht}
        for (dim, name), stellen in list(self.orte.items()):
            if dim != dimension:
                continue
            for p in [p for p in stellen if (name, p) not in da and math.dist(p, pos) <= weite]:
                del stellen[p]
            if not stellen:
                del self.orte[dim, name]
        for name, p in da:
            s = self.orte.setdefault((dimension, name), {})
            s[p] = t
            if len(s) > self.JE_NAME:
                del s[min(s, key=lambda q: (s[q], q))]

    def vergiss(self, name, dimension, pos):
        s = self.orte.get((dimension, name), {})
        s.pop(pos, None)
        if not s:
            self.orte.pop((dimension, name), None)

    def naechster(self, name, dimension, pos):
        s = self.orte.get((dimension, name))
        return min(s, key=lambda p: (self.meide.get((dimension, name, p), (0, 0))[1] > self.nr, math.dist(p, pos), p)) if s else None

    def leeren(self):
        self.orte.clear()
