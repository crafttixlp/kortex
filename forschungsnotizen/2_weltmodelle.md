# Learned world models for 3D / Minecraft-like worlds (status: 26 Dec 2026)

Method note: pages were read through a fetch tool that returns summaries (partly stored copies; several long papers only up to 100k characters). Check decisive numbers against the PDF before quoting. Tags: [PR] peer-reviewed, [PP] preprint, [V] vendor/project claim, [T] only title/search hit seen. The web-call budget (24 + 3) is used up.

User constraint: base pre-training may run on a rented cloud GPU; normal operation and small-scale continued learning must fit on the home PC (RTX 4070 Super, 12 GB).

## DreamerV3 and successors

### Takeaway
DreamerV3 is the proven online-learning recipe and runs on one data-centre GPU, but Minecraft diamonds took 100M steps and about 9 A100-days at 200M parameters. Dreamer 4 (about 2B parameters, TPU pod) is far out of reach.

### Cited Findings
- DreamerV3, Minecraft: 100M env steps; return 9.1 vs IMPALA 7.1, Rainbow 6.3, PPO 5.1; diamonds in 0.4% of episodes at budget; all Dreamer agents found diamonds, no baseline did. [PP version of a paper the brief cites as Nature 2025; high] — [arXiv 2301.04104](https://arxiv.org/pdf/2301.04104) (first posted 2023)
- Hardware: one A100 per agent, 8.9 GPU-days for Minecraft (about 214 GPU-hours), 200M model. Sizes: 12M, 25M, 50M, 100M, 200M, 400M. On Crafter, performance rose monotonically with size and larger models needed less interaction. [PP; high] — [same](https://arxiv.org/pdf/2301.04104)
- Inputs were not pixels only: 64×64×3 image plus inventory count vector (400+ items), max-inventory vector, equipped item, health, hunger, breath. Episodes up to 36,000 steps (30 min). [PP; high] — [same](https://arxiv.org/pdf/2301.04104)
- Dreamer 4 (29 Sep 2025): diamonds in 0.7% of 60-minute episodes, learned purely offline; about 2B parameters (400M tokenizer, 1.6B dynamics); about 2,541 h of VPT contractor video; 256–1024 TPU-v5p chips; about 21 FPS inference at 640×360 on one H100. [PP, Google DeepMind; high] — [arXiv 2509.24527](https://arxiv.org/pdf/2509.24527), [project page](https://danijar.com/project/dreamer4/)
- R2-Dreamer (18 Mar 2026): decoder-free Dreamer variant, 1.59× faster than DreamerV3, competitive on DeepMind Control and Meta-World (not Minecraft). [PP; medium] — [arXiv 2603.18202](https://arxiv.org/abs/2603.18202); code [NM512/r2dreamer](https://github.com/NM512/r2dreamer)
- Code: official [danijar/dreamerv3](https://github.com/danijar/dreamerv3) [T]; TorchRL ships [DreamerV3 components](https://docs.pytorch.org/rl/stable/reference/dreamer_v3.html) [T]; a third-party [dreamerv4 repo](https://github.com/heors/dreamerv4) exists [T, quality unknown].

### Inferences
- 100M steps at 20 steps/s is about 58 days of real-time play (my arithmetic). Learning diamonds from scratch in one real Minecraft instance is not realistic.

### Gaps
- Nature page could not be fetched (robots.txt), so publication date and final numbers are unverified.
- No training VRAM figure for any DreamerV3 size. No Dreamer 4 training time; official code release not verified. No newer 2026 Dreamer successor with Minecraft results was found (search was limited, not proof of absence).

## Alternatives (transformer, diffusion, JEPA, MPC families)

### Takeaway
On Crafter-like worlds, well-engineered transformer world models now beat DreamerV3 clearly. The smallest JEPA (LeWorldModel, about 15M) is very cheap but only shown on short-horizon control tasks.

### Cited Findings
- Transformer world model (Dedieu et al., ICML 2025), Craftax-classic, 1M steps: 69.66% reward (score 31.77%) vs DreamerV3 53.2%, IRIS 25.0%, Δ-IRIS 35.0%, human expert 65.0%. Pixel input 63×63. [PR; high] — [arXiv 2502.01591v3](https://arxiv.org/html/2502.01591v3), [PMLR](https://proceedings.mlr.press/v267/dedieu25a.html)
- Its ablations: Dyna (learn from real and imagined data) with warm-up 67.42%, without warm-up 33.54%, imagination only 55.02%; nearest-neighbour tokenizer instead of VQ-VAE 58.92→64.96%. Its improved model-free baseline gets 55.49% in about 15 min on one A100. [PR; high] — [same](https://arxiv.org/html/2502.01591v3)
- Simulus (2025 preprint): token-based world model that natively accepts images, vectors, categoricals and multi-channel grids; Craftax input = 9×11 symbolic map plus 48 features; beat TWM and model-free baselines there. Craftax run: about 94 h on one RTX 4090. Atari: about 12 h on a 4090. [PP; medium] — [arXiv 2502.11537](https://arxiv.org/pdf/2502.11537)
- LeWorldModel (Maes, Le Lidec, Scieur, LeCun, Balestriero; v3 3 Jun 2026; NeurIPS 2026): about 15M parameters (ViT encoder about 5M, predictor about 10M); two loss terms (next-embedding prediction + SIGReg against collapse); "a single GPU in a few hours"; planning under 1 s, up to 48× faster than DINO-WM. [PR; high] — [arXiv 2603.19312](https://arxiv.org/html/2603.19312), [NeurIPS](https://neurips.cc/virtual/2026/poster/150076); code [lucas-maes/le-wm](https://github.com/lucas-maes/le-wm)
- LeWM limits: short planning horizons, needs offline data with good coverage and action labels, SIGReg struggles in low-diversity, low-dimensional environments (and it loses to PLDM and DINO-WM on the simple Two-Room task). [PR; high] — [same](https://arxiv.org/html/2603.19312)
- JEPA-WMs study (v3 May 2026): base setup ViT-S encoder, depth-6 predictor; recommends DINOv2-S, context 3, 2-step rollout, CEM planner for simulated navigation; reports beating DINO-WM and V-JEPA-2-AC. [PP status unverified; medium] — [arXiv 2512.24497](https://arxiv.org/html/2512.24497v3), [code](https://github.com/facebookresearch/jepa-wms)
- TD-MPC2: sizes 1M, 5M (default), 19M, 48M, 317M; single-task online RL recommends at least 8 GB VRAM; training the 317M model needs at least 24 GB; evaluating up to 317M recommended on at least 8 GB; MIT licence. [V/repo; high] — [GitHub](https://github.com/nicklashansen/tdmpc2)
- DIAMOND (diffusion world model, NeurIPS 2024 spotlight). [PR] — [GitHub](https://github.com/eloialonso/diamond)

### Inferences
- For symbolic input, a token/categorical next-state predictor is the natural fit: targets are exact (which cell changes), errors are inspectable, no collapse problem. JEPA pays off mainly when observations are noisy high-dimensional pixels.
- TD-MPC2 is designed around continuous control; Minecraft's discrete, long-horizon actions are a poor match (my assessment).

### Gaps
- Not verified (no page opened or number not shown): STORM, IRIS/Δ-IRIS compute, MuZero/EfficientZero V2, V-JEPA 2 model sizes, DIAMOND training time/VRAM, total parameters of Dedieu et al. and Simulus. No comparative "stability" study across these families was found.

## Generative interactive worlds

### Takeaway
These are mostly video simulators that render what a player would see. They are large, short-memory, and do not give an agent compact state, goals or uncertainty, so they are the wrong inner model here.

### Cited Findings
- Genie 3 (5 Aug 2025): 720p, 24 FPS; consistent "for several minutes", visual memory about 1 minute; limited action space; interaction of minutes, not hours; limited research preview. [V; medium] — [DeepMind](https://deepmind.google/blog/genie-3-a-new-frontier-for-world-models/)
- Matrix-Game 3.0 (Mar 2026): 5B parameters (a 28B variant mentioned), about 40 FPS at 720p with INT8 and distillation, Apache-2.0; example launch is multi-GPU, per-GPU VRAM not stated. [V; medium] — [Hugging Face](https://huggingface.co/Skywork/Matrix-Game-3.0)
- MineWorld (Apr 2025): open-source real-time interactive world model of Minecraft. [PP, T] — [arXiv 2504.08388](https://arxiv.org/html/2504.08388v1)
- PERSIST's comparison: pixel-history baselines degrade over long rollouts (FVD at 600 frames: Oasis 875 vs PERSIST 148). [PR; medium] — [arXiv 2603.03482](https://arxiv.org/html/2603.03482)
- Dream-Cubed (Apr 2026, NeurIPS 2026): about 280M-parameter 3D diffusion on Minecraft blocks, about 192 GPU-hours on H100s; 32³ chunk takes 25 s to 2.5 min. It generates terrain and is not action-conditioned. [PR; high] — [arXiv 2604.22847](https://arxiv.org/html/2604.22847v1), [NeurIPS](https://neurips.cc/virtual/2026/poster/139806)

### Gaps
- Oasis and GameFactory were not opened.

## Structured / voxel models, spatial memory, object permanence

### Takeaway
Explicit 3D state clearly improves long-term consistency. I found no controlled measurement of how much cheaper world-model learning gets with block-grid input instead of pixels.

### Cited Findings
- PERSIST (ICML 2026): keeps a latent 3D world-frame around the agent, a camera model that indexes it and a renderer. Environment: Luanti (Minecraft-like) via Craftium; about 100K trajectories, about 460 h, about 40M interactions. [PR; high] — [arXiv 2603.03482](https://arxiv.org/html/2603.03482), [PMLR](https://proceedings.mlr.press/v306/garcin26a.html)
- Its cost: world denoiser 686M, pixel denoiser 460M, camera 234M, two VAEs 227M and 138M; VAEs 4 and 12 days on 8 A100, denoiser 3 days on 8 H100 (about 576 GPU-h) and more for other parts; 886–2,672 ms per frame on an A100; needs ground-truth 3D supervision; only tracks a finite region. [PR; high] — [same](https://arxiv.org/html/2603.03482)
- Craftax symbolic observation: local map (7×9 classic, 9×11 full) with one-hot block (37 types), item (5), creature (36) and light; flat size 1,345 / 8,268. Pixel environments run about 10× slower than symbolic ones (simulator speed, not learning cost). [PR (ICML 2024, from memory); high for numbers] — [arXiv 2402.16801](https://arxiv.org/html/2402.16801v1)
- Related, title only: WorldMem (long-term memory world model) [arXiv 2504.12369](https://arxiv.org/html/2504.12369v3); action-conditioned JEPA on point clouds [arXiv 2608.29434](https://arxiv.org/pdf/2608.29434).

### Inferences
- With ground-truth blocks available, a persistent voxel map does not need to be learned: write observed blocks into a sparse 3D array with "last seen" age. The network then only has to predict how unseen or changed things evolve (moving mobs, water, crops). This gives object permanence for static things almost free (estimate/design judgement).

### Gaps
- Tolman-Eichenbaum Machine, grid-cell and cognitive-map work were not researched within budget. No Minecraft-specific structured-state world model with agent results was found.

## Training environments

### Takeaway
Craftax is the fastest well-documented Crafter-like world; it is 2D, so it tests the learning recipe, not 3D understanding. Craftium/Luanti is the closest open 3D voxel stand-in.

### Cited Findings
- Steps/s (best case): Craftax-Classic 405,618; Craftax 266,961; Crafter 1,580 (about 250× speed-up). Speed tests used an RTX 4090. PPO reaches about 90% on Craftax-Classic with 1B steps in about 51 min on one GPU. [PR; high] — [arXiv 2402.16801](https://arxiv.org/html/2402.16801v1)
- On full Craftax the harder achievement categories were unsolved in the original paper; exploration bonuses ICM and E3B did not improve reward. [PR; high] — [same](https://arxiv.org/html/2402.16801v1)
- Craftax is written entirely in JAX. [repo; high] — [GitHub](https://github.com/MichaelTMatthews/Craftax)
- [Craftium](https://proceedings.mlr.press/v267/malagon25a.html): rich 3D single/multi-agent environments, ICML 2025 [PR, T]. [PufferLib 2.0](https://rlj.cs.umass.edu/2025/papers/Paper151.html): title claims RL at 1M steps/s, RLJ 2025 [PR, T].

### Gaps
- Current maintenance status and speeds of MineRL, MineDojo, MineStudio, Craftium, PufferLib, NetHack-like environments not verified. No commit dates shown for Craftax.

## Exploration and transfer

### Takeaway
Ensemble disagreement in the world model is a simple, evidenced curiosity signal. Evidence for transfer to genuinely new worlds is thin in what I read.

### Cited Findings
- Simulus: 4 next-observation heads, Jensen-Shannon disagreement as intrinsic reward; removing intrinsic reward hurt more than removing other components (subsets of Atari/DMC). [PP; medium] — [arXiv 2502.11537](https://arxiv.org/pdf/2502.11537)
- Counter-evidence: ICM/E3B did not help on Craftax (model-free setting). [PR] — [arXiv 2402.16801](https://arxiv.org/html/2402.16801v1)
- Plan2Explore (2020): planning to explore with self-supervised world models [T] — [arXiv 2005.05960](https://arxiv.org/pdf/2005.05960). InDRiVE (Dec 2025): reward-free world-model pretraining via latent disagreement, driving domain [PP, T] — [arXiv 2512.18850](https://arxiv.org/html/2512.18850v1).

### Gaps
- No verified numbers on learning-progress curiosity or zero-shot transfer to held-out voxel worlds.

## Honest evaluation

### Takeaway
Rollout realism is not enough; measure changed-cell accuracy, multi-step error and planning success on held-out worlds.

### Cited Findings
- Dream-Cubed reports that FID agrees only weakly with human preference. [PR] — [arXiv 2604.22847](https://arxiv.org/html/2604.22847v1)
- LeWM and JEPA-WMs evaluate by planning success, not only prediction loss. — [LeWM](https://arxiv.org/html/2603.19312), [JEPA-WMs](https://arxiv.org/html/2512.24497v3)

### Inferences (my recommendations, no source)
- Baselines: "nothing changes" (copy last state, shifted by ego-motion), frequency/most-common block, and a tiny MLP. In block grids almost every cell is unchanged, so overall accuracy will look like 99% even for a useless model: report precision/recall on changed cells only.
- Report error at 1, 5, 20, 50 steps; fixed held-out seeds, biomes and rule combinations never used in training; a counterfactual test (same state, different action, correct different outcome); an occlusion test (object leaves view and returns).

### Gaps
- No source on a standard "nothing changes" benchmark protocol was opened.

## What this means for a one-PC build

Everything here is my estimate unless linked.

### Model type
- Small action-conditioned transformer (or Dreamer-style recurrent state model) over structured input, predicting next-state changes, reward/"done", trained Dyna-style with a warm-up ([Dedieu ablation](https://arxiv.org/html/2502.01591v3)); 4–5 cheap ensemble heads for curiosity ([Simulus](https://arxiv.org/pdf/2502.11537)); explicit voxel map outside the network; policy learned in imagination plus short-horizon search. Use LeWM-style JEPA later, if pixels are added.

### Input format (estimate)
- Egocentric 3D block grid about 17×9×17 (2,601 cells) as categorical IDs with a small embedding, encoded into 32–128 patch tokens; up to 16 entity tokens (type, relative position, velocity); inventory and health vector; previous action. Same schema for the home-made world and Minecraft (map unknown block types to property features to help transfer).

### Two size recommendations (estimates)
| | (a) from scratch on 12 GB | (b) rented 24–80 GB base, then home |
|---|---|---|
| Parameters | 10–30M | 50–150M |
| Training | mixed precision, small batches, short sequences (32–64) | larger batch/context, varied pretraining worlds |
| Base compute | about 1–5 days on the 4070 Super | about 50–300 GPU-hours |
| At home | same model | inference plus fine-tuning with small batches, partly frozen trunk or adapters |

- Anchors for these ranges: LeWM 15M, hours on one GPU ([source](https://arxiv.org/html/2603.19312)); TD-MPC2 online single-task at 8 GB+, 317M needs 24 GB+ ([source](https://github.com/nicklashansen/tdmpc2)); DreamerV3 200M about 214 A100-hours ([source](https://arxiv.org/pdf/2301.04104)); Simulus Craftax 94 h on a 4090 ([source](https://arxiv.org/pdf/2502.11537)); Dream-Cubed 280M about 192 H100-hours for all its models ([source](https://arxiv.org/html/2604.22847v1)).
- Inference vs training VRAM: sources give almost no inference VRAM. Weights of 150M parameters are about 0.6 GB in fp32 (arithmetic); training needs several times more for gradients, optimizer state and activations. Inference of a small symbolic model should be a few ms to tens of ms per step, unmeasured. Published latencies for big video models (Dreamer 4 21 FPS on H100; PERSIST 0.9–2.7 s/frame on A100) do not apply to it.
- Rental prices were not researched.

### Environment order
1. Craftax-Classic as a check that the code learns (published reference points exist).
2. Own fast 3D block world with the final input schema, including occlusion, moving entities, crafting, held-out rule sets.
3. Optionally Craftium/Luanti for richer 3D.
4. Minecraft Java 1.21.1 through a mod or bot bridge: fine-tune on logged play; real time is the bottleneck (1M steps at 5 decisions/s = about 55 h).

### Pitfalls
- High accuracy from predicting "nothing changes"; train and score with weight on changed cells.
- Model exploitation: the policy finds the model's errors; keep imagined rollouts short and mix in real data.
- Continual learning forgets and drifts: keep a replay buffer on disk/RAM with old worlds, versioned checkpoints, and a fixed regression test before accepting updates.
- Curiosity gets stuck on randomness (mobs, water); disagreement or learning progress is safer than raw prediction error.
- Sim-to-Minecraft gap: tick timing, physics, block states differ; do not expect zero-shot transfer.
- Craftax is JAX; JAX and PyTorch GPU setups in one project add friction (check current Linux/CUDA support).
- Starting at 100M+ parameters or with pixels, before the small symbolic model beats the baselines.
