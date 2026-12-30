import sys,json,base64
sys.path[:0]=['/root/heim3','/root/heim3/welt','/root/seite8','/root/heim3/pruefen']
import stube, pathlib, pickle
g,z=pickle.load(open(sys.argv[1],'rb')); g.worte.__dict__.pop('_nennt',0);g.worte.__dict__.pop('_formen',0)
s=base64.b64encode(pickle.dumps((g,z,{},None,[]),4)).decode()
R=lambda *a: json.loads(stube.rufe(*a))
R('start',s); stube.raeume()
def sag(t,b=''):
    r=R('sage',t,b); print('>',t,'|',{k:v for k,v in r.items() if k not in('lage','schritte','teile')},[x['text'] for x in r.get('schritte',[])][:12])
for i in range(3):
    R('zaehlen'); m={n:len(k) for n,k in stube.z.mengen.items()}; print(m, R('ideen'))
    n=next(iter(m)); P=stube.MEHRZAHL[n]
    sag(f'Wie viele {P.capitalize()} sind da?'); sag('stimmt'); sag(f'Gib mir {min(m[n],3)} {P}'); sag('super'); sag(f'Wirf alle {P}')
for t in ['2 + 3','Was ist 4+4?','7 - 2','Wie viel ist 10 minus 3?','Was ist mehr 3 oder 8?','eins zwei drei vier fünf sechs sieben acht neun zehn elf','eins zwei drei vier fünf sechs sieben acht neun zehn elf','Was ist zehn plus eins?','wie viele Finger habe ich?','Wie geht es dir?','Wo ist der Ball?','Bau dich nach oben']: sag(t)
