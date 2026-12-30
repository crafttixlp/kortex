"""Von sich erzählen: aus dem Leben im Spiel (Gehirn und Tagebuch) werden Antworten in ganzen Sätzen. Kein Sprachmodell.

Grundsatz: Jeder Satz geht auf einen gespeicherten Fakt zurück. Was er nicht weiß oder nie probiert hat, sagt er so.
Das Gehirn wird nur gelesen. Die Wörter kommen aus dem Übersetzer (../uebersetzer).
"""
import re
import sys
from collections import Counter
from pathlib import Path

try:
    from uebersetzer import Uebersetzer, Woerterbuch
except ImportError:
    sys.path.append(str(Path(__file__).resolve().parent.parent.parent / "uebersetzer"))
    from uebersetzer import Uebersetzer, Woerterbuch
from uebersetzer.saetze import liste
from uebersetzer.woerterbuch import WEM, WEN, WER

TAG = 24000
BEIM = {"erkunden": "Erkunden", "warten": "Warten", "schlafen": "Schlafen", "angeln": "Angeln", "gehe_zu": "Hingehen zu bekannten Orten",
        "abbauen": "Abbauen", "benutzen": "Benutzen von Blöcken", "angreifen": "Kämpfen", "essen": "Essen", "herstellen": "Herstellen", "geben": "Schenken"}
TUN = {     # Wortanfänge -> Fähigkeit
    "erkunden": "erkund entdeck", "schlafen": "schlaf schläf pennen", "angeln": "angel angle fisch", "abbauen": "abbau hack fäll grab farm sammel miner mining schürf",
    "angreifen": "kämpf besieg töte angreif schlag kill", "essen": "ess futter", "herstellen": "herstell craft bau bastel back schmied koch bräu", "geben": "schenk geb teil"}
SAMMEL = {"axt": "axe", "hacke": "pickaxe", "spitzhacke": "pickaxe", "schwert": "sword", "holz": "log", "baum": "log", "eisen": "iron_ingot", "gold": "gold_ingot", "fleisch": "beef",
          "drache": "ender_dragon", "portal": "nether_portal", "stein": "stone", "steak": "cooked_beef", "rüstung": "armor", "monster": "", "dia": "diamond", "holzkohle": "charcoal",
          "stick": "stick", "dorfbewohner": "villager", "villager": "villager", "golem": "iron_golem", "crafting table": "crafting_table", "perle": "ender_pearl", "dreck": "dirt", "erz": "ore", "kuhfleisch": "beef", "enderdrache": "ender_dragon", "feuerzeug": "flint_and_steel", "waffe": "sword", "werkzeug": "pickaxe"}
FREMD = re.compile(r"\b(?:ein\w*|a|an|ne|nen|kein\w*|das|der|die|den|viel|genug)\s+(?:\w+e[nrs]?\s+)?([a-zäöüß]{3,})\b")
OHNE_DING = set("was etwas wos bisschen bissl paar mal andere anderes alles neues sache sachen dinge zeug plan inventar tasche taschen rucksack mensch weile zeit tag leben welt gegend ganze ganzen einzige beste größte ziel leute freund".split())
ZAHL = {1: "einmal", 2: "zweimal", 3: "dreimal", 4: "viermal", 5: "fünfmal"}
GENAU = {"abbauen": "abbau hack fäll grab miner mining schürf", "angreifen": TUN["angreifen"], "herstellen": TUN["herstellen"], "essen": "ess"}     # nennt jemand genau diese Tätigkeit, zählt keine andere
ERZ = {d: e + "_ore" for d, e in {"iron_ingot": "iron", "gold_ingot": "gold", "copper_ingot": "copper", "diamond": "diamond", "coal": "coal", "emerald": "emerald", "redstone": "redstone",
                                   "lapis_lazuli": "lapis"}.items()}         # "eisen abbauen" meint das Erz
ROH = ("beef", "porkchop", "mutton", "chicken", "cod", "salmon")
LAUFEN = ("gehe_zu", "erkunden", "warten")
JETZT = re.compile(r"^\W*(?:(?:hä|ey|sag mal|und|aber|na)\W+)?(?:warum|wieso|weshalb|wozu|wofür|wos|was)\s*(?:zum \w+ )?(?:machst|tust|tuast|willst|probierst|soll)?\w{0,2}\s*(?:du|des|das|dies|jetzt|jetz|denn|da|eigentlich|gerade|grad|so|etwas|was|\s)*\W*$")
NIE_GEMACHT = re.compile(r"\b(?:ge)?(pflanz|zähm|repar|verzauber|züch|reit|füttern|fütter)\w*")


def satz(s):
    s = " ".join(s.split())
    return s[:1].upper() + s[1:] + ("" if s[-1:] in ".?!" else ".")


def mal(n):
    return ZAHL.get(n, f"{n}-mal")


def hinten(s):
    """'habe einen Zombie besiegt' -> 'einen Zombie besiegt habe'"""
    v, _, rest = s.partition(" ")
    return f"{rest} {v}"


