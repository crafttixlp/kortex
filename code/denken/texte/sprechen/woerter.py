"""Wörter: Grundformen, bekannte Kategorien und Zahlenmuster für Unbekanntes.

Zahlenmuster: Jedes Wort wird zu einem Vektor aus Buchstabenfolgen. Das Ende zählt mehr, denn im Deutschen
sagt der letzte Teil, was es ist (Blockflöte ist eine Flöte). Ähnliche Wörter ergeben eine Vermutung mit Sicherheit.
"""
import json
import math
from functools import lru_cache
from pathlib import Path

THEMA = {"instrument": "musik", "musikart": "musik", "band": "musik", "tier": "tier", "essen": "essen", "getränk": "essen",
         "sport": "sport", "spiel": "spiel", "serie": "serie", "hobby": "hobby", "beruf": "arbeit", "ort": "wohnort"}
ENDEN = ("", "e", "n", "en", "er", "s", "es", "nen", "ern", "se", "sen")
UMLAUT = str.maketrans("äöü", "aou")
OBER = {"musikinstrument": "instrument", "haustier": "tier", "vogel": "tier", "fisch": "tier", "hund": "tier", "katze": "tier",
        "speise": "essen", "gericht": "essen", "kuchen": "essen", "süßspeise": "essen", "suppe": "essen", "gemüse": "essen",
        "obst": "essen", "nachspeise": "essen", "käse": "essen", "brot": "essen", "bier": "getränk", "wein": "getränk", "tee": "getränk",
        "sportart": "sport", "kampfsport": "sport", "film": "serie", "anime": "serie", "game": "spiel", "kartenspiel": "spiel",
        "brettspiel": "spiel", "stadt": "ort", "dorf": "ort", "land": "ort", "insel": "ort", "gruppe": "band", "sänger": "band",
        "sängerin": "band", "musikrichtung": "musikart", "job": "beruf"}


def weiblich(w):
    """krankenpflegerin -> krankenpfleger, sonst unverändert"""
    return w[:-2] if w.endswith("in") and len(w) > 6 else w


def abstand1(a, b):
    """Höchstens ein Tippfehler: ein Buchstabe falsch, zu viel, zu wenig oder zwei vertauscht."""
    if abs(len(a) - len(b)) > 1:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    return a[i + 1:] == b[i:] or a[i:] == b[i + 1:] or a[i + 1:] == b[i + 1:] or (
        a[i:i + 2] == b[i:i + 2][::-1] and a[i + 2:] == b[i + 2:])


@lru_cache(20000)
def vektor(w):
    v, s = {}, f"<{w}>"
    for n in (2, 3, 4):
        for i in range(len(s) - n + 1):
            g = s[i:i + n]
            v[g] = v.get(g, 0) + (1 + 2 * (i + n) / len(s)) * n / 3
    lang = math.sqrt(sum(x * x for x in v.values())) or 1
    return {k: x / lang for k, x in v.items()}


