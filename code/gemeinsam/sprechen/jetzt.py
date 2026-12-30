"""Fragen nach dem Jetzt, krumm geschriebene Dinge und Antworten auf seine eigenen Fragen.

Wonach gefragt ist (hand, werkzeug, bei_dir, mag_wen) oder was jemand will (warnung, geschenk, gib, falsch, hilf), hat ein kleines Netz aus Beispielsätzen gelernt (jetzt.json, geübt mit
python -m sprechen.jetzt <saetze.jsonl> ...). Die Antwort kommt nur aus dem, was der Körper gerade meldet und was er erlebt hat.
"""
import json
import math
import re
from collections import Counter
from pathlib import Path

from .netz import Netz, zahlen
from .rat import EIN, FRAGE, zellen

WERKZEUG = ("_pickaxe", "_axe", "_shovel", "_hoe", "_sword")
RANG = ("wooden", "golden", "stone", "iron", "diamond", "netherite")
GEGENFRAGE = re.compile(r"\b(und|oder) (du|dir|selbst|selber|bei dir)\W*$|^\W*(warum|wieso|hä+|was meinst)\b", re.I)


def klang(w):
    """So klingt es ungefähr: Schreibweisen, die man leicht verwechselt, fallen zusammen"""
    for a, b in (("tsch", "ß"), ("sch", "ß"), ("ch", "ß"), ("ck", "k"), ("x", "ks"), ("ph", "f"), ("th", "t"), ("dt", "t"), ("tz", "z"), ("ie", "i"), ("ee", "i"), ("ea", "e"), ("ai", "i"), ("ei", "i"), ("ia", "i"), ("y", "i"), ("v", "f"), ("c", "k"), ("ä", "e"), ("h", "")):
        w = w.replace(a, b)
    w = re.sub(r"(.)\1+", r"\1", w)
    return w[:-1] + {"d": "t", "g": "k", "b": "p"}.get(w[-1], w[-1]) if w else w


def weit(a, b):
    """Wie viele Buchstaben sind anders?"""
    z = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        vor, z[0] = z[0], i
        for j, y in enumerate(b, 1):
            vor, z[j] = z[j], min(z[j] + 1, z[j - 1] + 1, vor + (x != y))
    return z[-1]


