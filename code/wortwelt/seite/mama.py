import sys,pickle,copy,random
WW=sys.argv[2] if len(sys.argv)>2 else '/root/ww'
sys.path[:0]=[WW+'/pruefen',WW,WW+'/welt']
import leben
g0,z0=pickle.load(open(sys.argv[1],'rb'))
z0.prüfung=True
M=z0.regal['mama',None,None]
def stelle(z,g):
    z.neue_szene()
    if M not in z.ort:
        k=next(k for k in z.ort if z.dinge[k].art=='mensch'); z.ort={M if x==k else x:p for x,p in z.ort.items()}
    z.wer=M; z.hoch=z.klemmt=set(); z.hand=None
    g.wahrnehmen(z.wahrnehmung())
ger={}
for n in (0,1,2,3,5,8,12):
    g,z=copy.deepcopy((g0,z0)); z.r=random.Random(5)
    for i in range(n):
        stelle(z,g); z.ereignisse=[]; z.t+=20; z.sage('das ist mama','zeigen',blick=M); g.erlebe('schau',{'ok':True},z.wahrnehmung(),z.ereignisse)
    g.worte.sucht=False; wo=g.worte; e={}
    for i in range(30):
        stelle(z,g)
        b=next(k for k in z.ort if z.dinge[k].art=='spielzeug'); bn=z.dinge[b].name; d={'m':'den','f':'die','n':'das'}[z.dinge[b].g]
        andere=[k for k in z.ort if z.dinge[k].art=='mensch' and k!=M]
        F=[('geh zur mama',lambda m:m[0]=='geh_hin' and m[1]==M),('geh zu mama',lambda m:m[0]=='geh_hin' and m[1]==M),(f'gib mama {d} {bn}',lambda m:m[0]=='reiche' and m[2]==M and z.dinge[m[1]].name==bn),(f'gib {d} {bn} der mama',lambda m:m[0]=='reiche' and m[2]==M and z.dinge[m[1]].name==bn),(f'gib mir {d} {bn}',lambda m:m[0]=='reiche' and m[2]==M and z.dinge[m[1]].name==bn)]
        if andere: F.append((f'geh zu {z.dinge[andere[0]].name}',lambda m:m[1]==andere[0] and m[0]=='geh_hin'))
        for s,ok in F:
            g.worte=copy.copy(wo); g.worte.eigen=dict(wo.eigen)
            m=g.worte.verstehe(s.split(),M,z.wahrnehmung(),g.arten,'x')
            key=' '.join(w for w in s.split() if w not in(bn,d)) if 'gib' in s else s if 'mama' in s else 'andere'
            e.setdefault(key,[]).append(bool(m and ok(m) and m[3]=='tu'))
    print(n,{k:round(sum(v)/len(v),2) for k,v in e.items()})