class Woerter:
    MINDEST = 0.45                      # so ähnlich muss es sein, damit das Muster überhaupt etwas vermutet

    def __init__(self, muster=True, pfad=None):
        self.haeufig = set(Path(__file__).with_name("haeufig.txt").read_text("utf-8").split())     # Allerweltswörter
        self.start = json.loads(Path(pfad or Path(__file__).with_name("woerter.json")).read_text("utf-8"))
        self.muster_an, self.kat, self.gelernt = muster, {}, {}
        self.nach_gramm = {}
        self.aus_text = {"kat": {}, "art": {}, "woerter": set()}      # siehe lesen.py
        for k, ws in self.start.items():
            for w in ws:
                self._dazu(w.lower(), k)

    def _dazu(self, w, k):
        self.kat.setdefault(w, [])
        if k not in self.kat[w]:
            self.kat[w].append(k)
        for g, x in vektor(w).items():
            self.nach_gramm.setdefault(g, {})[w] = x

    def gelesen(self, stand):
        """Was er aus Texten über Wörter vermutet (lesen.Gelesen.werte_aus)"""
        self.aus_text = {**stand, "woerter": set(stand["woerter"])}
        self.vermute.cache_clear()

    def einen(self, w):
        """'einen Hund', 'eine Katze', 'ein Pferd', wenn er das Geschlecht aus Texten kennt, sonst None"""
        a = {"m": "einen", "w": "eine", "s": "ein"}.get(self.aus_text["art"].get(w))
        return a and f"{a} {w[:1].upper() + w[1:]}"

    def lerne(self, w, k):
        """w ist ein(e) k -> Kategorie, die Kortex daraus macht"""
        k = self.oberbegriff(k)
        self.gelernt[w] = k
        if w in self.kat:
            self.kat[w].insert(0, k)
        self._dazu(w, k)
        self.vermute.cache_clear()
        return k

    def oberbegriff(self, k):
        if k in self.start:
            return k
        if k in OBER:
            return OBER[k]
        for ende in sorted([*OBER, *self.start], key=len, reverse=True):
            if len(ende) > 3 and k.endswith(ende):
                return OBER.get(ende, ende)
        bekannt = self.kat.get(self.grund(k))
        return bekannt[0] if bekannt else k

    def grund(self, w):
        """Bekannte Grundform oder das Wort selbst: gitarren -> gitarre, hunde -> hund"""
        w = w.lower()
        if w in ("nicht", "mehr", "fern", "rest", "arm", "weit"):     # sonst wird "nicht" zur Nichte
            return w
        for a in (w, weiblich(w)):
            for e in ENDEN:
                if e and not a.endswith(e):
                    continue
                s = a[:len(a) - len(e)] if e else a
                if len(s) < 3:
                    continue
                for x in (s, s + "e", s + "en" if e != "en" else s, s + "n"):
                    if x in self.kat:
                        return w if a != w and e == "" else x
                u = s.translate(UMLAUT)
                if u != s and u in self.kat:
                    return u
        return w

    def kategorien(self, w):
        g = self.grund(w)
        return self.kat.get(g) or self.kat.get(weiblich(g)) or []

    def tippfehler(self, w):
        """Nächstes bekanntes Wort mit höchstens einem Tippfehler, sonst None"""
        if len(w) < 6 or w in self.aus_text["woerter"] or self.kategorien(w) or not self.muster_an or w in self.haeufig:
            return None
        return next((x for x, _ in self.aehnlich(w, 6) if len(x) > 5 and x[0] == w[0] and abstand1(w, x)), None)

    def aehnlich(self, w, n=5):
        p = {}
        for g, x in vektor(w.lower()).items():
            for o, y in self.nach_gramm.get(g, {}).items():
                p[o] = p.get(o, 0) + x * y
        return sorted(p.items(), key=lambda z: (-z[1], z[0]))[:n]

    @lru_cache(4000)
    def vermute(self, w):
        """-> (kategorie oder None, sicherheit 0..1, ähnlichstes Wort)"""
        k = self.kategorien(w)
        if k:
            return k[0], 1.0, self.grund(w)
        if not self.muster_an or len(w) < 4 or w in self.haeufig:
            return None, 0.0, None
        ende = max((x for x in self.kat if len(x) > 3 and len(w) > len(x) + 2 and w.endswith(x) and " " not in x), key=len, default=None)
        if ende:                                # zusammengesetztes Wort: der letzte Teil sagt, was es ist
            return self.kat[ende][0], min(0.9, 0.5 + 0.07 * len(ende)), ende
        text = self.aus_text["kat"].get(w)
        punkte, best = {}, None
        for x, s in self.aehnlich(w, 7):
            if s >= self.MINDEST:
                best = best or x
                for kk in self.kat[x][:1]:
                    punkte[kk] = punkte.get(kk, 0) + s ** 3
        if not punkte:
            return (*text, None) if text else (None, 0.0, None)
        kk = max(sorted(punkte), key=punkte.get)
        if text:                                # Klang und Umgebung zusammen
            sicher = 0.8 * self.aehnlich(w, 1)[0][1] * punkte[kk] / sum(punkte.values())
            if text[0] == kk:
                return kk, round(1 - (1 - sicher) * (1 - text[1]), 2), best
            if text[1] > sicher:
                return (*text, None)
        return kk, round(0.8 * self.aehnlich(w, 1)[0][1] * punkte[kk] / sum(punkte.values()), 2), best
