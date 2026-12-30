"""Leute und Hunde mit eigenen Namen: Mehrere Kinder sehen fast gleich aus, tragen jeden Tag etwas anderes und heißen jedes anders.

Gerufen wird Kortex oder jemand anderes ("lena komm her"), dann tut der es. Wer spricht, sieht meist den an, den er meint.
"""
import random

from frei import Hof5
from zuhause import DER, FORM, LEUTE, TIERE, Ding

SORTEN = {"kind": ("n", (.4, .6, 0, .7, 0, .1, .7, .2), 1.1), "frau": ("f", (.4, .8, 0, .6, 0, 0, .7, .4), 1.65), "mann": ("m", (.4, .9, 0, .5, 0, .2, .7, .1), 1.8),
          "hund": TIERE["hund"], "katze": TIERE["katze"]}
NAMEN = {"f": ["lena", "mia", "anna", "sophie", "lisa", "eva", "nina", "klara", "julia", "sara", "greta", "ida"],
         "m": ["tim", "paul", "max", "jonas", "felix", "lukas", "ben", "emil", "david", "simon", "oskar", "moritz"], "tier": ["bello", "rex", "luna", "mimi", "flocke", "struppi", "minka", "waldi"]}
NAMEN["f"] += ["emma", "hanna", "laura", "leni", "frieda", "clara", "elif", "ella", "romy", "amelie", "nora", "vera"]
NAMEN["m"] += ["leon", "noah", "elias", "matteo", "till", "hugo", "leo", "vincent", "samuel", "kurt", "peter"]
NAMEN["f"] += """annika birgit carla carolin dana doris edith elena elisa elke erika esther fiona franziska gabi gerda gisela heidi hilde ilse ines inge irene jana jasmin jenny jule
juna karin katja kira larissa lea lilli linda lotte louisa luise maja maren margit marta martina melanie merle milena miriam monika nadja nele olivia petra pia ricarda ronja ruth sabine sandra silke sina
sonja stella susanne svenja tamara tanja tilda ulla ursula valerie vanessa wiebke yvonne zoe""".split()
NAMEN["m"] += """adam adrian albert alex andreas arne arthur axel bastian bernd boris bruno carsten christoph clemens daniel dennis dieter dirk dominik erik erwin fabian finn florian frank franz
friedrich gerd gregor günter hannes hans heiko heinz helmut henri holger ingo jan jens joachim johann julian jürgen kai kilian klaus konrad lars lennard linus lothar ludwig manfred marcel mario markus
martin mats michael milan nico nils norbert olaf oliver otto pascal philipp rainer ralf robert robin roland rolf sebastian stefan sven thomas tobias tom torsten udo uwe viktor walter werner willi wolfgang""".split()
NAMEN["tier"] += """aika akira balou benno blacky bonny buddy carlo charly cleo daisy fips findus fritzi garfield hasso kitty krümel lasse lucky lumpi maunzi merlin micki molly moritzi muffin nala nero oreo peanut
pepper pünktchen rocky rudi sammy schoko shadow simba snoopy socke stupsi susi tapsi teddy tiger tinka trixi wolfi zorro""".split()
NIE = {"f": ["johanna", "marie", "paula", "helga", "rosa", "theresa"], "m": ["anton", "karl", "theo", "georg", "jakob", "fritz"], "tier": ["wuschel", "pablo", "schnurri", "balu"]}
ER = {"f": "sie", "m": "er", "n": "es"}


