# 9. Minecraft, agents, curiosity: practical gaps

Accessed 26 Dec 2026. 28 of 28 web calls used.
Status: [P] primary page read (via a fetch summarizer, often a stored copy, sometimes only part of the page); [L] only the link/title seen in search, content not verified; [K] prior knowledge or my inference, not verified this session.

## 1. Small token world models on Craftax
- Simulus, https://arxiv.org/abs/2502.11537 (v1 17 Feb 2025, v4 10 May 2026) [P]. Modular token world model with intrinsic reward for epistemic uncertainty, prioritized replay, regression-as-classification. Code: https://github.com/leor-c/Simulus (repo not opened).
- https://arxiv.org/html/2502.11537 [P]: Craftax run on one RTX 4090, about 94 h. Reported to beat TWM (Dedieu) and model-free baselines (RND, PPO-RNN, E3B) on Craftax-1M. Scores appear only as curves: no number extracted. Total parameter count not found.
- Inference [K]: an RTX 4070 Super is slower and has 12 GB against 24 GB, so expect well over 4 days per run; memory fit untested.
- Dedieu et al., https://arxiv.org/html/2502.01591v3 (2025) [P, first 100k of 540k characters]: Craftax-classic reward 69.66%, score 31.77% after 1M steps, on A100. The "15 minutes per 1M steps" figure on that page is for the model-free agent, not the world model. Parameter count and public code: NOT verified (not in the part read).

## 2. Craftium and PufferLib
- Paper https://arxiv.org/pdf/2407.03969v2 [P]: single environment 2747 +/- 230 steps/s (VizDoom 2092, MineDojo 72); over 12K with 16 envs on 16 cores. Their hardware and task, not ours.
- Observations: RGB images, configurable size (default 640x360), https://craftium.readthedocs.io/en/latest/obs-and-acts/ [P]. No voxel/block observation documented. A Lua extension API exists (https://craftium.readthedocs.io/en/latest/lua_functions/, [L]); exporting blocks that way is my assumption [K].
- https://github.com/mikelma/craftium (copy of 10 Dec 2026) [P]: Gymnasium and PettingZoo APIs, pip install, "early development", 10 open issues. Licence unclear on the page: LGPL-2.1 in sidebar versus "same as Luanti: MIT code, CC-BY-SA 3.0 content". Check the licence files. Date of last commit not seen. ICML 2025 poster: https://icml.cc/virtual/2025/poster/44390 [L].
- https://github.com/PufferAI/PufferLib (copy of 10 Dec 2026) [P]: branch 5.0, active repository by counts (31 issues, 163 PRs). Environment list not shown, so Craftax/voxel inclusion NOT verified.
- Craftax is available in EnvPool: https://envpool.readthedocs.io/en/latest/env/craftax.html [L].

## 3. Object-centric / structured versus pixel world models
No clean, general measured advantage found; results are mixed.
- AXIOM, https://arxiv.org/pdf/2505.24784 (2025) [P, partial]: 0.3-1.6M parameters versus 420M for DreamerV3; often near final reward within 5k steps. Clear wins on some games (Gold 190 vs -21, Hunt 206 vs 6), loses to DreamerV3 on Cross and Drive. Hand-built priors, 10 simple custom games, planning costs 250-530 ms per step.
- DLPWM, https://arxiv.org/abs/2511.06136v2 [P, abstract]: object latents predict well, also under visual shifts, but control is worse than DreamerV3 (latent drift).
- Not opened [L]: https://arxiv.org/html/2501.16443v1 , https://arxiv.org/pdf/2602.11389 (Causal-JEPA), https://iclr.cc/virtual/2026/poster/10007210
- Not found: a controlled test of ground-truth symbolic state versus pixels in a voxel world.

## 4. Continual world-model learning
- ARROW, https://arxiv.org/html/2603.11395v1 (Mar 2026) [P]: DreamerV3 plus a short FIFO buffer and a long-term distribution-matching buffer. Forgetting (lower better), Atari default order 0.197 vs DreamerV3 1.217; CoinRun 0.407 vs 0.560. Large gain for unrelated tasks, modest for related ones. 5 seeds.
- Dream rehearsal, https://huggingface.co/papers/2607.19749.md (Jul 2026) [P, abstract page]: the world model keeps old knowledge (retention about 1.0) while the ACTOR forgets; imitation on imagined rollouts keeps 3/3 eight-task chains. Only MiniGrid, 17M parameters, 3 seeds. Design consequence: rehearse the policy too, not only the model.
- Earlier replay work: https://arxiv.org/abs/2401.16650 [L].

