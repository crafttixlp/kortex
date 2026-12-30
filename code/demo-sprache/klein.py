"""python klein.py <in.pkl> <out.pkl>: Zufallsgenerator des Sprachteils weglassen (die Seite legt ihn neu an)"""
import os, pickle, sys
sys.dont_write_bytecode = True
D = os.path.expanduser("~/demo")
sys.path[:0] = [D + "/stand", D + "/stand/welt"]
s = pickle.load(open(sys.argv[1], "rb"))
for n in s[0].gespraech.sprachteil:
    n.z = None
pickle.dump(s, open(sys.argv[2], "wb"), protocol=4)
