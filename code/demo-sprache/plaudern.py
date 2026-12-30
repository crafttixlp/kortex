"""Zuhause mit Gesprächen: Die Eltern fragen einander und Kortex, antworten, erzählen von eben und gestern, und jemand baut etwas.

Neue Tonfälle: "frage" (daten: an, blick?), "antwort" (an, blick?), "erzaehlen", "anteil" (Zuwendung, auch: wie es ihm geht), "abwehr" (keine Zeit).
Neue Fähigkeiten: "rede" (worte, blick?) und "baue". `gefuehle` in der Wahrnehmung: müde, hunger, weh. Geschlafen wird, wenn er müde ist: Ereignis "geschlafen".
Was die Worte bedeuten, sagt Kortex niemand. Die Eltern beurteilen seine Antwort danach, was in der Welt wirklich so ist (urteil).
"""
import random

from wege import BEI, LAGE, ORTE, WEGE, Wege
from zuhause import DER, FARBEN, HEISS, OFFEN, SPIELZEUG, Ding, VERB, ZWEI

PERFEKT = {"nimm": "genommen", "iss": "gegessen", "öffne": "aufgemacht", "streichle": "gestreichelt", "schüttle": "geschüttelt", "lege_in": "gelegt",
           "lege_auf": "gelegt", "lege_neben": "gelegt", "reiche": "gegeben", "baue": "gebaut", "schlafe": "geschlafen"}
VERB.setdefault("baue", ("bauen", "baue", "baust", "baut", "bau", ""))
WERKE = {"turm": ("m", (0, 1, 0, 0, 0, .9, 0, .1), .8), "haus": ("n", (.1, .3, .1, 0, .8, 1, 0, .1), .9)}
NEUES = {"trommel": ("f", (.9, .2, .3, .2, .9, 0, .2, 0)), "kreisel": ("m", (.9, .4, .1, 0, 0, .3, .3, 0)), "brille": ("f", (.5, .6, .6, 0, .5, 0, .4, 0)),
         "hammer": ("m", (.1, .9, .2, 0, 0, .7, .1, 0)), "glocke": ("f", (.7, .4, 0, 0, 1, 0, 0, .2)), "drachen": ("m", (0, .6, 1, .5, 0, .5, 0, .2))}
WARUM = {"zu hoch": ["weil {er} zu hoch ist", "zu hoch"], "klemmt": ["weil {er} klemmt", "{er} klemmt"], "hunger": ["weil ich hunger hatte"],
         "bitte": ["weil du es gesagt hast"], "müde": ["weil ich müde war"]}
GEFUEHL = {"müde": ["ich bin müde", "müde"], "hunger": ["ich habe hunger"], "weh": ["mir tut etwas weh"], "gut": ["mir geht es gut", "gut"]}
PRO = {"m": "er", "f": "sie", "n": "es"}
WEISS_NICHT = ["das weiß ich nicht", "weiß ich nicht"]
ZEIT = {0: ("heute",), 1: ("gestern",)}


WEIL = {"hunger": {"ich": "weil ich hunger hatte", "du": "weil du hunger hattest"},           # nach einer Sprechpause, im Text " , "
        "bitte": {"ich": "weil du es gesagt hast", "du": "weil ich es gesagt habe"}}


