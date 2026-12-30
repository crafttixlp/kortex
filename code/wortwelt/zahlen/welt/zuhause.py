"""Zuhause: eine kleine Welt, in der simulierte Eltern mit Kortex sprechen.

Kortex sieht nur Zahlen (Farbe, Form, Größe) und bedeutungslose Kennungen wie "x17". Was gesagt wird, kommt als Zeichenfolgen an.
Der Körper spricht ../SCHNITTSTELLE.md mit den Ergänzungen aus SCHNITTSTELLE-WORTE.md. Dieselbe Klasse trägt später Zuschauer und PC-Fassung.
"""
import json
import math
import random
from pathlib import Path

FARBEN = {"rot": (.9, .1, .1), "blau": (.1, .2, .9), "grün": (.1, .75, .2), "gelb": (.95, .9, .1), "weiß": (.95, .95, .95)}
# name: (geschlecht, form: rund lang flach weich hohl eckig beine fell, größe)
FORM = ("rund", "lang", "flach", "weich", "hohl", "eckig", "beine", "fell")
SPIELZEUG = {
    "ball": ("m", (1, 0, 0, .5, .1, 0, 0, 0)), "apfel": ("m", (.85, .1, 0, .2, 0, 0, 0, 0)), "banane": ("f", (.2, .9, .1, .4, 0, 0, 0, 0)),
    "keks": ("m", (.6, 0, .9, .3, 0, .1, 0, 0)), "tasse": ("f", (.6, .2, 0, 0, .9, 0, 0, 0)), "buch": ("n", (0, .3, .7, .2, 0, .9, 0, 0)),
    "puppe": ("f", (.3, .6, 0, .8, 0, 0, .5, .3)), "schuh": ("m", (.2, .7, .1, .5, .7, .1, 0, 0)), "löffel": ("m", (.3, 1, .3, 0, .2, 0, 0, 0)),
    "mütze": ("f", (.6, .1, .3, 1, .8, 0, 0, .4)), "klotz": ("m", (0, .1, 0, 0, 0, 1, 0, 0)), "auto": ("n", (.3, .6, .1, 0, .4, .6, .6, 0))}
MOEBEL = {
    "bett": ("n", (0, .7, .6, .9, .1, .6, .5, 0), 1.0), "tisch": ("m", (.1, .4, .8, 0, 0, .7, 1, 0), .9), "kiste": ("f", (0, .2, 0, 0, 1, 1, 0, 0), .7),
    "korb": ("m", (.7, .1, 0, .4, 1, .1, 0, 0), .6), "schrank": ("m", (0, .8, 0, 0, .8, 1, .2, 0), 1.2), "ofen": ("m", (.1, .3, 0, 0, .6, .8, .3, 0), 1.0),
    "lampe": ("f", (.6, .8, 0, 0, .3, 0, .2, 0), .7)}
TIERE = {"hund": ("m", (.3, .5, 0, .7, 0, 0, 1, .9), .6), "katze": ("f", (.4, .4, 0, .8, 0, 0, .9, 1), .4), "vogel": ("m", (.5, .3, 0, .6, 0, 0, .4, .5), .2)}
LEUTE = {"mama": ("f", (.3, .8, 0, .6, 0, 0, .7, .5), 1.65), "papa": ("m", (.4, .9, 0, .5, 0, .2, .7, .1), 1.85), "oma": ("f", (.6, .7, 0, .7, 0, 0, .7, .3), 1.5)}
ESSBAR, OFFEN, HEISS = {"apfel", "banane", "keks"}, {"kiste", "schrank", "buch"}, {"ofen", "lampe"}

EINE = ("nimm", "iss", "öffne", "streichle", "geh_hin", "schüttle")      # richten sich auf ein Ding
ZWEI = ("lege_in", "lege_auf", "lege_neben", "reiche")                   # mit dem, was er in der Hand hat
ARTEN = {"nimm": ("block",), "iss": ("block",), "öffne": ("block",), "streichle": ("wesen",), "geh_hin": ("block", "wesen"),
         "schüttle": ("block",), "lege_in": ("block",), "lege_auf": ("block",), "lege_neben": ("block",), "reiche": ("wesen",)}

