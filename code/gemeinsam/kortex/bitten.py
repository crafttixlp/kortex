"""Bitten: Jemand bittet es, etwas zu lassen, und es hält sich daran, bis er es wieder erlaubt.

Eine verstandene Bitte gilt, gleich von wem; mit folgen.py nur, wenn es selbst folgen will ("folgt" im Erlebnis). Gelernt wird hier nichts: Wann ein Griff Ärger bringt
oder ein Angriff sich lohnt, lernen besitz.py und bekannte.py weiter aus Folgen. Was ein Satz heißt, entscheidet, wer zuhört;
hier kommt nur an: {"lass" oder "darf": angreifen | nehmen | das, "wen": Name}. "das" meint, was es dem anderen gerade antut.
Alles steht als Erlebnis im Tagebuch, nach einem Neustart gilt es also weiter.
"""
import math

ANGREIFEN, NEHMEN, DAS, ALLE = "angreifen", "nehmen", "das", "*"
UMKREIS = 16        # was so nah bei dem steht, der bittet, oder bei ihm selbst, ist gemeint


class Bitten:
    def __init__(self, besitz=None):
        self.besitz = besitz
        self.schont = {}        # wen es nicht angreift -> wer darum bat
        self.tabu = {}          # wer bat -> [(Dimension, Ort), ...], um die herum es nichts nimmt

    def _nimmt(self, handlung):
        return bool(self.besitz and self.besitz.woraus(handlung))

    def meint(self, bitte, handlung):
        """Was "das" bei dieser Handlung heißt; None, wenn nichts Bekanntes gemeint ist"""
        was = bitte.get("lass") or bitte.get("darf")
        if was != DAS:
            return was
        if handlung.partition(":")[0] == ANGREIFEN:
            return ANGREIFEN
        return NEHMEN if self._nimmt(handlung) else None

    def betrifft(self, bitte, handlung):
        """Tut es gerade genau das, was es lassen soll?"""
        was = self.meint(bitte, handlung) if bitte.get("lass") else None
        return was == ANGREIFEN and handlung.partition(":")[0] == ANGREIFEN or was == NEHMEN and self._nimmt(handlung)

    def erlebe(self, w0, handlung, ereignisse, nach, zuvor=""):
        """zuvor: die Handlung davor. Wer "hör auf" ruft, meint oft das eben Geschehene."""
        for x in ereignisse:
            if x["art"] != "von_person" or not (b := x["daten"].get("bitte")) or x["daten"].get("folgt") is False:
                continue
            wer = x["daten"]["wer"]
            wen, was = b.get("wen") or wer, self.meint(b, handlung) or self.meint(b, zuvor)
            if was == ANGREIFEN and b.get("lass"):
                self.schont[wen] = wer
            elif was == ANGREIFEN and wen == ALLE:
                self.schont.clear()
            elif was == ANGREIFEN:
                self.schont.pop(wen, None)
            elif was == NEHMEN and b.get("darf"):
                self.tabu.pop(wer, None)
            elif was == NEHMEN:
                orte = [(w["ich"].get("dimension"), tuple(p)) for w in (w0, nach)
                        for p in [w["ich"]["pos"], *(y["pos"] for y in w.get("wesen") or [] if y.get("wer") == wer)]]
                self.tabu[wer] = [*self.tabu.get(wer, []), *orte][-40:]

    def geschont(self, w):
        """Namen der Anwesenden, die es nicht angreift"""
        da = {x["wer"] for x in w.get("wesen") or [] if x.get("wer")}
        return da if ALLE in self.schont else da & set(self.schont)

    def nicht(self):
        """Für den Körper: Auch wer erst unterwegs dazukommt, bleibt verschont"""
        return sorted(self.schont)

    def _tabu(self, w, ort):
        nutzer = self.besitz.nutzer.get(ort) or {}
        if ort in self.besitz.meins and not nutzer:
            return False                        # nur eigenes darin
        if any(nutzer.get(wer) for wer in self.tabu):
            return True                         # die benutzt, wer darum bat: auch wenn er gerade fort ist
        for wer, orte in self.tabu.items():
            seine = [o for o, n in self.besitz.nutzer.items() if n.get(wer)]
            for d, p in orte:                   # welche gemeint sind, weiß es nur, wenn es ihn dort an welchen sah; sonst alle ringsum
                if d == w["ich"].get("dimension") and math.dist(p, ort) <= UMKREIS and not any(math.dist(p, o) <= UMKREIS for o in seine):
                    return True
        return False

    def verwehrt(self, w, handlung, ziel=None):
        """Bräche diese Handlung jetzt eine Bitte? ziel: der Ort, zu dem sie nur hingeht"""
        verb, _, arg = handlung.partition(":")
        if verb == ANGREIFEN and self.schont:
            da, g = [x.get("wer") for x in w.get("wesen") or [] if x["art"] == arg], self.geschont(w)
            return any(da) and all(x in g for x in da)
        if not self.tabu or not self.besitz:
            return False
        if ziel is not None:
            return arg in self.besitz.arten and self._tabu(w, tuple(ziel))
        if not (arten := self.besitz.woraus(handlung)):
            return False
        da = [tuple(b["pos"]) for b in w.get("bloecke") or [] if b["name"] in arten]
        da = da or [o for o in [self.besitz.ziel(w, handlung)] if o]
        return bool(da) and all(self._tabu(w, o) for o in da)

    def nicht_orte(self, w):
        """Für den Körper: Orte, aus denen er nichts nimmt, wenn andere daneben frei sind"""
        if not self.tabu or not self.besitz:
            return []
        da = {tuple(b["pos"]) for b in w.get("bloecke") or [] if b["name"] in self.besitz.arten} | set(self.besitz.nutzer)
        return [list(o) for o in sorted(da) if math.dist(o, w["ich"]["pos"]) <= 64 and self._tabu(w, o)]
