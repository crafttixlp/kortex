# Grundlagen geprüft (Stand 26.12.2026)

Method: 24 web calls (budget used up). Page readings come from a fetch tool that summarises pages with a small model, several from stored copies; long pages only partly read (first 100k characters). Re-check exact formulas/wording before quoting. PubMed page for item 1 could not be read; NCBI E-utilities blocked by network settings.

Status: OK = read in source; PARTIAL = part read; OPEN = unverified (do not present as checked).

## 1. Cogitate adversarial collaboration: OK
- https://pmc.ncbi.nlm.nih.gov/articles/PMC12137136 ; Nature 642(8066):133-142, 30 Apr 2025; peer-reviewed.
- n = 256 (fMRI 120, MEG 102, iEEG 34).
- Outcome: fits some predictions of both IIT and GNWT, substantially challenges key tenets of both. No winner.
- IIT for: duration-tracking sustained posterior activity (only small subset of electrodes). Against: predicted sustained content-specific posterior synchronisation absent (the most direct challenge); no sustained orientation representation.
- GNWT for: category information in PFC independent of task; PFC onset responses. Against: no PFC "ignition" at stimulus offset; no PFC identity representation; orientation only in MEG (possible leakage); predicted phasic PFC connectivity challenged.
- Not checked: bioRxiv preprint, Max Planck press release.

## 2. Keramati & Gutkin, homeostatic RL: OK
- https://pmc.ncbi.nlm.nih.gov/articles/PMC4270100 ; eLife 3:e04811, published 2 Dec 2014; peer-reviewed. (elifesciences.org page did not load without JavaScript.)
- Drive (Eq. 1): D(H_t) = ( sum_{i=1..N} |h*_i - h_{i,t}|^n )^(1/m). H* = setpoint, H_t = internal state.
- Reward (Eq. 2): r(H_t,K_t) = D(H_t) - D(H_{t+1}) = D(H_t) - D(H_t + K_t), K_t = effect of the outcome on internal state. I.e. reward = drive reduction.
- Condition: n > m > 1.
- Caveat: the tool also reported "m=n=1 gives Euclidean distance". Mathematically Euclidean is m=n=2; treat that remark as a reading error, do not use.

## 3. ACT-R activation and forgetting: PARTIAL
- https://arxiv.org/pdf/1306.0125 ; preprint/outsider overview, NOT peer-reviewed.
- Eq. 4: B(t) = ln( sum_k t^(-d_k) ) + B (sum over past uses; t = elapsed time in the usual reading; B constant). Usual form B_i = ln(sum_j t_j^-d) is consistent; add the optional constant.
- d = 0.5 default: OPEN (source gives no value).
- Power law of forgetting in human data: OPEN. Anderson & Schooler 1991, Wixted, Murre & Dros 2015 not opened.
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3259266 (Schneider & Anderson 2011, Cogn Psychol) only confirms that base-level activation reflects frequency and recency, citing Anderson & Schooler 1991.

## 4. Complementary learning systems: OK
- https://web.stanford.edu/~jlmcc/papers/KumaranHassabisMcClelland16FinalMS.pdf ; author manuscript of Kumaran, Hassabis, McClelland 2016, Trends Cogn Sci (peer-reviewed journal).
- Neocortex builds structured knowledge gradually; hippocampus learns individual experiences fast.
- Hippocampal replay, interleaved with other experiences, integrates new information into neocortex without disrupting old knowledge.
- Updates: replay can be weighted toward rewarding/surprising events; neocortex can learn fast when information fits existing schemas (so "cortex = always slow" is too strong); links to experience replay in deep RL.

## 5. Synaptic homeostasis (SHY): PARTIAL
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3317003/ ; M. G. Frank, Neural Plasticity 2012:264378, 28 Feb 2012; peer-reviewed critical review.
- SHY: wake brings net synaptic strengthening, sleep (esp. NREM slow waves) net weakening.
- Criticism: cellular mechanism unclear; so broad that almost any weakening counts; some molecular markers would favour upscaling in sleep; slow-wave downscaling evidence called equivocal; circadian/temperature/corticosterone confounds; function untested in vivo.
- REM: review describes REM as favouring potentiation.
- OPEN: no 2024-2026 review read; Tononi & Cirelli originals not opened. Do not call the 2012 critique "current".

## 6a. Vector-HaSH: OK (model claims), PARTIAL (code)
- https://cenl.ucsd.edu/psych506A/papers/Chandra-sharma-Chaudhuri-Fiete+Episodic-associative-spatial-scaffolds+Nature+2025.pdf ; Chandra et al., Nature 2025 (received 28 Nov 2023, accepted 13 Nov 2024); peer-reviewed. Copy is an early-proof version without online date.
- Grid-cell scaffold separated from content storage: no Hopfield-style memory cliff, graceful trade-off items vs detail; sequence memory; spatial inference on new paths; less catastrophic forgetting. These are model simulations, not proof the brain works this way.
- Code statement: "available at https://github.com/FieteLab" (organisation, not a specific repo). A third-party index lists FieteLab/VectorHaSH: https://relatedrepos.com/gh/FieteLab/VectorHaSH (repo itself not opened).

## 6b. Tolman-Eichenbaum Machine: PARTIAL
- Code exists: https://www.github.com/djcrw/generalising-structural-knowledge ; TensorFlow (1.9 / 2.3), contact James Whittington, no licence shown (check before reuse). A separate PyTorch version by J. Bakermans is mentioned.
- Paper (Cell 2020; https://pmc.ncbi.nlm.nih.gov/articles/PMC7707106/) seen in search only, not opened: its claims are OPEN.

## 7. 86 billion neurons, about 20 W: OPEN
- Azevedo et al. 2009 and a 20 W source not opened.

## 8. Working memory about 4 items (Cowan): OPEN
- Not opened.

## 9. Dopamine: PARTIAL (existence only)
- Masset et al., "Multi-timescale reinforcement learning in the brain", Nature 642(8068), 2025, DOI 10.1038/s41586-025-08929-9 (from listing URL: https://ideas.repec.org/a/nat/nature/v642y2025i8068d10.1038_s41586-025-08929-9.html ; lab page https://uchidalab.hsites.harvard.edu/publication/multi-timescale-reinforcement-learning-brain).
- Dabney et al. 2020, "A distributional code for value in dopamine-based reinforcement learning": https://uchidalab.hsites.harvard.edu/publications/distributional-code-value-dopamine-based-reinforcement-learning
- Neither page opened: findings OPEN.

## 10. Butlin, Long et al. indicators paper: PARTIAL (title only)
- "Identifying indicators of consciousness in AI systems": https://researchonline.lse.ac.uk/id/eprint/130322 and https://escholarship.org/uc/item/9wp8t1n8 (search listings, not opened).
- Journal, year, volume, main message: OPEN.

## 11. Attention schema theory (Graziano): OPEN
- No source opened.

## 12. Predictive processing review: OPEN
- No source searched or opened.
