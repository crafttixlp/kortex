"""Rat und Zielvorschläge aus dem Gespräch: "du brauchst aber eine", "dein neues ziel ist gold".

Ob etwas ein Rat, ein Zielvorschlag oder etwas anderes ist, hat ein kleines Netz aus Beispielsätzen gelernt (rat.json, geübt mit
python -m sprechen.rat). Worum es geht, steht im Satz oder im Satz davor. Heraus kommt eine Vermutung für kortex/tipps.py: Er probiert sie
aus und behält sie nur, wenn sie hilft. Kein Befehl.
"""
import json
import math
import re
import zlib
from pathlib import Path

from .netz import MUNDART, Netz, zahlen

EIN = 8192


def zellen(text, ist_ding):
    """Nachricht -> Nummern der aktiven Eingänge. Dinge des Spiels zählen nur als "Ding", damit er Sätze lernt und nicht Gegenstände."""
    ws = [MUNDART.get(w, w) for w in re.findall(r"\w+|\?", text.lower().replace("'s", " es"))]
    ws = ["DING" if len(w) > 2 and ist_ding(w) else w for w in ws]
    rand = ["<", *ws, ">"]
    z = {"w:" + w for w in ws} | {f"p:{a} {b}" for a, b in zip(rand, rand[1:])} | {f"s:{a} {b}" for a, b in zip(rand, rand[2:])}
    z |= {f"g:{s[i:i + 4]}" for w in ws if w != "DING" for s in [f"<{w}>"] for i in range(len(s) - 3)}
    z |= {f"laenge:{min(len(ws), 8)}", f"du:{any(w in ('du', 'dir', 'dich', 'dein', 'deine', 'deinen') for w in ws)}",
          f"ich:{any(w in ('ich', 'mir', 'mich', 'mein', 'meine', 'meinen', 'wir') for w in ws)}"}
    return sorted({zlib.crc32(a.encode()) % EIN for a in z})


KEIN_DING = {"spieler", "spielern", "wollen", "schienen", "augen", "karte", "spitze", "block", "fähre", "leiten", "begriff", "eis"}
NEIN = re.compile(r"\b(nicht|nie|niemals|nichts|nix|kein\w*|ned|net)\b")
ZURUECK = re.compile(r"\b(sowas|so was|dafür|damit|davon|dazu|welche[nsr]?|(eine?[nrsm]?|ne|nen|die|das|den)(?= (andere\w*|noch|erst|zuerst|vorher|mal|halt|aber|auch|dafür|lieber|besser|geht|gehts|nicht|brauchst|musst|dann|sonst|eh|schon|jetzt|bitte)\b|\W*$|[,.!]))\b|\b(eine?[nrsm]?|die|das|den)\W*$")
SOFORT = re.compile(r"^\W*(geh|lauf|renn|komm|kumm|spring|wart|folg|bleib|dreh|schau|bau dich|grab dich)\w*\b", re.I)     # hier und jetzt, siehe zuruf.py
NOETIG = re.compile(r"\b(brauch\w*|bräucht\w*|fehlt|ohne|zuerst|erst|vorher)\b")
FRAGE = re.compile(r"^\W*((und|aber|sag mal|ey|hey) )?(was|wos|wie|wia|wo|wer|wen|wem|wann|warum|wieso|weshalb|weswegen|wozu|wofür|woher|wohin|welche\w*|(?!sonst|erst)\w+st(e|'n)?( (du|dir|dich|dus|di|des|das|es|ein\w*|nen|ne|n|schon)\b)|[a-zäöü]+ste)\b", re.I)    # Wortstellung einer Frage
SPAET = re.compile(r"\b(später|erst wenn\w*|irgendwann|zum schluss|ganz am ende|heb \w+ .*\bauf)\b")
LASS = re.compile(r"\b(lass\w*|hör\w* auf|vergiss|spar dir|finger weg|weg von|in ruhe|meid\w*)\b")
ANGRIFF = re.compile(r"\b(\w*(besieg|erleg|bekämpf|töte|killt?|jag)\w*|kämpf\w*|platt|hau\w*|schlag\w*|umleg\w*)\b")
PERSON = "player"
ERZ = re.compile(r"_(ingot|nugget)$|^raw_")
BRAUCHT_VERB = "ausruesten", "herstellen"


