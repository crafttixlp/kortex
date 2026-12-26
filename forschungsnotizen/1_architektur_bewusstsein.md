# Whole-brain-inspired AI architectures and theories of consciousness (as of 26 Dec 2026)

Evidence tags: **[PR]** peer-reviewed; **[PP]** preprint / non-reviewed report; **[V]** project or vendor claim; **[PRESS]** news release; **[SEEN]** only title/link seen in search, page not opened (weak); **[BG]** researcher background knowledge, not checked this session (verify before quoting).

## 1. Which integrated brain-inspired architectures exist, and what did they demonstrate?

### Takeaway
No source opened here shows one system that integrates all the planned modules and was measured as human-like. The demonstrations are partial: Spaun (breadth on a fixed task set), MAP (planning with LLM modules), Monty (3D object recognition).

### Cited Findings
- Spaun: about 2.5 million spiking neurons, about 8 billion synapses, about 20 brain areas (visual, prefrontal, motor, basal ganglia, dopamine nuclei); one model runs 8 tasks (e.g. digit recognition, serial working memory, counting, gambling RL, induction) in any order. [PP, ~2016, BioSpaun paper](https://arxiv.org/pdf/1602.05220)
- Stated limits: simple leaky integrate-and-fire neurons in the original; the page gives no compute time per simulated second. [PP](https://arxiv.org/pdf/1602.05220)
- Nengo's Semantic Pointer Architecture library is open on GitHub. [SEEN](https://github.com/nengo/nengo-spa)
- MAP (Modular Agentic Planner): LLM modules modelled on brain functions (conflict monitoring, state prediction, state evaluation, task decomposition, task coordination); "significant improvements" over plain LLM and agent baselines on graph traversal, Tower of Hanoi, PlanBench, StrategyQA. Venue Nature Communications; the page shows no date or numbers. [PR, summary page only](https://www.microsoft.com/en-us/research/?p=1152346)
- Thousand Brains / Monty: sensorimotor learning of 3D object identity and pose on YCB objects, learning from 14 rotations per object; authors call it "still in a nascent stage". [PP, 6 Jul 2025](https://arxiv.org/html/2507.04494v1)
- Monty code is public. [SEEN](https://github.com/thousandbrainsproject/tbp.monty) Q1 2026: 197 PRs merged, MuJoCo prototype, burst sampling; no benchmarks in the post. [V, Apr 2026](https://thousandbrains.discourse.group/t/2026-04-q2-roadmap-and-q1-review/1066)
- BrainCog: spiking-network engine for brain-inspired AI and brain simulation (older foundation, 2022). [SEEN, PP](https://arxiv.org/abs/2207.08533)
- Newer work, not opened: BMAM, a "brain-inspired multi-agent memory framework" (arXiv, Jan 2026) [SEEN](https://arxiv.org/html/2601.20465v1); a Findings of ACL 2026 paper surfaced for this query, content unknown [SEEN](https://aclanthology.org/2026.findings-acl.1973.pdf); "Brain-inspired AI Agent: The Way Towards AGI" (2024 position paper) [SEEN](https://arxiv.org/pdf/2412.08875).

### Inferences
- Spaun is the closest in *biological mapping*, but it is a hand-designed model for fixed tasks, not an open-ended learner.
- For a hobbyist, the MAP pattern (small cooperating LLM roles) is far easier to build than spiking simulation. Its evidence concerns planning puzzles, not human-likeness.

### Gaps
- LIDA, Soar, ACT-R, Whole Brain Architecture Initiative: not researched (budget). [BG] ACT-R and Soar are long-standing symbolic architectures with public code; LIDA is built explicitly around Global Workspace Theory; WBAI pursues a brain-reference architecture. None of this was verified, including their 2025-2026 status.
- Monty's numeric results (accuracy, FLOPs, continual learning) were in a truncated part of the paper. Consumer-hardware requirements for Spaun, Monty, BrainCog, MAP were not verified.

## 2. How is Global Workspace Theory implemented in ML, and what are the measured benefits?

### Takeaway
The best-documented form is a learned shared latent that fuses modality encoders, used with a world model. It gave large sample-efficiency and missing-modality gains, but only in two simple environments.

### Cited Findings
- GW-Dreamer (Maytié, Bertin Johannet, VanRullen): frozen VAEs for images and attributes are fused into one workspace latent (contrastive and broadcast losses); a GRU world model predicts the next workspace state, reward and termination; the actor-critic learns in imagination. [PP, v2 28 Oct 2025](https://arxiv.org/pdf/2502.21142v2)
- Simple Shapes: criterion at about 20k environment steps vs about 200k for other Dreamer variants (paper: 4-10x fewer interactions than DreamerV3). Robodesk: about 200k (150k end-to-end), roughly 4x faster. [PP](https://arxiv.org/pdf/2502.21142v2)
- Performance stays near the original when a modality is removed, unlike Dreamer and CLIP baselines, but fusion weights must currently be adjusted by hand at inference. [PP](https://arxiv.org/pdf/2502.21142v2)
- Compute: for a single task, total FLOPs including workspace pretraining exceed the original Dreamer; across six tasks about half of Dreamer 12M. [PP](https://arxiv.org/pdf/2502.21142v2)
- Limits: needs pretrained encoders and data; two environments only; some Robodesk tasks unsolved by all models; noise robustness untested. Hardware: RTX 5000 16 GB for the smallest models, A100 80 GB for the rest; PyTorch, built on ruflab/shimmer. [PP](https://arxiv.org/pdf/2502.21142v2)
- Earlier related work: zero-shot cross-modal transfer of RL policies through a workspace. [SEEN, PP 2024](https://arxiv.org/html/2403.04588v2)

### Inferences
- These experiments test a *shared latent*; they do not test the full GWT picture (many modules competing for a limited-capacity stage with serial querying).
- A shared latent plus world model is feasible at small scale on 12 GB, if encoders are small.

### Gaps
- No measured benefit for a workspace in LLM-agent systems was verified. arXiv 2602.08597 appeared in the search but was not opened [SEEN](https://arxiv.org/pdf/2602.08597).

## 3. Predictive processing / active inference: what works at scale?

### Takeaway
AXIOM shows that an active-inference-style, object-centric agent can be very sample- and parameter-efficient on simple sprite games. It does not show that this works in rich 3D worlds.

### Cited Findings
- AXIOM (VERSES), Gameworld 10k (10,000 steps, 10 seeds): the authors claim higher or on-par reward than BBF and DreamerV3 in every game. **Their own table partly contradicts this**: Cross -68±36 vs BBF -48±7 and DreamerV3 -27±8; Drive -49±4 vs BBF -37±6. Large wins: Gold 190 vs -26 (BBF), Hunt 206 vs 4, Fruits 182 vs 86. [PP by a vendor, May 2025](https://arxiv.org/pdf/2505.24784)
- Size/speed on one A100: AXIOM 0.3-1.6M parameters, 18 ms model update, 252-534 ms planning per step; DreamerV3 420M, 221 ms, 823 ms; BBF 6.47M, 135 ms. [PP](https://arxiv.org/pdf/2505.24784)
- Limits: core priors hand-engineered; not tested on complex control; single-colour sprites barely test object segmentation; some per-game tuning. Code: github.com/VersesTech/axiom and /gameworld (as printed in the paper). [PP](https://arxiv.org/pdf/2505.24784)
- VERSES also markets it as a "digital brain" that beats Google AI. [V/PRESS, 2 Jun 2025, SEEN](https://markets.financialcontent.com/worldnow/article/gnwcq-2025-6-2-verses-digital-brain-beats-googles-top-ai-at-gameworld-10k-atari-challenge)

### Inferences
- Use prediction error as a design signal (salience for the thalamus, what to store in the hippocampus, what to replay in sleep). This is a design idea, not a tested result.
- AXIOM is not a ready-made Minecraft world model.

### Gaps
- pymdp and RxInfer, and Friston's recent theory work, were not researched. [BG] Both are open libraries for discrete/factor-graph inference; scaling to raw high-dimensional input is the usual difficulty.
- No independent replication of AXIOM was found or searched.

## 4. Consciousness indicators and the Cogitate adversarial collaboration

### Takeaway
The 2023 report gives a checklist of architectural properties, not a test that proves experience. A system can be built to tick boxes without this showing it is conscious.

### Cited Findings
- Indicators (paraphrased) [PP, v2 21 Aug 2023](https://arxiv.org/pdf/2308.08708v2):
  - Recurrent processing: RPT-1 algorithmic recurrence in input modules; RPT-2 integrated perceptual representations.
  - Global workspace: GWT-1 parallel specialised modules; GWT-2 limited-capacity bottleneck with selective attention; GWT-3 global broadcast; GWT-4 state-dependent attention querying modules in succession.
  - Higher-order: HOT-1 generative/top-down/noisy perception; HOT-2 metacognitive monitoring separating reliable percepts from noise; HOT-3 belief formation and action selection that updates on that monitoring; HOT-4 sparse, smooth "quality space" coding.
  - AST-1 predictive model of its own attention. PP-1 predictive coding. AE-1 agency (learning from feedback, flexible goal pursuit). AE-2 embodiment (modelling output-input contingencies).
- Conclusion then: no current AI system appeared conscious; no obvious technical barrier to building ones satisfying the indicators. [PP](https://arxiv.org/pdf/2308.08708v2)
- A later journal version, "Identifying indicators of consciousness in AI systems", exists (venue believed to be Trends in Cognitive Sciences, 2025; changes not verified). [SEEN](https://researchonline.lse.ac.uk/id/eprint/130322)
- 2026 follow-ups, unopened: "Initial results of the Digital Consciousness Model" [SEEN](https://arxiv.org/html/2601.17060v1); "From cacophony to hierarchy: a principled framework for assessing AI consciousness" (arXiv ID indicates Sep 2026) [SEEN](https://arxiv.org/pdf/2609.35618).
- Cogitate: "Adversarial testing of global neuronal workspace and integrated information theories of consciousness", Nature 2025 (public releases about 30 Apr 2025). [PR, SEEN only; fetch failed/redirected](https://pubmed.ncbi.nlm.nih.gov/40307561/)
- [BG, **not verified this session**] Result: some predictions of both theories held, and both were seriously challenged. IIT: the predicted sustained synchronisation within posterior cortex was not found. GNWT: little "ignition" at stimulus offset and limited representation of some conscious content in prefrontal cortex. Neither theory won.

### Inferences
- For the build: GWT-1 to 4, HOT-2, AST-1 and AE-1 map directly onto the planned modules (workspace, self model, basal ganglia). Present them as functional design goals, never as evidence of consciousness.
- Cogitate is a reason not to treat GWT as established fact; it is a useful engineering blueprint.

### Gaps
- The Cogitate findings must be checked against the paper before publication. Page seen: [Wisconsin lab copy](https://centerforsleepandconsciousness.psychiatry.wisc.edu/wp-publications/cogitate2025adversarial) (redirects to cirelli-tononi-lab.psychiatry.wisc.edu, not opened).

## 5. State of brain simulation and connectomes; why not neuron-by-neuron human?

### Takeaway
Fruit-fly wiring is essentially mapped; mammals are not, with about 1 mm³ reconstructed. A human brain is out of reach in data, storage, proofreading and functional knowledge, not only compute.

### Cited Findings
All from the State of Brain Emulation Report 2025 (Zanichelli, Schons, Freeman, Shiu, Arkhipov), [PP/expert report, Sep 2025](https://arxiv.org/pdf/2510.15745); only the first ~100k of ~374k characters were read:
- Fly: proofread connectomes of a female brain and of the male central nervous system.
- Mouse: largest dense volume about 1 mm³ of visual cortex, ~120,000 neurons, 523 million automatically detected synapses, only a small share proofread; no whole-brain connectome.
- Human: largest synaptic-resolution sample about 1 mm³; only 104 of ~16,000 identified neurons fully proofread (the report's table may differ for another sample).
- Mouse-scale simulation estimate: ~0.1 PFLOP/s and 1-2 TB memory (simplified neurons); a top current GPU has up to 288 GB. Bottleneck: memory and interconnect.
- Raw imaging storage at 10 nm: mouse ~1 exabyte; human ~2-2.8 zettabytes.
- No organism has single-neuron, single-spike whole-brain recording of >90% of neurons.

Also: a 166.7k-neuron fly connectome on one FPGA [SEEN, PP, Oct 2026](https://arxiv.org/pdf/2610.38118); "cyborg fly" embodiment study [SEEN, PP, Nov 2026](https://arxiv.org/pdf/2611.31644). Popular "fly brain uploaded" stories circulate and were not checked.

### Inferences
- [BG numbers] A human brain has ~86 billion neurons and ~10^14-10^15 synapses, roughly 1,000x a mouse. Linear scaling gives ~100 PFLOP/s and 1-2 PB of memory, about 100,000x the 12 GB of the target GPU. This is a rough order of magnitude, not a source figure.
- Fly-scale connectome simulation is a feasible side experiment on a PC, but yields a fly-like circuit, not a human-like mind.

### Gaps
- MICrONS primary Nature papers (2025) and digital-twin results were not opened; human neuron counts not sourced.

## 6. Brain-LLM research: LLM only as the language area

### Takeaway
Neuroscience supports separating language from reasoning in humans, which supports the planned design. It does not show that an LLM *is* a language area, or that an LLM can be cut down to only language.

### Cited Findings
- Fedorenko and colleagues argue language is primarily for communication, not thought: the fMRI-defined language network is largely silent during e.g. sudoku or reasoning about others' beliefs, and people with severe aphasia can still do maths, play chess and plan. [PR: Nature, 19 Jun 2024; summary](https://news.mit.edu/2024/what-is-language-for-0703)
- Centaur, "a foundation model to predict and capture human cognition" (Binz et al., Nature 2025), is an LLM-based predictor of human behaviour. [SEEN, PR](https://pubmed.ncbi.nlm.nih.gov/40604288/) Its interpretation is disputed: a news report says research suggests it may rely on memorised patterns [SEEN, PRESS](https://www.livescience.com/technology/artificial-intelligence/can-ai-really-simulate-human-thinking-research-casts-doubt-on-an-influential-study-suggesting-an-advanced-model-was-just-really-good-at-memorizing-patterns); see also [SEEN, PP](https://arxiv.org/pdf/2510.03311).
- "Language and Thought: The View from LLMs" (2025) addresses the question directly; not opened. [SEEN, PP](https://arxiv.org/pdf/2505.13561)

### Inferences
- "LLM as language area" is an engineering choice. In practice an LLM will smuggle in reasoning and world knowledge. To keep modules causal: decisions, memory and drives live in explicit state; the LLM only translates structured workspace content to and from text; test by ablating modules.
- Centaur predicts behaviour; it is not evidence of brain-like mechanism.

### Gaps
- LLM-brain alignment studies and Centaur's numbers were not verified.

## What this means for a one-PC build

(Recommendations are inferences from the above, not tested results.)

**Do**
1. Build a *functional* architecture, not a neuron simulation. State the goal as "brain-like behaviour in named functions".
2. Core loop: modules propose items with a salience score; the thalamus picks a few; the workspace (hard capacity limit, e.g. 3-7 items) broadcasts them to all modules; basal ganglia select one action. This covers GWT-1 to 4 in plain Python.
3. Start with a text/symbolic workspace and logged structured state. Add a learned shared latent (GW-Dreamer style, ruflab/shimmer) later, when there are two real modalities.
4. World model: begin in a small 2D/grid world with a small Dreamer-type or object-centric model; treat Minecraft-like 3D as a late stage. Neither GW-Dreamer nor AXIOM demonstrated it.
5. Memory: an episodic store with a surprise/emotion tag; "sleep" replays and summarises it. Hypothalamus = a few decaying drive variables; amygdala = fast value/threat tag.
6. Budget VRAM for one small quantised local LLM plus small models, and run slow modules on CPU. A continuous loop should be event-driven, not constant LLM generation (design judgement; no benchmark checked).
7. Measure each module by switching it off (ablation) on fixed tasks. This is what separates an architecture from a chatbot with many prompts.

**Avoid**
- Claiming consciousness or "a human brain"; ticking indicators proves neither.
- Human- or mouse-scale spiking simulation (terabytes to petabytes).
- Letting the LLM do everything.
- Building all 13 modules at once; add one per measured need.
- Trusting vendor "digital brain" headlines; check the tables.

**Verification still needed before the report:** Cogitate results; LIDA/Soar/ACT-R/WBAI; Monty numbers; the 2025 indicator paper; anything tagged [SEEN] or [BG]. Web budget (22 calls) was used up.
