"""Im Terminal sprechen:  python -m sprechen --name Alex --tagebuch chat.db [--gedanken]"""
import argparse

from chat import stile
from kortex import Umgang

from .plaudern import Plauderer

p = argparse.ArgumentParser()
p.add_argument("--name", default="Du")
p.add_argument("--tagebuch", default="chat.db")
p.add_argument("--gedanken", action="store_true")
a = p.parse_args()
g = Plauderer(Umgang(stile.hallo(), tagebuch=a.tagebuch))
print("Schreib etwas. Strg+D beendet.")
while True:
    try:
        t = input(f"{a.name}: ").strip()
    except (EOFError, KeyboardInterrupt):
        break
    if t:
        print("Kortex:", g.nachricht(a.name, t))
        if a.gedanken:
            print("   ", "\n    ".join(g.gedanken))