DER = {"nom": {"m": "der", "f": "die", "n": "das"}, "akk": {"m": "den", "f": "die", "n": "das"}, "dat": {"m": "dem", "f": "der", "n": "dem"}}
EIN = {"nom": {"m": "ein", "f": "eine", "n": "ein"}, "akk": {"m": "einen", "f": "eine", "n": "ein"}}
# fähigkeit: grundform, erste Person, zweite, dritte, Befehl; dazu der abgetrennte Teil
VERB = {"nimm": ("nehmen", "nehme", "nimmst", "nimmt", "nimm", ""), "iss": ("essen", "esse", "isst", "isst", "iss", ""),
        "öffne": ("aufmachen", "mache", "machst", "macht", "mach", "auf"), "streichle": ("streicheln", "streichle", "streichelst", "streichelt", "streichle", ""),
        "geh_hin": ("gehen", "gehe", "gehst", "geht", "geh", ""), "schüttle": ("schütteln", "schüttle", "schüttelst", "schüttelt", "schüttle", ""),
        "lege_in": ("legen", "lege", "legst", "legt", "leg", ""), "lege_auf": ("legen", "lege", "legst", "legt", "leg", ""),
        "lege_neben": ("legen", "lege", "legst", "legt", "leg", ""), "reiche": ("geben", "gebe", "gibst", "gibt", "gib", "")}
FREI = json.loads((Path(__file__).parent / "saetze_ueben.json").read_text())      # freie Bitten, von einem anderen Verfasser
NIMM_DU = {"nimm", "nehmen"}
PLAUDERN = ["heute scheint die sonne", "morgen gehen wir zur oma", "ich bin müde", "was für ein schöner tag", "gleich kommt der papa", "wo ist denn nur der schlüssel"]


class Ding:
    def __init__(self, name, art, g, form, groesse, farbe=None, gross=None):
        self.name, self.art, self.g, self.form, self.groesse, self.farbe, self.gross = name, art, g, form, groesse, farbe, gross
        self.wesen = art in ("tier", "mensch")


