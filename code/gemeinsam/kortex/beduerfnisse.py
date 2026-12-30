"""Bedürfnisse: Leben, Hunger und Wachsein. Getrennte Werte; die Dringlichkeit entscheidet, wer bestimmt.

Neues Bedürfnis = ein Eintrag mehr in NAMEN (der Wert muss 0..1 in der Lage stehen).
"""
import math

NAMEN = ("leben", "hunger", "wach", "sicher")     # wach nur mit dem Schalter muede, sicher nur mit sicher


def mangel(lage, n=4, m=2):
    """D = (Summe |Soll - Ist|^n)^(1/m), Soll = 1 (Keramati und Gutkin 2014, n > m > 1)."""
    return math.pow(sum((1 - lage.get(k, 1)) ** n for k in NAMEN), 1 / m)


def dringlichkeit(lage):
    return {k: (1 - lage.get(k, 1)) ** 3 for k in NAMEN}
