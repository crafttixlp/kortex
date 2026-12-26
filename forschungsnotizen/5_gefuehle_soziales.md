# Emotion, drives, curiosity, development, self and social cognition for artificial agents (state: 26 Dec 2026)

Method: 24 web calls used (budget exhausted). Page contents came through a summarising fetch tool, so check key numbers against the originals before quoting. "Recalled" = model background knowledge, NOT verified in this session. "Title only" = URL appeared in search results but was not opened.

## 1. Emotion: theories and computational models

### Takeaway
No emotion theory has been shown to win. The best human-data support found is for reinforcement-learning accounts linking reward prediction errors (RPE) to mood; active-inference emotion models are weakly validated.

### Cited Findings
- Computational affect models do not map cleanly onto basic-emotion, appraisal or constructivist (core affect: valence, arousal) theories; it is unclear which theory current models support, and each theory would need to be built and tested separately. Peer-reviewed review, 2 Jul 2025; moderate. — [Benrimoh et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC12315682/)
- Same review: RL has the strongest support (reduced reward sensitivity in anhedonia across six datasets, nearly 400 sessions; mood-happiness finding replicated in 18,420 people). Active inference "suffers from a lack of empirical validation and replication". The hierarchical Gaussian filter is consistent but tested in fewer people. Scope is computational psychiatry, not agent design. — [same](https://pmc.ncbi.nlm.nih.gov/articles/PMC12315682/)
- Eldar, Rutledge, Dolan, Niv: mood as a running signal of prediction-error momentum. Peer-reviewed theory paper, Trends Cogn Sci, Jan 2016. Learning rules (normative proposal): value v ← v + η(r − v); momentum m ← m + η′((r − v) − m); mood-biased value update v ← v + η(f·m + r − v). — [Eldar et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4703769)
- Same paper, empirical basis: momentary happiness = baseline + exponentially decayed (factor γ) sums of certain rewards, expected values and RPEs, with RPE weighted above expected value (Rutledge 2014, smartphone n=18,420). A $7 win/loss changed mood and biased later reward responses in less emotionally stable people (n=28 per group, small). The depression/bipolar extensions are hypotheses. — [same](https://pmc.ncbi.nlm.nih.gov/articles/PMC4703769)
- EMA (Marsella and Gratch 2009) models emotion as arising from appraisal-driven updating. A May 2025 single-author preprint surveying this and other architectures reports no human-data validation in the part read; its own architecture is a thought experiment. Weak. — [Borotschnig](https://arxiv.org/html/2505.01462v2)
- A review of computational appraisal models by Marsella, Gratch and Petta exists (title only). — [link](https://people.ict.usc.edu/gratch/public_html/papers/MarGraPet_Review.pdf)

### Inferences
- For a builder, "best validated" (RPE to mood) covers only valence/mood. It does not give discrete emotions such as guilt or jealousy.
- Appraisal (goal relevance, goal congruence, control, agency) is the most practical way to generate discrete emotion labels in code, but this is an engineering argument, not a validation result.
- Simulated emotion variables are functional control states; none of these sources shows they produce felt experience.

### Gaps
- OCC and WASABI: no source opened (OCC = appraisal rule taxonomy, WASABI = Becker-Asano's valence/arousal-type simulation; both recalled).
- Constructed emotion / interoceptive inference (Barrett, Seth) and basic emotion theory: no primary source opened.
- No head-to-head human validation of EMA vs OCC vs WASABI found (not exhaustively searched).

## 2. Homeostasis and drives

### Takeaway
Homeostatically regulated RL (HRRL) is the clearest formal drive model; its deep-RL extensions are still research prototypes, mostly preprints.

### Cited Findings
- Yoshida, Sprekeler, Gutkin (preprint, 7 Jul 2025): HRRL keeps internal states in range through learned predictive control, yields anticipatory regulation and risk aversion, and extension to deep RL could support autonomous exploration and hierarchical behaviour (forward-looking claim). — [arXiv 2507.04998](https://www.arxiv.org/abs/2507.04998)
- Foundation: Keramati and Gutkin, eLife, Dec 2014, peer-reviewed (not opened in this session). — [eLife 04811](https://elifesciences.org/articles/04811)
- Further work, titles only: continuous-time HRRL (preprint 2401.08999, Jan 2024) — [arXiv](https://arxiv.org/pdf/2401.08999); curiosity-driven RL with homeostatic regulation (2018) — [arXiv](https://arxiv.org/pdf/1801.07440)

### Inferences
- Recalled from Keramati and Gutkin: drive D(H) = (Σ|h*ᵢ − hᵢ|ⁿ)^(1/m), with setpoint h*; reward = D(before) − D(after). Verify against the eLife paper before printing.
- This works without any neural training: it can score actions directly.

### Gaps
- No verified 2024-2026 benchmark showing hypothalamus-like multi-drive deep agents are robust, or human-like. No human validation for multi-drive agents found.

## 3. Curiosity

### Takeaway
Learning progress (change in prediction error) is the best candidate with human evidence and resistance to unlearnable noise; whether to use its signed or absolute value is disputed.

### Cited Findings
- Human study, peer-reviewed (Nature Communications 2021): "Humans monitor learning progress in curiosity-driven exploration" (Ten et al.; page not opened, only title and journal record seen). — [PMC8514490](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8514490/)
- Poli et al. (2024 review) promote learning progress, the decrease of prediction error over time, as a key mechanism of exploration, while noting limits. — [comment paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC11664492/)
- A published comment (c. late 2024) argues signed progress makes an agent avoid options that become harder to predict; the absolute value also re-explores after task changes or forgetting, citing human studies. Theoretical critique; moderate. — [same](https://pmc.ncbi.nlm.nih.gov/articles/PMC11664492/)

### Inferences
- Raw novelty or prediction error gets captured by random sources (noisy-TV problem, recalled). Learning progress avoids this in principle because pure noise yields no sustained progress; finite-sample fluctuations still do with the absolute variant, so smoothing and a threshold are needed.
- Autotelic agents (Oudeyer and colleagues: agents that invent and pick their own goals, choosing by learning progress) fit a persistent Minecraft character well (recalled).

### Gaps
- Empowerment, information gain, novelty (ICM, RND): no sources gathered; no comparative evidence to report.
- No 2025-2026 autotelic-agent primary source opened.

## 4. Development: does a childhood-like curriculum help?

### Takeaway
Child-view data can teach a small model some word-object links, but I found no verified evidence that developmentally ordered training beats shuffled training in a way that matters for a hobby build.

### Cited Findings
- CVCL (Vong et al., Science, peer-reviewed; date recalled: Feb 2024) was trained from scratch on one child's head-camera video (6-25 months) with parental speech: about 200 h, 600,285 frames, 37,500 utterances. — [Ke et al. re-analysis](https://arxiv.org/pdf/2501.05205)
- Re-analysis (arXiv v5, Jun 2025; venue unverified): 4-way accuracy of vanilla CVCL 36.18% in-vocabulary (chance 25%) vs 97.42% for a CLIP-ResNet50 (all words); a neuron-selection readout raised CVCL to 79.50%, but covers at most 31 classes. It does not test ordered vs shuffled data. — [arXiv 2501.05205](https://arxiv.org/pdf/2501.05205)
- Title only: "Dialogue Is Not Enough to Make a Communicative BabyLM (But Neither Is Developmentally Inspired Reinforcement Learning)" (preprint, Oct 2025), a negative result by its title. — [arXiv](https://arxiv.org/pdf/2510.20358)
- Title only: infant-view-trained models said to better predict infant visual cortex (CCN 2025 abstract). — [abstract](https://2025.ccneuro.org/abstract_pdf/O'Doherty_2025_Models_trained_infant_views_predictive_infant.pdf)

### Inferences
- Practical version of "childhood": staged environments, stage-dependent learning rates (higher plasticity early) and curiosity-driven goal selection on top of pretrained models. Do not train language or vision from scratch.

### Gaps
- Critical periods in artificial networks, developmental robotics reviews, BabyLM challenge results: not verified.

## 5. Personality and generative agents

### Takeaway
Grounding an LLM in rich personal data improves individual simulation but leaves distortions; personas drift over long chats and prompt-level fixes only slow it.

### Cited Findings
- Park et al., 1,052 US adults, two-hour AI-led interviews (arXiv v4, 16 Nov 2026, title now "AI Simulations Grounded in Rich Self-Reports..."; preprint as far as the page shows). General Social Survey item accuracy: demographics 60.4%, interview 69.4%, survey 69.3%, both 72.8%, fine-tuned open-weight model 75.2%; humans' own two-week retest 79.5%. — [arXiv 2411.10109](https://arxiv.org/abs/2411.10109)
- Same: rich data improved Big Five prediction but not incentivised economic-game choices; models stayed "hyper-rational"; distortions reduced, not removed. The widely quoted "85%" is an older normalised figure from earlier versions; do not mix it with these. — [same](https://arxiv.org/abs/2411.10109)
- Persona drift (preprint, 21 Sep 2026): 1,200 conversations of 28 turns, four LLMs. All interventions slowed drift, none stopped it. Reduction of decline: full persona re-injection 35-38%, short reflective reminder 22-27%, behaviour-specific correction from a monitor model 87% (confounded with extra context and the monitor). Adaptive timing no better than fixed (p=.769). LLM judges only, one ADHD persona scenario; weak-moderate. — [arXiv 2609.24532](https://arxiv.org/pdf/2609.24532)
- Titles only: persona drift in long agentic sessions — [ContextEcho](https://arxiv.org/html/2605.24279v3); two-way multi-turn sycophancy — [SwayBench](https://arxiv.org/pdf/2612.02296); "attractor states" in multi-turn chats — [arXiv](https://arxiv.org/pdf/2606.30571)

### Inferences
- Keep personality outside the LLM as stored numbers and episodic memories; change traits slowly from events; re-inject a short state each turn and check output against it.
- Against sameness and sycophancy: distinct life histories per character, own goals that can conflict with the user's wish, decisions (yes/no/refuse) made by the drive system before the LLM phrases them.

### Gaps
- Generative Agents (Park et al. 2023; memory stream, retrieval by recency/importance/relevance, reflection, planning: recalled), Project Sid (Altera, Minecraft, 2024 preprint/vendor work: recalled) and 2025-2026 social simulations: no source opened. No numbers reported for them.

## 6. Self-model, metacognition, theory of mind

### Takeaway
LLMs often predict others' beliefs or actions well on benchmarks but frequently fail to act well on that prediction.

### Cited Findings
- Riemer et al., position paper, ICML 2025 (peer-reviewed): benchmarks mostly test "literal" ToM (predicting), not "functional" ToM (adapting to the partner). — [arXiv 2412.19726](https://arxiv.org/pdf/2412.19726)
- Same, repeated games, regret per step (lower better): against a fixed-action partner on average, a simple tabular learner 0.083 (ToM accuracy 97.4%); LLaMA-2-70B-Chat 0.857 (92.1%); Mixtral 8x7B 0.542 (96.7%). — [same](https://arxiv.org/pdf/2412.19726)
- Same: a distilled reasoning model (DeepSeek-R1-Distill-Qwen-32B) matched or beat the tabular learner against some simple partners but was far worse against tit-for-tat (iterated prisoner's dilemma 4.789 vs 0.248). Older/mid-size models; frontier models of late 2026 may differ. — [same](https://arxiv.org/pdf/2412.19726)
- Related, titles only: [Re-evaluating ToM evaluation in LLMs, Phil Trans R Soc B](https://royalsocietypublishing.org/rstb/article/380/1932/20230499/235070/Re-evaluating-Theory-of-Mind-evaluation-in-large); [TACL paper on alleged ToM](https://direct.mit.edu/tacl/article/doi/10.1162/TACL.a.807/139077/What-Do-You-Mean-Exploring-the-Alleged-Theory-of)

### Inferences
- Keep an explicit per-person record (what they know, want, like; with confidence) and update it in code; use the LLM to extract evidence from text, not as the sole memory of the other.

### Gaps
- Attention schema theory, confidence estimation/metacognition, Bayesian ToM, ToM networks: not searched. Recalled only: Graziano's attention schema (a simplified model of own attention); Baker/Tenenbaum Bayesian ToM (infer goals and beliefs by inverting a planner); ToMnet (DeepMind 2018).

## 7. Safety, law, ethics

### Takeaway
Heavier companion use goes with worse social and dependence outcomes (causality only partly established); EU chatbot disclosure already applies since 2 Aug 2026.

### Cited Findings
- MIT Media Lab/OpenAI four-week RCT (arXiv v2, 2 Oct 2025; OpenAI co-authors), n=981, 3×3 text/voice by conversation type: no significant condition effect on loneliness. Across conditions, more daily use went with more loneliness, less socialising, more dependence and problematic use (correlational). Personal conversations were linked to slightly lower dependence (p=.05) and problematic use (p=.04) than open-ended ones. — [Fang et al.](https://arxiv.org/pdf/2503.17473)
- Character.AI longitudinal survey (preprint v3, 20 Oct 2026): 1,182 at baseline, 439 after about 12 months (37.1%). Greater engagement went with less in-person interaction (β=−0.17) and, indirectly, lower well-being (indirect about −0.02 to −0.03). Observational, small effects, high attrition. — [Zhang et al.](https://arxiv.org/pdf/2609.07243)
- Law-firm summary (3 Aug 2026; secondary source): Digital Omnibus on AI, Regulation (EU) 2026/1744, published 24 Jul 2026, in force 27 Jul 2026. Art. 50 chatbot disclosure and deepfake labelling apply from 2 Aug 2026 for new systems; systems already on the market have until 2 Dec 2026 for Art. 50(2) machine-readable marking. New Art. 5 bans (nudifiers, CSAM generation) apply from 2 Dec 2026. High-risk deadlines moved to Dec 2027 / Aug 2028. — [Cooley](https://cdp.cooley.com/digital-ai-omnibus-delays-key-deadlines-introduces-new-rules/)
- Long, Sebo et al., "Taking AI Welfare Seriously", preprint Nov 2024 (content not opened). — [arXiv 2411.00986](https://arxiv.org/pdf/2411.00986). A 2026 preprint proposes a framework for assessing AI consciousness (title only). — [arXiv 2609.35618](https://arxiv.org/pdf/2609.35618)

### Inferences
- Recalled, verify on EUR-Lex: Art. 5(1)(a)-(b) bans manipulative or deceptive techniques and exploitation of vulnerabilities (age, disability, social/economic situation) causing significant harm, applying since 2 Feb 2025. The Act's private-use exemption covers personal non-professional use; an app given to others may not fall under it. GDPR and, for minors, extra care would also matter. Austria applies the AI Act directly.
- Recalled gist of Long et al.: there is a realistic, uncertain possibility that some near-future AI is conscious or agentic enough to matter morally; acknowledge it, assess, prepare policies. It does not claim current systems are.
- Builder should not claim the system "really feels", is conscious, or is human; "simulated needs and feelings" is accurate. Avoid building suffering-like states without bounds.

### Gaps
- No official EUR-Lex/Commission page opened; Austrian national implementation not checked. No RCT on minors. No Trends in Cognitive Sciences consciousness-indicator paper verified.

## What this means for a one-PC build (all SUGGESTIONS, not validated as a whole)

1. **Needs** (0..1, each with setpoint and decay per hour): energy/rest, social contact, competence, curiosity, safety (Minecraft: health, hunger). Drive D = sum of weighted squared deficits; reward = D_before − D_after (HRRL-inspired). Action choice: softmax over expected drive reduction plus curiosity bonus.
2. **Emotion, three layers**: (a) surprise δ = r − v per goal/person/activity, v ← v + η·δ; (b) mood m ← m + η′(δ − m), clipped to [−1,1], decaying to the personality baseline, biasing perceived reward r + f·m with small f (Eldar; cap it to avoid spirals); (c) short appraisal episodes from goal congruence, who caused it, control and certainty, mapped to labels (joy, anger, fear, sadness, pride, gratitude) with intensity and decay, plus arousal. Only (b) rests on human data.
3. **Curiosity**: per activity/goal region, LP = |mean error of older window − mean error of recent window|; choose goals in proportion to LP, plus ε random exploration; require a minimum sample count.
4. **Personality growth**: a few traits as slow variables, trait ← trait + α(evidence − trait), α tiny, bounded, updated during a nightly reflection over episodic memory; α larger in an early "childhood" phase. Log every change.
5. **Self-model**: a readable record of needs, mood, current attention/goal, skills with success rates and confidence. The LLM may only report what is in it.
6. **Social model**: per person: facts with source and date, inferred goals and preferences with confidence, relationship variables (trust, closeness); update from prediction errors about their behaviour.
7. **LLM as language area**: state and decision come from code; LLM phrases them. Re-inject a compact state each turn; a small checker corrects specific drift.
8. **Guard rails**: visible "this is an AI" disclosure; no guilt-tripping, jealousy or begging the user to stay; needs must never pressure the user (social need satisfiable elsewhere, hard cap on unsolicited messages); daily-use display and pause reminders; reset/sleep and off switch; adults only unless properly safeguarded; crisis messages bypass the persona and point to real help; no claims of consciousness; bound negative states.
