"""Gleiche Entscheidungen in Python und Node, 5000 Lagen. python gleich.py <vec3-node_modules>"""
from gemein import *
import json, subprocess, tempfile
datei = str(pathlib.Path(__file__).parents[1] / "wissen/reflexe.json"); r = lade(datei); rng = np.random.default_rng(173000); X = []
w = Fallwelt(ueben(rng, 400), "eimer", rng)
while not w.fertig.all(): X.append(w.sehe()[~w.fertig]); w.schritt(np.where(rng.random(w.n) < .1, rng.integers(1, 4, w.n), 0))
X = np.concatenate(X); X = X[rng.permutation(len(X))[:5000]]
t = tempfile.NamedTemporaryFile("w", suffix=".json"); json.dump(X.tolist(), t); t.flush()
js = "const {rechne,lade}=require(process.argv[1]);const X=require(process.argv[3]);const w=lade(process.argv[2]);const o={};for(const k in w.fertigkeiten)o[k]=X.map(x=>{const y=rechne(w.fertigkeiten[k].hand,x);return y.indexOf(Math.max(...y))});console.log(JSON.stringify(o))"
import os
o = json.loads(subprocess.run(["node", "-e", js, str(pathlib.Path(__file__).parents[1] / "src/reflexe.js"), datei, t.name], capture_output=True, text=True, check=True, env={**os.environ, "NODE_PATH": sys.argv[1]}).stdout)
for k in o: print(k, len(X), "gleich", (np.array(o[k]) == r[k].hand(X.astype(np.float32)).argmax(1)).mean())
