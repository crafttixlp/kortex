"""Rätselwelt: Trugwelt, in der er wie auf dem echten Server lange an Dingen scheitert, die ihm der Körper nicht erklärt.

Sechs Blöcke lassen sich nur abbauen, wenn er genug von einem bestimmten, sonst unwichtigen Ding dabeihat und bringen dann etwas Neues ein.
Fünf Blöcke lassen sich nie abbauen. Von beiden sagt der Körper bloß, dass sie da sind. Welches Ding und wie viel davon, ist je Saat anders.
"""
from trug_messen import Trugwelt

RAETSEL = {"honey_block": "honeycomb", "ice": "snowball", "sponge": "wet_sponge", "amethyst_cluster": "amethyst_shard",
           "hay_block": "wheat_seeds", "turtle_egg": "turtle_scute"}
SCHLUESSEL = "bowl", "ladder", "door", "chest", "torch", "stick", "dirt", "crafting_table"
NIE = "bedrock", "barrier", "spawner", "reinforced_deepslate", "command_block"


class Raetselwelt(Trugwelt):
    def __init__(self, saat, **k):
        super().__init__(saat, **k)
        self.loesung = {b: (x, self.z.randint(2, 4) if x in ("chest", "crafting_table") else self.z.randint(5, 12))
                        for b, x in zip(RAETSEL, self.z.sample(SCHLUESSEL, len(RAETSEL)))}
        for b, beute in RAETSEL.items():
            self.abbau[b] = (self.loesung[b][0],), beute, 1
        for o in self.orte["overworld"].values():
            for b in (*RAETSEL, *NIE):
                if self.z.random() < 0.25:
                    o[b] = 3 if b in RAETSEL else 99

    def wahrnehmung(self):
        w = super().wahrnehmung()
        hier = self._hier()
        w["geht"]["abbauen"] = sorted(set(w["geht"]["abbauen"]) | {b for b in (*RAETSEL, *NIE) if b in hier})
        return w

    def _abbauen(self, block):
        if block in RAETSEL and block in self._hier():
            ding, n = self.loesung[block]
            if self.inv.get(ding, 0) < n:
                return False, 60
            self._weg(block)
            self._gib(RAETSEL[block], 1)
            return True, 60
        if block in NIE:
            return False, 60
        return super()._abbauen(block)