class Plaudern(Wege):
    FARBIG = 0.0                # so oft nennt man bei einer Erzählung auch die Farbe
    WEIL = 0.0                  # so oft sagt man bei einer Erzählung auch, warum
    REDEN = .7                  # so oft wird gefragt, erzählt, geantwortet statt gebeten
    AN_IHN = .5                 # Anteil der Gespräche, die sich an ihn richten
    WEITER = .6                 # so oft folgt eine Nachfrage ("und der andere?")
    WACH = 70                   # so viele Handlungen, bis er müde ist
    NEU = 0.0                   # so oft liegt etwas herum, dessen Namen er nie hörte

    @classmethod
    def aus(cls, z, saat):
        z.__class__ = cls
        z.nacht, z.wachzeit, z.chronik, z.frage_offen, z.faden, z.weh = 0, 0, [], None, None, 0.0
        z.gefragt = {}                  # art -> [richtig, falsch, weiß nicht, still]
        z.laune = {}                    # person -> so freundlich antwortet sie, wenn er sie anspricht
        z.rg = random.Random(f"plaudern{saat}")
        z.werk = {}                     # was -> wer es gemacht hat
        for n, (g, form, gr) in WERKE.items():
            for f in FARBEN:
                z.regal[n, f, None] = z._neu(Ding(n, "werk", g, form, gr, f))
        z.neue_dinge, z.erfragt, z.hingewiesen = {}, [], 0
        z.WERKER = [n for n in ("mama", "papa", "oma")]
        return z

    def bringe_neues(self):
        for n, (g, form) in NEUES.items():
            for f in list(FARBEN)[:3]:
                self.neue_dinge[n, f] = self._neu(Ding(n, "neu", g, form, .4, f, None))

    # --- Körper --------------------------------------------------------------------

    def hallo(self):
        h = super().hallo()
        h["faehigkeiten"].append({"name": "baue", "argumente": [{"name": "ziel", "art": "block", "arten": ["block"]}]})
        h["gespraech"] = "rede"
        return h

    def fuehlt(self):
        return {"müde": min(1.0, self.wachzeit / self.WACH), "hunger": round(1 - self.hunger, 3), "weh": round(self.weh, 3)}

    def wahrnehmung(self):
        w = super().wahrnehmung()
        w["gefuehle"] = self.fuehlt()
        return w

    def zustand(self):
        g = self.fuehlt()
        k = max(sorted(g), key=g.get)
        return k if g[k] > .5 else "gut"

    def neue_szene(self, *a, **k):
        if getattr(self, "frage_offen", None) and not self.prüfung:
            return                      # erst ausreden lassen
        super().neue_szene(*a, **k)
        self.faden = None
        if getattr(self, "neue_dinge", None) and self.rg.random() < self.NEU and not self.prüfung:
            x = self.rg.choice(sorted(self.neue_dinge.values()))
            self.ort[x] = [3, 0, 3]
            self.stelle()
        if hasattr(self, "rg") and self.rg.random() < .6 and not a and not k:
            x = self.regal["klotz", self.rg.choice([f for f in FARBEN if f != self.gesperrt["klotz"]]), self.rg.random() < .5]
            if x not in self.ort:
                self.ort[x] = [3, 0, 3]
                self.stelle()

    def merke(self, v, x, y, wer, ok=True, grund=None):
        self.chronik.append({"nacht": self.nacht, "v": v, "x": x, "y": y, "wer": wer, "ok": ok, "grund": grund})
        del self.chronik[:-400]

    def _tu(self, v, z):
        if v == "baue":
            if z not in self.ort or self.dinge[z].name != "klotz" or z in self.hoch:
                return False, "geht nicht"
            self._bau(z, "ich")
            return True, None
        return super()._tu(v, z)

    def _bau(self, k, wer):
        w = self.regal[self.rg.choice(sorted(WERKE)), self.dinge[k].farbe, None]
        if w in self.ort:
            return None
        platz = self.platz.pop(k, None)
        del self.ort[k]
        self.ort[w] = [2, 0, 2]
        if platz:
            self.platz[w] = [platz[0], platz[1], 0]
        self.stelle()
        self.werk[w] = wer
        self.merke("baue", w, None, wer)
        return w

    def handle(self, v, ziel=None):
        if v == "rede":
            self.t += 20
            self.uhr += 1
            self.ereignisse = []
            worte, blick = (ziel["worte"], ziel.get("blick")) if isinstance(ziel, dict) else (ziel, None)
            if self.frage_offen:
                self._hoere_antwort(worte)
            else:
                self._angesprochen(worte, blick)
            return True, None, self.ereignisse
        hunger, bitte = self.hunger, self.bitte
        vorher = len(self.chronik)
        ok, grund, er = super().handle(v, ziel)
        schaden = any(e["art"] == "schaden" for e in er)
        self.weh = 1.0 if schaden else max(0.0, self.weh - .34)
        if v not in ("schau", "geh", "geh_hin", "sage", "baue", "bau_hin", "grab"):
            hand = getattr(self, "_wie", (None,) * 3)[2]
            warum = grund if not ok else "bitte" if bitte else "hunger" if v == "iss" and hunger < .7 else None
            x, y = (hand, ziel) if v in ZWEI else (ziel, None)
            if x and (ok or grund in ("zu hoch", "klemmt")):
                self.merke(v, x, y, "ich", ok, warum)
        self.wachzeit += 1
        if self.wachzeit >= self.WACH and not self.bitte and not self.frage_offen and not self.prüfung:
            self.schlafe()
        elif self.frage_offen and self.frage_offen["seit"] < self.t - 20:           # er hat nicht geantwortet
            self._werte("still")
        return ok, grund, er

    def schlafe(self):
        self.nacht += 1
        self.wachzeit = 0
        self.ereignisse.append({"art": "geschlafen", "daten": {}})
        self.merke("schlafe", "ich", None, "ich", True, "müde")
        self.neue_szene()

    # --- Fragen und wahre Antworten -------------------------------------------------

    def _np(self, k, fall, genau=None, ein=False):
        r, d = self.rg, self.dinge[k]
        if d.art == "mensch":
            return d.name
        andere = [self.dinge[o] for o in self.ort if o != k and self.dinge[o].name == d.name]
        e = "en" if fall == "dat" or fall == "akk" and d.g == "m" else "e"
        if ein:
            return {"m": "einen" if fall == "akk" else "ein", "f": "eine", "n": "ein"}[d.g] + " " + d.name
        bei = d.farbe + e + " " if d.farbe and genau is not False and (andere or genau) else ""
        return f"{DER[fall][d.g]} {bei}{d.name}"

    def _wo(self, k):
        l = [t[0] for t in self.lagen(k)]
        rel = [t[0] for t in self.lagen(k) if t[3] and "dir" not in t[0]]
        return self.rg.choice(rel) if rel and self.rg.random() < .8 else self.rg.choice([t for t in l if "dir" not in t] or [None])

    def _eindeutig(self, k):
        d = self.dinge[k]
        return not any(o != k and self.dinge[o].name == d.name and self.dinge[o].farbe == d.farbe for o in self.ort)

    def _dinge(self, **mit):
        return [k for k in self.ort if self._eindeutig(k) and all(getattr(self.dinge[k], a) == b for a, b in mit.items())]

    MEHR = ()                   # Fragen, die öfter vorkommen sollen
    ARTEN = ("name", "farbe", "größe", "wo", "stimmt", "tat", "zeit", "wer", "grund", "gefühl", "wunsch", "fehlt")

    def denk_frage(self, art, an, k=None, fragt=None):
        """-> {art, satz, blick, ding, antworten: [...] , wahr: Prüfung} oder None. an: "ich" oder Person, die antworten soll"""
        r, bunt = self.rg, [x for x in self._dinge() if self.dinge[x].farbe]
        f = {"art": art, "blick": None, "ding": k, "an": an}
        if art in ("name", "farbe", "größe", "wo"):
            ks = {"name": [x for x in self.ort if self.dinge[x].art != "mensch"], "farbe": bunt, "größe": [x for x in bunt if self.dinge[x].gross is not None],
                  "wo": [x for x in self._dinge() if not self.dinge[x].wesen and x in self.platz]}[art]
            if k is None:
                if not ks:
                    return None
                k = f["ding"] = r.choice(sorted(ks))
            elif k not in ks:
                return None
            d, n = self.dinge[k], self._np(k, "nom", False if art == "farbe" else None)
            if art == "farbe" and any(o != k and self.dinge[o].name == d.name for o in self.ort):       # zwei Bälle: dann zeigt man hin
                n, f["blick"] = "das", k
            zeig = r.random() < .35 or f["blick"]
            if zeig and art != "wo":
                f["blick"], n = k, "das"
            er = PRO[d.g]
            if art == "name":
                f["blick"] = k
                f["satz"] = r.choice(["was ist das", "was ist das denn", "wie heißt das"])
                f["antworten"] = [f"das ist {self._np(k, 'nom', False, True)}", self._np(k, "nom", False, True), f"das ist {self._np(k, 'nom', False)}"]
            elif art == "farbe":
                f["satz"] = r.choice([f"welche farbe hat {n}", f"was für eine farbe hat {n}", f"welche farbe ist {n}" if n == "das" else f"welche farbe hat {n}"])
                f["antworten"] = [d.farbe, f"{er} ist {d.farbe}", d.farbe]
            elif art == "größe":
                g = "groß" if d.gross else "klein"
                f["satz"], f["antworten"] = r.choice([f"wie groß ist {n}", f"ist {n} groß oder klein"]), [g, f"{er} ist {g}"]
            else:
                wo = [w for w in (self._wo(k) for _ in range(3)) if w]
                if not wo:
                    return None
                f["satz"] = r.choice([f"wo ist {n}", f"wo liegt {n}", f"wo ist denn {n}"])
                f["antworten"] = [r.choice([w, f"{er} ist {w}", f"{er} liegt {w}"]) for w in wo]
        elif art == "stimmt":
            k = f["ding"] = k or (r.choice(sorted(bunt)) if bunt else None)
            if not k or not self.dinge[k].farbe:
                return None
            d, ja, was = self.dinge[k], r.random() < .5, r.random()
            f["blick"] = k
            if was < .4:
                f["satz"] = f"ist {r.choice(['das', self._np(k, 'nom', False)])} {d.farbe if ja else r.choice([c for c in FARBEN if c != d.farbe])}"
            elif was < .8:
                m = k if ja else r.choice([x for x in self.ort if self.dinge[x].name != d.name and self.dinge[x].art != "mensch"])
                f["satz"] = f"ist das {self._np(m, 'nom', False, True)}"
            elif d.gross is not None:
                f["satz"] = f"ist {r.choice(['das', self._np(k, 'nom', False)])} {'groß' if d.gross == ja else 'klein'}"
            else:
                return None
            f["ja"], f["antworten"] = ja, ["ja", "ja das stimmt"] if ja else ["nein", "nein das stimmt nicht"]
            f["antworten"] = [f["antworten"][0], *f["antworten"]]
        elif art in ("tat", "zeit", "wer", "grund"):
            return self._frage_vergangen(f, k, fragt)
        elif art == "gefühl":
            if an != "ich":
                return None
            z = self.zustand()
            f["satz"], f["antworten"], f["ding"] = r.choice(["wie geht es dir", "wie fühlst du dich", "na wie geht es dir"]), GEFUEHL[z], z
            if r.random() < .3:
                x = r.choice(["müde", "hunger"])
                f["satz"], f["art"], f["ja"] = {"müde": "bist du müde", "hunger": "hast du hunger"}[x], "stimmt", self.fuehlt()[x] > .5
                f["antworten"] = ["ja"] if f["ja"] else ["nein"]
        elif art == "fehlt":            # nach etwas gefragt, das niemand hier sieht
            fort = [(n, c) for (n, c, gr) in sorted(self.regal, key=str) if n in SPIELZEUG and not any(self.dinge[o].name == n for o in self.ort)]
            if not fort:
                return None
            n = f["wort"] = r.choice(fort)[0]
            a = DER["nom"][SPIELZEUG[n][0]]
            f["satz"], f["antworten"] = r.choice([f"wo ist {a} {n}", f"welche farbe hat {a} {n}", f"wo liegt {a} {n}"]), WEISS_NICHT
        elif art == "wunsch":
            ks = [x for x in self._dinge(art="spielzeug")]
            if an == "ich":                 # nur wenn man sah, dass er etwas nicht erreichte
                e = next((e for e in reversed(self.chronik[-3:]) if e["wer"] == "ich"), None)
                ks = [e["x"]] if e and not e["ok"] and e["grund"] == "zu hoch" and e["x"] in ks else []
            if not ks:
                return None
            f["ding"] = r.choice(sorted(ks))
            n = self._np(f["ding"], "akk")
            f["satz"], f["antworten"] = r.choice(["was willst du", "was möchtest du", "was willst du haben"]), [f"ich will {n}", n, f"ich möchte {n}"]
        return f

    def _wer_wort(self, wer, fragt, an, fall="nom"):
        if wer == an:
            return "ich"
        return "du" if wer == fragt else self.heisst(wer)

    def heisst(self, wer):
        return "kortex" if wer == "ich" else self.dinge[wer].name

    def sage(self, satz, melodie, **mehr):
        satz, pause, danach = satz.partition(" , ")
        super().sage(satz, melodie, **mehr, **({"danach": [self._wort(w) for w in danach.split()]} if pause else {}))

    def _mit_grund(self, e, subjekt, satz):
        """'ich habe den apfel gegessen , weil ich hunger hatte'"""
        g = WEIL.get(e["grund"], {}).get(subjekt)
        return f"{satz} , {g}" if g and e["ok"] and self.WEIL and self.rg.random() < self.WEIL else satz

    def _tatsatz(self, e, subjekt, wann=""):
        """'ich habe gestern den ball genommen'"""
        hat = {"ich": "habe", "du": "hast"}.get(subjekt, "hat")
        if e["v"] == "schlafe":
            return " ".join(f"{subjekt} {hat} {wann} geschlafen".split())
        teil = self._np(e["x"], "akk", bool(self.FARBIG) and self.rg.random() < self.FARBIG) if e["x"] != "ich" else "dich" if subjekt == "ich" else "mich"
        if e["v"] == "baue" and e["x"] != "ich":
            teil = self._np(e["x"], "akk", False, True)
        elif e["y"]:
            ziel = self._np(e["y"], "dat" if e["v"] == "reiche" else "akk", False)
            teil = f"{ziel} {teil}" if e["v"] == "reiche" else f"{teil} {({'lege_in': 'in', 'lege_auf': 'auf', 'lege_neben': 'neben'})[e['v']]} {ziel}"
        return " ".join(f"{subjekt} {hat} {wann} {teil} {PERFEKT[e['v']]}".split())

    def _taten(self, wer=None, nacht=None, ok=True):
        return [e for e in self.chronik if (wer is None or e["wer"] == wer) and (nacht is None or e["nacht"] == nacht) and e["ok"] == ok and e["v"] in PERFEKT]

    def _frage_vergangen(self, f, k, fragt):
        r, an, art = self.rg, f["an"], f["art"]
        if art == "tat":
            wer = an if an == "ich" or r.random() < .6 else r.choice([p for p in self.ort if self.dinge[p].art == "mensch"])
            du = {an: "du"}.get(wer) or ("ich" if wer == fragt else self.heisst(wer))
            hat = {"du": "hast", "ich": "habe"}.get(du, "hat")
            wann, nacht = r.choice([("eben", "eben"), ("gestern", self.nacht - 1), ("gestern", self.nacht - 1)])
            es = [e for e in self._taten(wer, None if nacht == "eben" else nacht) if e["v"] != "schlafe" and (e["x"] != "ich")]
            es = es[-1:] if nacht == "eben" and es and es[-1]["nacht"] == self.nacht else [] if nacht == "eben" else es
            f.update(satz=f"was {hat} {du} {wann} gemacht", gilt=es, wer=wer)
            if not es:
                f["art"], f["antworten"] = "fehlt", WEISS_NICHT
                return f if r.random() < .3 else None
            f["antworten"] = [self._mit_grund(e, w, self._tatsatz(e, w)) for w in [self._wer_wort(wer, fragt, an)] for e in r.sample(es, min(3, len(es)))]
        elif art == "zeit":
            es = [e for e in self._taten("ich" if an == "ich" else None) if e["nacht"] >= self.nacht - 1 and e["v"] not in ("schlafe",) and e["x"] != "ich"]
            if not es:
                return None
            e = r.choice(es[-30:])
            gleich = {x["nacht"] for x in self.chronik if x["wer"] == e["wer"] and x["v"] == e["v"] and x["x"] == e["x"] and x["y"] == e["y"] and x["ok"]}
            namen = {x["nacht"] for x in self.chronik if x["wer"] == e["wer"] and x["v"] == e["v"] and self.dinge[x["x"]].name == self.dinge[e["x"]].name and x["ok"]} if e["x"] != "ich" else gleich
            if len(namen) != 1:         # sonst wäre die Frage nicht eindeutig
                return None
            du = "du" if e["wer"] == an else "ich" if e["wer"] == fragt else self.heisst(e["wer"])
            s = self._tatsatz(e, du).split()
            f.update(satz=f"wann {s[1]} {s[0]} {' '.join(s[2:])}", ding=e["x"], gilt=[e], antworten=[ZEIT[self.nacht - e["nacht"]][0]], nachts=self.nacht - e["nacht"])
        elif art == "wer":
            ws = [w for w in self.werk if w in self.ort]
            if not ws or k and k not in ws:
                return None
            k = f["ding"] = k or r.choice(sorted(ws))
            wer, n = self._wer_wort(self.werk[k], fragt, an), self._np(k, "akk")
            f["wer"] = self.werk[k]
            if r.random() < .3:
                n, f["blick"] = "das", k
            v = r.choice(["gebaut", "gemacht"])
            vom = f"von {self._np(k, 'dat')}".replace("von dem ", "vom ")
            f["satz"] = r.choice([f"wer hat {n} {v}", f"wer hat {n} {v}", f"wer ist der erschaffer {vom}"])
            hat = {"ich": "habe", "du": "hast"}.get(wer, "hat")
            f["antworten"] = [wer, f"{wer} {hat} {PRO_AKK[self.dinge[k].g]} {v}", wer]
        else:
            if an != "ich":
                return None
            es = [e for e in self.chronik[-6:] if e["wer"] == "ich" and e["grund"] in WARUM and e["nacht"] >= self.nacht - (e["v"] == "schlafe")]
            if not es:
                return None
            e = es[-1]
            s = self._tatsatz(e, "du").split()
            nicht = [] if e["ok"] else ["nicht"]
            f.update(satz=" ".join(["warum", s[1], s[0], *s[2:-1], *nicht, s[-1]]), ding=e["x"], gilt=[e], grund=e["grund"])
            er = PRO[self.dinge[e["x"]].g] if e["x"] != "ich" else "es"
            f["antworten"] = [a.format(er=er) for a in WARUM[e["grund"]]]
        return f

    # --- Urteil --------------------------------------------------------------------

    def _klar(self, worte):
        if not self.erfunden:
            return list(worte)
        zurueck = {b: a for a, b in self.lexikon.items()}
        return [zurueck.get(w, w) for w in worte]

    def _stamm(self, w):
        return next((f for f in (*FARBEN, "groß", "klein") if w in (f, f + "e", f + "er", f + "en", f + "es")), None)

    def _passt_auf(self, worte, k):
        """Beschreiben diese Worte k, ohne etwas Falsches zu sagen? None: gar kein Ding genannt"""
        d, namen = self.dinge[k], {x.name for x in self.dinge.values()}
        genannt = [w for w in worte if w in namen]
        bei = [s for w in worte if (s := self._stamm(w))]
        if any(n != d.name for n in genannt) or any(s != d.farbe if s in FARBEN else d.gross is None or (s == "groß") != d.gross for s in bei):
            return False
        return True if genannt else None

    def urteil(self, f, worte):
        """-> "richtig", "falsch" oder "weiß nicht" """
        w = self._klar(worte)
        if " ".join(w) in WEISS_NICHT or "weiß" in w and "nicht" in w and "ich" in w:
            return "richtig" if f["art"] == "fehlt" else "weiß nicht"
        gut, art, k = False, f["art"], f["ding"]
        namen = {x.name for x in self.dinge.values()}
        farben = [s for x in w if (s := self._stamm(x))]
        genannt = [x for x in w if x in namen]
        if art in ("name", "wunsch"):
            gut = bool(self._passt_auf(w, k))
        elif art in ("farbe", "größe"):
            soll = self.dinge[k].farbe if art == "farbe" else "groß" if self.dinge[k].gross else "klein"
            gut = soll in farben and self._passt_auf(w, k) is not False
        elif art == "stimmt":
            gut = ("ja" in w) == f["ja"] and ("nein" in w) != f["ja"]
        elif art == "wo":
            gut = self._ort_stimmt(k, w)
        elif art == "tat":
            gut = any(self._tat_stimmt(e, w, f) for e in f["gilt"])
        elif art == "zeit":
            gut = [x for x in w if x in ("heute", "gestern")] == [ZEIT[f["nachts"]][0]]
        elif art == "wer":
            leute = [x for x in w if x in ("ich", "du", "mama", "papa", "oma", "kortex")]
            wer = f["wer"]
            if any(x in w for x in PERFEKT.values() if x != "gebaut") or any(x in SPIELZEUG for x in w):
                return "falsch"
            gut = leute[:1] == [self._wer_wort(wer, f["fragt"], f["an"])] and len(leute) == 1 or len(leute) == 1 and wer != "ich" and leute[0] == self.dinge.get(wer, self.dinge[k]).name
        elif art == "grund":
            kern = {"zu hoch": "hoch", "klemmt": "klemmt", "hunger": "hunger", "bitte": "gesagt", "müde": "müde"}
            gut = [x for x in w if x in kern.values()] == [kern[f["grund"]]]
        elif art == "gefühl":
            kern = {"müde": "müde", "hunger": "hunger", "weh": "weh", "gut": "gut"}
            gut = [x for x in w if x in kern.values()] == [kern[k]]
        return "richtig" if gut else "falsch"

    def _tat_stimmt(self, e, w, f):
        if e["v"] not in PERFEKT or PERFEKT[e["v"]] not in w:
            return False
        namen = {x.name for x in self.dinge.values()}
        rest = [x for x in w if x in namen and x != self._wer_wort(e["wer"], f["fragt"], f["an"])]
        soll = [self.dinge[x].name for x in (e["x"], e["y"]) if x and x != "ich"]
        subj = w[0] == self._wer_wort(e["wer"], f["fragt"], f["an"]) if w[0] in ("ich", "du", "mama", "papa", "oma") else True
        return subj and soll[0] in rest and all(x in soll for x in rest)

    def _ort_stimmt(self, k, w):
        """Ist jede Ortsangabe wahr und mindestens eine dabei?"""
        s = [x for x in w if x not in ("er", "sie", "es", "ist", "liegt", "da", "der", "die", "das", "dem", "von", "vom")]
        s = ["in" if x == "im" else x for x in s]
        namen = {x.name for x in self.dinge.values()}
        eigen = self.dinge[k].name
        wo = [x for x in s if x in LAGE or x in ORTE or x == "mitte"]
        bei = [x for x in s if x in namen]
        if bei and bei[0] == eigen and len(bei) > 1:
            bei = bei[1:]
        x = self.platz[k]
        if wo and "mitte" in wo:
            return ORTE["in der mitte"](*x) and not bei
        if len(wo) == 2 and wo[0] in ("links", "rechts") and wo[1] == "neben":
            wo = wo[:1]
        if len(wo) != 1 or len(bei) > 1:
            return False
        if not bei:
            return wo[0] in ORTE and ORTE[wo[0]](*x)
        return wo[0] in LAGE and any(LAGE[wo[0]](*(a - b for a, b in zip(x, self.platz[l]))) and (wo[0] not in ("auf", "in") or self.dinge[l].art == "möbel")
                                     for l in self.platz if l != k and self.dinge[l].name == bei[0])

    # --- Eltern im Gespräch ---------------------------------------------------------

    def sag(self, wer, satz, melodie, **mehr):
        alt, self.wer = self.wer, wer
        self.sage(satz, melodie, **mehr)
        self.wer = alt

    def _stelle(self, f, fragt):
        f["fragt"] = fragt
        self.sag(fragt, f["satz"], "frage", an=f["an"], **({"blick": f["blick"]} if f["blick"] else {}))

    def nachfrage(self, f, an, fragt):
        """'und der andere?', 'und der rote?', 'und der schuh?', 'wo ist er denn?' -> neue Frage, die ohne den Faden niemand verstünde"""
        r, k, art = self.rg, f["ding"], f["art"]
        if art not in ("farbe", "größe", "wo") or k not in self.ort:
            return None
        d = self.dinge[k]
        gleiche = [o for o in self.ort if o != k and self.dinge[o].name == d.name]
        x = r.random()
        if x < .4 and len(gleiche) == 1:
            o = gleiche[0]
            nf, a = self.denk_frage(art, an, o, fragt), DER["nom"][d.g]
            wie = f"{self.dinge[o].farbe}e" if self.dinge[o].farbe != d.farbe and art != "farbe" and r.random() < .5 else "andere"
            satz = f"und {a} {wie}"
        elif x < .7:
            arten = [a for a in ("farbe", "größe", "wo") if a != art]
            nf = self.denk_frage(r.choice(arten), an, k, fragt)
            er = PRO[d.g]
            satz = nf and {"farbe": f"welche farbe hat {er}", "größe": f"wie groß ist {er}", "wo": r.choice([f"wo ist {er} denn", f"und wo ist {er}"])}[nf["art"]]
        else:
            o = r.choice(sorted(self.ort))
            nf = self.denk_frage(art, an, o, fragt) if self.dinge[o].name != d.name and not any(self.dinge[q].name == self.dinge[o].name for q in self.ort if q != o) else None
            satz = nf and f"und {self._np(o, 'nom', False)}"
        if not nf:
            return None
        nf.update(satz=satz, blick=None, faden=True)
        return nf

    def gespraech(self):
        """Ein Gespräch der Eltern untereinander, oder eine Frage an ihn"""
        r = self.rg
        leute = sorted(k for k in self.ort if self.dinge[k].art == "mensch")
        an_ihn = r.random() < self.AN_IHN
        arten = ["name", "farbe", "größe", "wo", "wo", "stimmt", "tat", *["zeit", "wer", "grund"] * 3, "gefühl", "wunsch", "fehlt", *self.MEHR]
        for i in range(8):
            if i < 2:                   # danach lässt sich nur manchmal fragen, dann aber bald
                art = r.choice(["zeit", "wer", "grund", None, None, None])
            else:
                art = None
            fragt = r.choice(leute)
            an = "ich" if an_ihn else next((k for k in leute if k != fragt), None)
            if an and (f := self.denk_frage(art or r.choice(arten), an, None, fragt)):
                break
        else:
            return
        self._stelle(f, fragt)
        if an_ihn:
            self.frage_offen = {**f, "seit": self.t}
            return
        self._antwort(f, an)
        for _ in range(2):
            nf = r.random() < self.WEITER and self.nachfrage(f, an, fragt)
            if not nf:
                break
            f = nf
            self._stelle(f, fragt)
            self._antwort(f, an)
        if f["art"] == "wunsch":            # und bekommt es
            k = f["ding"]
            self.sag(fragt, f"hier hast du {self._np(k, 'akk')}", "antwort", an=an, gesehen=["reiche", k, an])

    def _antwort(self, f, wer):
        k = f["ding"]
        blick = {"blick": k} if k in self.ort and f["art"] != "wunsch" else {}
        self.sag(wer, self.rg.choice(f["antworten"]), "antwort", an=f["fragt"], **blick)

    def _werte(self, wie, worte=None):
        f, self.frage_offen = self.frage_offen, None
        z = self.gefragt.setdefault(f["art"] + ("+" if f.get("faden") else ""), {})
        z.setdefault(self.nr_teil(), []).append(wie)
        if wie == "richtig":
            self.sag(f["fragt"], self.r.choice(["genau", "ja genau", "super"]), "lob")
        else:
            if wie == "falsch":
                self.sag(f["fragt"], "nein", "tadel")
            blick = {"blick": f["ding"]} if f["ding"] in self.ort else {}
            self.sag(f["fragt"], self.rg.choice(f["antworten"]), "antwort", an="ich", fuer="ich", **blick)      # so hätte er antworten können
        if self.rg.random() < self.WEITER and (nf := self.nachfrage(f, "ich", f["fragt"])):
            self._stelle(nf, f["fragt"])
            self.frage_offen = {**nf, "seit": self.t}

    def nr_teil(self):
        return self.t // 20000

    def _hoere_antwort(self, worte):
        f = self.frage_offen
        if f["ding"] in self.dinge and f["art"] in ("name", "farbe", "größe", "wo", "stimmt", "wer", "wunsch") and f["ding"] not in self.ort:
            self.frage_offen = None             # inzwischen ist es weg
            return
        self._werte(self.urteil(f, worte), worte)

    def erzaehle(self):
        """Von eben oder gestern, oder wie es ihm geht, oder jemand baut etwas"""
        r = self.rg
        x = r.random()
        leute = sorted(k for k in self.ort if self.dinge[k].art == "mensch")
        wer = r.choice(leute)
        if x < .35:
            k = [k for k in self.ort if self.dinge[k].name == "klotz" and k not in self.hoch and k != self.hand]
            if k and (w := self._bau(k[0], wer)):
                self.sag(wer, f"ich habe {self._np(w, 'akk', False, True)} gebaut", "erzaehlen", gesehen=["baue", w, None], tut=wer, blick=w)
                vom = f"von {self._np(w, 'dat', False)}".replace("von dem ", "vom ")
                if r.random() < .5:
                    self.sag(wer, f"ich bin der erschaffer {vom}", "erzaehlen", blick=w)
        elif x < .40:                   # nur das Wort: das Ding bleibt, wo es ist
            k = [k for k in self.ort if self.dinge[k].art not in ("mensch", "tier", "möbel") and k not in self.hoch and k != self.hand]
            if k:
                k = r.choice(k)
                self.sag(wer, f"ich habe dir {self._np(k, 'akk', False)} gegeben", "erzaehlen", gesehen=["reiche", k, "ich"], tut=wer, blick=k)
                self.sag(wer, f"das ist dein {self.dinge[k].name}" if self.dinge[k].g != "f" else f"das ist deine {self.dinge[k].name}", "erzaehlen", blick=k)
        elif x < .50:
            self.merke("streichle", "ich", None, wer)
            self.sag(wer, "ich habe dich gestreichelt", "erzaehlen", gesehen=["streichle", "ich", None], tut=wer)
        elif x < .60:
            z = self.zustand()
            if z != "gut":
                self.sag(wer, {"müde": "du bist müde", "hunger": "du hast hunger", "weh": "dir tut etwas weh"}[z], "anteil")
            else:
                self.sag(wer, "dir geht es gut", "anteil")
        else:
            wann, nacht = r.choice([("gestern", self.nacht - 1), ("heute", self.nacht)])
            es = [e for e in self._taten(None, nacht) if e["v"] != "schlafe" or nacht == self.nacht - 1]
            if es:
                e = r.choice(es)
                s = self._tatsatz(e, "du" if e["wer"] == "ich" else self._wer_wort(e["wer"], None, wer), wann)
                if e["x"] == "ich":
                    s = s.replace("mich", "dich")
                self.sag(wer, self._mit_grund(e, "du", s) if e["wer"] == "ich" else s, "erzaehlen")

    def _eltern(self, v, tat):
        if self.frage_offen:
            return
        if self.bitte or self.rg.random() > self.REDEN:
            if tat and tat[0] == "baue":
                w = self.chronik[-1]["x"]
                self.sage(f"du hast {self._np(w, 'akk', False, True)} gebaut", "erzaehlen", blick=w)
                return
            e = self.chronik[-1] if self.chronik else None
            if tat and not self.bitte and e and e["ok"] and e["wer"] == "ich" and e["v"] == tat[0] and self.rg.random() < .4:
                self.sage(self._mit_grund(e, "du", self._tatsatz(e, "du", self.rg.choice(["", "", "eben"]))), "erzaehlen", jetzt=True)
                return
            return super()._eltern(v, tat)
        if self.rg.random() < .7:
            self.gespraech()
            if not self.frage_offen:
                self.gespraech()
        else:
            self.erzaehle()

    # --- Er spricht sie an -----------------------------------------------------------

    def _angesprochen(self, worte, blick):
        """Kortex fragt oder erzählt von sich aus"""
        r, w = self.rg, self._klar(worte)
        wer = blick if blick in self.ort and self.dinge[blick].art == "mensch" else self.wer
        self.hingewiesen += 1
        nett = r.random() < self.laune.get(self.dinge[wer].name, 1.0)
        self.erfragt.append((self.t, " ".join(w), blick, self.dinge[wer].name, nett))
        if not nett:
            self.sag(wer, "jetzt nicht", "abwehr", an="ich")
            return
        k = blick if blick in self.ort else None
        art = "name" if {"was", "ist", "das"} <= set(w) or "heißt" in w else "farbe" if "farbe" in w else "größe" if "groß" in w else "wo" if "wo" in w else None
        if art and k and (f := self.denk_frage(art, "ich", k, wer)):
            self.sag(wer, r.choice(f["antworten"]), "antwort", an="ich", blick=k)
        elif art:
            self.sag(wer, "das weiß ich nicht", "antwort", an="ich")
        else:
            self.sag(wer, r.choice(["oh schön", "erzähl mehr", "das ist toll"]), "anteil", an="ich")


PRO_AKK = {"m": "ihn", "f": "sie", "n": "es"}
