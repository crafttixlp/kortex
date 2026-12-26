# Newest work (late 2025-2026): integrated brain-like AI, sleep consolidation, continual learning
Checked 26 Dec 2026. Target: one PC with 12 GB VRAM; base training may use a rented GPU. 28 web calls used (limit). Numbers come from page extracts produced by the fetch tool, so re-check any figure against the PDF before quoting it. "Partly/yes on one PC" is my estimate unless the paper states hardware.

## 1. Language Models Need Sleep (Behrouz et al.)
- What: "Sleep" = distil a smaller model's memories into an expanded larger one, then "dream" (RL-generated rehearsal data). https://arxiv.org/abs/2606.03979v2
- Evidence: preprint.
- Math, Qwen3-8B, average@16 (AIME-24/25/HMMT-25): Sleep 79.2/69.0/46.1; best baseline OPSD 76.6/67.4/45.1; base 73.8/68.1/42.4. Qwen3-1.7B: 53.2/40.2/29.3 vs OPSD 51.6/40.0/28.1. So +0.2 to +2.6 points over OPSD: small.
- Knowledge incorporation (SQuAD, no context): 48.9/46.2 (single passage/continual) vs SEAL 46.7/43.2, base 31.9. Without dreaming: 35.7/36.2.
- Few-shot reasoning (Llama-3.2-1B, 8 held-out tasks): 80% vs SEAL 72.5%, TTT 10%.
- Limits: compute hardware and code not mentioned in the extracts; no limitations section seen; SFT is 4x more step-efficient (though slower in wall-clock to the same score). Several long-context/continual results are figures only.
- PC: partly (1-2B scale with LoRA plausible; 8B training unlikely on 12 GB). Code: none found.
- Verdict: side experiment (copy the dreaming idea).

## 2. SCM: Sleep-Consolidated Memory
- What: external memory graph with working memory, NREM consolidation, REM dreaming, value-based forgetting. https://arxiv.org/html/2604.20943
- Evidence: preprint, own 8-test suite only.
- 22 facts over 10 turns: recall 22/22 with 24 stored items; no-forget graph 22/22 with 72; vector DB 19/22 with 55; 7-slot FIFO 8/22.
- Limits: toy scale; REM dreaming and Self-Model showed NO measurable benefit; noise-removal figures conflict (90.9% vs 45/50); forgetting formula had a bug at first; slows beyond ~10k concepts.
- Code: not public. Hardware: MacBook Air M1, 8 GB, no GPU.
- PC: yes. Verdict: ignore the results; the value-weighted forgetting idea is cheap to reimplement.

## 3. Wake-Sleep Consolidated Learning (WSCL)
- What: wake/NREM/REM phases added to rehearsal-based image continual learning. https://arxiv.org/html/2401.08623
- Evidence: page labelled preprint (submitted 2024, so older than the window).
- Class-incremental final accuracy: CIFAR-10, ER-ACE, buffer 200: 59.98 -> 71.15; DER++: 57.35 -> 63.97. Tiny-ImageNet1/2, ER-ACE, buffer 500: 32.10 -> 41.25. Joint-training bound CIFAR-10 85.15.
- Ablation (Tiny-ImageNet1/2, ER-ACE): wake only 4.70, +REM 25.68, +NREM 27.61, full 35.68.
- Limits: ResNet-18 vision only; dreaming uses external datasets, not generated experience; forgetting metric mixed (worse in some cells). No code URL on page.
- PC: yes. Verdict: side experiment (best ablation evidence that separate sleep phases add something).

## 4. BMAM (brain-region multi-agent memory)
- What: LLM memory split into hippocampus, amygdala, prefrontal etc. https://arxiv.org/html/2601.20465
- Evidence: preprint, external benchmarks.
- LoCoMo 78.45% vs re-run MemOS 73.90, Mem0 64.57. But LongMemEval 67.6 vs MemOS 77.8, Memobase 72.4; PersonaMem 48.9 vs Memobase 58.9.
- Ablation (N=199): removing hippocampus 77.39 -> 52.76 (only significant effect). Removing prefrontal or temporal module IMPROVES score (+5.0, +4.0). Amygdala -2.0, basal ganglia -0.5.
- Limits: gpt-4o-mini and cloud embeddings; some baseline numbers copied from papers.
- Code: https://github.com/innovation64/BMAM
- PC: partly (would need local LLM; numbers will differ). Verdict: ignore the architecture; keep the lesson: one good episodic store does the work.

