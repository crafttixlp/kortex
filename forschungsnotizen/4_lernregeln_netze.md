# Brain-like learning rules and network types (state: 26 Dec 2026)

Evidence labels: **PR** = peer-reviewed, **PP** = preprint, **WEAK** = informal or self-run. Numbers come from an automated extraction of the linked page; several long pages were only partly read (first 100k characters). "Judgement" marks the researcher's own opinion. Web budget (24 calls) is used up.

## 1. Spiking neural networks

### Takeaway
I found no evidence that spiking networks give a benefit on a normal GPU. The best-known 2025 "brain-inspired" LLM was built from a conventional model, and its efficiency case for spikes points to special hardware.

### Cited Findings
- SpikingBrain (PP, v3 dated 1 Dec 2025, authors' own claims): a 7B pure-linear model built from Qwen2.5-7B-base and a 76B MoE with about 12B active parameters, continually pre-trained on about 150B tokens, trained on hundreds of MetaX C550 GPUs. — [arXiv 2509.05276v3](https://arxiv.org/html/2509.05276v3)
- It claims over 100x faster time-to-first-token at 4M-token length (7B), 15.39x speed-up for a compressed 1B model on CPU at 256k length, and 69.15% spike sparsity. — [same](https://arxiv.org/html/2509.05276v3)
- In the part read, "comparable to open-source Transformer baselines" is only qualitative and no measured energy figure appears. On GPU the spikes are integer counts with the time dimension merged; true spike trains are intended for event-driven hardware. — [same](https://arxiv.org/html/2509.05276v3)
- A follow-up, SpikingBrain2.0 (PP, April 2026 by arXiv ID), was seen as a search hit only and not read. — [arXiv 2604.22575](https://arxiv.org/pdf/2604.22575)

### Inferences
- The long-context speed comes plausibly from the linear attention, not from spiking (judgement).
- On a 4070 Super, dense matrix hardware cannot skip zero spikes efficiently, and simulating time steps adds cost (judgement, background knowledge).

### Gaps
- Not verified this session: current ANN-SNN accuracy gap; measured energy on Loihi-type chips; status of snnTorch, SpikingJelly, Norse and Nengo. From background knowledge only: snnTorch, SpikingJelly and Norse are PyTorch-based libraries, and Nengo is a neuron-simulation framework with several backends.
- SpikingBrain's results section was cut off.

## 2. Predictive coding, equilibrium propagation, forward-forward, target propagation, prospective configuration, dendritic learning

### Takeaway
Predictive coding now trains very deep networks, but only shown on small image tasks. Prospective configuration has the most relevant advantages (batch size 1, continual learning), also only at small scale.

### Cited Findings
- µPC (PR, NeurIPS 2025): residual predictive coding networks of 8 to 128 layers; about 98% on MNIST in 5 epochs, about 89% on Fashion-MNIST in under 15 epochs; CIFAR-10 "far from SOTA". — [NeurIPS paper](https://proceedings.neurips.cc/paper_files/paper/2025/file/7ea5ad70c984262c064ee9859f7e5f56-Paper-Conference.pdf)
- Same paper, limits: fully connected networks and simple images only; the inference landscape still becomes increasingly ill-conditioned with depth and training time; the theoretically prescribed learning-rate scaling gave untrainable networks. — [same](https://proceedings.neurips.cc/paper_files/paper/2025/file/7ea5ad70c984262c064ee9859f7e5f56-Paper-Conference.pdf)
- Further 2025 scaling theory exists (PP, not read). — [arXiv 2510.23323](https://arxiv.org/pdf/2510.23323)
- Prospective configuration (PR, Nature Neuroscience, 2024; [DOI](https://doi.org/10.1038/s41593-023-01514-1)): versus backprop, better minimum test error at batch size 1, less forgetting when alternating two Fashion-MNIST tasks, better under concept drift and with little data, more reward per episode on Acrobot, MountainCar and CartPole. — [author manuscript](https://www.bndu.ox.ac.uk/sites/default/files/uploads/PMC7615830.pdf)
- Scale: mostly 4 layers with 32 hidden units; depth study 15 layers with 64 units; CIFAR-10 small conv nets; RL Q-network 2x64. — [same](https://www.bndu.ox.ac.uk/sites/default/files/uploads/PMC7615830.pdf)
- Cost: the authors call the relaxation phase "computationally expensive" (capped at 128 steps, usually about 60) and give no wall-clock comparison; they suggest analog hardware. — [same](https://www.bndu.ox.ac.uk/sites/default/files/uploads/PMC7615830.pdf)

### Inferences
- These are different rules on a GPU emulating local physics: expect many inner iterations per update, so no speed benefit (judgement).

### Gaps
- No sources read for equilibrium propagation, forward-forward, target propagation, burst or dendritic learning, or the PCX library. Their scaling limits and tools are unverified. Background knowledge only: PCX is a JAX library for predictive coding; none of these has, to my knowledge, matched backprop on large language models.

## 3. Local and online learning, one sample at a time

### Takeaway
The strongest directly usable result is streaming deep RL (stream-x): stable learning from one transition at a time with no replay buffer, in ordinary networks with eligibility traces.

### Cited Findings
- Stream-x (PR, NeurIPS 2024; [conference page](https://neurips.cc/virtual/2024/101649)): no replay, target networks or batches. Classic streaming methods and batch methods run at batch size 1 performed poorly; stream methods learned stably. — [arXiv 2410.14606](https://arxiv.org/pdf/2410.14606)
- Stream AC(0.8) was more sample-efficient than PPO on several MuJoCo tasks and beat PPO and SAC on DM Control Dog. Stream Q(0.8) beat DQN in 9 Atari games and lost in 6 (200M frames). — [same](https://arxiv.org/pdf/2410.14606)
- Needed ingredients: ObGD (bounded step size), LayerNorm, sparse initialisation, observation normalisation, reward scaling, eligibility traces. Removing ObGD hurt most; replacing it with Adam stopped improvement. — [same](https://arxiv.org/pdf/2410.14606)
- Stated limits: model-free, mostly on-policy; recurrent learning for partial observability is left open. — [same](https://arxiv.org/pdf/2410.14606)
- Loss of plasticity in continually trained deep nets is the subject of a Nature 2024 paper with a proposed remedy (continual backpropagation). The article text was not retrieved. — [PMC page](https://pmc.ncbi.nlm.nih.gov/articles/PMC11338828/), [preprint](https://arxiv.org/pdf/2306.13812)

### Inferences
- Use ordinary autograd gradients, but local in time (traces instead of backprop through long histories). This is the practical middle ground (judgement).
- Stream-x was shown on control tasks. Applying it to updating a language model is untested here (judgement).
- Online updates to a large frozen backbone should be limited to small adapters or heads, with an external episodic memory doing most "learning" (judgement).

### Gaps
- e-prop, three-factor Hebbian rules, differentiable and neuromodulated plasticity: no source read. Background knowledge only: e-prop (Bellec et al., Nature Communications 2020) uses eligibility traces in spiking recurrent nets; differentiable plasticity (Miconi et al., 2018) learns Hebbian coefficients by backprop in an outer loop.
- No independent large-scale replication of stream-x was checked.

## 4. New brain-inspired architectures

### Takeaway
None is a proven replacement for Transformer-style models as a general brain. HRM's "hierarchy" claim was weakened by an independent check; TRM is a good puzzle solver; CTM and BDH are early.

### Cited Findings
**HRM and TRM**
- HRM (PP, June 2025) claimed 41% on ARC-AGI-1 public eval. ARC Prize (independent, 15 Aug 2025) measured 32% on ARC-AGI-1 and 2% on ARC-AGI-2 semi-private (different sets, so not a like-for-like gap). — [ARC Prize analysis](https://arcprize.org/blog/hrm-analysis)
- ARC Prize found the hierarchy added little: a similar ~27M Transformer came within about 5 points; data augmentation mattered most. — [same](https://arcprize.org/blog/hrm-analysis)
- TRM (PP, 6 Oct 2025, author's numbers): ARC-AGI-1 45% vs HRM 40%; ARC-AGI-2 8% vs 5%; Sudoku-Extreme 87.4% vs 55.0%; Maze-Hard 85% vs 75%; about 7M parameters (abstract) though the table says 5M. — [arXiv 2510.04871](https://arxiv.org/html/2510.04871v1)

**Continuous Thought Machine (Sakana AI)**
- PR (NeurIPS 2025 poster; [page](https://neurips.cc/virtual/2025/loc/san-diego/poster/115192)). Neurons have their own history processing and synchronisation is used as representation. ImageNet 72.47% top-1 with ResNet-152 backbone and 50 ticks; beats FF/LSTM baselines on mazes; parity varies strongly across seeds; RL only "comparable to LSTM". — [arXiv 2505.05522v4](https://arxiv.org/html/2505.05522v4)
- Authors call the experiments preliminary, do not target state of the art, and report longer training times. — [same](https://arxiv.org/html/2505.05522v4)

**Baby Dragon Hatchling (BDH, Pathway)**
- PP (Sept 2025). — [arXiv 2509.26507](https://arxiv.org/html/2509.26507v1); [code](https://github.com/pathwaycom/bdh)
- WEAK: a GitHub issue in a course repository lists missing checkpoints and training corpus and no visible peer review (as of 3 Sep 2026). Its own single-seed test: BDH 10.16M vs GPT-2-like 10.94M, ~24.6M tokens on an RTX 3070, BDH about 191x slower (27,263 s vs 143 s). A small CPU test favoured BDH on perplexity (6.05 vs 10.18). — [issue 14489](https://github.com/jsboige/CoursIA/issues/14489)
- That issue mentions a second paper (arXiv 2608.09888, BDH-CQ), not read. — [same](https://github.com/jsboige/CoursIA/issues/14489)

### Inferences
- TRM/HRM are task-specific puzzle learners, not conversational or world-model cores (judgement).
- CTM's internal "ticks" are conceptually the closest match to ongoing neural dynamics and are cheap to try at small size (judgement).

### Gaps
- Liquid/CfC networks and dendritic networks: no source read. Background only: CfC/LTC are peer-reviewed (Nature Machine Intelligence 2022) with the `ncps` PyTorch package; suited to small control modules.
- No systematic sweep of other 2026 architectures (e.g. Titans, Mamba, RWKV follow-ups).

## 5. Basal ganglia and dopamine

### Takeaway
"Dopamine = reward prediction error" is incomplete. A 2025 Nature study supports a second, value-free signal in the tail of the striatum that reinforces repeating actions.

### Cited Findings
- PR, Nature 643:1333, 14 May 2025, mice: tail-of-striatum dopamine tracks contralateral movement, not reward, and fades as actions become predictable (action prediction error, APE); ventral striatum matches reward prediction error. — [PMC article](https://pmc.ncbi.nlm.nih.gov/articles/PMC12310545/)
- Stimulating the tail signal biased mice to repeat the choice. A model with value-based plus value-free controllers learned faster than value-based alone; the value-free one alone could not learn the task. — [same](https://pmc.ncbi.nlm.nih.gov/articles/PMC12310545/)
- Limits: one auditory task; broadcast of APE to dorsal striatum "as yet unverified"; some analyses correlational. — [same](https://pmc.ncbi.nlm.nih.gov/articles/PMC12310545/)
- A 2025 Nature paper on multi-timescale reinforcement learning in dopamine neurons appears in search results (title-level only, not read). — [lab page](https://uchidalab.hsites.harvard.edu/publication/multi-timescale-reinforcement-learning-brain), [Nature record](https://ideas.repec.org/a/nat/nature/v642y2025i8068d10.1038_s41586-025-08929-9.html)

### Inferences
- Action selection design (judgement): actor-critic with TD error as "goal-directed dopamine", plus a small habit head trained to imitate what was actually done, whose weight grows with repetition. Keep a safeguard so bad habits can be overridden.
- Several critic heads with different discount factors are a cheap addition (judgement).

### Gaps
- Distributional RPE (Dabney et al., Nature 2020, background) and newer debates on dopamine theory were not checked.

## 6. Neuromodulators as hyperparameters

### Takeaway
The idea is sound as engineering, but the evidence that it helps is thin and mostly from toy tasks.

### Cited Findings
- Doya's mapping as summarised in a 2024 paper: dopamine = TD error, acetylcholine = learning rate, noradrenaline = exploration (inverse temperature), serotonin = discount factor. — [Lee et al., arXiv 2408.08446](https://arxiv.org/pdf/2408.08446) (PP as read)
- Their agent drives learning rate and exploration from uncertainty estimates: lower cumulative regret than Boltzmann and Discounted-UCB baselines on a non-stationary 5-armed bandit (210 seeds), worse right after switches, better later. — [same](https://arxiv.org/pdf/2408.08446)
- They did not implement the serotonin mapping, citing insufficient evidence; the deep-RL extension was only proposed, not run. — [same](https://arxiv.org/pdf/2408.08446)
- A Dec 2025 preprint links orbitofrontal noradrenaline to volatility-dependent learning-rate adjustment (title only). — [bioRxiv](https://www.biorxiv.org/content/10.64898/2025.12.11.693701v1.full)

### Inferences
- Implement as a small, logged controller: surprise/uncertainty raises learning rate (within a hard cap) and exploration. Always compare against fixed settings (judgement).

### Gaps
- No evidence found or checked that this helps large networks or language agents.

## 7. Fast and slow timescales

### Takeaway
A two-or-more-rate design is reasonable, but this session produced little direct evidence for it.

### Cited Findings
- HRM uses fast (L) and slow (H) recurrent modules; the independent ablation found the hierarchy contributed little on ARC, although changing the 2/2 step counts made results worse. — [ARC Prize](https://arcprize.org/blog/hrm-analysis)
- CTM gives neurons private histories over internal ticks. — [arXiv](https://arxiv.org/html/2505.05522v4)

### Inferences
- Run modules at different rates (reflex loop fast, planner slow, consolidation during idle/"sleep") as a systems design choice, not as a proven learning advantage (judgement).

### Gaps
- Cortical timescale hierarchy and oscillation literature not researched.

## Summary table and recommendation (judgement throughout)

Setup assumed: base (pre-)training may use a rented cloud GPU; running plus small online learning must fit on the home RTX 4070 Super (12 GB). "Yes" in the hardware columns is an engineering estimate, not a measurement.

| Technique | Brain-likeness | Base training (rented GPU) and rule | Daily online learning at home and rule | Recommendation |
|---|---|---|---|---|
| Pretrained Transformer/hybrid backbone | Low | Yes; backprop (or reuse open weights) | Frozen or small adapters; backprop, replayed in idle time | Use now |
| Stream-x (traces + ObGD) | Medium | Not needed | Yes for small nets; TD with eligibility traces | Use now |
| Actor-critic + habit (APE) head | Medium-high | Optional | Yes; TD error + action imitation | Use now (habit head experimental) |
| Neuromodulator controller | Medium | Not needed | Yes; sets rate and exploration | Use now, simple, with A/B test |
| TRM / HRM | Low-medium | Feasible for small tasks; backprop | Inference yes; online learning untested | Side experiment |
| CTM | Medium-high | Small versions; backprop | Small only; untested online | Side experiment |
| Prospective configuration | High | Not for a large model | Toy-sized nets only | Side experiment |
| Predictive coding (µPC) | High | Small image nets only | Toy-sized nets only | Side experiment |
| BDH | Medium-high | Possible small, very slow in one weak test | Unverified | Wait |
| Spiking nets / SpikingBrain | High in signalling | Possible but no shown gain | No shown GPU benefit | Avoid as core |
| Liquid/CfC (unverified here) | Medium | Small; backprop | Likely fine for tiny controllers | Side experiment |
| Equilibrium prop, forward-forward, target prop (unverified here) | Medium-high | Not for large models | Toy only | Avoid for now |

### Learning rule per module (judgement)
| Module | Base training | At home |
|---|---|---|
| Language/thinking core | Reuse open weights; any fine-tuning by backprop, cloud | Frozen; optional nightly LoRA-style backprop with replay and a rollback test |
| Perception encoders | Pretrained, backprop | Frozen |
| Episodic memory (hippocampus) | None | One-shot writes to a store; retrieval |
| World model | Backprop, cloud | Small backprop updates from a replay buffer |
| Action selection (basal ganglia) | Optional pretraining in simulation | Stream actor-critic with traces + habit head |
| Neuromodulation | None | Rule-based or tiny meta-learner controlling rate, exploration, discount |
| Consolidation | None | Idle-time replay; monitor loss of plasticity and forgetting |

Note: backprop with replay is less brain-like in mechanism, but hippocampal-style replay is a reasonable functional analogue, and the evidence above gives no better option at useful scale.
