import sys,json,base64,pickle,random
sys.path[:0]=['/root/heim5','/root/heim5/welt','/root/seite10','/root/heim5/pruefen']
import stube
g,z=pickle.load(open(sys.argv[1],'rb'))
for k in('_nennt','_formen','_namen'): g.worte.__dict__.pop(k,0) if k!='_namen' else 0
s=base64.b64encode(pickle.dumps((g,z,{},None,[]),4)).decode()
R=lambda *a: json.loads(stube.rufe(*a))
R('start',s); stube.raeume(False)
def sag(t,b='',*x):
    r=R('sage',t,b,*x); print('>',t,'|',{k:v for k,v in r.items() if k not in('lage','schritte','teile')},[x['text'] for x in r.get('schritte',[])][:5]); return r
Z=stube.z
leute=[k for k in Z.ort if k in Z.sorte]; print([(Z.dinge[k].name,Z.sorte[k]) for k in leute], len(Z.ort))
weg=[Z.dinge[k].name for k in Z.sorte if k not in Z.ort and Z.dinge[k].art=='mensch'][0]
sag('wie heißt du?');sag('Wer bist du?');sag('wie heiße ich?')
for k in leute: sag('wie heißt sie?' if Z.dinge[k].g=='f' else 'wie heißt er?',k); sag('wo ist '+Z.dinge[k].name+'?'); sag('geh zu '+Z.dinge[k].name); sag('super')
sag(weg+' komm her'); sag('Karl, komm her'); sag('Kortex, komm her'); sag('wo ist '+weg+'?')
r=sag('Fritz, hol den Ball')
if r['art']=='nicht_ich': sag(r['satz'],'','ich')
for t in ['komm zu mir','super','gib mir den Ball','hol den Ball','Bau dich nach oben','geh nach links','streichel die Katze','zähl bis fünf','was ist 3 + 4','wie geht es dir?','zähl so weit wie du kannst','spring','ich bin müde','Ich heiße Lena','wie heiße ich?','ich heiße Lena','ich heiße Lena','wie heiße ich?','du heißt Max','wie heißt du?','Max, komm her']: sag(t)
a=leute[0]
for _ in range(2): sag('das ist Zorbi',a)
sag('wie heißt er?',a); sag('geh zu Zorbi')
print(R('ideen'),R('ideen')); R('szene'); R('raus'); print(len(Z.ort)); R('zaehlen'); print(R('ideen'))
ok={}
for i in range(40):
    stube.raeume(False)
    if 1:
        Z.FREIER,Z.frei,Z.ECHT=0,False,0; t=Z.machbar(); r=R('sage',Z.bittsatz(t),''); ok[r['art']]=ok.get(r['art'],0)+1
print(ok)
