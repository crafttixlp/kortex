"""python trainieren.py [schichten breite schritte]: kleines Wortnetz (GPT-Art) auf daten/. Läuft auf jeder CUDA-GPU, sonst langsam auf dem Prozessor.
Ergebnis: netz.npz (Gewichte für numpy, damit Kortex ohne torch läuft) und netz.pt."""
import json, math, os, sys, time
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
L, D, SCHRITTE = (int(x) for x in (sys.argv[1:4] if len(sys.argv) > 3 else (6, 256, 20000)))
K, B, LR = 32, 256, 3e-3                                     # 32 Wörter Blick zurück, 256 Stücke je Schritt
D_ = os.environ.get("AUS", "."); DAT = os.path.join(D_, "daten") if D_ != "." else "daten"
dev = "cuda" if torch.cuda.is_available() else "cpu"; torch.manual_seed(0)
worte = json.load(open(f"{DAT}/worte.json")); V = len(worte)
tr, va = (np.fromfile(f"{DAT}/{n}.bin", dtype=np.uint16).astype(np.int64) for n in ("train", "val"))
def stueck(a):
    i = np.random.randint(0, len(a) - K - 1, B); x = np.stack([a[j:j + K + 1] for j in i]); x = torch.from_numpy(x).to(dev)
    return x[:, :-1], x[:, 1:]
class Block(nn.Module):
    def __init__(s):
        super().__init__(); s.n1, s.n2 = nn.LayerNorm(D), nn.LayerNorm(D); s.qkv, s.o = nn.Linear(D, 3 * D), nn.Linear(D, D); s.f1, s.f2 = nn.Linear(D, 4 * D), nn.Linear(4 * D, D)
    def forward(s, x):
        q, k, v = s.qkv(s.n1(x)).view(*x.shape[:2], 3, D // 64, 64).permute(2, 0, 3, 1, 4)
        x = x + s.o(F.scaled_dot_product_attention(q, k, v, is_causal=True).transpose(1, 2).reshape(x.shape))
        return x + s.f2(F.gelu(s.f1(s.n2(x))))
class Netz(nn.Module):
    def __init__(s):
        super().__init__(); s.w, s.p = nn.Embedding(V, D), nn.Embedding(K, D); s.b = nn.ModuleList(Block() for _ in range(L)); s.n = nn.LayerNorm(D)
    def forward(s, x):
        h = s.w(x) + s.p.weight[: x.shape[1]]
        for b in s.b: h = b(h)
        return s.n(h) @ s.w.weight.T                         # Ein- und Ausgabe teilen sich die Wortbilder
m = Netz()
for n_, p_ in m.named_parameters():
    if p_.dim() == 2: nn.init.normal_(p_, std=0.02)
m = m.to(dev); print(f"{sum(p.numel() for p in m.parameters()) / 1e6:.1f} Mio. Gewichte, {len(tr) / 1e6:.1f} Mio. Wörter, Gerät {dev}", flush=True)
opt = torch.optim.AdamW(m.parameters(), lr=LR, weight_decay=0.1, betas=(0.9, 0.95)); t0 = time.time()
def val():
    m.eval(); r = []
    with torch.no_grad(), torch.autocast(dev, torch.bfloat16, enabled=dev == "cuda"):
        for _ in range(20): x, y = stueck(va); r.append(F.cross_entropy(m(x).float().view(-1, V), y.reshape(-1)).item())
    m.train(); return sum(r) / len(r)
for i in range(SCHRITTE + 1):
    for g in opt.param_groups: g["lr"] = LR * min(1, i / 500) * 0.5 * (1 + math.cos(math.pi * i / SCHRITTE))
    x, y = stueck(tr)
    with torch.autocast(dev, torch.bfloat16, enabled=dev == "cuda"): f = F.cross_entropy(m(x).float().view(-1, V), y.reshape(-1))
    opt.zero_grad(set_to_none=True); f.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step()
    if i % 1000 == 0: v = val(); print(f"Schritt {i}  lernen {f.item():.3f}  prüfen {v:.3f} (Rätselgrad {math.exp(v):.0f})  {time.time() - t0:.0f} s", flush=True)
torch.save(m.state_dict(), os.path.join(D_, "netz.pt")); np.savez(os.path.join(D_, "netz.npz"), **{k: v.float().cpu().numpy() for k, v in m.state_dict().items()}, L=L, D=D, K=K)
print("fertig", time.time() - t0, "s")
