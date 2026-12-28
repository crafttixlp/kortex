"""Wörterbuch, das mitwächst. Drei Wege, vom sichersten zum unsichersten:

1. gelernt: jemand hat das Wort gesagt (überschreibt alles andere)
2. start:   mitgeliefert für eine Welt (woerter/*.json)
3. gebaut:  zusammengesetzt aus bekannten Teilen, z. B. iron + shovel = Eisenschaufel.
            Teile lernt es aus gesagten Wörtern: birch_log = Birkenholz -> birch = "Birken".
Was fehlt, merkt es sich mit Häufigkeit und fragt danach. Nichts wird stillschweigend erraten.

Schreibweise eines Wortes: "die Schaufel, Schaufeln". Ohne Mehrzahl ist es ein Stoff ("das Holz": 3 Holz).
Dritte Angabe, wenn sich der Wen-Fall ändert: "der Drache, Drachen, Drachen".
"""
import json
import os
import re
from collections import Counter
from dataclasses import dataclass, replace
from pathlib import Path

ARTIKEL = {"der": "m", "die": "f", "das": "n"}
_EIN = {"m": ("ein", "einem", "einen"), "f": ("eine", "einer", "eine"), "n": ("ein", "einem", "ein")}
WER, WEM, WEN = 0, 1, 2
_ENDUNG = {"m": (("er", "em", "en"), ("er", "en", "en")), "f": (("e", "er", "e"), ("e", "en", "e")),
           "n": (("es", "em", "es"), ("es", "en", "es"))}       # ohne "ein", mit "ein"


@dataclass(frozen=True)
class Wort:
    text: str
    artikel: str = ""           # leer: unbekannt, dann in Anführungszeichen ohne Artikel
    mehrzahl: str = ""          # leer: Stoff
    gebeugt: str = ""           # Wem- und Wen-Fall, falls anders
    herkunft: str = "start"

    @classmethod
    def lies(cls, s, herkunft="start"):
        kopf, *rest = [x.strip() for x in s.split(",")]
        art, _, text = kopf.partition(" ")
        if art not in ARTIKEL or not text:
            raise ValueError(f"Erwartet z. B. 'die Schaufel, Schaufeln', nicht {s!r}")
        return cls(text, art, *(rest + ["", ""])[:2], herkunft)

    def als_text(self):
        return ", ".join(x for x in (f"{self.artikel} {self.text}", self.mehrzahl, self.gebeugt) if x)

    def sag(self, fall=WEN, n=1):
        """n Stück davon im passenden Fall, z. B. 'einen Zombie', '3 Bretter', 'Holz'."""
        n = round(n, 1)
        n = int(n) if n == int(n) else n
        if not self.artikel:
            return f"„{self.text}“" if n == 1 else f"{_zahl(n)}-mal „{self.text}“"
        if n != 1:
            if not self.mehrzahl and " " in self.text:
                return f"{_zahl(n)} Stück {self.sag(WEN)}"
            m = self.mehrzahl or self.text
            if fall == WEM and self.mehrzahl and m[-1] not in "ns":
                m += "n"
            return f"{_zahl(n)} {m}"
        t = self.gebeugt if self.gebeugt and fall != WER else self.text
        g = ARTIKEL[self.artikel]
        eigen, _, kern = t.partition(" ")
        if kern and eigen.islower() and eigen.endswith("e"):    # Eigenschaftswort: das rohe Fleisch -> rohes Fleisch
            t = eigen[:-1] + _ENDUNG[g][bool(self.mehrzahl)][fall] + " " + kern
        return f"{_EIN[g][fall]} {t}" if self.mehrzahl else t


def _fuege(vorn, wort):
    """Eisen + Axt -> Eisenaxt, aber 'rote ' + Axt -> rote Axt"""
    return vorn + (wort if not vorn or vorn.endswith(" ") else wort[:1].lower() + wort[1:])


def _zahl(n):
    return str(n).replace(".", ",")