class Zuhause:
    FREIER = .2             # so oft sprechen die Eltern höchstens frei, sonst in den zehn einfachen Formen
    HELFEN = {"zu hoch": .2, "klemmt": .6}      # so oft helfen die Eltern ungefragt; an Klemmendes gerät er selten, da zeigen sie es öfter
    SELBST = .35            # so oft nennen sich die Eltern selbst beim Namen
    SZENE = 24              # nach so vielen Handlungen wird umgeräumt
    VORMACHEN = 0.5         # so oft zeigen die Eltern nach einem Fehler, was gemeint war

    def __init__(self, saat, erfunden=False, vormachen=None, frei=False, nein=False, reden=""):
        """frei: Bitten in 300 freien Satzformen. nein: auch Verbote und "aber nicht". reden: "" stumm, "eltern" helfen, wenn Kortex etwas sagt, "taub": sie reagieren nie"""
        self.r = random.Random(f"zuhause{saat}")
        self.erfunden, self.lexikon, self.vergeben = erfunden, {}, set()
        self.rw = random.Random(f"worte{saat}")
        if vormachen is not None:
            self.VORMACHEN = vormachen
        self.frei, self.nein, self.reden, self.hoch, self.klemmt = frei, nein, reden, set(), set()
        self.gewuenscht, self.zuletzt, self.klappt = 0, None, 0.0      # klappt: wie gut das Kind zuletzt verstand
        self._deutung()
        self.t, self.leben, self.hunger, self.hand = 0, 1.0, 1.0, None
        self.dinge, self.eigen = {}, {}
        nummern = list(range(100, 999))
        self.r.shuffle(nummern)
        self.nummern = iter(nummern)
        self.gesperrt = {}                      # spielzeug -> farbe, in der es das im Training nie gibt
        fs = list(FARBEN) * 3
        self.r.shuffle(fs)
        self.regal = {}                         # (name, farbe, groß) -> kennung
        for i, (n, (g, form)) in enumerate(SPIELZEUG.items()):
            self.gesperrt[n] = fs[i]
            for f in FARBEN:
                for gross in (False, True):
                    self.regal[n, f, gross] = self._neu(Ding(n, "spielzeug", g, form, .55 if gross else .25, f, gross))
        for tafel, art in ((MOEBEL, "möbel"), (TIERE, "tier"), (LEUTE, "mensch")):
            for n, (g, form, gr) in tafel.items():
                self.regal[n, None, None] = self._neu(Ding(n, art, g, form, gr))
        self.eigen["ich"] = self.eigen.pop(k := self._neu(Ding("kortex", "kind", "m", (.4, .6, 0, .7, 0, .1, .7, .3), .9)))     # so sieht er selbst aus
        del self.dinge[k]
        self.wer = self.regal["mama", None, None]
        self.bitte, self.getan, self.prüfung, self.ereignisse = None, [], False, []
        self.gebeten = self.erfuellt = 0
        self.saetze = set()                     # alles, was je gesagt wurde (deutsch)
        self.neue_szene()

    def _neu(self, d):
        k = f"x{next(self.nummern)}"
        s = lambda x, b=.05: round(x + self.r.gauss(0, b), 3)
        farbe = FARBEN.get(d.farbe) or [self.r.random() for _ in range(3)]
        self.dinge[k] = d
        self.eigen[k] = {**{f: s(x) for f, x in zip(("r", "g", "b"), farbe)}, **{f: s(x) for f, x in zip(FORM, d.form)},
                         "größe": s(d.groesse, .03), "glanz": s(.5, .3), "klang": s(.5, .3)}
        return k

    # --- Szene ---------------------------------------------------------------------

    def neue_szene(self, spielzeug=None, dazu=()):
        r = self.r
        if spielzeug is None:
            spielzeug = []
            for _ in range(8):
                n = r.choice(list(SPIELZEUG))
                f = r.choice([f for f in FARBEN if f != self.gesperrt[n]])
                spielzeug.append(self.regal[n, f, r.random() < .5])
        da = list(dict.fromkeys(spielzeug)) + [self.regal[n, None, None] for n in r.sample(list(MOEBEL), 4)]
        da += [self.regal[n, None, None] for n in r.sample(list(TIERE), 2)] + [self.regal[n, None, None] for n in r.sample(list(LEUTE), 2)] + list(dazu)
        self.wer = r.choice([k for k in da if self.dinge[k].art == "mensch"])
        self.ort = {k: [r.randint(-6, 6), 0, r.randint(-6, 6)] for k in dict.fromkeys(da)}
        self.hand, self.bitte, self.getan, self.uhr = None, None, [], 0
        self.hoch, self.klemmt = set(), set()
        if self.reden:
            self.hoch = {k for k in self.ort if self.dinge[k].art == "spielzeug" and r.random() < .35}
            self.klemmt = {k for k in self.ort if self.dinge[k].name in OFFEN and r.random() < .7}

    # --- Körper --------------------------------------------------------------------

    def hallo(self):
        def f(n):
            return {"name": n, "argumente": [{"name": "ziel", "art": ARTEN[n][0], "arten": list(ARTEN[n]), **({"haelt": True} if n in ZWEI else {})}],
                    **({"hilft": ["hunger"]} if n == "iss" else {})}
        return {**({"sprache": "sage"} if self.reden else {}), "typ": "hallo", "version": "0.2", "welt": "zuhause", "sichtweite": 32,
                "faehigkeiten": [f(n) for n in EINE + ZWEI] + [{"name": "schau", "argumente": []}]}

    def wahrnehmung(self):
        bl = [{"name": k, "pos": p} for k, p in self.ort.items() if not self.dinge[k].wesen]
        we = [{"id": k, "art": k, "pos": p, "leben": 1} for k, p in self.ort.items() if self.dinge[k].wesen]
        return {"typ": "wahrnehmung", "t": self.t, "ich": {"pos": [0, 0, 0], "leben": round(self.leben, 3), "hunger": round(self.hunger, 3), "dimension": "zuhause"},
                "inventar": {self.hand: 1} if self.hand else {}, "bloecke": bl, "wesen": we, "tageszeit": 0.2,
                "eigenschaften": {k: self.eigen[k] for k in [*self.ort, *([self.hand] if self.hand else []), *(["ich"] if self.reden else [])]}}

    def handle(self, v, ziel=None):
        """-> (ok, grund, ereignisse)"""
        self.t += 20
        self.uhr += 1
        self.leben, self.hunger = min(1.0, self.leben + .03), max(.3, self.hunger - .004)
        self.ereignisse = []
        if v == "sage":
            return self._antworte(ziel), None, self.ereignisse
        hand, ok, grund = self.hand, *self._tu(v, ziel)
        tat = (v, hand, ziel) if v in ZWEI else (v, ziel, None)
        if ok and v != "schau":
            self.getan.append(tat)
        if not self.prüfung:
            if not ok and not self.bitte and grund in ("zu hoch", "klemmt") and self.r.random() < self.HELFEN[grund]:
                self._hilf(ziel)
                return ok, grund, self.ereignisse
            self._eltern(v, tat if ok and v != "schau" else None)
            if self.uhr >= self.SZENE and not self.bitte:
                self.neue_szene()
        return ok, grund, self.ereignisse

    def _tu(self, v, z):
        if v == "schau":
            return True, None
        if z != self.hand and z not in self.ort:
            return False, "nicht da"
        d = self.dinge[z]
        if z in self.hoch and v not in ZWEI and v != "geh_hin":
            return False, "zu hoch"
        if z in self.klemmt and v == "öffne":
            return False, "klemmt"
        if d.name in HEISS or d.art == "heiß":
            self.leben = max(.2, self.leben - (.2 if v != "geh_hin" else 0))
            if v != "geh_hin":
                self.ereignisse.append({"art": "schaden", "daten": {"menge": .2}})
        if v == "geh_hin":
            return True, None
        if v in ZWEI:
            if not self.hand or z == self.hand:
                return False, "nichts in der hand"
            self.ort[self.hand] = [self.ort[z][0] + 1, 0, self.ort[z][2]]
            self.hand = None
            return True, None
        if v == "nimm":
            if d.art not in ("spielzeug", "neu") or z == self.hand:
                return False, "geht nicht"
            if self.hand:
                self.ort[self.hand] = [1, 0, 1]
            self.hand = z
            del self.ort[z]
            return True, None
        if v == "iss":
            if d.name not in ESSBAR:
                return False, "schmeckt nicht"
            self.hunger = min(1.0, self.hunger + .3)
            if z == self.hand:
                self.hand = None
            else:
                del self.ort[z]
            return True, None
        ok = d.name in OFFEN if v == "öffne" else d.art in ("spielzeug", "neu") if v == "schüttle" else d.wesen
        return ok, None if ok else "geht nicht"

    # --- Sprechen ------------------------------------------------------------------

    def _wort(self, w):
        if not self.erfunden:
            return w
        while w not in self.lexikon:
            neu = "".join(self.rw.choice("bdfgklmnprstvz") + self.rw.choice("aeiou") for _ in range(self.rw.randint(1, 3)))
            if neu not in self.vergeben:
                self.vergeben.add(neu)
                self.lexikon[w] = neu
        return self.lexikon[w]

    def sage(self, satz, melodie, **mehr):
        self.saetze.add(satz)
        self.ereignisse.append({"art": "gehoert", "daten": {"wer": self.wer, "melodie": melodie, "worte": [self._wort(w) for w in satz.split()], **mehr}})

    def nenne(self, k, fall, genau=None, artikel=DER):
        """'den kleinen roten ball', Beiwörter nur, soweit nötig oder genau=True"""
        d, r = self.dinge[k], self.r
        if k == self.wer and not (self.SELBST and r.random() < self.SELBST):      # "gib Mama den Ball" sagt auch Mama selbst
            return {"akk": "mich", "dat": "mir", "nom": "ich"}[fall]
        if d.art == "mensch":
            return d.name if r.random() < .6 or artikel is EIN else f"{DER[fall][d.g]} {d.name}"
        bei = []
        if d.farbe:
            andere = [self.dinge[x] for x in self.ort if x != k and self.dinge[x].name == d.name]
            if genau or (any(x.gross != d.gross and x.farbe == d.farbe for x in andere) if genau is None else False) or r.random() < .15:
                bei.append("groß" if d.gross else "klein")
            if genau is not False and (any(x.farbe != d.farbe for x in andere) or r.random() < .5):
                bei.append(d.farbe)
        if artikel is EIN:
            endung = {"m": "er" if fall == "nom" else "en", "f": "e", "n": "es"}[d.g]
        else:
            endung = "en" if fall == "dat" or fall == "akk" and d.g == "m" else "e"
        return " ".join([artikel[fall][d.g], *(b + endung for b in bei), d.name])

    def _wohin(self, v, y):
        d, r = self.dinge[y], self.r
        vor = {"lege_in": "in", "lege_auf": "auf", "lege_neben": "neben"}[v]
        n = self.nenne(y, "akk")
        if n.startswith("das ") and vor != "neben" and len(n.split()) == 2 and r.random() < .8:
            return {"in": "ins", "auf": "aufs"}[vor] + n[3:]
        return f"{vor} {n}"

    def _zu(self, k):
        d = self.dinge[k]
        n = self.nenne(k, "dat")
        for lang, kurz in (("dem ", "zum "), ("der ", "zur ")):
            if n.startswith(lang):
                return kurz + n[4:]
        return "zu " + n

    def satzteile(self, tat):
        v, x, y = tat
        if v == "geh_hin":
            return self._zu(x)
        if v in EINE:
            return self.nenne(x, "akk")
        dx = self.nenne(x, "akk")
        if v == "reiche":
            return f"{self.nenne(y, 'dat')} {dx}" if self.r.random() < .65 else f"{dx} {self._zu(y)}"
        return f"{dx} {self._wohin(v, y)}"

    def bittsatz(self, tat, formen=None):
        if formen or self.frei and self.r.random() < max(.1, min(self.FREIER, 1.6 * self.klappt - .2)):      # Mit Kleinen spricht man einfach, dann immer freier
            return self.fuelle(self.r.choice((formen or FREI)[tat[0]]), tat)
        return self.alter_bittsatz(tat)

    def fuelle(self, form, tat):
        _, x, y = tat
        for k, d in (("x", x), ("y", y)):
            for fall in ("nom", "akk", "dat"):
                if f"{{{k}_{fall}}}" in form:
                    form = form.replace(f"{{{k}_{fall}}}", self.nenne(d, fall))
        w = f" {form} "
        for lang, kurz in (("zu dem", "zum"), ("zu der", "zur"), ("in das", "ins"), ("an dem", "am"), ("bei dem", "beim"), ("von dem", "vom"), ("auf das", "aufs")):
            if self.r.random() < .85:
                w = w.replace(f" {lang} ", f" {kurz} ")
        return w.strip()

    def neinsatz(self, tat, statt=None):
        """Verbot, oder mit statt: eins davon, aber nicht das. tat[1] ist das, was nicht gemeint ist."""
        nenn, _, _, _, befehl, teil = VERB[tat[0]]
        r, x = self.r, self.nenne(tat[1], "akk") if tat[0] != "geh_hin" else self._zu(tat[1])
        if not statt:
            return " ".join(r.choice([f"{befehl} nicht {x} {teil}", f"{befehl} {x} nicht {teil}", f"{befehl} {x} bitte nicht {teil}", f"du sollst {x} nicht {nenn}",
                                      f"nein {x} nicht {nenn}", f"nicht {x} {nenn}", f"du darfst {x} jetzt nicht {nenn}"]).split())
        d = self.dinge[statt]
        ein = f"{EIN['akk'][d.g]} {d.name}"
        genau = self.nenne(statt, "akk")
        return " ".join(r.choice([f"{befehl} {ein} {teil} aber nicht {x}", f"{befehl} bitte {ein} {teil} nur nicht {x}", f"{befehl} {genau} {teil} und nicht {x}",
                                  f"{befehl} nicht {x} {teil} sondern {genau}", f"du sollst {ein} {nenn} aber nicht {x}"]).split())

    def verneint(self):
        """-> (satz, art, tat): art "lass" (tat nicht tun) oder "ohne" (tat mit einem gleichnamigen anderen Ding)"""
        lass = self.r.random() < .5
        for _ in range(50):
            t = self.ausgedacht()
            if t[0] in ZWEI or self.dinge[t[1]].wesen and t[0] != "streichle":
                continue
            if lass:
                return self.neinsatz(t), "lass", t
            d = self.dinge[t[1]]
            andere = [k for k in self.ort if k != t[1] and self.dinge[k].name == d.name and self.dinge[k].farbe != d.farbe]
            if andere:
                return self.neinsatz(t, self.r.choice(andere)), "ohne", t
        return self.neinsatz(t), "lass", t

    # --- Zuhören -------------------------------------------------------------------

    def _deutung(self):
        """Was die Eltern bei welchem Wort verstehen: Handlungen, Namen, Farben, Größen. Unabhängig davon, was Kortex gelernt hat."""
        zahl = {}
        for quelle in (FREI, {v: [" ".join(f)] * 5 for v, f in VERB.items()}, {"reiche": ["mir mich haben hätte möchte will"] * 3}):
            for v, formen in quelle.items():
                for f in formen:
                    for w in {w for w in f.split() if "{" not in w}:
                        zahl.setdefault(w, {}).setdefault(v, 0)
                        zahl[w][v] += 1
        # wie stark spricht ein Wort für eine Handlung? Seltenes und Allerweltsworte kaum
        self.v_wort = {w: {v: math.log((n + .2) / (sum(z.values()) + 2) * 10) for v, n in z.items()} for w, z in zahl.items()}

    def _versteht(self, worte):
        """-> (fähigkeit oder None, ding oder None)"""
        zurueck = {b: a for a, b in self.lexikon.items()}
        worte = [zurueck.get(w, w) for w in worte] if self.erfunden else worte
        stimmen, da = {}, list(self.ort) + ([self.hand] if self.hand else [])
        genannt = False
        for w in worte:
            for v, n in self.v_wort.get(w, {}).items():
                stimmen[v] = stimmen.get(v, 0) + n
            stamm = next((f for f in (*FARBEN, "groß", "klein") if w in (f, f + "e", f + "er", f + "en", f + "es")), None)
            name = w if any(d.name == w for d in self.dinge.values()) else None
            if name or stamm:
                genannt = True
                da = [k for k in da if (self.dinge[k].name == name if name else self.dinge[k].farbe == stamm if stamm in FARBEN else
                                        self.dinge[k].gross is not None and self.dinge[k].gross == (stamm == "groß"))]
        v = max(sorted(stimmen), key=stimmen.get) if stimmen else None
        v = v if v and stimmen[v] > 1 else None
        return v, self.r.choice(da) if da and genannt else None

    def _hilf(self, k):
        """Die Eltern sehen, dass er etwas nicht schafft, und helfen von sich aus. Das tun auch die, die nie auf seine Worte hören."""
        if k in self.klemmt:
            self.klemmt.discard(k)
            self.sage(self.erzaehlsatz(("öffne", k, None), "ich"), "bericht", gesehen=["öffne", k, None])
        else:
            self._gib(k)

    def _gib(self, k):
        if self.hand:
            self.ort[self.hand] = [1, 0, 1]
        self.hand = k
        del self.ort[k]
        self.hoch.discard(k)
        self.sage(f"hier hast du {self.nenne(k, 'akk')}", "bericht", gesehen=["reiche", k, "ich"])

    def _antworte(self, worte):
        """Kortex hat etwas gesagt. Die Eltern tun, was sie verstehen."""
        self.gewuenscht += 1
        if self.reden == "taub":
            return True
        v, k = self._versteht(worte)
        if not k:
            self.sage("was möchtest du denn", "frage")
            return True
        d = self.dinge[k]
        v = v or ("reiche" if d.art in ("spielzeug", "neu") and (d.name not in OFFEN or self.r.random() < .5) else "öffne")      # nur das Ding genannt: Er will es wohl haben
        if v in ("reiche", "nimm", "iss") and d.art in ("spielzeug", "neu") and k != self.hand:
            if v == "reiche":                       # nur wer etwas haben will, bekommt es; sonst nehmen sie es selbst
                self._gib(k)
                self.zuletzt = ("reiche", k)
                return True
        elif v == "öffne" and d.name in OFFEN:
            self.klemmt.discard(k)
        elif not (v == "streichle" and d.wesen or v == "geh_hin" or v == "schüttle" and d.art == "spielzeug"):
            self.sage("das geht nicht", "frage")
            return True
        self.zuletzt = (v, k)
        self.sage(self.erzaehlsatz((v, k, None), "ich"), "bericht", gesehen=[v, k, None])
        return True

    def alter_bittsatz(self, tat):
        nenn, _, _, _, befehl, teil = VERB[tat[0]]
        t, r = self.satzteile(tat), self.r.random()
        if r < .55:
            return " ".join(f"{befehl} {t} {teil}".split())
        if r < .75:
            return " ".join(f"{befehl} bitte {t} {teil}".split())
        return f"{'kannst du' if r < .9 else 'du sollst'} {t} {nenn}"

    def erzaehlsatz(self, tat, wer):
        _, ich, du, er, _, teil = VERB[tat[0]]
        t = self.satzteile(tat)
        return " ".join(({"du": f"du {du}", "ich": f"ich {ich}"}.get(wer) or f"{self.dinge[wer].name} {er}").split() + f"{t} {teil}".split())

    # --- Eltern --------------------------------------------------------------------

    def ausgedacht(self):
        """Etwas, das hier jemand tun könnte"""
        r = self.r
        bloecke = [k for k in self.ort if not self.dinge[k].wesen]
        spiel = [k for k in bloecke if self.dinge[k].art == "spielzeug"]
        wesen = [k for k in self.ort if self.dinge[k].wesen]
        for _ in range(50):
            v = r.choice(EINE + ZWEI) if spiel else "geh_hin"
            if v in ZWEI:
                x = r.choice(spiel)
                ys = wesen if v == "reiche" else [k for k in bloecke if k != x and self.dinge[k].name not in HEISS and (v == "lege_neben" or self.dinge[k].art == "möbel")]
                if not ys:
                    continue
                return v, x, r.choice(ys)
            xs = {"iss": [k for k in spiel if self.dinge[k].name in ESSBAR], "öffne": [k for k in bloecke if self.dinge[k].name in OFFEN],
                  "streichle": [k for k in wesen if k != self.wer], "geh_hin": bloecke + wesen}.get(v, spiel)
            if xs:
                return v, r.choice(xs), None

    def machbar(self):
        """Verlangt wird nur, was er auch kann"""
        while True:
            t = self.ausgedacht()
            if t[0] in ("lege_in", "lege_auf", "lege_neben", "reiche", "geh_hin") and t[1] not in self.hoch or t[0] == "geh_hin" or t[1] not in self.hoch | self.klemmt:
                return t

    def _eltern(self, v, tat):
        r = self.r
        if self.bitte:
            if v == "schau":
                ziel, wie = self.bitte
                dabei = [t for t in self.getan if t != ("nimm", ziel[1], None) or ziel[0] == "nimm"]
                self.bitte = None
                d = self.dinge[ziel[1]]
                gut = (not self.getan if wie == "lass" else dabei == [ziel] if wie == "tu" else
                       len(dabei) == 1 and dabei[0][0] == ziel[0] and dabei[0][1] != ziel[1] and self.dinge[dabei[0][1]].name == d.name)
                self.klappt += .03 * (bool(gut) - self.klappt)
                if gut:
                    self.erfuellt += 1
                    self.sage(r.choice(["gut gemacht", "super", "ja genau"]), "lob")
                else:
                    self.sage("nein", "tadel")
                    if wie == "ohne" and r.random() < self.VORMACHEN:
                        andere = [k for k in self.ort if k != ziel[1] and self.dinge[k].name == d.name]
                        if andere:
                            z = (ziel[0], r.choice(andere), None)
                            self.sage(self.erzaehlsatz(z, "ich"), "bericht", gesehen=list(z))
                    if wie == "tu" and r.random() < self.VORMACHEN:
                        self.sage(self.erzaehlsatz(ziel, "ich"), "bericht", gesehen=list(ziel))
            elif self.uhr > self.SZENE + 12 or len(self.getan) > 6:
                self.bitte = None
            return
        if tat and r.random() < .5:
            if r.random() < .1:
                self.sage(r.choice(PLAUDERN), "bericht")
            else:
                self.sage(self.erzaehlsatz(tat, "du"), "bericht")
            return
        x = r.random()
        if x < .35:
            k = r.choice([k for k in self.ort if k != self.wer or r.random() < .5])
            blick = r.choice(list(self.ort)) if r.random() < .1 else k      # manchmal zeigt der Blick woandershin
            d = self.dinge[k]
            if d.name in HEISS and r.random() < .6:
                self.sage(r.choice(["vorsicht heiß", f"{self.nenne(k, 'nom')} ist heiß", "das ist heiß"]), "warnung", blick=blick)
            elif d.farbe and r.random() < .3:
                self.sage(f"{self.nenne(k, 'nom', False)} ist {r.choice([d.farbe, 'groß' if d.gross else 'klein'])}", "zeigen", blick=blick)
            else:
                self.sage(r.choice(["das ist {}", "schau mal {}", "da ist {}"]).format(self.nenne(k, "nom", artikel=r.choice([DER, EIN]))), "zeigen", blick=blick)
        elif x < .45:
            t, wer = self.ausgedacht(), r.choice([k for k in self.ort if self.dinge[k].art == "mensch"])
            if wer not in t:
                self.sage(self.erzaehlsatz(t, "ich" if wer == self.wer else wer), "bericht", gesehen=list(t), tut=wer)
        elif x < .5:
            self.sage(r.choice(PLAUDERN), "bericht")
        elif x < .95:
            satz, wie, t = self.verneint() if self.nein and self.klappt > .45 and r.random() < .35 else (None, "tu", self.machbar())
            self.bitte, self.getan = (t, wie), []
            self.gebeten += 1
            self.sage(satz or self.bittsatz(t), "bitte")