class Jetzt:
    SCHWELLE = 0.6

    def __init__(self, ist_ding, woerter, selbst=None, d=None):
        d = d or json.loads(Path(__file__).with_name("jetzt.json").read_text("utf-8"))
        self.ist_ding, self.w, self.selbst = ist_ding, woerter, selbst
        self.alltag = set(Path(__file__).with_name("alltag.txt").read_text("utf-8").split("\n")[1:])
        self.arten, self.a, self.b = d["arten"], zahlen(d, "a"), d["b"]

    def art(self, text):
        z, n = zellen(text, self.ist_ding), len(self.arten)
        p = dict(zip(self.arten, Netz.weich([b + sum(self.a[i * n + k] for i in z) / math.sqrt(len(z)) for k, b in enumerate(self.b)])))
        s = 1 - p.pop("anderes")
        return (max(p, key=p.get) if s >= self.SCHWELLE else None), s

    # --- Krumm geschriebene Dinge ------------------------------------------------------

    def _namen(self):
        self.selbst.ding("", False)
        if not hasattr(self, "namen"):
            self.namen = {n: x for n, x in self.selbst._namen.items() if len(n) > 3}
            self.nach_klang = {}
            for n in self.namen:
                self.nach_klang.setdefault(klang(n.replace(" ", ""))[:1], []).append((klang(n.replace(" ", "")), n))
        return self.namen

    def _bekannt(self, w):
        return w in self.alltag or w in self.w.haeufig or bool(self.w.kategorien(w)) or w in self._namen()

    def _klingt_wie(self, w):
        """Das eine Ding, dessen Name so klingt; kurze Wörter nur, wenn es genau so klingt"""
        k, darf = klang(w), (len(w) > 4) + (len(klang(w)) > 6)
        best = sorted((weit(k, x), abs(len(x) - len(k)), n) for x, n in self.nach_klang.get(k[:1], ()) if abs(len(x) - len(k)) < 3)[:2]
        if best and best[0][0] <= darf and weit(w, best[0][2].replace(" ", "")) < 4 and (len(best) < 2 or best[1][0] > best[0][0] or self.namen[best[0][2]] == self.namen[best[1][2]]):
            return best[0][2]

    def gerade(self, text):
        """"spitz hacke" -> "spitzhacke", "pikaxt" -> das Ding, das so klingt. Was er kennt, bleibt."""
        namen, t = self._namen(), text
        st = re.findall(r"[a-zäöüß]+", text.lower())
        for a, b in zip(st, st[1:]):                    # getrennt geschrieben
            if len(a) > 2 and len(b) > 2 and (a + b in namen or a + b + "e" in namen) and f"{a} {b}" not in namen:
                t = re.sub(rf"\b{a}\s+{b}\b", a + b, t, flags=re.I)
        st = re.findall(r"[a-zäöüß]+", t.lower())
        for a, b in zip(st, st[1:]):                    # getrennt und vertippt: "krafting tabel"
            if min(len(a), len(b)) > 2 and not (self._bekannt(a) and self._bekannt(b)) and (n := self._klingt_wie(a + b)):
                t = re.sub(rf"\b{a}\s+{b}\b", n, t, flags=re.I)
        for w in re.findall(r"[a-zäöüß]{3,}", t.lower()):
            if not self._bekannt(w) and (n := self._klingt_wie(w)):
                t = re.sub(rf"\b{w}\b", n, t, flags=re.I)
        return t

    # --- Antworten auf seine Frage -------------------------------------------------------

    @staticmethod
    def antwortet(text):
        return "?" not in text and not FRAGE.search(text) and not GEGENFRAGE.search(text) and len(text.split()) < 16

    # --- Was gerade ist --------------------------------------------------------------------

    def _hand(self):
        """Was in seiner Hand ist, meldet der Körper nur indirekt: Ausrüsten geht mit allem, was er hat, außer mit dem in der Hand.
        -> Name, False (kein Werkzeug) oder None (weiß es nicht)"""
        g = self.selbst.g
        ich = (getattr(g, "w", None) or {}).get("ich") or {}
        if "hand" in ich:                               # meldet der Körper es doch, zählt das
            return ich["hand"] or False
        geht = ((getattr(g, "w", None) or {}).get("geht") or {}).get("ausruesten")
        if geht is None:
            return None
        fehlt = [k[4:] for k, n in g.lage.items() if n and k.startswith("hat:") and k.endswith(WERKZEUG) and k[4:] not in geht]
        return fehlt[0] if len(fehlt) == 1 else None if fehlt else False

    def sage(self, art, text=""):
        s = self.selbst
        s.lies()
        if s.g.lage is None:
            return None
        return getattr(self, "_sage_" + art)(*([text] if art in ("warnung", "gib") else []))

    def _sage_hand(self):
        h = self._hand()
        if h:
            return f"In der Hand habe ich gerade {self.selbst.wen(h)}."
        return "In der Hand habe ich gerade kein Werkzeug und kein Schwert." if h is False else "Das kann ich gerade nicht genau sagen."

    def _sage_werkzeug(self):
        s, h = self.selbst, self._hand()
        if h and h.endswith(WERKZEUG):
            return f"Ich nehme gerade {s.wen(h)}."
        hat = [k[4:] for k, n in s.g.lage.items() if n and k.startswith("hat:") and k.endswith(WERKZEUG[:3])]
        if not hat:
            return "Mit der bloßen Hand, ein Werkzeug habe ich gerade nicht."
        hat.sort(key=lambda k: (k.endswith("_pickaxe"), next((i for i, r in enumerate(RANG) if k.startswith(r)), 0)), reverse=True)
        return f"Dabei habe ich {s.wen(hat[0])}. Ob ich das Werkzeug gerade in der Hand habe, kann ich nicht genau sagen."

    def _sage_bei_dir(self):
        wesen = (getattr(self.selbst.g, "w", None) or {}).get("wesen") or []
        namen = list(dict.fromkeys(x["wer"] for x in wesen if x.get("art") == "player" and x.get("wer")))
        if namen:
            return f"Bei mir {'ist' if len(namen) == 1 else 'sind'} gerade {' und '.join([', '.join(namen[:-1]), namen[-1]] if len(namen) > 1 else namen)}."
        if any(x.get("art") == "player" for x in wesen):
            return "Ich sehe jemanden, aber den Namen kann ich gerade nicht erkennen."
        return "Gerade sehe ich keinen anderen Spieler in meiner Nähe."

    def _sage_mag_wen(self):
        b = getattr(self.selbst.g, "bekannte", None)
        f = b.fakten() if b else []
        gut, schlecht = Counter(x["wer"] for x in f if x["was"] == "geschenkt"), Counter(x["wer"] for x in f if x["was"] == "geschlagen")
        lieb = [(n - schlecht[w], n, w) for w, n in gut.items() if n > schlecht[w]]
        vorn = "Ob ich jemanden so mag wie ein Mensch, weiß ich nicht."
        if lieb:
            _, n, w = max(lieb)
            return f"{vorn} Am nettesten zu mir war bisher {w}: {w} hat mir schon {n}-mal etwas geschenkt." if n > 1 else f"{vorn} Nett zu mir war bisher {w}: {w} hat mir etwas geschenkt."
        return f"{vorn} Geschenkt hat mir bisher noch niemand öfter etwas, als mich zu schlagen." if gut else f"{vorn} Geschenkt hat mir bisher noch niemand etwas."


    def _sage_warnung(self, text):
        s, d = self.selbst, self.selbst.ding(text, False)
        if not d:
            return "Danke für die Warnung!"
        w = s.wen(d)
        return f"Danke für die Warnung! {w[:1].upper() + w[1:]} {'sehe ich auch' if any(k.startswith('nahe:') and (k[5:] == d or k.endswith('_' + d)) for k in s.g.lage) else 'sehe ich gerade nicht'}."

    def _sage_geschenk(self):
        return "Für mich? Danke, das ist nett von dir!"

    def _sage_gib(self, text):
        s, d = self.selbst, self.selbst.ding(text, False)
        if not d:
            return "Du möchtest etwas von mir haben. Was genau?"
        hat = [k[4:] for k, n in s.g.lage.items() if n and k.startswith("hat:") and (k[4:] == d or k.endswith("_" + d))]
        if not hat:
            return f"Du möchtest etwas von mir, aber {s.wen(d)} habe ich gerade selbst nicht."
        return f"Du möchtest etwas von mir. {s.wen(hat[0])[:1].upper() + s.wen(hat[0])[1:]} habe ich. Auf Zuruf hergeben kann ich im Spiel noch nichts, das entscheide ich selbst."

    def _sage_falsch(self):
        return "Dann habe ich dich falsch verstanden. Sagst du es mir noch einmal anders?"

    def _sage_hilf(self):
        return "Wobei brauchst du Hilfe? Zuhören kann ich, auf Zuruf etwas tun kann ich im Spiel noch nicht."


