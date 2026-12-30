"""Übungswelten, in denen der Körper meldet, wie wach er ist: nach anderthalb Tagen ohne Schlaf 0, also müde ab dem Abend, nach dem Schlafen 1.

Mehr verrät er nicht. Dass Schlafen hilft und nur nachts geht, muss Kortex selbst herausfinden.
"""
TAGE = 1.5


def muede(Welt):
    class Muedewelt(Welt):
        wach, naechte, durchwacht = 1.0, 0, 0.0

        def _zeit(self, dauer):
            schlief = self._schlaf
            super()._zeit(dauer)
            self.naechte += schlief
            self.wach = 1.0 if schlief else max(0.0, self.wach - dauer / (24000 * TAGE))

        def handle(self, faehigkeit, arg=None):
            e, er = super().handle(faehigkeit, arg)
            if any(x["art"] == "tod" for x in er):
                self.wach = 1.0
            return e, er

        def wahrnehmung(self):
            w = super().wahrnehmung()
            w["ich"]["wach"] = round(self.wach, 4)
            return w
    return Muedewelt
