"""Wie oft schlägt das Gefühl festzustecken an? python pruefen/drang.py <tagebuch.db> ...  (Anteil der letzten 2000 Handlungen mit Drang über 0,37, liest nur Kopien)"""
import sys,json,sqlite3,shutil,os,tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from kortex.enge import Enge
def f(p):
    t=tempfile.mktemp(); shutil.copy(p,t); d=sqlite3.connect(t); g=Enge(); a=[]
    m,=d.execute("select max(nr) from erlebnis").fetchone()
    for x, in d.execute("select daten from erlebnis where nr>? order by nr",(m-2800,)):
        e=json.loads(x); a.append(g.drang()>0.37)
        g.lerne(e["vor"],e["handlung"],e["nach"],any(y["art"]=="tod" for y in e["ereignisse"]),bool((e.get("vorfall") or {}).get("reaktion")))
    os.remove(t); q=a[-2000:]; return "/".join(p.split("/")[-3:]),m,round(100*sum(q)/len(q),1)
if __name__=="__main__":
    from multiprocessing import Pool
    r=Pool(4).map(f,sys.argv[1:],chunksize=1)
    for x in r: print(*x)
    print("ab 20 %:",sum(x[2]>=20 for x in r),"von",len(r))
