"""python basis.py <saat> <ziel.pkl>: ein Leben von null an, 24000 Handlungen Zuhause"""
import pickle, sys
import leben, leben3, wege, wege_pruefen as P
from daheim import Daheim
P.Wege, wege.Wege.NIE = Daheim, set()
g, z = leben3.neu(int(sys.argv[1]))
leben.lebe(g, z, 12000)
g, z = P.weiter(g, z)
leben.lebe(g, z, 12000)
pickle.dump((g, z), open(sys.argv[2], "wb"), 4)