## 5. Curiosity by learning progress
- MAGELLAN, https://arxiv.org/pdf/2502.07709 (2025, ICML: https://proceedings.mlr.press/v267/gaven25a.html [L]) [P]: predicts competence and learning progress across semantically similar goals. Only method to fully master the large goal space (Little-Zoo, 8 seeds, 500k episodes); generalization error 0.11 vs 0.53 for Online-ALP (expert-grouped version 0.09). Limits: one text environment, Flan-T5 248M, about 80 H100 GPU-hours per seed.
- OMNI was not run as a baseline there; OMNI's own benefits NOT verified.
- Practical choice [K]: start with absolute learning progress per goal group, |C(t) - C(t-N)|.

## 6. LLM agents and societies
- Generative Agents, https://arxiv.org/pdf/2304.03442 (2023) [P, partial]: score = a_rec*recency + a_imp*importance + a_rel*relevance, all a = 1, each min-max normalized. Recency: exponential decay 0.995 per game hour since last retrieval. Importance: LLM rating 1-10 at creation. Relevance: cosine similarity of embeddings.
  Believability (TrueSkill mean): full 29.89; no reflection 26.88; no reflection/planning 25.64; human crowdworker 22.95; no memory/planning/reflection 21.21.
  Stated weaknesses: retrieval failures, embellishment, overly formal and agreeable behaviour, high cost (thousands of dollars for 2 game days). Believability is a human rating, not task competence.
- Project Sid, https://arxiv.org/pdf/2411.00114 (Nov 2024) [P]: 25 agents averaged 17 unique items in 30 min; 49 agents plateaued near 320 items in 4 h; likeability judgments r = 0.81 with social modules vs 0.62 without; 500-agent culture result is a single run. Stated limits: weak vision/spatial reasoning, no survival or curiosity drives, no truly new institutions, results depend on spawn and on GPT-4o. Authors say comparison with Voyager is hard.
- Voyager: paper not opened; only docs link https://docsearch.algolia.com/mcp/docs/repo/minedojo/voyager [L]. From memory [K]: LLM writes Mineflayer code, automatic curriculum, skill library; measured unique items and tech-tree speed.
- 2026, not opened [L]: Emergence World https://arxiv.org/pdf/2606.08367 ; adversarial stress test https://arxiv.org/pdf/2609.17320

## 7. Knowing when it does not know
- Deep ensembles (Lakshminarayanan et al. 2016/17), https://ar5iv.arxiv.org/html/1612.01474 [L].
- Conformal prediction tutorial (Angelopoulos and Bates), https://arxiv.org/abs/2107.07511v6 [L].
- Recipe [K]: train about 5 small prediction heads; disagreement = "I don't know" and also a curiosity signal. Set the threshold with split conformal on held-out data. The conformal coverage guarantee assumes exchangeable data, which fails when the world changes, so recalibrate on recent data.

## 8. Mineflayer and Fabric
- https://cdn.jsdelivr.net/npm/mineflayer@4.37.1/docs/README.md (copy of 25 Dec 2026) [P]: supports 1.8 to 1.21.11, so 1.21.1 falls in the listed range. Pathfinder is listed as a third-party plugin.
- Specific 1.21.1 bugs: NOT verified. mineflayer-pathfinder maintenance: NOT verified; check https://npmjs.org/package/mineflayer-pathfinder and https://issues.ecosyste.ms/hosts/GitHub/repositories/PrismarineJS%2Fmineflayer-pathfinder/issues [L].
- Fabric server for 1.21.1: no official page seen. That it exists is [K].
- Note [K]: a vanilla-protocol bot may be rejected by a Fabric server whose mods require a client-side counterpart.

## 9. Small pretrained voxel/symbolic Minecraft world model with public weights
Not confirmed either way. Search surfaced only unopened candidates [L]:
- Dream-Cubed (block-level generative model): https://neurips.cc/virtual/2026/poster/139806
- MineWorld (pixel, action-conditioned): https://arxiv.org/html/2504.08388v1
- https://github.com/Infatoshi/wms , https://github.com/asdfo123/ForgeWM , https://huggingface.co/PLAN-Lab/WDDQ
None is verified to be small, symbolic, action-conditioned and with weights. Plan for training one yourself [K].

## Open gaps
Simulus and Dedieu parameter counts; Simulus numeric score; Dedieu code; PufferLib environments; pathfinder status and 1.21.1 bugs; Fabric page; Voyager and OMNI numbers; ensemble/conformal sources unread; pretrained voxel model.