class Rat:
    SCHWELLE = 0.55              # so sicher muss er sein, dass es ein Rat oder ein Zielvorschlag ist

    def __init__(self, ist_ding, d=None, selbst=None):
        """ist_ding(wort) -> nennt das Wort ein Ding des Spiels? selbst: sein Leben im Spiel, siehe selbst.py"""
        d = d or json.loads(Path(__file__).with_name("rat.json").read_text("utf-8"))
        self.ist_ding, self.selbst, self.leser = ist_ding, selbst, None
        self.arten, self.a, self.b = d["arten"], zahlen(d, "a"), d["b"]

    def art(self, text):
        """-> ("rat", "ziel" oder None, wie sicher)"""
        if "?" in text or FRAGE.search(text):                         # eine Frage ist kein Rat
            return None, 0.0
        z, n = zellen(text, self.ist_ding), len(self.arten)
        p = dict(zip(self.arten, Netz.weich([b + sum(self.a[i * n + k] for i in z) / math.sqrt(len(z)) for k, b in enumerate(self.b)])))
        s = 1 - p["anderes"]
        return (max(("rat", "ziel"), key=p.get) if s >= self.SCHWELLE else None), s

    # --- Was genau? ------------------------------------------------------------------

    def _lies(self):
        if not self.leser:
            import uebersetzer

            from post.tipps_lesen import Leser

            class Genau(Leser):                 # "wollen" ist keine Wolle: Im freien Gespräch zählen nur fast genau getroffene Wörter
                def _ungefaehr(self, s, formen):
                    n = super()._ungefaehr(s, formen)
                    return n if n and any(f.endswith(s) or abs(len(f) - len(s)) < 2 and f[:3] == s[:3] for f, x in formen.items() if x == n) else None

                def _dinge(self, text, g):
                    return [d for d in super()._dinge(text, g) if text[d[0]:d[1]] not in KEIN_DING]
            p = Path(uebersetzer.__file__).resolve().parent.parent / "woerter/gegenstaende.json"
            self.gegenstaende = json.loads(p.read_text("utf-8")) if p.exists() else []
            self.leser = Genau(self.selbst.u, self.gegenstaende)
        return self.leser

    def _dinge(self, text, g):
        """-> wie Leser._dinge, dazu Sammelwörter wie "gold", die nur sein Lebenslauf kennt"""
        t = (text or "").lower()
        d = self._lies()._dinge(t, g)
        if not d and (n := self.selbst.ding(t, False)):
            d = [(0, len(t), [n], 1)]
        return d

    def tut_gerade(self):
        """Womit er sich gerade beschäftigt -> Handlung oder None"""
        s = self.selbst
        s.lies()
        p = s._plan()
        return p and (p[2].get("ausprobieren") or next(iter(p[2].get("schritte") or []), None)) or (s.lauf[-1]["h"] if s.lauf else None)

    def _weg(self, name, g, t):
        """Mit welcher Handlung könnte er das bekommen? Was schon geklappt hat, sonst eine Vermutung"""
        s = self.selbst
        if x := next((x for x in reversed(s.lauf) if x["ok"] and name in x["plus"]), None):
            return x["h"]
        kennt = lambda art: any(name in (q.get(art) or ()) for q in (g.bekannt, g.entdeckt))        # noqa: E731
        if kennt("wesen") or not kennt("gegenstand") and not kennt("block") and name not in self.gegenstaende:
            return "angreifen:" + name if ANGRIFF.search(t) or name in ("ender_dragon", "wither") else None
        erz = ERZ.sub("", name) + "_ore"
        if erz in self.gegenstaende and not name.endswith("_ore"):
            return "abbauen:" + erz
        return ("abbauen:" if kennt("block") or name.endswith(("_ore", "_log", "_leaves")) else "herstellen:") + name

    def vermutung(self, text, art, davor=()):
        """-> {"handlung", "rat", "braucht"} oder None. davor: die Sätze davor, der jüngste zuerst"""
        g, l, tun = self.selbst.g, self._lies(), self.tut_gerade()
        t = text.lower()
        eigen = (tun or "").partition(":")[2]
        if art == "ziel" and SOFORT.search(t):
            return None
        if tun and SPAET.search(t) and not (NEIN.search(t) or re.search(r"\b(brauch\w*|fehlt|ohne|zuerst|vorher)\b", t)) and all(eigen in x[2] for x in self._dinge(t, g)):
            return {"handlung": tun, "rat": "spaeter", "braucht": {}}
        if art == "ziel" and not (tun and NOETIG.search(t)):
            d = self._dinge(t, g)
            if not d or NEIN.search(t):
                return None
            name = re.sub("_hoe$", "_pickaxe", l._eins(d[-1][2], g)) if "feld" not in t else l._eins(d[-1][2], g)
            tipp = {"handlung": self._weg(name, g, t), "rat": "probier", "braucht": {}}
        else:
            tipp = l.lies(text, tun, g)
            if tipp and tipp["rat"] == "spaeter" and re.search(r"\b(vorher|zuerst)\b", t):
                tipp = None                     # "noch nicht, hol dir vorher ...": Das Vorher zählt
            if tipp and tipp["rat"] == "probier" and tipp["handlung"] != tun and tun and tipp["handlung"].startswith(BRAUCHT_VERB):
                name = tipp["handlung"].partition(":")[2]           # "bau dir erst eine Leiter": Das hilft bei dem, was er gerade tut
                tipp = {"handlung": tun, "rat": "braucht", "braucht": {"hat:" + name: 1}}
            if not tipp and tun and not NEIN.search(t):
                d = [x for x in self._dinge(t, g) if eigen not in x[2]]
                if LASS.search(t):
                    wesen = d and self._weg(l._eins(d[0][2], g), g, "besiegen")
                    return {"handlung": wesen, "rat": "lass", "braucht": {}} if wesen and wesen.startswith("angreifen") else None
                if not re.search(r"\bund\b", t):
                    d = d[:1]                   # "die schaufel für den kies": Das Erste ist gemeint
                if not d and ZURUECK.search(t) and not self._dinge(t, g):       # "du brauchst aber eine": Wovon war gerade die Rede?
                    d = next((e[:1] for s in davor if (e := [x for x in self._dinge(s, g) if eigen not in x[2]])), [])
                    d = [(0, 0, n, 1) for _, _, n, _ in d]
                    t = ""
                tipp = l._braucht(tun, d, t, g) if d else None
        if tipp and tipp["rat"] == "braucht":
            if "feld" not in t:                 # Spieler sagen "Hacke" und meinen die Spitzhacke
                tipp["braucht"] = {re.sub("_hoe$", "_pickaxe", k): n for k, n in tipp["braucht"].items()}
            tipp["braucht"] = {k: n for k, n in tipp["braucht"].items() if k.startswith("nahe:") or k[4:] in self.gegenstaende}
        if not tipp or not tipp["handlung"] or tipp["handlung"].startswith("geben") or tipp["rat"] == "braucht" and not tipp["braucht"]:
            return None
        if tipp["handlung"].partition(":")[2] == PERSON:
            return None                         # niemanden angreifen, weil es jemand sagt
        return tipp