class Woerterbuch:
    def __init__(self, start=(), gelernt=None):
        """start: Pfade zu mitgelieferten Wörtern, gelernt: Datei, in der das Dazugelernte liegt."""
        self.pfad = Path(gelernt) if gelernt else None
        self.start = {"woerter": {}, "teile": {}, "handlungen": {}, "orte": {}}
        for p in start:
            for art, d in json.loads(Path(p).read_text("utf-8")).items():
                self.start[art].update(d)
        self.neu = {"woerter": {}, "handlungen": {}, "orte": {}, "begriffe": {}, "namen": {}}
        self.fehlt = Counter()          # "art:name" -> wie oft gebraucht
        if self.pfad and self.pfad.exists():
            d = json.loads(self.pfad.read_text("utf-8"))
            self.fehlt.update(d.pop("fehlt", {}))
            for art in self.neu:
                self.neu[art].update(d.get(art, {}))
        self._baue_teile()

    def sichere(self):
        if self.pfad:
            zwischen = self.pfad.with_name(self.pfad.name + ".neu")
            zwischen.write_text(json.dumps({**self.neu, "fehlt": dict(self.fehlt)}, ensure_ascii=False, indent=1), "utf-8")
            os.replace(zwischen, self.pfad)

    # --- Nachschlagen ------------------------------------------------------------

    def wort(self, name, zaehle=True):
        if name in self.neu["woerter"]:
            return Wort.lies(self.neu["woerter"][name], "gelernt")
        if name in self.start["woerter"]:
            return Wort.lies(self.start["woerter"][name])
        w = self._zusammengesetzt(name)
        if w:
            return w
        if zaehle:
            self.fehlt["wort:" + name] += 1
        return Wort(name.replace("_", " "), herkunft="fehlt")

    def handlung(self, name, zaehle=True):
        """-> [Grundform, 'habe/bin' + Mittelwort], mit {wen}, {wem} oder {ort} als Platz für das Ding; oder None"""
        h = self.neu["handlungen"].get(name) or self.start["handlungen"].get(name)
        if h is None and zaehle:
            self.fehlt["handlung:" + name] += 1
        return h

    def ort(self, name, zaehle=True):
        o = self.neu["orte"].get(name) or self.start["orte"].get(name)
        if o is None and zaehle:
            self.fehlt["ort:" + name] += 1
        return o or f"am Ort „{name.replace('_', ' ')}“"

    def _zusammengesetzt(self, name):
        teile = name.split("_")
        for i in range(1, len(teile)):          # längster bekannter Schluss zuerst
            kopf = "_".join(teile[i:])
            q = self.neu["woerter"].get(kopf) or self.start["woerter"].get(kopf) or self.schluss.get(kopf)
            vorn = self._vorn(teile[:i])
            if q and vorn:
                k = Wort.lies(q)
                def dran(x):
                    return x and _fuege(vorn, x)
                return Wort(dran(k.text), k.artikel, dran(k.mehrzahl), dran(k.gebeugt), "gebaut")
        return None

    def _vorn(self, teile):
        """Alle vorderen Teile müssen bekannt sein, sonst lieber nachfragen."""
        if not teile:
            return ""
        for i in range(len(teile), 0, -1):
            t = self.teile.get("_".join(teile[:i]))
            if t:
                rest = self._vorn(teile[i:])
                if rest is not None:
                    return _fuege(t, rest) if rest else t
        return None

    def _baue_teile(self):
        """Vorderteile aus allen bekannten Wörtern ableiten, mitgelieferte Teile gehen vor."""
        self.schluss = {k: v for k, v in self.start["teile"].items() if v.split(" ")[0] in ARTIKEL}
        stimmen = {}
        alle = {**self.start["woerter"], **self.neu["woerter"]}
        for name, q in alle.items():
            teile, text = name.split("_"), Wort.lies(q).text
            for i in range(1, len(teile)):
                k = alle.get("_".join(teile[i:])) or self.schluss.get("_".join(teile[i:]))
                k = k and Wort.lies(k)          # auch die Mehrzahl zählt: Eichenbretter endet auf Bretter
                ende = k and next((e.lower() for e in (k.text, k.mehrzahl) if e and text.lower().endswith(e.lower())), "")
                if ende and len(text) > len(ende) + 1 and " " not in text[:-len(ende)].strip():
                    zahl = 100 if name in self.neu["woerter"] else 1      # Gesagtes wiegt mehr
                    stimmen.setdefault("_".join(teile[:i]), Counter())[text[:-len(ende)]] += zahl
        self.teile = {k: min(c, key=lambda t: (-c[t], t)) for k, c in stimmen.items()}
        self.teile.update({k: v for k, v in self.start["teile"].items() if k not in self.schluss})

    # --- Dazulernen --------------------------------------------------------------

    def deute(self, text):
        """Versteht ein Wort, wie ein Mensch es sagt -> (Wort oder None, was noch unklar ist: "", "wort", "artikel", "mehrzahl")"""
        t = re.sub(r"^(das|es) (ist|sind|heißt)\s+", "", " ".join(text.split()).rstrip(".!"), flags=re.I)
        art, _, rest = t.partition(" ")
        ein = art.lower() if rest and art.lower() in ("ein", "eine", "einen", "einem", "einer") else ""
        artikel = art.lower() if rest and art.lower() in ARTIKEL else {"eine": "die", "einer": "die", "einen": "der"}.get(ein)
        kern = rest if artikel or ein else t
        kern = re.sub(r"^([a-zäöüß]{2,}?)e[rsnm]? (?=[A-ZÄÖÜ])", r"\1e ", kern)      # rotes Bett -> rote Bett, gebeugt wird beim Sagen
        if not kern.strip(" ,"):
            return None, "wort"
        k = self._verwandt(kern.split(",")[0].strip())
        artikel = artikel or (k and k.artikel)
        if not artikel:
            return Wort(kern), "artikel"
        wort = Wort.lies(f"{artikel} {kern}", "gelernt")
        if wort.mehrzahl or "," in kern:        # Komma ohne Mehrzahl: ausdrücklich ein Stoff
            return wort, ""
        if k and k.artikel == artikel:          # Mehrzahl vom bekannten Wort übernehmen
            vorn = wort.text[:len(wort.text) - len(k.text)]
            return replace(wort, mehrzahl=k.mehrzahl and _fuege(vorn, k.mehrzahl)), ""
        return wort, "mehrzahl"

    def lerne_wort(self, name, text):
        """text: 'der Kolben, Kolben', 'das ist ein Kolben', 'die Zauberschaufel'. Ohne Mehrzahl gilt es als Stoff.
        -> None, oder eine Rückfrage, wenn der Artikel nicht klar ist"""
        wort, unklar = self.deute(text)
        if unklar == "wort":
            return "Wie heißt es?"
        if unklar == "artikel":
            return f"Heißt es der, die oder das {wort.text}?"
        self.neu["woerter"][name] = wort.als_text()
        return self._gelernt("wort:" + name)

    def _verwandt(self, text):
        """Das längste bekannte Wort, auf das der Text endet: Eisenschaufel -> die Schaufel."""
        alle = {**self.start["woerter"], **self.schluss, **self.neu["woerter"]}
        passt = [w for w in map(Wort.lies, alle.values()) if text.lower().endswith(w.text.lower())]
        return max(passt, key=lambda w: len(w.text), default=None)

    def lerne_handlung(self, name, grundform, vergangen):
        """z. B. ('melken', '{wen} melken', 'habe {wen} gemolken')"""
        if vergangen.split(" ")[0] not in ("habe", "bin"):
            raise ValueError("Die Vergangenheit beginnt mit 'habe' oder 'bin'")
        self.neu["handlungen"][name] = [grundform, vergangen]
        return self._gelernt("handlung:" + name)

    def lerne_ort(self, name, wo):
        """z. B. ('the_nether', 'im Nether')"""
        self.neu["orte"][name] = wo
        return self._gelernt("ort:" + name)

    def merke_begriff(self, name, fakten):
        """Ein Begriff, den Kortex selbst gebildet hat. Bis er einen Namen bekommt, wird er umschrieben."""
        if self.neu["begriffe"].get(name) != fakten:
            self.neu["begriffe"][name] = dict(fakten)
            self.neu["namen"].pop(name, None)   # hat sich die Bedeutung geändert, passt der alte Name nicht mehr
            self.sichere()

    def nenne_begriff(self, name, text):
        self.neu["namen"][name] = text.strip()
        return self._gelernt("begriff:" + name)

    def _gelernt(self, schluessel):
        self.fehlt.pop(schluessel, None)
        self._baue_teile()
        for k in [k for k in self.fehlt if k.startswith("wort:") and self.wort(k[5:], False).herkunft != "fehlt"]:
            del self.fehlt[k]                   # durch das neue Wort jetzt auch klar
        self.sichere()

    def fragen(self, anzahl=3):
        """Was am häufigsten fehlt, zuerst. -> [(art, name, frage, wie oft)]"""
        satz = {"wort": "Wie heißt „{}“ auf Deutsch?", "handlung": "Was tue ich bei „{}“?", "ort": "Wo bin ich bei „{}“?",
                "begriff": "Wie würdest du „{}“ nennen?"}
        o = []
        for k, n in sorted(self.fehlt.items(), key=lambda x: (-x[1], x[0]))[:anzahl]:
            art, _, name = k.partition(":")
            o.append((art, name, satz[art].format(name.replace("_", " ")), n))
        return o

    def lohnend(self, namen, anzahl=1, ohne=()):
        """Welches Wort würde am meisten der Namen erschließen? -> [(name, wie viele, Beispiele)]"""
        offen = [n for n in namen if self.wort(n, False).herkunft == "fehlt"]
        treffer = {}
        for n in offen:
            teile = n.split("_")
            for i in range(len(teile)):
                schluss = "_".join(teile[i:])
                if self.wort(schluss, False).herkunft == "fehlt":
                    treffer.setdefault(schluss, set()).add(n)
                elif i:                         # hinten bekannt, vorn nicht: am ganzen Namen lernt es den vorderen Teil
                    treffer.setdefault("vorn:" + "_".join(teile[:i]), set()).add(n)
                    break
        o = []
        for k, ns in treffer.items():
            name = min(ns, key=lambda n: (len(n), n)) if k.startswith("vorn:") else k
            if k.startswith("vorn:"):
                ns = ns | {n for n in offen if n.startswith(k[5:] + "_")}
            if name not in ohne:
                o.append((name, len(ns), sorted(ns, key=lambda n: (len(n), n))[:3]))
        gesehen, liste = set(), []
        for x in sorted(o, key=lambda x: (-x[1], -len(x[0]), x[0])):
            if x[0] not in gesehen:
                gesehen.add(x[0])
                liste.append(x)
        return liste[:anzahl]
