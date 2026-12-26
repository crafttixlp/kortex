# 6 Practice and measurement: a continuously running artificial brain on one PC (as of 26 Dec 2026)

Conventions: "est." = estimate, "own" = researcher's suggestion, "BK" = background knowledge NOT verified in this research (check before relying on it). Access date for all URLs: 26 Dec 2026 (some were served as stored copies from Nov/Dec 2026).

## Q1 Local LLMs (12 GB) and embeddings

### Takeaway
Two realistic candidates: Qwen3.5-9B and Gemma 4 12B (both Apache 2.0). German quality was not verified for either, so keep the LLM swappable and run an own German test.

### Cited Findings
- Qwen3.5-9B: Apache 2.0, card cites Feb 2026, 201 languages/dialects, tool calling, thinking ON by default (disable with `enable_thinking: False`; `/nothink` not supported) — [HF card](https://huggingface.co/Qwen/Qwen3.5-9B)
- Ollama sizes for Qwen3.5: 0.8b 1.2–1.3 GB, 2b 2.7–3.1, 4b 3.3–4.0, 9b 6.6–7.6, 27b 17–20 GB; tags updated about 2 months ago — [Ollama](https://ollama.com/library/qwen3.5)
- Gemma 4 12B: Apache 2.0, about 11.95B parameters, 35+ languages out of the box (140+ in pretraining), native function calling; tech report dated 2 July — [HF card](https://huggingface.co/google/gemma-4-12B-it)
- Gemma 4 12b download 7.7–8.0 GB, 256K context — [Ollama](https://ollama.com/library/gemma4)
- Mistral 5 Flash listed as open weights, 18 Dec 2026; size and licence not stated — [release list](https://blog.jiufeng.ai/releases/2026-12) (aggregator)
- gpt-oss-20b needs about 12 GB, so it does not fit this tier; this 9 Dec article still lists Qwen3 and Gemma 3 (outdated picks) — [dreaming.press](https://dreaming.press/posts/best-llm-for-12gb-vram-december-2026.html)
- German retrieval (MIRACL-de nDCG@10), article 16 Sep, updated 12 Oct 2026: BGE-M3 57.59 (568M, MIT, 1024 dim); EmbeddingGemma-300m 56.60 (Gemma terms); Qwen3-Embedding-0.6B 54.21 (Apache 2.0); Qwen3-Embedding-4B 62.98 (about 8 GB FP16); EmbeddingGemma 2 (740M, text part 270M, Apache 2.0), German score not listed. Models up to about 600M are described as CPU-capable; bulk indexing is much slower than on GPU — [WZ-IT](https://wz-it.com/en/blog/best-embedding-models-german/) (company blog)

### Inferences
- Default: Qwen3.5-9B Q4, thinking off for chat latency. Alternative: Gemma 4 12B (tighter fit). Embeddings: BGE-M3 on CPU.
- Store the embedding model name and version with every vector; changing model requires re-embedding.

### Gaps
- No measured German chat quality for Qwen3.5-9B or Gemma 4 12B. Newer small Qwen/Gemma/Mistral/Llama releases could not be ruled out.
- Runners: Qwen card names Transformers, vLLM, SGLang and quantised builds for llama.cpp/Ollama/LM Studio ([card](https://huggingface.co/Qwen/Qwen3.5-9B)). Current Ollama/llama.cpp/vLLM versions NOT verified. BK: llama.cpp (GBNF / JSON schema) and Ollama (`format` = JSON schema) constrain output; vLLM preallocates VRAM and suits serving many users, so it is less suited here.

## Q2 PyTorch and JAX

### Takeaway
Use PyTorch 2.16.0 (17 Dec 2026) with the default CUDA 13.2 wheel.

### Cited Findings
- torch 2.16.0 released 17 Dec 2026, Python 3.11–3.15 — [PyPI](https://pypi.org/project/torch/)
- 2.16: CUDA 13.2 default, 13.4 and 13.5 also offered; CUDA 12.6 and 13.0 nightlies removed; opt-in C++ FakeTensor cuts torch.compile time by up to 30% — [release blog](https://pytorch.org/blog/pytorch-2-16-release-blog/)
- 2.15.0 (28 Oct) added torch.compile on Python 3.15 — [releases](https://github.com/pytorch/pytorch/releases)

### Inferences
- Pin Python 3.12 or 3.13 in a venv (e.g. with uv) rather than the rolling system Python of CachyOS (own).
- Older tutorials using cu126 wheels are outdated.

### Gaps
- Neither page states Ada (RTX 40) support explicitly. BK: RTX 4070 Super is supported by CUDA 13.x with a current driver; verify with `torch.cuda.is_available()` and a test op.
- JAX not researched. BK: JAX runs on one NVIDIA GPU on Linux and matters mainly if Craftax (JAX-based) is used; it preallocates most VRAM by default, so do not run it beside the LLM.

## Q3 Minecraft Java 1.21.1

### Takeaway
Mineflayer is the fastest route. `/tick` cannot make a bot "live" faster, so train world models mostly in a separate simulator.

### Cited Findings
- Mineflayer supports 1.8 through 26.1 (1.21 line included), needs Node.js 18+, advertises block knowledge queries — [GitHub](https://github.com/PrismarineJS/mineflayer)
- Latest release shown: 4.39.0, 6 Sep (year not printed) — [releases](https://github.com/PrismarineJS/mineflayer/releases)
- `/tick` (since 1.20.3, permission level 3): rate 1–10000 TPS, default 20; rates above 20 do not affect players; `freeze`, `step`, `sprint` (run as fast as possible) — [Minecraft Wiki](https://minecraft.wiki/w/Commands/tick)

### Inferences
- Under sprint the world (mobs, crops) speeds up, but player/bot movement and timing should not be assumed to; expect desynchronised experience. `freeze`/`step` is useful for lockstep "think, then act".
- Python brain + small Node.js Mineflayer process, talking over a local socket (own). Block access: BK `bot.blockAt(pos)`, `bot.findBlocks({...})`; sample e.g. a 17x9x17 box around the bot, send only changes (own).
- From user memory: he has a planned/earlier Fabric 1.21.1 mod (ClaudeBot) and an NPC project (freethenpcs); code may be reusable.

### Gaps
- Not verified: 1.21.1-specific open bugs, mineflayer-pathfinder status, Baritone, HeadlessMC, Craftium, Fabric server versions. BK: Craftium is a Minetest/Luanti-based RL environment, not Minecraft; Baritone is a client-side pathfinding mod.

## Q4 Events and persistence

### Takeaway
One asyncio "brain" process with an in-memory bus, separate processes only for the LLM server, training and Minecraft bridge; SQLite (WAL) as the single event and memory store.

### Cited Findings
- sqlite-vec latest stable v0.1.9 (31 Mar 2026); ANN indexes (DiskANN etc.) exist only in 0.1.10 alphas — [releases](https://github.com/asg017/sqlite-vec/releases)

### Inferences (own, partly BK)
- Fixed tick (e.g. 5–10 Hz) for drives, emotion decay, workspace competition; event-driven wakeups for LLM, chat, game. LLM calls must be async so ticks never block.
- ZeroMQ or plain WebSockets suffice between processes. Redis Streams/NATS add a daemon mainly useful for multi-machine or replay; ROS 2/LCM is robotics overhead. Append every event to SQLite, which gives replay for free.
- Vector search: sqlite-vec brute force is enough for a hobby corpus (tens of thousands of memories); move to LanceDB or Qdrant only if measured latency demands it.
- Checkpoints: write weights as safetensors (plus optimizer state, step, RNG, DB snapshot id) to a temp directory, fsync, then atomically rename; keep last N.
- BK: WAL allows one writer with many readers; use one writer task, and SQLite's backup API or `VACUUM INTO` for snapshots, not a plain file copy.

### Gaps
- Versions of SQLite, DuckDB, LanceDB, Qdrant, ZeroMQ, Redis, NATS, safetensors not checked.

## Q5 Browser visualisation

### Takeaway
Rerun for development; a small custom three.js page if a polished "real left, imagined right" demo is wanted.

### Cited Findings
- Rerun 0.45.0 (3 Dec 2026): web viewer, experimental embedded web view; 0.43.0 made a breaking camelCase change to the JS API — [releases](https://github.com/rerun-io/rerun/releases)

### Inferences (BK/own)
- Rerun: log `real/blocks` and `imagined/blocks` as two 3D views side by side; also gives timeline scrubbing and scalar plots for emotion/drives. Pin the version.
- three.js: two viewports with one shared camera; most work, most control. Viser: Python-driven 3D scenes, good but two synchronised views need own wiring.

### Gaps
- Viser and three.js versions not checked. Rerun blueprint behaviour not tested.

## Q6 CPU server without GPU

### Takeaway
Small own networks are fine on CPU; a 9B LLM will be the bottleneck.

### Cited Findings
- Small embedding models (up to about 600M) are reported as CPU-usable — [WZ-IT](https://wz-it.com/en/blog/best-embedding-models-german/)

### Inferences (est.)
- Modules of 0.1–10M parameters at 10 Hz: milliseconds per step on a few cores; plain torch CPU is enough, ONNX Runtime/OpenVINO only if profiling says so.
- LLM on CPU: use Qwen3.5-4B or smaller, expect seconds per reply; alternatively call the home PC or an API. Choose a server CPU with AVX2 or better and 16 GB+ RAM.

### Gaps
- No benchmarks retrieved for CPU tokens/s, ONNX Runtime or OpenVINO.

## Q7 Measuring human-likeness and learning

### Takeaway
No benchmark measures "human-like" as a whole; combine ablations, learning curves over seeds, and blind tests with people.

### Cited Findings
- A 24 Jul 2026 preprint reports, citing a non-peer-reviewed Penfield Labs audit: LoCoMo has score-corrupting answer-key errors in 99/1,540 questions (6.4%), and its LLM judge accepted 62.81% of deliberately wrong answers — [arXiv 2607.21962](https://arxiv.org/pdf/2607.21962)
- The same paper says LoCoMo and LongMemEval-S are conversation-first and short-horizon — [arXiv 2607.21962](https://arxiv.org/pdf/2607.21962)
- Centaur/Psych-101 paper — [arXiv 2410.20268](https://arxiv.org/html/2410.20268v3); it is disputed: critiques argue about overfitting/pattern memorisation and interpretation — [Live Science](https://www.livescience.com/technology/artificial-intelligence/can-ai-really-simulate-human-thinking-research-casts-doubt-on-an-influential-study-suggesting-an-advanced-model-was-just-really-good-at-memorizing-patterns), [LAPITHS](https://arxiv.org/pdf/2604.27927), [AI Magazine](https://onlinelibrary.wiley.com/doi/full/10.1002/aaai.70116) (seen as search results only; contents not read)

### Inferences
- Use LongMemEval as a regression test, not as proof; write own German multi-week memory tests with known ground truth.
- BK: Crafter has 22 achievements, score = geometric mean of success rates; Craftax is its faster JAX extension. rliable: report interquartile mean with stratified bootstrap 95% CI. Use at least 5 seeds (own).

### Gaps
- Crafter/Craftax, CogBench, rliable pages not opened; no human baseline numbers verified.

## Q8 Comparable hobby projects 2025–2026

### Takeaway
Persistent memory plus "sleep/dreaming" is now a common idea; no independent evidence was found that any such project produces human-like behaviour.

### Cited Findings (descriptions from repo titles only; READMEs and code not read)
- anima: always-on agent, persistent memory, sleep consolidation and "dreams", claims 24/7 on a 2B local model — [GitHub](https://github.com/huodebing-alt/anima)
- agentdream: sleep-time consolidation that merges duplicates and fixes stale notes with transcript evidence — [GitHub](https://github.com/mvplab-ai/agentdream)
- PaulusAI: agent with memory, continuous learning, emotions — [GitHub](https://github.com/Pavel6625/PaulusAI)
- agent-sleep: episodic to semantic consolidation as MCP server — [GitHub](https://github.com/thevisionhub/agent-sleep)
- Related late-2026 preprints on consolidation costs and memory deployment (titles only) — [2611.38898](https://arxiv.org/pdf/2611.38898), [2611.26361](https://arxiv.org/pdf/2611.26361)

### Inferences (own)
- Likely pitfalls to design against: "emotions" that are only prompt text; "learning" that is only note-taking; consolidation that hallucinates or overwrites facts (keep raw episodes, require source ids); no ablation or baseline.

### Gaps
- What went wrong or right in these projects is NOT verified.

## Q9 Rented GPU for base training (new user constraint)

### Takeaway
A rented RTX 4090 is cheap (about $0.32–0.89/h); 50 hours cost roughly $16–45. Running and small-scale learning stay on the home PC.

### Cited Findings
- RunPod Secure Cloud (page updated 15 Dec 2026), per hour: 4090 $0.89; 5090 $1.39; A100 80GB $2.09 PCIe / $2.19 SXM; H100 $2.89 PCIe / $3.19 NVL / $4.39 SXM. It states it offers no spot instances; billing per second. Volume disk $0.10/GB/month running, $0.20 idle; network storage $0.09 — [RunPod](https://www.runpod.io/pricing)
- Lambda on-demand per GPU, plus tax: A100 80GB $3.19, H100 $4.59 (page undated) — [Lambda](https://lambda.com/pricing)
- Vast.ai RTX 4090: $0.320–0.534/h, 25 Dec 2026 — [computeprices](https://computeprices.com/providers/vast/gpus/rtx4090) (aggregator; marketplace prices change)
- Vast interruptible instances can be paused, often 50%+ cheaper than on-demand; storage is billed also while stopped, until the instance is deleted; empty balance without payment method can lead to data deletion — [Vast docs](https://docs.vast.ai/documentation/instances/pricing)

Example compute cost (USD, without storage/VAT):

| GPU / provider | $/h | 10 h | 50 h | 200 h |
|---|---|---|---|---|
| 4090 Vast (low–high) | 0.32–0.534 | 3.20–5.34 | 16.00–26.70 | 64.00–106.80 |
| 4090 RunPod | 0.89 | 8.90 | 44.50 | 178.00 |
| 5090 RunPod | 1.39 | 13.90 | 69.50 | 278.00 |
| A100 80 RunPod | 2.09 | 20.90 | 104.50 | 418.00 |
| H100 PCIe RunPod | 2.89 | 28.90 | 144.50 | 578.00 |
| A100 80 Lambda | 3.19 | 31.90 | 159.50 | 638.00 |
| H100 Lambda | 4.59 | 45.90 | 229.50 | 918.00 |

A 100 GB network volume on RunPod is about $9/month (calculated from the price above).

### Inferences: workflow (own; tool behaviour BK)
1. Debug the whole training script locally on tiny data first.
2. Freeze the environment (Dockerfile or lockfile, pinned torch 2.16.0); code in git.
3. Checkpoint every 10–15 min to persistent storage and copy off-instance; atomic write; include model, optimizer, scheduler, step, data position, RNG, config. Handle SIGTERM but do not rely on a warning.
4. Start script auto-loads the newest valid checkpoint; test by killing the job deliberately before paying for long runs.
5. Download weights as safetensors only (no untrusted pickle), verify SHA-256; convert LLM adapters/merges to GGUF and quantise (e.g. Q4_K_M) for llama.cpp/Ollama; own small nets can stay FP32/BF16. Re-run the tests after quantising.
6. Secrets: never bake keys into images or git; use provider secret/env settings, scoped short-lived tokens, SSH keys; do not upload private chat memories to marketplace hosts (third-party machines); delete the instance when done.

### Gaps
- RunPod Community Cloud prices, Vast prices for 5090/A100/H100, Lambda single-GPU availability, and data fate on a Vast interruption were not verified.

## Q10 Recommended stack, VRAM budget, tests

### Takeaway
Python/PyTorch brain, local LLM server, SQLite, Mineflayer, Rerun; train big things in the cloud.

### Cited Findings (stack; sources above)

| Part | Tool | Version/date | Why | Alternative |
|---|---|---|---|---|
| Own nets | PyTorch | 2.16.0, 17 Dec 2026 | current, CUDA 13.2 | 2.15.0 |
| LLM | Qwen3.5-9B Q4 | Feb 2026 | fits, Apache 2.0 | Gemma 4 12B; 4b for CPU |
| LLM runner | Ollama | version not verified | easy, swappable over HTTP | llama.cpp server |
| Embeddings (CPU) | BGE-M3 | version n/a | best listed German score among CPU-size MIT models | EmbeddingGemma 2 (test) |
| Store | SQLite WAL + sqlite-vec | 0.1.9, 31 Mar 2026 | one file, simple | LanceDB, Qdrant |
| Bus | asyncio + WebSocket/ZeroMQ | not verified | low complexity | NATS, Redis Streams |
| Minecraft | Mineflayer | 4.39.0, 6 Sep | 1.21 supported | Fabric mod |
| Visuals | Rerun | 0.45.0, 3 Dec 2026 | fast side-by-side | three.js, Viser |
| Chat | own WebSocket/HTTP API (own) | – | decouples app | – |

### Inferences: VRAM budget 12 GB (all est.)

| Item | Running | Training own nets | LoRA on LLM |
|---|---|---|---|
| Desktop/display | 0.8–1.5 | 0.8–1.5 | 0.8–1.5 |
| LLM weights | 6.6–7.6 (file size, cited) | unloaded | 9b in 4-bit, about 6–7 |
| KV cache/runtime (8k context) | 0.7–1.5 | – | – |
| Own modules inference | 0.3–1 | – | – |
| Training (weights, optimizer, activations) | – | up to 9 | 3–4 (batch 1, checkpointing) |
| Embeddings | 0 (CPU) | 0 | 0 |
| Total | about 8.4–11.6 | up to about 10.5 | about 10–12.5 (tight) |

- Upper running values leave no room for a graphical Minecraft client on the same GPU (est. 1.5–3 GB); reduce context or use the 4b model then.
- Heavy training belongs in the "sleep" phase with the LLM unloaded.

### Tests per module (all thresholds are own suggestions)

| Module | Test | Baseline | Pass |
|---|---|---|---|
| Attention | pick relevant event among distractors | random, recency | +20 points over best baseline |
| Workspace | info from one module used by another | workspace ablated | ablation costs ≥15% success |
| Memory | German facts recalled after 1/7/30 days incl. updates and "never said" | full-history/recency; plain RAG | ≥80% recall, ≤5% invented, beats RAG |
| World model | 1/5/15-step block and state prediction, on changed cells only | "nothing changes" | ≥30% lower error at 5 steps |
| Emotion | state changes behaviour in matched scenarios | emotion frozen | significant, predicted direction; blind raters above chance |
| Drives | time needs stay in healthy range; no loops | random, fixed script | ≥80% of time, beats script in new worlds |
| Action selection | Crafter-style achievements | random; PPO | above random and ablated version, CI not overlapping |
| Planning | multi-step goals (e.g. wood to pickaxe) | reactive policy; LLM alone | +20 points success |
| Language | 50 fixed German prompts: grammar, consistency, valid JSON | raw LLM | ≥99% valid JSON; rated not worse than raw |
| Sleep | before/after consolidation: old and new skills | no sleep; random replay | forgetting ≤10%, gain over no-sleep |
| Persistence | kill -9 during run/checkpoint | – | 100 of 100 restarts load cleanly |
| Human-likeness | blind A/B, order randomised | LLM-only chatbot | ≥20 raters, preference CI above 50% |

Protocol (own): fix tests before building, ≥5 seeds, held-out worlds, one ablation per module, report negative results; get consent from human raters.

### Gaps
- VRAM figures other than model file sizes are unmeasured; measure with `nvidia-smi`. LoRA feasibility for Qwen3.5-9B on 12 GB not verified.
- Web budget (31 calls) is used up; all items marked BK remain unchecked.
