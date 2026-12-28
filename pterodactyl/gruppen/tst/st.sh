cd /tmp/arbeit/tst; . /tmp/arbeit/panel.sh; T=https://panel.tobybytes.at/api/client/servers/5460c53c
curl "${A[@]}" "$T/files/contents?file=/usercache.json" -o uc.json
python3 -c "
import json
for u in json.load(open('uc.json')): print(u['name'],u['uuid'])" | grep '^Kortex' | sort -V | while read n u; do curl "${A[@]}" "$T/files/contents?file=/world/stats/$u.json" -o s_$n.json; python3 - $n <<'Y'
import json,sys
n=sys.argv[1]
try:
    d=json.load(open(f's_{n}.json'))['stats']; f=lambda k:{a[10:]:b for a,b in d.get('minecraft:'+k,{}).items()}
    c=f('custom'); print(n,'min',c.get('play_time',0)//1200,'tode',c.get('deaths',0),'abgebaut',f('mined'),'hergestellt',f('crafted'),'log aufgehoben',{a:b for a,b in f('picked_up').items() if 'log' in a or 'plank' in a},'besiegt',f('killed'))
except Exception as e: print(n,'keine Statistik',str(e)[:60])
Y
done
