# Human-like memory, sleep consolidation and continual learning for AI (as of 26 Dec 2026)

Evidence tags: [PR] peer-reviewed; [PP] preprint; [V] vendor or vendor-affiliated; [3P] third-party code or blog; [snippet] only the title or link was seen, page not read.
The budget of 24 web calls is used up. Several pages were long and only their first part was read.

## Neuroscience basis and new findings

### Takeaway
The strongest new design-relevant result read here: in mouse NREM sleep, new and old memories are replayed in separate sub-states. This suggests interleaving new and old material in distinct, alternating blocks.

### Cited Findings
- [PR, Nature 637:1161-1169, Jan 2025; mice] Chang, Tang et al. split NREM sleep by pupil size. Replay of recent experience occurred mostly in small-pupil substates, replay of older memories mostly in large-pupil substates. — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12107872/), [PubMed](https://pubmed.ncbi.nlm.nih.gov/39743590/)
- [PR, same study] Disrupting ripples in small-pupil NREM impaired recall of recent memories; disrupting the same fraction in large-pupil periods had no behavioural effect. Only 9.71 ± 0.14% of sharp-wave ripples carried significant replay. — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12107872/)
- [Official summary, 2 Apr 2025] NIMH reads this as a way of keeping new and old memories apart. — [NIMH](https://www.nimh.nih.gov/news/science-updates/2025/how-the-brain-creates-new-memories-while-maintaining-old-ones)

### Inferences
- A sleep scheduler should not simply shuffle everything together. Alternating "new" and "old" replay blocks is a biologically motivated option; no AI benefit of this exact scheme was verified.
- Selective replay (only about a tenth of ripples carried it) is compatible with replaying a prioritised subset instead of the whole day. This is an analogy, not a tested result.
- Background from model knowledge, NOT verified in this research (no URL; the report writer should not present these as researched): complementary learning systems (McClelland, McNaughton, O'Reilly 1995; fast hippocampus, slow cortex, interleaving prevents interference); hippocampal indexing theory (hippocampus stores pointers to cortical patterns); dentate gyrus pattern separation and CA3 pattern completion; synaptic homeostasis hypothesis (Tononi, Cirelli; global downscaling in sleep, still debated); prediction-error and salience gated encoding; reconsolidation (a recalled memory becomes modifiable again); engram allocation by excitability.

### Gaps
- No primary source was opened for CLS, indexing, pattern separation, synaptic homeostasis, prediction error, reconsolidation or engrams.
- New 2024-2026 findings on REM sleep, reconsolidation and engrams were not verified. Unread leads [snippet]: [REM reactivations, bioRxiv 2024](https://www.biorxiv.org/content/10.1101/2024.09.05.611474.full.pdf), [engram allocation, arXiv 2609.32620](https://arxiv.org/pdf/2609.32620).

## Computational models of hippocampus and consolidation

### Takeaway
Spens and Burgess is the most directly usable blueprint, with code: one-shot associative store, replay, and a slowly trained generative model. It was demonstrated on small datasets, not on a living agent.

### Cited Findings
- [PR, Nature Human Behaviour 8(3):526-543, published 19 Jan 2024] A modern Hopfield network stores each event after one exposure. It replays memories when driven with random noise, and the replays train variational autoencoders (the "neocortex"). Once reconstruction error is low enough, the hippocampal trace is no longer needed. — [Spens & Burgess, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10963272/)
- [PR, same] The extended model splits a memory into predictable conceptual features (latent variables) and unpredictable sensory details (high reconstruction error). Datasets: MNIST, Shapes3D, ROCStories. — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10963272/)
- [Code] The authors point to github.com/ellie-as/generative-memory. — [paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10963272/)
- [PR, Nature 2025, snippet] Vector-HaSH: Chandra, Sharma, Chaudhuri, Fiete, "Episodic and associative memory from spatial scaffolds in the hippocampus". — [PDF copy](https://cenl.ucsd.edu/psych506A/papers/Chandra-sharma-Chaudhuri-Fiete+Episodic-associative-spatial-scaffolds+Nature+2025.pdf), [journal index](https://ideas.repec.org/a/nat/nature/v638y2025i8051d10.1038_s41586-024-08392-y.html)

### Inferences
- "Store what the model cannot yet predict" maps naturally onto a PC design: keep verbatim detail for surprising parts, keep only a gist for predictable parts.
- A vector database plus exact records can play the fast-store role; a biologically faithful Hopfield layer is not required for function.

### Gaps
- Code availability for Vector-HaSH and the Tolman-Eichenbaum Machine was not verified.
- Vector-HaSH's mechanisms and results were not read.

## Agent memory systems and benchmarks

### Takeaway
Vendor leaderboard numbers on LoCoMo and LongMemEval are not reliable for choosing a system. In the independent-style studies read, plain raw-chunk retrieval with good hybrid search, or simply long context, matched or beat elaborate memory pipelines on these tests.

### Cited Findings
- [PP, 12 Apr 2026, LoCoMo] Accuracy varied about 20 points across retrieval methods but only 3-8 points across write strategies. Raw chunk storage with zero LLM calls at write time matched or beat costlier options (exception: BM25 alone). — [arXiv 2603.02473](https://arxiv.org/html/2603.02473v2)
- [PP, same; k=5] Hybrid search plus reranking: raw chunks 81.1%, extracted facts 77.3%, summarised episodes 73.3%. Cosine only: 77.9 / 72.2 / 70.1%. Most failures were retrieval failures. — [arXiv 2603.02473](https://arxiv.org/html/2603.02473v2)
- [PP, V (Bricks Technology), 5 Mar 2026] Mem0 vs long-context GPT-5-mini: LoCoMo 57.68% vs 92.85%; LongMemEval 49.00% vs 82.40%. With GPT-OSS-120B long context: 81.69% and 48.20% (so on LongMemEval the open model was roughly level with Mem0). — [arXiv 2603.04814](https://arxiv.org/html/2603.04814)
- [PP, V, same] Cost: long context is cheaper for short use; memory is about 26% cheaper by 20 turns (LongMemEval, ~101,600-token contexts). — [arXiv 2603.04814](https://arxiv.org/html/2603.04814)
- [3P blog by Penfield Labs, which sells a memory product; April, apparently 2026] Audit claims 99 score-corrupting answer-key errors in 1,540 LoCoMo questions (6.4%), and that the gpt-4o-mini judge accepted 62.81% of deliberately wrong but topically close answers. Scripts are public. — [audit post](https://dev.to/penfieldlabs/we-audited-locomo-64-of-the-answer-key-is-wrong-and-the-judge-accepts-up-to-63-of-intentionally-33lg), [code](https://github.com/dial481/locomo-audit)
- [3P, same] It points to reproduction disputes on [Mem0 #3944](https://github.com/mem0ai/mem0/issues/3944), [EverMemOS #73](https://github.com/EverMind-AI/EverMemOS/issues/73) and a [Zep scoring issue](https://github.com/getzep/zep-papers/issues/5) (issue pages not read). It argues LongMemEval-S (~115K tokens per question) fits in modern context windows. — [post](https://dev.to/penfieldlabs/we-audited-locomo-64-of-the-answer-key-is-wrong-and-the-judge-accepts-up-to-63-of-intentionally-33lg)
- [snippet] Papers for Zep (temporal knowledge graph, Jan 2025) and HippoRAG 2 (Feb 2025) exist. — [Zep](https://arxiv.org/html/2501.13956), [HippoRAG 2](https://arxiv.org/html/2502.14802)

### Inferences
- For one user over months, the history will outgrow any local context window, so long context is not an option on 12 GB VRAM; retrieval quality becomes the main lever.
- Keep raw episodes forever as the ground truth; derive facts and summaries as an additional layer, never as a replacement.
- A time-aware graph (the Zep idea: facts with validity periods) is useful for "what was true when", but its benchmark advantage is not established here.

### Gaps
- HippoRAG 2, A-MEM, Mem0 paper, Zep, MemOS, Letta sleep-time compute: methods and numbers were not read. No official repositories were verified for them.
- No newer benchmark beyond LoCoMo/LongMemEval (e.g. BEAM, LoCoMo-Plus) was checked.
- All benchmarks cited are conversational QA, not months-long autonomous agents.

## Neural memory learned at test time

### Takeaway
Titans, MIRAS, Nested Learning/HOPE are research-stage for this purpose. A hobbyist should treat them as experiments, not as the memory foundation.

### Cited Findings
- [3P code] A reproduction of Nested Learning (HOPE, multi-timescale memory blocks, self-modifying Titans) says it aims at checking mechanisms, "not full paper-scale results parity". It shows no paper-comparison numbers on its front page. — [kmccleary3301/nested_learning](https://github.com/kmccleary3301/nested_learning)
- [3P, same] Differentiable online writes are experimental; a 3B-token pilot takes about 52 h on one GPU; the 760M and 1.3B configs use two GPUs. — [repo](https://github.com/kmccleary3301/nested_learning)
- [3P code, snippet] Other unofficial implementations: [neural-memory-reproduction](https://github.com/aryateja2106/neural-memory-reproduction), [HOPE-nested-learning](https://github.com/obekt/HOPE-nested-learning), [titans-miras](https://github.com/jonlukewatts/titans-miras)
- [PP, v2 dated 10 Jul 2026, authors Behrouz, Hashemi, Javanmard, Mirrokni; Google/Cornell] "Language Models Need Sleep" proposes (1) consolidation: add low-rank experts and distil from a smaller model into a larger one; (2) dreaming: RL-generated synthetic curriculum rehearsing new knowledge. Results were not in the part read. — [arXiv 2606.03979](https://arxiv.org/html/2606.03979v2)

### Inferences
- The "dreaming" and distillation pipeline involves RL training of LLMs; its feasibility on 12 GB is unclear.

### Gaps
- Whether official Google code exists for Titans, MIRAS or HOPE was not verified.
- The original Titans/MIRAS/Nested Learning papers, test-time training and sparse memory finetuning were not read. No statement about their results can be made from this research.

## Catastrophic forgetting and loss of plasticity

### Takeaway
A network that keeps training on a changing stream can gradually lose the ability to learn, not only forget. Resetting a few little-used units (continual backprop) or shrink-and-perturb counteracts this; plain Adam is a risk.

### Cited Findings
- [PR version: Nature 632, 2024 ([index](https://ideas.repec.org/a/nat/nature/v632y2024i8026d10.1038_s41586-024-07711-7.html)); numbers read from the preprint] Continual ImageNet binary tasks fell from 89% accuracy early to 77% at task 2000, about the level of a linear network. — [arXiv 2306.13812](https://arxiv.org/html/2306.13812v3)
- [same] Online Permuted MNIST: dead units up to 25% after 800 tasks at step size 0.01. Adam showed the most severe plasticity loss; dropout was worse than plain backprop; online normalisation helped early, then declined more sharply. — [arXiv 2306.13812](https://arxiv.org/html/2306.13812v3)
- [same] L2 limits weight growth but does not fully solve it (more dead units, lower effective rank). Shrink-and-perturb had almost no drop but is sensitive to the noise level. — [arXiv 2306.13812](https://arxiv.org/html/2306.13812v3)
- [Method] Continual backpropagation reinitialises a small fraction of low-utility units, protecting new ones for a maturity period. Official code: [shibhansh/loss-of-plasticity](https://github.com/shibhansh/loss-of-plasticity) — [paper](https://arxiv.org/html/2306.13812v3)
- [PP, v2 6 Dec 2024; University of Alberta] Streaming deep RL without replay buffer, batches or target network works with eligibility traces, an overshooting-bounded step size (ObGD), LayerNorm without learned scale/bias, sparse initialisation, and running observation/reward normalisation. — [arXiv 2410.14606](https://export.arxiv.org/pdf/2410.14606)
- [same] Stream AC beat PPO and SAC by a large margin on DM Control Dog tasks; Stream Q beat DQN in 9 of 15 Atari games and lost in 6. Code: [mohmdelsayed/streaming-drl](https://github.com/mohmdelsayed/streaming-drl) — [paper](https://export.arxiv.org/pdf/2410.14606)

### Inferences
- For a small always-learning network: start from the stream-x recipe (LayerNorm, sparse init, bounded steps), add continual-backprop style recycling, and monitor dead-unit fraction, weight norm and effective rank. The combination itself was not tested in one study read here.
- The normalisation result (online normalisation in the plasticity paper) and LayerNorm in stream-x are different setups; LayerNorm alone should not be considered sufficient.
- Plasticity fixes do not prevent forgetting; replay of stored raw data is still needed.

### Gaps
- Recommended replacement rate and maturity threshold values were in an unread part of the paper.
- Newer 2025-2026 plasticity comparisons were not read. Leads [snippet]: [Plasticine](https://arxiv.org/html/2504.17490v2), [survey 2411.04832](https://arxiv.org/pdf/2411.04832), [streaming RL in robotics](https://arxiv.org/pdf/2609.28807).

## Sleep-inspired algorithms in AI

### Takeaway
Many 2026 proposals use NREM/REM-like phases, but no measured benefit was verified here. Treat "sleep phases" as an engineering schedule that must be A/B tested.

### Cited Findings
- [PP] "Language Models Need Sleep": consolidation by distillation plus "dreaming" by RL-generated rehearsal (details above). — [arXiv 2606.03979](https://arxiv.org/html/2606.03979v2)
- [PP, snippet only, unread] [Wake-Sleep Consolidated Learning](https://arxiv.org/pdf/2401.08623) (2024); [SCM: Sleep-Consolidated Memory with algorithmic forgetting](https://arxiv.org/html/2604.20943v1) (2026); [Phasor Agents, sleep-staged learning](https://arxiv.org/pdf/2601.04362) (2026); [deployment lessons on self-distilled agent memory](https://arxiv.org/pdf/2611.26361) (Nov 2026).
- [PR] The Spens-Burgess replay-to-generative-model loop is the best-grounded offline consolidation model read. — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10963272/)

### Inferences
- "REM-like" generation is the riskiest phase: self-generated text fed back as training or memory can entrench errors.

### Gaps
- No quantitative benefit of generative replay, wake-sleep learning or sleep for LLM agents was verified.

## Forgetting as a feature

### Takeaway
Decay based on recency and frequency (ACT-R style) is the natural candidate, but its human-data support was not verified from a source in this research.

### Cited Findings
- [snippet only] Recent work applies ACT-R modules or decay to AI memory: [arXiv 2505.05083](https://arxiv.org/pdf/2505.05083), [arXiv 2601.18642](https://arxiv.org/pdf/2601.18642), and a practitioner post on [eviction without deletion](https://dev.to/futhgar/eviction-without-deletion-running-an-act-r-decay-policy-for-agent-memory-36hi).

### Inferences
- Background from model knowledge, NOT verified here: ACT-R base-level activation is B_i = ln(sum over past uses j of t_j^(-d)), where t_j is the time since use j and d is usually 0.5. It captures power-law forgetting, practice and recency; the full spacing effect needs extensions.
- Suggestion: decay should lower retrieval rank, not delete data.

### Gaps
- No verified human-data source for power law, spacing or ACT-R parameters.

## What this means for a one-PC build

All items below are SUGGESTIONS unless a link is given. None of this design has been tested as a whole.

**Base principle.** Keep the language model's weights frozen at first. Let "learning" happen mainly in memory (cheap, inspectable, reversible). Add small trainable parts later.

**Stores**
1. Raw event log, append-only, timestamped, with source (seen, heard, done, dreamed). Never rewritten. Raw chunks held up well against extracted memory ([arXiv 2603.02473](https://arxiv.org/html/2603.02473v2)).
2. Episodic index: embedding plus keyword (BM25) index over the log (hippocampal "index").
3. Semantic layer: facts with valid-from / valid-to and links back to source episodes. Contradictions close the old fact and do not erase it (reconsolidation analogue).
4. Optional small neural part (world model, predictor or policy) with a replay buffer.
5. Skills/procedures as versioned text or code.

**When to save.** Log everything cheap. Set a salience tag at write time from: prediction error (how badly the predictor expected it), explicit user importance, reward or failure, novelty (distance to nearest stored episode). Salience controls replay priority, not whether the raw entry exists.

**Retrieval.** Hybrid search plus reranker first (the measured gain: [arXiv 2603.02473](https://arxiv.org/html/2603.02473v2)). Then an untested blend:
score = w1·rerank + w2·sigmoid(B_i) + w3·salience, with B_i = ln(sum t_j^-0.5) (formula unverified, see above). Start with w1 dominant (e.g. 0.8 / 0.1 / 0.1) and tune on your own test questions. Count a use only when the memory was actually helpful, otherwise popular errors reinforce themselves.

**Sleep cycle (nightly job, GPU free)**
1. Snapshot everything (rollback point).
2. NREM-new: replay today's high-salience episodes; extract facts, link entities, write summaries with source links.
3. NREM-old: separate block replaying older, important or weakly used memories, alternating with block 2 (motivated by [Chang et al. 2025](https://pubmed.ncbi.nlm.nih.gov/39743590/), mouse data).
4. Train the small network on a mix of new and old replay.
5. REM-like: recombine memories into hypotheses or simulated situations. Store them marked "dreamed"; never promote to fact without real-world confirmation.
6. Downscale/prune: recompute activations, archive low ones, merge duplicates (homeostasis analogue). No deletion of raw data.
7. Wake test: fixed set of old and new questions/tasks. If old scores drop, roll back.

**Plasticity protection (trainable parts only).** LayerNorm, sparse init and bounded step size ([stream-x](https://export.arxiv.org/pdf/2410.14606)); recycle low-utility units or use shrink-and-perturb; do not rely on default Adam or dropout ([Dohare et al.](https://arxiv.org/html/2306.13812v3)). Log dead units, weight norm and effective rank weekly. Keep frozen checkpoints.

**Practicality.** Stores 1-3 and the sleep job are straightforward on 12 GB VRAM and 64 GB RAM with Python (run model and training at different times). A small streaming or replay-trained network is feasible. Full Nested Learning / self-modifying LLM training is a research project, not a base ([repo hardware notes](https://github.com/kmccleary3301/nested_learning)).

**Pitfalls**
- Trusting LoCoMo/LongMemEval leaderboards; build your own tests from your own logs.
- Summaries of summaries drifting from the truth.
- Dreams or model guesses stored as facts.
- Nightly fine-tuning of the LLM with no rollback or regression test.
- Unbounded growth of duplicates that crowd out retrieval.
- Text from the internet entering memory as instructions (memory poisoning): store its origin and treat it as data.
- Months of runtime without backups.
