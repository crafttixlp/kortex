import sys,json,base64
sys.path[:0]=['/root/heim5','/root/heim5/welt','/root/seite9','/root/heim5/pruefen']
import stube, pathlib, pickle
g,z=pickle.load(open(sys.argv[1],'rb')); g.worte.__dict__.pop('_nennt',0);g.worte.__dict__.pop('_formen',0)
s=base64.b64encode(pickle.dumps((g,z,{},None,[]),4)).decode()
R=lambda *a: json.loads(stube.rufe(*a))
R('start',s); stube.raeume(False)
def sag(t,b=''):
    r=R('sage',t,b); print('>',t,'|',{k:v for k,v in r.items() if k not in('lage','schritte','teile')},[x['text'] for x in r.get('schritte',[])][:6])
for t in ['zähl so weit wie du kannst','Zähl bis fünf','zähl mal bis 7','zaehl bitte','kannst du bis 10 zählen?','stimmt','Zähl rückwärts','was ist 9 minus 8','komm zu mir','super','Bau dich nach oben','wie geht es dir','bring mir was zu trinken','setz dich hin','spring','tanz mal']: sag(t)
R('zaehlen'); m={n:len(k) for n,k in stube.z.mengen.items()}; n=next(iter(m)); print(m); P=stube.MEHRZAHL[n]
for t in [f'Zähl die {P}',f'zähl mal alle {P}',f'schmeiß einen {n}',f'wirf einen {n}','super',f'schmeiß einen {n}','super',f'schmeiß einen {n}',f'kannst du mir drei {P} rüberreichen']: sag(t)