## 5. HippoRAG 2
- What: knowledge-graph + PageRank retrieval modelled on hippocampal indexing. https://arxiv.org/html/2502.14802
- Evidence: preprint as fetched (I believe ICML 2025, not verified here).
- QA F1 (Llama-3.3-70B reader) vs best embedding baseline NV-Embed-v2: MuSiQue 48.6 vs 45.7; 2Wiki 71.0 vs 61.5; HotpotQA 75.5 vs 75.3. Original HippoRAG 71.8 on 2Wiki.
- Limits: gain mainly on multi-hop; indexing needs LLM calls over all text; recall table and costs not seen.
- Code: https://github.com/OSU-NLP-Group/HippoRAG
- PC: partly (smaller local LLM for indexing). Verdict: side experiment; use when questions need linking facts, plain embeddings first.

## 6. Global workspace
### 6a. Attention over a multimodal global workspace
- https://arxiv.org/html/2602.08597 . Preprint. Small selector (4.5k / 0.06M params) picks which modality enters a frozen workspace.
- MM-IMDb macro-F1: 65.34 vs 60.41 random fusion; CLIP version 53.48 vs 50.00. Comparators CoMM 62.00, GMU 54.10 (authors: not strictly comparable). ~7.5e14 vs >4.7e15 training FLOPs (CoMM).
- Limits: static paired data only. Code: https://github.com/RolandBERTINJOHANNET/GW_attention
- PC: yes. Verdict: side experiment (most concrete workspace building block).
### 6b. GWT ablation in small gridworld agents
- https://arxiv.org/html/2512.19155v1 . Preprint (Dec 2025).
- Conjunction task success 99.5% (4 slots), 28.1% (2), 0% (0); baselines near chance BY DESIGN (cues only reachable through workspace). Behaviour cloning, fixed slots, no code; paper internally inconsistent on p/g values.
- Verdict: ignore as evidence of benefit; useful as a test design.
### 6c. Pre-registered audit of 25 "cognitive modules" in an LLM agent
- https://arxiv.org/pdf/2610.41604 . Preprint.
- 18 of 25 modules (incl. areas such as workspace/ToM/dopamine claimed in docs) never reach output; the other 7 only partly, none control the flow. Positive control: wiring a gate in cut test MSE 2.61 -> 1.26 (task matched to mechanism, single run). Audit archive: Zenodo 10.5281/zenodo.23433900.
- Verdict: use now as a rule: every module needs an on/off ablation proving it changes behaviour.

## 7. Digital Consciousness Model
https://arxiv.org/abs/2601.17060 (preprint). The probabilistic multi-theory assessment finds the evidence is against 2024 LLMs being conscious, but not decisively; the evidence against them is much weaker than against simpler AI systems. Not useful for building; verdict: ignore.

## 8. Sparse memory finetuning and Nested Learning
### 8a. Sparse Memory Finetuning (Meta / Berkeley, Oct 2025)
- https://arxiv.org/html/2510.15103v1 . Preprint.
- NaturalQuestions F1 drop after learning new facts: SMF 11%, LoRA 71%, full finetuning 89%, at matched acquisition.
- Limits: 1.3B model with a special 1M-slot memory layer (must be in the base model); factual QA only; no code URL, no hardware.
- PC: partly (needs own base training or an implementation). Verdict: side experiment, high interest.
- Follow-up https://arxiv.org/pdf/2604.05248 (Qwen-2.5-0.5B): results only in plots, no code link despite "open-source" claim. Ignore for now.
### 8b. Nested Learning / HOPE
- https://arxiv.org/pdf/2512.24695v1 ; blog https://research.google/blog/introducing-nested-learning-a-new-ml-paradigm-for-continual-learning/?app=1
- Evidence: preprint/vendor research (a copy also appears on openreview; venue not checked).
- From scratch: 760M params/30B tokens, average 52.28 vs Titans 51.68, Transformer++ 50.11; 1.3B/100B tokens 58.04 vs 56.82. Transformer wins short in-context recall (SWDE 71.4 vs 65.9) and some needle tests (MK-NIAH 16K: 61.4 vs 14.8).
- Limits: authors say forgetting is not solved; higher memory use; optimizer slower than Muon.
- Code: no official code seen. Unofficial reimplementation (not evaluated): https://huggingface.co/smallhours19/nested-learning-hope
- PC: partly (tiny versions only; 30B-token training needs serious rented compute). Verdict: side experiment; do not base the project on it.

