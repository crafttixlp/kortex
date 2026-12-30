import sys,collections as C
K='/mnt/project-files/kortex/code/gemeinsam'; sys.dont_write_bytecode=True; sys.path[:0]=[K,K+'/pruefen']
import heil_messen as H
from kortex import Gehirn,Schalter
from multiprocessing import Pool
def f(a):
    name,s=a; w=H.WELTEN['beute'](s); g=Gehirn(w.hallo(),H.FERN,s,Schalter(gedankenstrom="",muster=False,begriffe="",personen=False,heil=name)); g.wahrnehmen(w.wahrnehmung()); T=C.Counter();N=C.Counter()
    while w.t<24000*8 and "besiegt:ender_dragon" not in w.erreicht:
        h,v,a=g.entscheide(); t=w.tode; L=w.leben; j=bool(w.da); ge=g._gefahr(h); e,er=w.handle(v,next(iter(a.values()),None)); 
        k=(g.bisher,'verfolgt' if j else '-', 'schwach' if L<.5 else 'fit'); N[k]+=1
        if w.tode>t: T[k]+=1; T['verb',v]+=1; T['geschätzt','>.12' if ge>.12 else '<=.12']+=1
        g.erlebe(h,e,w.wahrnehmung(),er)
    return name,T,N
if __name__=='__main__':
    with Pool(4) as p: r=p.map(f,[(n,s) for s in range(52700,52716) for n in ('','not')],1)
    for n in ('','not'):
        T=sum((x[1] for x in r if x[0]==n),C.Counter());N=sum((x[2] for x in r if x[0]==n),C.Counter())
        print(n or 'jetzt',[(k,m,round(100*m/N[k],1) if k in N else '') for k,m in T.most_common(20)])
