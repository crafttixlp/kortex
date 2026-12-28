from gefahr import lade
from gefvor import lauf,mass
from collections import defaultdict
import math,random
D=lade();W=[dict(a,k=k) for k,r in D.items() for a in r if a['L']<.2]
def g(a):return a['alt']>0
def n(a):return '<4' if a['near']<4 else 'sonst'
def t(name,key):
    d=defaultdict(list)
    for a in W:d[key(a)].append(a['tot'])
    print(name,{k:f"{sum(v)}/{len(v)}={sum(v)/len(v):.2f}" for k,v in sorted(d.items(),key=str)})
t('verletzt x nah',lambda a:(g(a),n(a)))
gr={'abbauen':'abbauen','angreifen':'angreifen','gehe_zu':'gehen','erkunden':'gehen','dorf_suchen':'gehen','fliehen':'fliehen'}
A=lambda a:gr.get(a['v'],'im Stand')
t('art x verletzt',lambda a:(A(a),g(a)));t('art x nah',lambda a:(A(a),n(a)))
t('hing fest',lambda a:(a['grund'] if a['grund']=='haengt_fest' else 'sonst'))
# Vorhersage unter 20 %, je ein Kortex ausgelassen
S=lambda a:a['L']<.1
def loo(key):
    s=0
    for k in D:
        c=defaultdict(lambda:[0,0]);T=[a for a in W if a['k']!=k];b=sum(a['tot'] for a in T)/len(T)
        for a in T:c[key(a)][0]+=a['tot'];c[key(a)][1]+=1
        for a in W:
            if a['k']==k:
                x=c[key(a)];p=(x[0]+10*b)/(x[1]+10);s-=math.log(p if a['tot'] else 1-p)
    return round(s/len(W),4)
for nm,key in {'nichts':lambda a:0,'Leben<10':S,'verletzt':g,'Monster<4':n,'Art':A,'Faehigkeit':lambda a:a['v'],'verletzt+Monster':lambda a:(g(a),n(a)),'verletzt+Art':lambda a:(g(a),A(a)),'Monster+Art':lambda a:(n(a),A(a)),'alle drei':lambda a:(g(a),n(a),A(a))}.items():print(nm.ljust(18),loo(key))
print('Dauer in s je Art und Naehe, Tode je Minute')
d=defaultdict(list)
for a in W:d[A(a),n(a)].append(a)
for k,v in sorted(d.items()):
    z=sorted(a['dt']/20 for a in v);print(k,'Median %.1f s'%z[len(z)//2],'Tode/min %.2f'%(sum(a['tot'] for a in v)/(sum(z)/60)))
