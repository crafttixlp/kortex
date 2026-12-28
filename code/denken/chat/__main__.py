"""Zum Ausprobieren im Terminal:  python -m chat --name Alex --tagebuch chat.db

Noch schreibt eine Attrappe: Sie zeigt, was Kortex entschieden hat, statt selbst zu formulieren.
"""
import argparse

from kortex import Umgang

from . import stile
from .gespraech import Gespraech


def attrappe(system, verlauf):
    return f"[Hier schreibt später das Sprachmodell. Es bekäme:]\n{system}"


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--name", default="Nutzer")
    p.add_argument("--tagebuch", default="chat.db")
    a = p.parse_args()
    k = Umgang(stile.hallo(), tagebuch=a.tagebuch)
    g = Gespraech(k, attrappe)
    print("Schreib etwas. /vergiss löscht alles über dich, Strg+D beendet.")
    while True:
        try:
            text = input(f"{a.name}: ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if text == "/vergiss":
            k.empfange({"typ": "vergiss", "wer": a.name})
            g = Gespraech(k, attrappe)
            print("Vergessen.")
        elif text:
            print(g.nachricht(a.name, text), f"\n({g.letzte['warum']})\n")
