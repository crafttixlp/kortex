# g2ein.sh <zip> <sha12> <sicherungsname> [NAME=WERT ...]: neue Fassung nur fuer Gruppe 2
cd /tmp/arbeit; . ./panel.sh; Z=$1; [ "$(sha256sum $Z | cut -c1-12)" = $2 ] || { echo "Pruefsumme falsch"; exit 1; }
rm -rf g2 && mkdir g2 && unzip -qo $Z -d g2 && rm -rf g2/panel g2/start.py.orig; find g2 -name __pycache__ -prune -exec rm -rf {} +
for f in $(find g2 -name '*.js' -not -path '*node_modules*'); do node --check $f || exit 1; done; python3 -I -c "
import sys,pathlib
for p in pathlib.Path('g2').rglob('*.py'): compile(p.read_text(),str(p),'exec')" || exit 1
grep -q "def last_melden" g2/start.py || python3 g/last.py g2/start.py || exit 1; python3 -I -m py_compile g2/start.py || exit 1; rm -rf g2/__pycache__
N="$3"; shift 3
python3 - MC_HOST=167.235.33.224 MC_PORT=45322 EIGENER_SERVER=ja ANZAHL=5 "$@" <<'E'
import sys,re
p='g2/einstellungen.txt'; s=open(p).read()
for a in sys.argv[1:]:
    n,w=a.split('=',1); s,k=re.subn(rf'(?m)^{n}=.*$',f'{n}={w}',s); assert k==1,n
open(p,'w').write(s)
E
(rm -f g2.zip; mkdir -p gz && rm -rf gz/gruppe2 && cp -r g2 gz/gruppe2 && cd gz && zip -qr ../g2.zip gruppe2)