class Selbst:
    """Lebenslauf in Kurzform und Antworten daraus."""

    def __init__(self, gehirn, woerterbuch=None):
        self.g = gehirn
        self.zusammen = False                   # True: Wer mit ihm redet, ist in derselben Welt (Spielchat)
        if woerterbuch is None:
            import uebersetzer
            woerterbuch = Woerterbuch([Path(uebersetzer.__file__).resolve().parent.parent / "woerter/minecraft.json", Path(__file__).with_name("woerter_spiel.json")])
        self.wb = woerterbuch
        self.u = Uebersetzer(self.wb)
        self.lauf, self.gelesen, self.erstes = [], 0, {}
        self.tode, self.getan, self.geklappt, self.bekommen = [], Counter(), Counter(), Counter()
        self.erzaehlt = 0                       # bis hierher hat er schon erzählt
        self.n = 0

    # --- Lebenslauf ----------------------------------------------------------------

    def lies(self):
        """Neues aus dem Tagebuch nachlesen"""
        t = self.g.tagebuch
        if not t:
            return
        if hasattr(t, "ab"):                     # Speicher ohne Datenbank, siehe ../../denken/seite/seite.py
            neu = t.ab(self.gelesen)
        elif hasattr(t, "db"):
            import json
            neu = [json.loads(d) for (d,) in t.db.execute("SELECT daten FROM erlebnis WHERE nr>=? ORDER BY nr", (self.gelesen,))]
        else:
            neu = list(t.alle())[self.gelesen:]
        for e in neu:
            self.merke(e)

    def merke(self, e):
        self.gelesen += 1
        h, vor, nach = e["handlung"], e["vor"], e["nach"]
        a, b = vor.get("inventar") or {}, nach.get("inventar") or {}
        tot = any(x["art"] == "tod" for x in e["ereignisse"])
        x = {"nr": self.gelesen - 1, "t": nach["t"], "h": h, "ok": bool(e["ergebnis"]["ok"]) and not tot, "tot": tot,
             "plus": {k: n - a.get(k, 0) for k, n in b.items() if n > a.get(k, 0)}, "minus": {k: n - b.get(k, 0) for k, n in a.items() if n > b.get(k, 0)},
             "besiegt": [y["daten"]["art"] for y in e["ereignisse"] if y["art"] == "besiegt"], "leben": nach["ich"].get("leben"),
             "nah": sorted({y["art"] for y in vor.get("wesen") or []}), "hunger": vor["ich"].get("hunger"), "vorher": vor["ich"].get("leben"),
             "ort": nach["ich"].get("dimension"), "neu": []}
        self.getan[h] += 1
        self.geklappt[h] += x["ok"]
        for k in [*("hat:" + k for k in x["plus"]), *("besiegt:" + k for k in x["besiegt"]), "in:" + str(x["ort"])]:
            if k not in self.erstes:
                self.erstes[k] = x["nr"]
                if x["nr"]:
                    x["neu"].append(k)
        if tot:
            x["minus"] = {}
            self.tode.append(x)
        for k, n in x["plus"].items():
            self.bekommen[k] += n
        self.lauf.append(x)

    def _heute(self):
        """Seit dem letzten Aufwachen, mindestens die letzten 30 Handlungen"""
        ab = next((i for i in range(len(self.lauf) - 1, -1, -1) if self.lauf[i]["h"] == "schlafen" and self.lauf[i]["ok"]), 0)
        return self.lauf[min(ab, max(0, len(self.lauf) - 30)):]

    # --- Wörter --------------------------------------------------------------------

    def ding(self, text, genau=True):
        """Welches Ding aus seiner Welt ist gemeint? -> Name oder None"""
        t = text.lower()
        if not hasattr(self, "_namen"):
            self._namen = {}
            for name in [*self.wb.start["woerter"], *self.wb.neu["woerter"], *self._kennt()]:
                w = self.wb.wort(name, False)
                if w.artikel:
                    for f in (w.text, w.mehrzahl, w.gebeugt):
                        if f:
                            self._namen.setdefault(f.lower(), name)
                self._namen.setdefault(name.replace("_", " "), name)
            for k, v in SAMMEL.items():
                self._namen.setdefault(k, v)
        for n in sorted(self._namen, key=len, reverse=True):
            if len(n) > 2 and re.search(rf"\b{re.escape(n)}(e|n|en|s|es|er)?\b", t):
                name = self._namen[n]
                kennt = self._kennt()
                if name and genau and name not in kennt:      # "Schwert": das, mit dem er am meisten zu tun hatte
                    passt = [k for k in kennt if k.endswith("_" + name)]
                    return max(passt, key=lambda k: (self.bekommen[k], k)) if passt else name
                return name or None
        return None

    def fremd(self, text):
        """Ein Ding in der Frage, das er gar nicht kennt -> Wort oder None"""
        return next((w for w in FREMD.findall(text.lower()) if w not in OHNE_DING), None)

    def _kennt(self):
        return {k.partition(":")[2] for k in self.erstes} | {h.partition(":")[2] for h in self.getan if ":" in h} | {
            k.partition(":")[2] for k in (self.g.lage or {}) if k.startswith(("hat:", "nahe:"))}

    def wen(self, name, n=1):
        return self.wb.wort(name).sag(WEN, n)

    def tun(self, h, vergangen=False):
        return self.u.tun(h, vergangen)

    def neues(self):
        """Das Wichtigste, das er noch nicht erzählt hat, als Satz oder None"""
        self.lies()
        neu, self.erzaehlt = self.lauf[self.erzaehlt:], len(self.lauf)
        e = max(((*e, x["nr"]) for x in neu if (e := self._ereignis(x))), key=lambda e: (e[0], e[2]), default=None)
        return satz(f"seit wir uns gesprochen haben, {e[1]}" if len(neu) < len(self.lauf) else f"vorhin {e[1]}" if self.zusammen else f"in meiner Welt {e[1]}") if e else None

    # --- Antworten -----------------------------------------------------------------

    def sage(self, absicht, text):
        """-> Antwort oder None, wenn er dazu nichts zu sagen hat"""
        self.lies()
        if self.g.lage is None:
            return None
        f = getattr(self, "_" + absicht, None)
        if not f:
            return None
        self.n += 1
        ding = self.ding(text, absicht != "besitz")
        if not ding and absicht in ("besitz", "kann", "wie", "gefahr") and (w := self.fremd(text)) and not any(re.search(rf"^(ge|ab|her)?{x}", w) for v in TUN.values() for x in v.split()):
            w = w[:1].upper() + w[1:]
            return {"besitz": f"„{w}“ finde ich bei meinen Sachen nicht.", "wie": f"Das weiß ich leider nicht, mit „{w}“ hatte ich noch nichts zu tun."}.get(absicht) or \
                f"Dazu weiß ich nichts, mit „{w}“ hatte ich noch nichts zu tun."
        o = [satz(s) for s in f(text, ding) if s]
        return " ".join(o) or None

    def _geht(self, text, ding):
        l = self.g.lage
        leben, hunger = l.get("leben"), l.get("hunger")
        gut = (leben is None or leben > 0.8) and (hunger is None or hunger > 0.5)
        yield "mir geht es gut" if gut else "es geht so" if (leben or 1) > 0.4 and (hunger or 1) > 0.25 else "gerade nicht so gut"
        teile = []
        if leben is not None:
            teile.append("ich bin unverletzt" if leben >= 0.99 else f"ich habe noch {round(100 * leben)} Prozent Leben")
        if hunger is not None:
            teile.append("ich bin satt" if hunger > 0.8 else "ich habe ein bisschen Hunger" if hunger > 0.4 else "ich habe großen Hunger")
        yield liste(teile)
        b = self.g.selbst.befinden(leben) if leben is not None and hasattr(self.g.selbst, "befinden") else None
        if b and b["urteil"] == "in Lebensgefahr" and b["erfahrung"] >= 10:
            yield f"das ist gefährlich: So angeschlagen war ich schon bei {b['erfahrung']} Handlungen, und ich schätze die Gefahr zu sterben auf {round(100 * b['todesgefahr'])} Prozent je Handlung"
        if self.tode and len(self.lauf) - self.tode[-1]["nr"] < 60:
            yield "vor Kurzem bin ich allerdings gestorben"

    def braucht(self, nur_hunger=False):
        """Braucht er Hilfe? -> ("Ja" oder "Nein", Grund) aus Leben und Hunger, None wenn er beides nicht kennt"""
        self.lies()
        l = self.g.lage or {}
        leben, hunger = l.get("leben"), l.get("hunger")
        if hunger is None and (leben is None or nur_hunger):
            return None
        verletzt = leben is not None and leben <= 0.6 and not nur_hunger
        prozent = f"ich habe nur noch {round(100 * leben)} Prozent Leben" if verletzt else ""
        if hunger is not None and hunger <= 0.4:
            essen = [k[4:] for k in l if k.startswith("hat:") and l[k] and self.geklappt["essen:" + k[4:]]]
            if nur_hunger:
                return "Ja", "ich habe großen Hunger" + (f", aber {self.wen(essen[0])} habe ich noch" if essen else " und nichts zu essen dabei")
            return "Ja", ("ich brauche etwas zu essen, ich habe großen Hunger" if not essen else f"ich habe großen Hunger, zum Essen habe ich nur noch {self.wen(essen[0])}") + (f" und {prozent}" if prozent else "")
        if verletzt:
            return "Ja", prozent
        if nur_hunger:
            return "Nein", "ich bin satt" if hunger > 0.8 else "ich habe nur ein bisschen Hunger"
        return "Nein", "danke, im Moment komme ich allein zurecht"

    def _plan(self):
        """Was er gerade vorhat -> (Ziel als Grundform, nächster Schritt) oder None"""
        from uebersetzer import Mitleser
        if not self.g.warum or not self.lauf:
            return None
        v = Mitleser(self.g).vorhaben(self.lauf[-1]["h"])
        schritte = v.get("schritte") or []
        if v.get("ziel"):
            return self.u._ziel(v["ziel"], v.get("menge", 1)), self.tun(schritte[0]) if schritte else None, v
        if v.get("ausprobieren"):
            rest = [s for s in schritte if s != v["ausprobieren"]]
            return f"etwas ausprobieren: {self.tun(v['ausprobieren'])}", self.tun(rest[0]) if rest else None, v
        return None

    def _jetzt(self, text, ding):
        l = self.g.lage
        if ding and re.search(r"sieh|siech|seh|nähe|bei dir|in der nähe|gibt", text.lower()):
            yield f"{'ja' if 'nahe:' + ding in l else 'nein, gerade nicht'}, {self.wb.wort(ding).sag(WER)} ist {'in meiner Nähe' if 'nahe:' + ding in l else 'nicht in meiner Nähe'}"
            return
        p = self._plan()
        if self.lauf and not re.search(r"\bwo\b|wohin", text.lower()):
            x = self.lauf[-1]
            yield f"ich {self.tun(x['h'], True).replace(' ', ' gerade ', 1)}" if x["ok"] else f"ich wollte gerade {self.tun(x['h'])}, das hat aber nicht geklappt"
            if p:
                yield f"ich will {p[0]}"
        orte = [self.wb.ort(k[3:]) for k in l if k.startswith("in:")]
        nah = [self.wb.wort(k[5:]).sag(WER) for k in l if k.startswith("nahe:")]
        yield (f"ich bin {orte[0]}" if orte else "ich weiß nicht genau, wo ich bin") + (" und es ist Nacht" if l.get("nacht") else "")
        if nah:
            yield f"um mich herum sehe ich {liste([self.wen(k[5:]) for k in l if k.startswith('nahe:')][:4])}"

    def _vorhaben(self, text, ding):
        fern = [(z, n) for z, n in self.g.fernziele if self.g.lage.get(z, 0) < n]
        if ding and not any(ding in z for z, _ in fern):
            p = self._plan()
            if p and any(ding in str(s) for s in (p[2].get("schritte") or []) + [p[2].get("ziel"), p[2].get("ausprobieren")]):
                yield f"ja, ich will {p[0]}"
            else:
                yield f"gerade habe ich mit {self.wb.wort(ding).sag(WEM)} nichts vor"
                if p:
                    yield f"im Moment will ich {p[0]}"
            return
        if fern:
            yield f"mein großes Ziel ist: {liste([self.u._ziel(z, n) for z, n in fern])}"
        elif self.g.fernziele:
            yield f"mein großes Ziel habe ich schon erreicht: {liste([self.u._ziel(z, n) for z, n in self.g.fernziele])}"
        p = self._plan()
        if p and (not fern or p[2].get("ziel") != fern[0][0]):
            yield f"im Moment will ich {p[0]}"
        if p and p[1]:
            yield f"dafür muss ich zuerst {p[1]}"

    def _ereignis(self, x):
        """Ein besonderes Erlebnis als Satz ohne 'ich' am Anfang, oder None"""
        if x["tot"]:
            return 10, self._todsatz(x)
        for k in x["neu"]:
            art, _, d = k.partition(":")
            if art == "in":
                return 8, f"war ich zum ersten Mal {self.wb.ort(d)}"
            if art == "besiegt":
                return 7, f"habe ich zum ersten Mal {self.wen(d)} besiegt"
        n = [k[4:] for k in x["neu"] if k.startswith("hat:")]
        if n:
            return 5, f"habe ich zum ersten Mal {liste([self.wen(d) for d in n[:2]])} {'hergestellt' if x['h'].startswith('herstellen') else 'bekommen'}"
        if x["leben"] is not None and x["vorher"] is not None and x["leben"] < 0.3 < x["vorher"]:
            return 6, f"{hinten_ich(self.tun(x['h'], True)) if x['ok'] else 'wollte ich ' + self.tun(x['h'])} und hatte danach nur noch {round(100 * x['leben'])} Prozent Leben"
        return None

    def _todsatz(self, x):
        dabei = f"beim Versuch, {zu(self.tun(x['h']))}"
        feinde = [a for a in x["nah"] if self._stark(a)]
        if x["hunger"] is not None and x["hunger"] <= 0.02:
            return f"bin ich gestorben, {dabei}, und ich war am Verhungern"
        if feinde and not any(x["h"] == "angreifen:" + a for a in feinde):
            return f"bin ich gestorben, {dabei}, und in der Nähe {'war' if len(feinde) == 1 else 'waren'} {liste([self.wb.wort(a).sag(WER) for a in feinde[:3]])}"
        return f"bin ich gestorben, {dabei}"

    def _stark(self, a):
        w = self.g.modell.wissen.get("angreifen:" + a)
        return not w or w.schlimmstes > 0.02

    def _erlebt(self, text, ding):
        t = text.lower()
        if re.search(r"gestorben|\btod\b|\btot\b|stirb|sterb|draufgegangen|verreckt|\btode\b|respawn", t):
            if not self.tode:
                yield "nein, gestorben bin ich noch nie"
                return
            x = self.tode[-1]
            yield f"ja, schon {mal(len(self.tode))}" if len(self.tode) > 1 else "ja, einmal"
            yield f"{'zuletzt' if len(self.tode) > 1 else 'da'} {self._todsatz(x)}"
            return
        if ding:
            o = [x for x in self.lauf if x["h"].endswith(":" + ding) or ding in x["plus"] or ding in x["besiegt"] or x["tot"] and ding in x["nah"]]
            if not o:
                yield f"mit {self.wb.wort(ding).sag(WEM)} habe ich noch nichts erlebt"
                return
            s = sum(ding in x["besiegt"] for x in o)
            if s:
                yield f"ich habe schon {mal(s)} {self.wen(ding)} besiegt"
            elif self.bekommen[ding]:
                yield f"ich habe insgesamt schon {self.wen(ding, self.bekommen[ding])} bekommen"
            t = [x for x in o if x["tot"]]
            if t:
                yield f"einmal {self._todsatz(t[-1])}" if len(t) == 1 else f"zuletzt {self._todsatz(t[-1])}"
            if not s and not self.bekommen[ding] and not t:
                h = Counter(x["h"] for x in o).most_common(1)[0][0]
                yield f"ich {self.tun(h, True)}" if self.geklappt[h] else f"ich wollte schon {mal(self.getan[h])} {self.tun(h)}, geklappt hat es nie"
            return
        heute = self._heute()
        wichtig = [(e[0], x["nr"], e[1]) for x in heute if (e := self._ereignis(x))]
        if not wichtig:
            alt = [(e[0], x["nr"], e[1]) for x in self.lauf[-400:] if (e := self._ereignis(x))]
            yield "heute war es ruhig"
            wichtig = sorted(alt, reverse=True)[:1]
            anfang = ["vor einiger Zeit"]
        else:
            anfang = ["zuerst", "dann", "danach", "und zuletzt"] if len(wichtig) > 1 else ["heute"]
        wahl = sorted(sorted(wichtig, key=lambda e: (-e[0], -e[1]))[:3], key=lambda e: e[1])
        for a, (_, _, s) in zip(anfang, wahl):
            yield f"{a} {s}"
        c = Counter(x["h"] for x in heute if x["ok"] and not x["h"].startswith(LAUFEN))
        if c:
            h, n = c.most_common(1)[0]
            if n > 2:
                yield f"abgesehen vom Herumlaufen {hinten_ich(self.tun(h, True), 'in letzter Zeit am häufigsten')}"

    def _handlung(self, text, ding):
        """Welche seiner Handlungen ist gemeint?"""
        t = text.lower()
        verb = next((v for v, w in TUN.items() for x in w.split() if re.search(rf"\b(ge|ab|her)?{x}", t)), None)
        if verb == "abbauen" and ding in ERZ:
            erz = [h for h in self.getan if h.startswith("abbauen:") and h.endswith(ERZ[ding])]
            return max(erz, key=lambda h: (self.geklappt[h], self.getan[h]), default="abbauen:" + ERZ[ding])
        if ding in ROH and re.search(r"koch|brat|brät", t):
            ding, verb = "cooked_" + ding, "herstellen"
        if ding:
            hs = [h for h in [*self.getan] if h.partition(":")[2] == ding and not h.startswith("gehe_zu")]
            hs.sort(key=lambda h: (h.partition(":")[0] == verb, self.geklappt[h], self.getan[h]), reverse=True)
            quelle = [h for h, w in self.g.modell.wissen.items() if "hat:" + ding in w.folgen]
            if any(re.search(rf"\b(ge|ab|her)?{x}", t) for x in GENAU.get(verb, "").split()):
                passt = [h for h in hs or sorted(quelle, key=lambda h: -self.geklappt[h]) if h.partition(":")[0] == verb]
                return passt[0] if passt else f"{verb}:{ding}"      # nie getan: Dann sagt er das, statt von etwas anderem zu reden
            if hs:
                return hs[0]
            if quelle:
                return max(quelle, key=lambda h: self.geklappt[h])
            return None
        return verb

    def _kann(self, text, ding):
        h = self._handlung(text, ding)
        if ding and not h:
            yield f"mit {self.wb.wort(ding).sag(WEM)} habe ich noch nichts probiert"
            yield "deshalb weiß ich nicht, ob ich es kann"
            return
        if h and ":" in h or h in ("schlafen", "angeln", "erkunden", "warten"):
            if self.geklappt[h]:
                yield f"ja, {self.tun(h)} kann ich"
                yield f"das hat schon {mal(self.geklappt[h])} geklappt" + (f" und {mal(self.getan[h] - self.geklappt[h])} nicht" if self.getan[h] > self.geklappt[h] else "")
            elif self.getan[h]:
                yield f"nein, ich habe schon {mal(self.getan[h])} versucht, {zu(self.tun(h))}, aber es hat nie geklappt"
            else:
                yield f"{self.tun(h)} habe ich noch nie probiert"
                if anders := [x for x in self.geklappt if self.geklappt[x] and ding and x.partition(":")[2] == ding and not x.startswith("gehe_zu")]:
                    yield f"geklappt hat aber schon: {self.tun(max(anders, key=lambda x: self.geklappt[x]))}"
            return
        f = {x["faehigkeit"]: x for x in (self.g.selbst.fakten() if self.g.selbst else [])}
        if h in f:
            yield from self._urteil(f[h])
            return
        if re.search(r"\bkannst du\b|\bkonnst\b|\bkanns\b", text.lower()) and not re.search(r"\bwas\b|\bwos\b|gut|alles", text.lower()):
            yield "ob ich das kann, weiß ich nicht"
        gut = [x for x in f.values() if x["urteil"] == "kann" and x["faehigkeit"] != "warten"]
        if gut:
            yield f"am besten klappt bei mir das {liste([BEIM.get(x['faehigkeit'], x['faehigkeit']) for x in gut[:3]])}"
        k = Counter({h: n for h, n in self.geklappt.items() if h.startswith("herstellen:") and n})
        if k:
            yield f"selbst herstellen kann ich zum Beispiel {liste([self.wen(h[11:]) for h, _ in k.most_common(4)])}"

    def _urteil(self, x):
        b, n = BEIM.get(x["faehigkeit"], x["faehigkeit"]), x["versuche"]
        if x["urteil"] == "nie geklappt":
            yield f"beim {b} hat bei mir noch nie etwas geklappt"
        elif x["urteil"] == "zu wenig probiert":
            yield f"beim {b} bin ich mir noch nicht sicher, das habe ich zu selten gemacht"
        else:
            wort = {"kann": "gut", "unsicher": "mittelmäßig", "selten": "schlecht"}[x["urteil"]]
            zuletzt, alle = x.get("zuletzt"), round(100 * x["klappt"])
            if x.get("wandel") and zuletzt is not None:
                yield f"beim {b} bin ich zurzeit {wort}: Zuletzt haben etwa {round(100 * zuletzt)} Prozent der Versuche mit Bekanntem geklappt, insgesamt {alle} Prozent von {n}"
                yield f"es klappt also {x['wandel']} als früher"
            else:
                yield f"beim {b} bin ich {wort}: Von {n} Versuchen mit Bekanntem haben {alle} Prozent geklappt"
        if x["neigung"] in ("überschätzt", "unterschätzt"):
            yield f"ich {x['neigung'][:-1]}e mich dabei leicht"

    def _kann_nicht(self, text, ding):
        if ding and (h := self._handlung(text, ding)):
            yield from self._kann(text, ding)
            return
        f = [x for x in (self.g.selbst.fakten() if self.g.selbst else []) if x["urteil"] in ("unsicher", "selten", "nie geklappt")]
        if f:
            yield f"unsicher bin ich noch beim {liste([BEIM.get(x['faehigkeit'], x['faehigkeit']) for x in f[:2]])}"
        nie = Counter({h: n for h, n in self.getan.items() if not self.geklappt[h] and n > 1 and ":" in h})
        if nie:
            h, n = nie.most_common(1)[0]
            yield f"zum Beispiel habe ich {mal(n)} versucht, {zu(self.tun(h))}, und es hat nie geklappt"
        if self.tode:
            yield f"und gestorben bin ich schon {mal(len(self.tode))}"
        if not f and not nie and not self.tode:
            yield "bisher ist mir noch nichts so richtig misslungen"

    def _warum(self, text, ding):
        t = text.lower()
        if re.search(r"gestorben|\btod\b|\btot\b|stirb|sterb|draufgeg", t):
            if self.tode:
                yield f"beim letzten Mal {self._todsatz(self.tode[-1])}"
                yield "mehr weiß ich über die Ursache nicht"
            else:
                yield "ich bin noch gar nicht gestorben"
            return
        if re.search(r"nicht geklappt|klappt.* nicht|schief|geht.* nicht|gescheitert|fehl", t):
            x = next((x for x in reversed(self.lauf) if not x["ok"] and (not ding or x["h"].endswith(ding))), None)
            if x:
                yield f"zuletzt nicht geklappt hat: {self.tun(x['h'])}"
                w = self.g.modell.wissen.get(x["h"])
                if w and w.gut and w.voraus:
                    yield f"sonst klappt es, wenn {self.u.wenn(dict(w.voraus))}"
                else:
                    yield "woran es liegt, weiß ich noch nicht"
                return
        p = self._plan()
        if ding:
            nutzt = [h for h, w in self.g.modell.wissen.items() if "hat:" + ding in w.voraus and w.gut and not h.endswith(":" + ding)]
            hat = {k: n for k, n in self.g.lage.items() if k == "hat:" + ding or k.startswith("hat:") and k.endswith("_" + ding)}
            if re.search(r"\bkein|\bka\b", t):
                yield f"doch, ich habe {liste([self.wen(k[4:], n) for k, n in hat.items()])}" if hat else f"stimmt, {self.wen(ding)} habe ich gerade nicht"
                if not hat and not self.bekommen[ding]:
                    yield "ich hatte auch noch nie so etwas"
                return
            if nutzt:
                yield f"{self.wen(ding)} brauche ich zum Beispiel, um {zu(self.tun(max(nutzt, key=lambda h: self.geklappt[h])))}"
                return
            w = self.g.modell.wissen.get("angreifen:" + ding)
            if w and any(k.startswith("hat:") for k in w.folgen):
                yield f"wenn ich {hinten(self.tun('angreifen:' + ding, True))}, bekomme ich manchmal {liste([self.wen(k[4:]) for k in w.folgen if k.startswith('hat:')][:2])}"
                return
        if not JETZT.match(t):
            if ding and not any(x["h"].endswith(":" + ding) or ding in x["plus"] or ding in x["besiegt"] or ding in x["nah"] for x in self.lauf):
                yield f"mit {self.wb.wort(ding).sag(WEM)} habe ich noch nichts erlebt"
            else:
                yield "ob das so war und warum, kann ich dir nicht sagen"
            if p:
                yield f"ich weiß nur, was ich gerade vorhabe: Ich will {p[0]}"
            return
        if p:
            fern = p[2].get("ziel") in [z for z, _ in self.g.fernziele]
            yield f"weil ich {um(p[0])} will"
            if p[1]:
                yield f"dafür muss ich zuerst {p[1]}"
            if fern:
                yield "das ist mein großes Ziel"
            elif p[2].get("ausprobieren"):
                yield "ich bin neugierig, denn das weiß ich noch nicht sicher"
        else:
            yield "einen besonderen Grund hatte ich gerade nicht"

    def _besitz(self, text, ding):
        hat = {k[4:]: n for k, n in self.g.lage.items() if k.startswith("hat:")}
        if ding:
            gleich = {k: n for k, n in hat.items() if k == ding or k.endswith("_" + ding)}
            if gleich:
                yield f"ja, ich habe {liste([self.wen(k, n) for k, n in gleich.items()])}"
            else:
                yield f"nein, {self.wen(ding)} habe ich gerade nicht"
                if self.bekommen[ding]:
                    yield "früher hatte ich das aber schon"
            return
        if re.search(r"ess|futter|hunger|jause", text.lower()):
            e = {k: n for k, n in hat.items() if self.geklappt["essen:" + k]}
            yield f"zu essen habe ich {liste([self.wen(k, n) for k, n in e.items()])}" if e else "etwas, das ich schon einmal gegessen habe, habe ich gerade nicht"
            return
        if not hat:
            yield "gerade habe ich gar nichts dabei"
            return
        def wert(k):
            return any(k in h for h in self.geklappt if h.startswith("herstellen:")), -self.erstes.get("hat:" + k, 0) * -1
        top = sorted(hat, key=wert, reverse=True)[:6]
        yield f"ich habe {liste([self.wen(k, hat[k]) for k in top])} dabei"
        if len(hat) > 6:
            yield f"dazu noch {len(hat) - 6} andere Sorten Dinge"

    def _damals(self, h, voraus):
        """'das hat geklappt, als ich eine Holzspitzhacke hatte': eine Beobachtung, keine Regel"""
        if h.startswith(("angreifen", "angeln", "erkunden", "gehe_zu")):
            voraus = {k: n for k, n in voraus.items() if not k.startswith("hat:")}
        if not voraus:
            return ""
        w = self.u.wenn(voraus)
        for a, b in (("habe", "hatte"), ("ist", "war"), ("sind", "waren"), ("bin", "war")):
            w = re.sub(rf"\b{a}\b", b, w)
        return f"geklappt hat es, als {w}"

    def _wie(self, text, ding):
        t = text.lower()
        if re.search(r"\bangeln\b", t) and self.getan["angeln"]:
            yield f"ich angle einfach drauflos, das hat schon {mal(self.geklappt['angeln'])} geklappt" if self.geklappt["angeln"] else "beim Angeln hat bei mir noch nichts geklappt"
            return
        if m := NIE_GEMACHT.search(t):
            yield "so etwas habe ich selbst noch nie gemacht, deshalb weiß ich es nicht"
            return
        if not ding:
            return
        if re.search(r"koch|brat|brät", t) and ding in ROH:
            ding = "cooked_" + ding
        for vor in ("hat:", "besiegt:"):
            o = [(h, w) for h, w in self.g.modell.wissen.items() if vor + ding in w.folgen and w.gut]
            if o:
                h, w = max(o, key=lambda z: (z[0].startswith("herstellen"), z[1].folgen[vor + ding][0], self.geklappt[z[0]]))
                p = w.folgen[vor + ding][0]
                braucht = {k: n for k, n in w.voraus.items() if not k.startswith("in:")}
                wenn = re.sub(r"\bhabe\b", "hast", re.sub(r"\bich\b", "du", self.u.wenn(braucht))) if braucht else ""
                if h.startswith("herstellen:"):
                    yield f"{self.wen(ding)} kannst du herstellen" + (f", wenn {wenn}" if wenn else "")
                else:
                    yield f"bei mir ging das so: {self.tun(h)}"
                    if d := self._damals(h, braucht):
                        yield d
                    if p <= 0.9:
                        yield f"es klappt aber nicht immer, bei mir in etwa {round(100 * p)} von 100 Fällen"
                    return
                yield "so hat es bei mir geklappt" if p > 0.9 else f"das klappt aber nicht immer, bei mir in etwa {round(100 * p)} von 100 Fällen"
                return
        n = sum(self.getan[h] for h in self.getan if h.endswith(":" + ding))
        lebt = "angreifen:" + ding in self.getan or any(z == "besiegt:" + ding for z, _ in self.g.fernziele) or any(ding in x["nah"] for x in self.lauf)
        yield f"das weiß ich selbst noch nicht, {self.wen(ding)} habe ich noch nie {'besiegt' if lebt else 'bekommen'}"
        if n:
            yield f"versucht habe ich schon {mal(n)} etwas damit"

    def _gelernt(self, text, ding):
        if ding:
            yield from self._wie(text, ding)
            return
        neu = [x for x in self.lauf if any(k.startswith(("hat:", "besiegt:")) for k in x["neu"])][-2:]
        for x in neu:
            w = self.g.modell.wissen.get(x["h"])
            k = next(k for k in x["neu"] if not k.startswith("in:"))
            if not w or not w.gut:
                continue
            braucht = {k: n for k, n in w.voraus.items() if not k.startswith("in:")}
            art, _, d = k.partition(":")
            yield f"ich habe gelernt, wie ich {self.wen(d)} {'bekomme' if art == 'hat' else 'besiege'}: {self.tun(x['h'])}"
            if d := f"geklappt hat es, als {self.u.wenn(braucht)}".replace("habe", "hatte") if x["h"].startswith("herstellen") and braucht else self._damals(x["h"], braucht):
                yield d
        yield f"insgesamt weiß ich schon bei {sum(1 for w in self.g.modell.wissen.values() if w.gut)} Handlungen, wie sie klappen"

    def _gefahr(self, text, ding):
        w = self.g.modell.wissen
        if ding:
            tote = [x for x in self.tode if x["h"].endswith(":" + ding) or ding in x["nah"]]
            v = w.get("angreifen:" + ding)
            if v:
                yield f"{self.wb.wort(ding).sag(WER)} hat mich beim Kämpfen bis zu {round(100 * v.schlimmstes)} Prozent Leben gekostet" if 0.03 < v.schlimmstes < 1 else \
                    f"ja, {self.wb.wort(ding).sag(WER)} ist gefährlich, daran bin ich schon gestorben" if v.schlimmstes >= 1 else f"nein, {self.wb.wort(ding).sag(WER)} hat mir noch nie wehgetan"
            else:
                yield f"ob {self.wb.wort(ding).sag(WER)} gefährlich ist, weiß ich nicht, gekämpft habe ich damit noch nie"
            if tote and not (v and v.schlimmstes >= 1):
                yield f"bei {mal(len(tote)).replace('mal', '')}{' Tod' if len(tote) == 1 else ' Toden'} war so einer in der Nähe".replace("ein Tod", "einem Tod")
            return
        g = sorted(((x.schlimmstes, sum(x.verlust) / max(1, len(x.verlust)), h) for h, x in w.items() if x.verlust and x.schlimmstes > 0.15), key=lambda z: (-z[1], z[2]))
        if not g:
            yield "bisher hat mir noch nichts richtig wehgetan"
            return
        yield f"am gefährlichsten war bisher: {liste([self.tun(h) for _, _, h in g[:2]])}"
        if self.tode:
            yield f"gestorben bin ich schon {mal(len(self.tode))}"
        yield "wenn ich verletzt bin, erhole ich mich erst, bevor ich so etwas wage" if self.g.wagemut else ""

    def _personen(self, text, ding):
        b = getattr(self.g, "bekannte", None)
        f = b.fakten() if b else []
        if not f:
            yield ("hier" if self.zusammen else "in meiner Welt") + " habe ich noch niemanden kennengelernt"
            return
        wer = next((x["wer"] for x in f if x["wer"].lower() in text.lower()), None)
        wort = {"geschenkt": "hat mir {} geschenkt", "geschlagen": "hat mich geschlagen", "gegeben": "von mir {} bekommen", "angegriffen": "wurde von mir angegriffen"}
        je = {}
        for x in f:
            if x["was"] in wort and (not wer or x["wer"] == wer):
                je.setdefault(x["wer"], []).append(x)
        namen = sorted({x["wer"] for x in f})
        if not wer:
            yield f"ich kenne {liste(namen)}"
        for name, xs in list(je.items())[:3]:
            teile = []
            for was, n in Counter(x["was"] for x in xs).most_common(3):
                dinge = Counter(x["ding"] for x in xs if x["was"] == was and x.get("ding"))
                s = wort[was].format(liste([self.wen(d, k) for d, k in dinge.most_common(2)]) or "etwas")
                teile.append(s if s.startswith(("hat", "wurde")) else "hat " + s)
                if was in ("geschlagen", "angegriffen") and n > 1:
                    teile[-1] = teile[-1].replace("mich ", f"mich {mal(n)} ").replace("von mir ", f"{mal(n)} von mir ")
            yield f"{name} {liste(teile)}"

    def _was_ist(self, text, ding):
        if not ding or ding not in self._kennt():
            return
        w, o = self.wb.wort(ding).sag(WER), []
        if self.bekommen[ding]:
            o.append(f"davon hatte ich insgesamt schon {self.bekommen[ding]}")
        s = sum(ding in x["besiegt"] for x in self.lauf)
        if s:
            o.append(f"so etwas habe ich schon {mal(s)} besiegt")
        nutzt = [h for h, k in self.g.modell.wissen.items() if "hat:" + ding in k.voraus and k.gut and not h.endswith(":" + ding)]
        yield f"{w}: Das kenne ich " + ("von hier" if self.zusammen else "aus meiner Welt")
        yield from o
        if nutzt:
            yield f"ich brauche es, um {zu(self.tun(max(nutzt, key=lambda h: self.geklappt[h])))}"

    def _meinung(self, text, ding):
        c = Counter({h: n for h, n in self.geklappt.items() if n and not h.startswith(LAUFEN)})
        yield "richtig mögen wie ein Mensch kann ich nichts, soweit ich weiß"
        if ding:
            n = sum(k for h, k in self.getan.items() if h.endswith(":" + ding))
            aehnlich = [k for k in self._kennt() if k != ding and k.startswith(ding + "_")]
            yield f"mit {self.wb.wort(ding).sag(WEM)} hatte ich schon {mal(n)} zu tun" if n else f"aber {self.wen(aehnlich[0])} kenne ich" if aehnlich else \
                "gesehen habe ich so etwas schon, mehr nicht" if ding in self._kennt() else f"und mit {self.wb.wort(ding).sag(WEM)} hatte ich noch nie zu tun"
        elif c:
            h, n = c.most_common(1)[0]
            yield f"abgesehen vom Herumlaufen {hinten_ich(self.tun(h, True), 'bisher am häufigsten')}, {mal(n)} mit Erfolg"


def hinten_ich(s, wann=""):
    """'habe Holz abgebaut' -> 'habe ich Holz abgebaut'"""
    v, _, rest = s.partition(" ")
    return f"{v} ich {wann} {rest}"


TRENNBAR = ("ab", "her", "an", "aus", "hin")


def zu(s):
    """'einen Zombie angreifen' -> 'einen Zombie anzugreifen', 'schlafen' -> 'zu schlafen'"""
    s, klammer, rest = s.partition(" (")
    *vorn, v = s.split(" ")
    p = next((p for p in TRENNBAR if v.startswith(p) and v[len(p):] in ("bauen", "stellen", "greifen", "probieren", "gehen")), None)
    return " ".join([*vorn, p + "zu" + v[len(p):] if p else "zu " + v]) + klammer + rest


def um(ziel):
    """'Faden haben' bleibt, 'etwas ausprobieren: ...' ohne den Rest"""
    return ziel if not ziel.startswith("etwas ausprobieren") else "etwas ausprobieren"