K = ["hand", "werkzeug", "bei_dir", "mag_wen", "warnung", "geschenk", "gib", "falsch", "hilf", "anderes"]


def uebe(s, ist_ding, saat=0):
    import base64

    import numpy as np
    x = np.zeros((len(s), EIN), np.float32)
    for i, e in enumerate(s):
        z = zellen(e["text"], ist_ding)
        x[i, z] = 1 / len(z) ** 0.5
    ziel = np.eye(len(K), dtype=np.float32)[[K.index(e["art"]) if e["art"] in K else len(K) - 1 for e in s]]
    gewicht = np.array([1.0 if e["art"] in K and "kortex_davor" not in e and "fakten" not in e else 0.4 for e in s], np.float32)
    w, b = np.zeros((EIN, len(K)), np.float32), np.zeros(len(K), np.float32)
    gw2, gb2, r = np.full_like(w, 1e-6), np.full(len(K), 1e-6), np.random.default_rng(saat)
    for _ in range(40):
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
    return {"arten": K, "a": base64.b64encode(np.round(w / m).astype(np.int8).tobytes()).decode(), "mass_a": m, "b": [float(q) for q in b]}


def bereinige(s, ist_ding):
    """In älteren Listen heißt "anderes" nur: keine der damaligen Arten. Was deutlich nach einer später dazugekommenen klingt, fällt heraus."""
    neu = {"warnung", "geschenk", "gib", "falsch", "hilf"}
    ab = next((i for i, e in enumerate(s) if e["art"] in neu), None)
    if ab is None:
        return s
    sicher = [e for i, e in enumerate(s) if e.get("runde") == 2]
    j = Jetzt(ist_ding, None, d=uebe(sicher, ist_ding))
    j.SCHWELLE = 0.6
    return [e for e in s if e in sicher or e["art"] != "anderes" or j.art(e["text"])[0] not in neu]


if __name__ == "__main__":                      # python -m sprechen.jetzt <saetze.jsonl> ...   braucht numpy
    import sys

    from .ansage import Ansagen
    from .woerter import Woerter
    s = [json.loads(z) for f in sys.argv[1:] for z in open(f, encoding="utf-8")]
    s = bereinige(s, Ansagen(Woerter()).spielding)
    Path(__file__).with_name("jetzt.json").write_text(json.dumps(uebe(s, Ansagen(Woerter()).spielding)))
    print(len(s), "Sätze")
