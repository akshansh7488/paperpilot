# Contributing to Speak AI

Thanks for helping improve child-first speech support.

## Development principles

- Do not present generated audio signals as diagnoses or severity labels.
- Do not commit real child audio, transcripts, identifiers, or clinical records.
- Keep the public website in no-upload demo mode unless a reviewed consent and secure data lifecycle are implemented.
- Document an intended use, limitations, data source, and evaluation change for every model or scoring change.
- Treat language, dialect, acoustic setting, and age band as evaluation dimensions—not optional metadata.

## Product contributions

Useful contributions include accessible UI improvements, task-protocol design, clinician-review workflows, test fixtures made from non-sensitive or synthetic audio, multilingual prompt packs with expert review, and reproducible model evaluation.

## Before proposing a model feature

Read [`research/COMPETITIVE_RESEARCH.md`](research/COMPETITIVE_RESEARCH.md). Include the target user, decision supported, representative evaluation set, baseline, failure modes, subgroup reporting plan, and human-override experience.