class Hof6(Hof5):
    BENANNT = .35           # so oft geht es, wenn sonst nichts ist, um Namen
    GERUFEN = .4            # so oft nennt ihn, wer ihn bittet, beim Namen
    ANDERE = .6             # so oft gilt eine Bitte nicht ihm
    BLICK = .7              # so oft sieht man, wen der Sprecher meint
    ZUZUG = .4
    GLEICH = .05            # so oft heißt jemand Neues wie einer, der früher da war
    ICH_NAME = "kortex"

    @classmethod
    def aus6(cls, z, saat):
        z.__class__ = cls
        z.rn, z.sorte, z.fremd = random.Random(f"namen{saat}"), {}, None
        for s, wie_viele in (("kind", 4), ("frau", 2), ("mann", 2), ("hund", 2), ("katze", 1)):
            for i in range(wie_viele):
                z.neuer(s, NAMEN)
        return z

    def neuer(self, sorte, namen, name=None):
        r, (g, form, gr) = self.rn, SORTEN[sorte]
        tier = sorte in TIERE
        g = r.choice("fm") if sorte == "kind" else g
        if not name:
            da = {d.name for d in self.dinge.values()}
            frei = [n for n in namen["tier" if tier else g] if n not in da]
            neu = [n for n in frei if n + "*" not in da]        # die meisten Namen hört man nur von einem
            name = r.choice(neu if neu and r.random() > self.GLEICH else frei)
        n = name
        k = self._neu(Ding(n, "tier" if tier else "mensch", g, form, gr))
        self.sorte[k] = sorte
        return k

    def zieh_um(self):
        """Heute tragen sie etwas anderes"""
        for k in self.sorte:
            if self.dinge[k].art == "mensch":
                self.eigen[k].update({f: round(self.rn.random(), 3) for f in "rgb"})

    def neue_szene(self, *a, dabei=None, **k):
        if getattr(self, "frage_offen", None) and not self.prüfung:
            return
        super().neue_szene(*a, **k)
        if not hasattr(self, "sorte") or a or k:
            return
        self.fremd = None
        if not self.prüfung and self.rn.random() < self.ZUZUG:       # jemand zieht weg, jemand Neues kommt
            alt = self.rn.choice(sorted(self.sorte))
            s = self.sorte.pop(alt)
            self.dinge[alt].name += "*"
            self.neuer(s, NAMEN)
        self.zieh_um()
        for x in dabei if dabei is not None else self.rn.sample(sorted(self.sorte), 3):
            self.ort[x] = [self.r.randint(-6, 6), 0, self.r.randint(-6, 6)]
            self.wohl[x] = .85
        self.stelle()
        self.wer = self.rn.choice([k for k in self.ort if self.dinge[k].art == "mensch"])

    # --- Was sie über Namen sagen -------------------------------------------------------

    def vorstellen(self, k):
        """-> satz, der den Namen oder die Sorte nennt"""
        r, d = self.rn, self.dinge[k]
        er = {"m": "der", "f": "die", "n": "das"}[d.g]
        if k in self.sorte and r.random() < .35:
            s = self.sorte[k]
            g = SORTEN[s][0]
            return r.choice([f"das ist {'eine' if g == 'f' else 'ein'} {s}", f"da ist {'eine' if g == 'f' else 'ein'} {s}", f"schau mal {DER['nom'][g]} {s}"])
        return r.choice([f"das ist {d.name}", f"das ist {er} {d.name}", f"da ist {d.name}", f"{ER[d.g]} heißt {d.name}", f"schau mal {d.name}"])

    def frage_name(self, an, fragt, k=None):
        """k: jemand Drittes, der gezeigt wird, "du": der Gefragte, "ich": der Fragende"""
        r = self.rn
        f = {"art": "heißt", "blick": None, "an": an, "ding": None}
        if k == "du":
            n = self.heisst(an)
            f.update(satz=r.choice(["wie heißt du", "wie heißt du denn", "wer bist du", "wie ist dein name"]), antworten=[n, f"ich heiße {n}", f"ich bin {n}"], name=n)
        elif k == "ich":
            n = self.heisst(fragt)
            f.update(satz=r.choice(["wie heiße ich", "wer bin ich", "weißt du wie ich heiße"]), antworten=[n, f"du heißt {n}", f"du bist {n}"], name=n)
        else:
            d = self.dinge[k]
            f.update(satz=r.choice([f"wie heißt {ER[d.g]}", "wer ist das", f"wie heißt {'die' if d.g == 'f' else 'der'} denn"]), blick=k, ding=k, antworten=[d.name, f"das ist {d.name}", f"{ER[d.g]} heißt {d.name}"], name=d.name)
        return f

    def heisst(self, wer):
        return self.ICH_NAME if wer == "ich" else self.dinge[wer].name

    def urteil(self, f, worte):
        if f["art"] != "heißt":
            return super().urteil(f, worte)
        w, namen = self._klar(worte), {self.ICH_NAME, *(d.name for d in self.dinge.values() if d.wesen)}
        genannt = [x for x in w if x in namen]
        return "richtig" if genannt == [f["name"]] else "falsch" if genannt else "weiß nicht"

    def _namensding(self):
        r, x = self.rn, self.rn.random()
        leute = sorted(k for k in self.ort if self.dinge[k].art == "mensch")
        wer = r.choice(leute)
        wesen = sorted(k for k in self.ort if self.dinge[k].wesen)
        if x < .35:
            k = r.choice([k for k in wesen if k != wer])
            return self.sag(wer, self.vorstellen(k), "zeigen", blick=k)
        if x < .42:
            return self.sag(wer, r.choice([f"ich heiße {self.dinge[wer].name}", f"ich bin {self.dinge[wer].name}"]), "zeigen", blick=wer)
        if x < .5:
            return self.sag(wer, r.choice([f"du heißt {self.ICH_NAME}", f"du bist {self.ICH_NAME}", f"das ist {self.ICH_NAME}"]), "zeigen", blick="ich")
        an_ihn = r.random() < .4
        an = "ich" if an_ihn else next((k for k in r.sample(leute, len(leute)) if k != wer), None)
        if not an:
            return
        k = r.choice(["du", "ich", *[r.choice([k for k in wesen if k not in (wer, an)])] * 2]) if len(wesen) > 2 else "du"
        f = self.frage_name(an, wer, k)
        self._stelle(f, wer)
        if an_ihn:
            self.frage_offen = {**f, "seit": self.t}
        else:
            self._antwort(f, an)

    # --- Rufen ----------------------------------------------------------------------------

    def rufe(self, name, satz):
        return f"{satz} {name}" if self.rn.random() < .2 else f"{name} {satz}"

    def sage(self, satz, melodie, **mehr):
        if melodie == "bitte" and not self.prüfung and "an" not in mehr and hasattr(self, "rn"):
            if self.rn.random() < self.GERUFEN:
                satz = self.rufe(self.ICH_NAME, satz)
            if self.rn.random() < self.BLICK:
                mehr["an"] = "ich"
        super().sage(satz, melodie, **mehr)

    def _eltern(self, v, tat):
        if self.fremd:                  # nicht er war gemeint, sondern der da
            (t, wer), self.fremd = self.fremd, None
            if tat == t:
                self.sage("nein", "tadel")
            self.sage(self.erzaehlsatz(t, wer), "bericht", gesehen=list(t), tut=wer)
            return
        r = self.rn
        if not (self.bitte or self.viel or self.frage_offen or self.mengen):
            if r.random() < self.BENANNT:
                return self._namensding()
            andere = [k for k in self.ort if self.dinge[k].art == "mensch" and k != self.wer]
            if andere and r.random() < self.ANDERE * self.BITTEN:
                k, t = r.choice(andere), self.machbar()
                if k not in t:
                    self.fremd = t, k
                    return super().sage(self.rufe(self.dinge[k].name, self.bittsatz(t)), "bitte", an=k) if r.random() < self.BLICK else super().sage(
                        self.rufe(self.dinge[k].name, self.bittsatz(t)), "bitte")
        return super()._eltern(v, tat)
