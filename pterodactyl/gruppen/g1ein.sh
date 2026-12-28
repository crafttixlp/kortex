# g1ein.sh <zip> <sha12> <sicherungsname> [NAME=WERT ...]: neue Fassung nur fuer Gruppe 1 (Panel bleibt)
cd /tmp/arbeit; . ./panel.sh; Z=$1; [ "$(sha256sum $Z | cut -c1-12)" = $2 ] || { echo "Pruefsumme falsch"; exit 1; }
rm -rf g1 && mkdir g1 && unzip -qo $Z -d g1 && rm -rf g1/panel g1/start.py.orig; find g1 -name __pycache__ -prune -exec rm -rf {} +
for f in $(find g1 -name '*.js' -not -path '*node_modules*'); do node --check $f || exit 1; done; python3 -I -c "
import sys,pathlib
for p in pathlib.Path('g1').rglob('*.py'): compile(p.read_text(),str(p),'exec')" || exit 1
grep -q "def last_melden" g1/start.py || python3 g/last.py g1/start.py || exit 1; python3 -I -m py_compile g1/start.py || exit 1; rm -rf g1/__pycache__
N="$3"; shift 3
python3 - ANZAHL=10 "$@" <<'E'
import sys,re
p='g1/einstellungen.txt'; s=open(p).read()
for a in sys.argv[1:]:
    n,w=a.split('=',1); s,k=re.subn(rf'(?m)^{n}=.*$',f'{n}={w}',s); assert k==1,n
open(p,'w').write(s)
E
(rm -f g1.zip; cd g1 && zip -qr ../g1.zip .)
bef(){ curl "${A[@]}" "${J[@]}" -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
n0=$(curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c 'Gruppe 1 steht'); bef "stop 1"
for i in $(seq 25); do sleep 2; curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" -o g.log; [ $(grep -c 'Gruppe 1 steht' g.log) -gt $n0 ] && break; done; tail -1 g.log
[ $(grep -c 'Gruppe 1 steht' g.log) -gt $n0 ] || exit 1
hol ka_ende.log
bash stat.sh > stat_ende.txt
R=$(curl "${A[@]}" "${J[@]}" -d '{"root":"/","files":["daten"]}' $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])") || exit 1
curl "${A[@]}" "${J[@]}" -X PUT -w "sicherung %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$R\",\"to\":\"sicherung-daten-$N.tar.gz\"}]}" $P/files/rename
schreibe g1.zip g1.zip; curl "${A[@]}" "$P/files/contents?file=/g1.zip" | cmp - g1.zip || exit 1
curl "${A[@]}" "${J[@]}" -d '{"root":"/","file":"g1.zip"}' -w 'entpackt %{http_code}\n' $P/files/decompress; curl "${A[@]}" "${J[@]}" -d '{"root":"/","files":["g1.zip"]}' $P/files/delete
f=0; for x in $(cd g1; find . -type f | sed 's#^\./##'); do curl "${A[@]}" "$P/files/contents?file=/$x" | cmp -s - g1/$x || { echo "anders: $x"; f=1; }; done; echo "Abweichungen $f"; [ $f = 0 ] || exit 1
bef "start 1"; date -u +%T
