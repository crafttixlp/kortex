import sys,pickle,copy,random
WW,pkl=sys.argv[1:3]
sys.path[:0]=[WW+'/pruefen',WW,WW+'/welt']
import leben
from zuhause import Ding,FARBEN
g0,z0=pickle.load(open(pkl,'rb')); z0.prüfung=True; r=random.Random(3); o={1:[],3:[]}; gl=[]
for i in range(24):
    g,z=copy.deepcopy((g0,z0)); z.r=random.Random(i); fs=r.sample(list(FARBEN),4); form=[round(r.random(),2) for _ in range(8)]
    ks=[z._neu(Ding('dax','neu','m',form,.4,f,False)) for f in fs]
    for n in (1,2,3):
        z.neue_szene(dazu=[ks[n-1]]); z.ereignisse=[]; z.t+=20
        z.sage(f'das ist ein {fs[n-1]}er dax','zeigen',blick=ks[n-1]); g.erlebe('schau',{'ok':True},z.wahrnehmung(),z.ereignisse)
        if n==1:
            for s,v in (('nimm den dax','nimm'),('gib mir den dax','reiche')):
                wo=copy.deepcopy(g.worte); g.worte.sucht=False; m=g.worte.verstehe(s.split(),z.wer,z.wahrnehmung(),g.arten,'x'); gl.append(m[0]==v and m[1]==ks[0]); g.worte=wo
        if n==2: continue
        for q in range(4):
            wo=copy.deepcopy(g.worte); z.neue_szene(dazu=[ks[3]]); g.worte.sucht=False
            s,t=[('nimm den dax',('nimm',ks[3],None)),('gib mir den dax',('reiche',ks[3],z.wer)),('geh zum dax',('geh_hin',ks[3],None)),('schüttle den dax',('schüttle',ks[3],None))][q]
            m=g.worte.verstehe(s.split(),z.wer,z.wahrnehmung(),g.arten,'x'); o[n].append(m[:3]==t); g.worte=wo
print(pkl,{n:round(sum(x)/len(x),2) for n,x in o.items()},'dasselbe Ding nach 1x',round(sum(gl)/len(gl),2))
