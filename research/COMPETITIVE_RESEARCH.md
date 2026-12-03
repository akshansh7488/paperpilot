# Speak AI competitive research brief

**Scope:** child speech support, speech screening workflows, pronunciation/fluency technology, and child-focused ASR.
**Research date:** 3 December 2026.
**Product boundary:** Speak AI is decision-support software. It must not claim to diagnose a speech, language, neurological, or developmental condition.

## Executive finding

The market is mature in three adjacent areas but fragmented for the intended Speak AI experience:

1. **Child ASR vendors** solve recognition of young voices well enough for reading, games, or constrained prompts.
2. **Pronunciation APIs** expose detailed phoneme, word, fluency, and prosody scores, but largely target language learning rather than clinician-supported child speech review.
3. **Reading platforms** link oral-reading assessment to practice pathways, but their scope is literacy—not broad child speech support across home and clinical contexts.

Speak AI should not try to win by claiming a single “speech-health score.” Its defensible direction is a **multilingual, child-first evidence workspace**: guided capture, quality gates, transparent signals, clinician review, longitudinal samples, family context, and published subgroup validation.

## Evidence review: what existing products demonstrate

| Product / class | Demonstrated capability | What it proves | What Speak AI should learn |
|---|---|---|---|
| [SoapBox Labs Speech Solutions](https://docs.soapboxlabs.com/speech-solutions/) | Child-focused STT, speech verification, and a fluency API with reference text. | Children’s speech needs dedicated recognition treatment; a reference prompt unlocks more reliable analysis. | Start with constrained, age-appropriate tasks and establish audio-quality gates before attempting open-ended conclusions. |
| [Speechace API](https://api-docs.speechace.com/) | Assessment from phoneme/word pronunciation to spontaneous-speech dimensions including fluency, grammar, vocabulary, and coherence. | Fine-grained speech feedback is a usable developer capability. | Do not expose opaque precision scores as clinical facts; pair each signal with source audio, confidence, and a plain-language limitation. |
| [Azure Pronunciation Assessment](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment) | Scripted or unscripted assessment; phoneme/word/full-text detail; optional prosody. | The technical building blocks—miscues, phoneme scoring, fluency and prosody—are available. | Treat locale, reference text, and scoring calibration as explicit configuration, not defaults. Microsoft notes prosody support has locale limitations. |
| [Amira assessment documentation](https://help.amiralearning.com/assessment/does-amira-read-the-assessment-passage-aloud-to-the-student) | Independent oral-reading assessment that measures accuracy, fluency, and comprehension; adaptive grade-level passage design is described in its assessment manual. | Assessment and instruction should be deliberately separated so the measure remains interpretable. | Keep “practice” and “assessment” modes distinct. Do not coach the child during a sample intended for comparison. |
| [OpenAI Whisper model card](https://github.com/openai/whisper/blob/main/model-card.md) | General-purpose multilingual ASR and translation. | Whisper is a strong transcription baseline, not a child-speech assessment system. | Benchmark child transcription by language, age group, noise condition, and task before using transcript-derived metrics. |

## What current Speak AI has

- A polished client-side public product prototype.
- Guided sample activity selection and clear non-diagnostic language.
- A local FastAPI proof-of-concept for audio feature extraction, optional Whisper transcription, and response shaping.
- Recording-quality, fluency, pause, pitch, and energy concepts in the product architecture.

## Current gaps against a production-ready product

| Gap | Why it matters | Priority | Recommended delivery |
|---|---|---:|---|
| No validated child-speech model | General ASR can struggle with child voices; research specifically reports adaptation challenges due to limited child data. | P0 | Build an evaluation set with consented, representative samples; report WER and task outcomes by age/language/device/noise. |
| Heuristic scoring | Audio features alone cannot support a clinical conclusion. | P0 | Use feature output as descriptive signals only until prospective validation against expert ratings is completed. |
| No consent/data lifecycle | Child voice is sensitive data. | P0 | Guardian consent, purpose selection, encryption, retention/deletion control, access audit logs, and export/deletion workflow. |
| No clinician review loop | A score without context can create automation bias. | P0 | Editable transcript, audio clips, annotation, override, escalation, and signed-off report state. |
| No multilingual protocol | A language/locale mismatch can make a score unfair or meaningless. | P0 | Store language, dialect/locale preference, prompt pack, and interpreter/clinician notes; do not compare across unvalidated groups. |
| No ground-truth task design | Unscripted audio makes phoneme-level scoring weaker and comparison inconsistent. | P1 | Separate tasks: picture description (natural language), standard passage (oral reading), target words (articulation practice), conversation (qualitative review). |
| No longitudinal evidence model | A single moment is noisy. | P1 | Comparable protocol, goal notes, clinician observations, audio quality normalisation, and trend views. |
| No model monitoring | Performance can drift across devices, languages, or model updates. | P1 | Version every model and prompt; monitor errors, calibration, subgroup performance, reviewer disagreement, and appeal outcomes. |
| No report governance | Families can treat a report as a diagnosis. | P1 | Reports must show source, model version, confidence, reviewer, limitations, and a clinician-approved next step. |

## Model and data strategy

### 1. Recognition layer

Use a baseline such as Whisper only for transcription and language identification, then evaluate it for the intended child population. The original Whisper documentation describes a general-purpose multilingual model; it does not establish validity for pediatric clinical screening. Research on adapting Whisper to child speech identifies child-data scarcity as a core problem: [Adaptation of Whisper models to child speech recognition](https://arxiv.org/abs/2307.13008).

**Recommended pipeline:**

```text
Browser / mobile capture
  → consent & task metadata
  → audio-quality gate (duration, clipping, SNR, speech ratio)
  → voice activity detection + diarisation where needed
  → child-ASR candidate transcript + word confidence
  → task-specific analysis
  → clinician review + corrected evidence
  → versioned, longitudinal report
```

### 2. Task-specific models, not one “child score”

| Task | Appropriate outputs | Not appropriate without validation |
|---|---|---|
| Reading a known passage | omissions, insertions, word timing, candidate pronunciation detail, words-correct-per-minute | diagnosis of a reading or speech disorder |
| Target-word practice | alignment, candidate phoneme/word differences, replay clips | automatic articulation diagnosis |
| Picture description / story retell | transcript confidence, speaking-time ratio, pause candidates, vocabulary/narrative descriptors for review | a global developmental or language-disorder label |
| Conversation sample | recording quality, clinician-tagged observations, longitudinal source evidence | automated “normal / abnormal” determination |

### 3. Acoustic features

Librosa or a comparable feature pipeline can derive MFCCs, energy, spectral measures, F0/pitch estimates, voiced/unvoiced ratio, and pause candidates. Store the feature extractor version and recording settings. Do not treat pitch, jitter, shimmer, or pause metrics as pathology indicators without validated intended use.

### 4. Child-vs-adult classification

Avoid an identity-like “child/adult classifier” as a public product feature. It is not required when the workflow already has guardian-entered age band and consent. If used internally for quality control, validate it independently, document error rates, and never derive age, gender, or developmental status from voice for a user-facing conclusion.

## Product differentiation to pursue

1. **A reviewable evidence trail.** Every insight links to task, model version, audio-quality state, confidence, and optional source clip.
2. **Purpose-built task modes.** Clear distinction between practice, progress capture, clinician review, and research collection.
3. **Multilingual from the data model onward.** Localised prompts, language-aware benchmarks, code-switch handling, and “not validated for this language” states.
4. **Family + clinician in the same loop.** Families supply context; clinicians interpret and sign off; neither is replaced by the model.
5. **Quality before scoring.** A poor recording gets a clear re-record prompt, not a low-quality score.
6. **Calibration instead of false precision.** Display broad, actionable states—e.g. “sample sufficient,” “review suggested,” “re-record”—until metrics meet validation thresholds.
7. **Transparent validation dashboard.** Publish an anonymised model card covering population, task, inclusion/exclusion criteria, performance, confidence intervals, subgroup results, known limitations, and changes by version.
8. **Privacy as a product control.** Use consent receipts, deletion controls, least-privilege roles, and a “demo/no upload” mode like the public site.

## Validation and governance plan

ASHA distinguishes screening from diagnosis and describes the central role of speech-language pathologists in speech-sound assessment and treatment: [ASHA Speech Sound Disorders portal](https://www.asha.org/practice-portal/clinical-topics/articulation-and-phonology/). NIDCD's developmental milestones are useful conversation guides, not a substitute for individualized assessment: [NIDCD milestones](https://www.nidcd.nih.gov/health/speech-and-language).

Before making any efficacy or clinical-performance claim:

1. Define the exact intended use and the human decision that the product may support.
2. Obtain ethics, consent, and data-governance review appropriate to the study and jurisdiction.
3. Collect or license representative data with expert labels and inter-rater agreement.
4. Split data by child—not clips—to avoid leakage; hold out age, language, device, and environment cohorts.
5. Compare against independent clinician ratings and calculate calibration, sensitivity/specificity only for a defined and validated target, plus confidence intervals.
6. Test failures: noise, code-switching, soft voices, stuttering-like disfluencies, missing teeth, assistive devices, diverse accents, and multiple speakers.
7. Deploy only with clinician override, appeal/error capture, monitoring, versioning, and rollback.

NIST’s AI Risk Management Framework emphasises valid and reliable operation, human intervention, documented test conditions, and examination of privacy and fairness risks: [NIST AI RMF](https://airc.nist.gov/airmf-resources/airmf/3-sec-characteristics/).

## 90-day delivery plan

| Phase | Outcomes | Exit condition |
|---|---|---|
| Weeks 1–2: Foundations | Consent schema, child profile metadata, task protocol, secure upload design, audio-quality service, clinician advisory group. | Data protection and task specifications reviewed. |
| Weeks 3–5: Useful review workflow | Recording/upload, VAD, transcription, word confidence, editable transcript, replay clips, clinician annotation, basic report. | Clinician can review a sample end-to-end without treating the system as a diagnosis. |
| Weeks 6–8: Task depth | Scripted reading/miscue path, target-word practice path, multilingual prompt packs, longitudinal comparison. | Each task has an explicit output contract and “do not use for” boundary. |
| Weeks 9–12: Evaluation | Expert-labelled pilot, error taxonomy, subgroup dashboard, clinician usability testing, model card, incident/appeal process. | Go/no-go decision backed by measured performance and documented limits. |

## Source notes

- Claims in this document describe documented product capabilities or the recommended Speak AI direction; they do not assert that Speak AI has validated clinical performance.
- Competitor scope changes quickly. Re-check primary documentation before making comparative marketing claims.
- This brief is a product and technology assessment, not medical, legal, or regulatory advice.