if __name__ == "__main__":                      # python -m sprechen.rat <anderes.jsonl oder rat.jsonl> ...   braucht numpy
    import base64
    import sys

    import numpy as np

    from .ansage import Ansagen
    from .woerter import Woerter

    K, dinge = ["rat", "ziel", "anderes"], Ansagen(Woerter())
    s = [json.loads(z) for f in sys.argv[1:] for z in open(f, encoding="utf-8")]
    x = np.zeros((len(s), EIN), np.float32)
    for i, e in enumerate(s):
        z = zellen(e["text"], dinge.spielding)
        x[i, z] = 1 / len(z) ** 0.5
    ziel = np.eye(3, dtype=np.float32)[[K.index(e["art"]) if e["art"] in K and "fakten" not in e else 2 for e in s]]
    gewicht = np.array([1.0 if e["art"] in K and "frage_davor" not in e and "absicht" not in e else 0.4 for e in s], np.float32)
    w, b = np.zeros((EIN, 3), np.float32), np.zeros(3, np.float32)
    gw2, gb2, r = np.full_like(w, 1e-6), np.full(3, 1e-6), np.random.default_rng(0)
    for _ in range(60):
        for t in np.array_split(r.permutation(len(s)), max(1, len(s) // 32)):
            o = x[t] @ w + b
            p = np.exp(o - o.max(1, keepdims=True))
            d = (p / p.sum(1, keepdims=True) - ziel[t]) * gewicht[t][:, None] / len(t)
            gw, gb = x[t].T @ d + 1e-4 * w, d.sum(0)
            gw2 += gw ** 2
            gb2 += gb ** 2
            w -= 0.3 * gw / np.sqrt(gw2)
            b -= (0.3 * gb / np.sqrt(gb2)).astype(np.float32)
    m = float(np.abs(w).max()) / 127
    Path(__file__).with_name("rat.json").write_text(json.dumps({"arten": K, "a": base64.b64encode(np.round(w / m).astype(np.int8).tobytes()).decode(), "mass_a": m,
                                                               "b": [float(q) for q in b]}))
    print(len(s), "Sätze")
