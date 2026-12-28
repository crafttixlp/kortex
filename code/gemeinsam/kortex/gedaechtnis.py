"""Gedächtnis: Tagebuch (alle rohen Erlebnisse, nie gelöscht) und Ortsgedächtnis (wo war was)."""
import json
import math
import sqlite3


class Tagebuch:
    """SQLite-Datei. Jedes Erlebnis ist gesichert, bevor die nächste Entscheidung fällt."""

    def __init__(self, pfad):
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
        self.db.execute("INSERT INTO erlebnis VALUES(?,?)",
                        (nr, json.dumps(erlebnis, ensure_ascii=False, separators=(",", ":"))))
        self.db.commit()

    def alle(self):
        for (d,) in self.db.execute("SELECT daten FROM erlebnis ORDER BY nr"):
            yield json.loads(d)

    def loesche(self, passt):
        """Entfernt Erlebnisse endgültig (nur auf Wunsch einer Person) und nummeriert den Rest neu."""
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
    ANGEKOMMEN = 8      # erst so nah am alten Platz gilt etwas Bewegliches als verschwunden
    GEWANDERT = 32      # so weit weg vom alten Platz ist es wohl noch dasselbe Tier

    def __init__(self):
        self.orte = {}                  # (dimension, name) -> {pos: zuletzt gesehen}
        self.meide, self.nr = {}, 0     # (dimension, name, pos) -> (gescheiterte Wege, bis wann ein anderer Ort drankommt)

    def sieh(self, sicht, pos, dimension, t, weite, beweglich=()):
        """sicht: [(name, pos)]. Was in Sichtweite sein müsste, aber fehlt, wird vergessen.
        Bewegliches ist vielleicht nur ein Stück weiter: Das vergisst es erst, wenn es dort war oder es anderswo in der Nähe sieht."""
        da = {(n, tuple(p)) for n, p in sicht}
        for (dim, name), stellen in list(self.orte.items()):
            if dim != dimension:
                continue
            jetzt = [q for n, q in da if n == name] if name in beweglich else ()
            for p in [p for p in stellen if (name, p) not in da and math.dist(p, pos) <= (self.ANGEKOMMEN if name in beweglich else weite)
                      or any(q != p and math.dist(p, q) <= self.GEWANDERT for q in jetzt)]:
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
