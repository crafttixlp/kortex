import sys,json,sqlite3,collections as C,os,time
K='/mnt/project-files/kortex/code/gemeinsam'; sys.dont_write_bytecode=True
sys.path[:0]=[K,K+'/pruefen']
from kortex import Gehirn,Schalter
from kortex.grundwissen import Grundwissen
from multiprocessing import get_context
MIT={**{a:(1,3,5) for a in (1,4,5,8,9,12)},**{a:(2,4) for a in (2,3,6,7,10,11)}}
def lies(a,n):
    return [json.loads(x) for x, in sqlite3.connect(f'/tmp/wv/a{a:02d}/Kortex{n if n>1 else ""}.db').execute('select daten from erlebnis order by nr')]
def hallo(alle):
    v={}
    for e in alle:
        x,_,a=e['handlung'].partition(':'); v[x]=v.get(x) or bool(a)
    return {'welt':G.welt,'faehigkeiten':[{'name':x,'argumente':[{'name':'x','art':'ort' if x=='gehe_zu' else 'gegenstand'}] if a else []} for x,a in v.items()]}
def lauf(z):
    a,n=z; alle=lies(a,n); g=Gehirn(hallo(alle),[('besiegt:ender_dragon',1)],n,Schalter(gedankenstrom='',muster=False),grundwissen=G); o=[]
    for i,e in enumerate(alle):
        g.wahrnehmen(e['vor']); h=e['handlung']
        if h.startswith('angreifen') and e['bisher'] in('leben','hunger') :
            w=g.modell.wissen.get(h); L=g.lage.get('leben',1); voraus,_,p,_=g.modell.erwarte(h)
            tot=any(x['art']=='tod' for x in e['ereignisse'])
            o.append((a,n,i,e['bisher'],h,round(L,2),round(g._gefahr(h),2),round(g.modell.risiko(h,L),2),round(g.modell.ahnung(h,L),2),round(g.selbst.todesgefahr(L,'angreifen'),2),round(g.selbst.todesgefahr(L,'erkunden'),2),w.versuche if w else 0,round(g.lage.get('hunger',1),2),tot))
        g._verarbeite(e)
    return o
if __name__=='__main__':
    t=time.time(); G=Grundwissen.aus_bytes(open('/mnt/project-files/kortex/code/wissen_versuch/grundwissen.wissen','rb').read()); print('laden',time.time()-t)
    Z=[(a,n) for a in range(1,13) for n in MIT[a]][::2]
    with get_context('fork').Pool(4) as p: r=[x for y in p.imap_unordered(lauf,Z,1) for x in y]
    json.dump(r,open('r.json','w')); print(time.time()-t,len(r))
    for d in ('leben','hunger'):
      for tot in (1,0):
        s=[x for x in r if x[3]==d and x[-1]==tot]; m=lambda k:round(sum(x[k] for x in s)/max(1,len(s)),2)
        print(d,'tot' if tot else 'lebt',len(s),'leben',m(5),'gefahr',m(6),'modell',m(7),'ahnung',m(8),'selbst angr',m(9),'selbst erk',m(10))
    for x in [x for x in r if x[3]=='leben'][:40]: print(x)