## 9. Thousand Brains: Monty
- What: sensorimotor learning with reference frames, no backprop. https://arxiv.org/html/2507.04494
- Evidence: preprint; authors' own comparison.
- YCB 77 objects (simulation): 98.6% seen rotations, 93.0% novel, 88.1% noise+novel, 73.1% recoloured. 1 view per object ~50% vs ~30% from-scratch ViT; 8 views ~88% but 46 deg rotation error.
- Compute: training FLOPs reported as orders of magnitude below ViT (~528,000,000x vs pretrained ViT route). Continual: stays strong over 77 sequential one-object tasks while ViT forgets; ~4M vs ~86M params (exact accuracies in figures).
- Limits: isolated objects in Habitat; authors call it nascent; FLOP ratios compare very different pipelines.
- Code: https://github.com/thousandbrainsproject/tbp.monty ; experiments https://github.com/thousandbrainsproject/tbp.tbs_sensorimotor_intelligence
- PC: yes (likely CPU-friendly; hardware not seen). Verdict: side experiment for 3D object learning; not a general brain.

## 10. AXIOM / active inference
- https://arxiv.org/abs/2505.24784 . Preprint from mid-2025, vendor (VERSES). Claims to master Gameworld games within 10,000 steps with fewer parameters than deep RL, no gradients. Comparison numbers not in the abstract.
- Vendor validation report: https://www.verses.ai/hubfs/images/blog/2025-05%20Gameworld/Soothsayer%20VERSES%20Axiom%20Technical%20Validation%20Report.pdf (not opened).
- Independent replication: none surfaced in one search (not proof that none exists).
- PC: probably yes. Verdict: ignore until replicated; simple 2D games do not transfer to Minecraft-like 3D.

## 11. Memory consolidation in deployed agents
### 11a. https://arxiv.org/abs/2611.26361 (preprint; IBM deployment, library altk-evolve)
- AppWorld: DeepSeek-V3.2 +9.5 task points with all 191 guidelines; gpt-oss-120b 39.9% -> 51.2% (all 199) -> 55.4% (about 29 selected, 2 runs).
- Lessons: tune memory size per model (weak models want less); a high-support rule can backfire; consolidation can silently drop provenance; a swallowed API error can fail all tasks with a plausible log. Costs not reported on the page.
- Verdict: use now.
### 11b. https://arxiv.org/abs/2611.38898 (preprint, exploratory)
- Note: this is about CODE consolidation by coding agents, not memory consolidation. Cost 1.84-2.25x credits; extension completed 16/21 with read-only review vs 8/21 with consolidation. Verdict: ignore for the brain design.

## 12. Extra find: longitudinal agent-memory evaluation
- https://arxiv.org/pdf/2607.21962 . Preprint; authors evaluate their own tool (Veracium, MIT): https://github.com/veracium-ai/Veracium
- Accuracy weeks 3/6/9: curated summary 81.2/79.6/78.4; vector 75.3/68.8/74.7; graph 75.9/79.0/90.4; layered hybrid 80.2/85.8/93.2; full history 82.4/85.8/88.9; none ~16.
- Short horizon: full history 97.9, hybrid 96.8, vector 91.0. Tokens per question: vector ~677, hybrid ~1,807, full 2.8-5.2K.
- Limits: synthetic data, 6 users, one answerer model, winner changes with judge; hybrid was tuned on the short test.
- Lesson: rankings flip with time; a summary that evicts loses early facts. Keep raw episodes; test over weeks.
- PC: yes. Verdict: use now (the test design; the tool optionally).

## Seen only as titles (not evaluated, do not cite as evidence)
PATH-Bench https://arxiv.org/pdf/2608.01149 ; Always-On Agents survey https://arxiv.org/pdf/2606.30306 ; HiCL https://arxiv.org/html/2508.16651v3 ; V-JEPA intuitive physics https://arxiv.org/pdf/2502.11831 (early 2025). Searches for "artificial hippocampus" and "developmental AI world model" produced no 2026 result I could verify as a measured breakthrough within the budget. World models for 3D/Minecraft remain unresearched in this note.

## Bottom line for the build
Use now: (1) raw episodic log + retrieval as core; (2) offline "sleep" job that adds summaries/graph without deleting raw data; (3) ablation switch per module; (4) multi-week memory test.
Side experiments: dreaming/replay with LoRA on a 1-2B model; sparse memory layer; WSCL-style phases; GW attention selector; Monty.
Hype or unproven: brain-region agent zoos, "REM dreaming" in external memory stores, consciousness/self-model modules, HOPE as a ready-made solution, AXIOM's claims without replication.
