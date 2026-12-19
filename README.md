# Instagram Smart Saves

Can a designer save a reference to several collections, then change one membership without losing the others?

An independent product management case study by Anshu Meshram. The prototype runs locally with a fictional post and private collections. It does not connect to Instagram.

<img src="assets/smart-saves.png" alt="Smart Saves prototype" width="300">

## Try the project

Download the repository, extract it and open [index.html](index.html) in a desktop browser. Alternatively, run `python -m http.server 8000 --bind 127.0.0.1` in this directory and visit [localhost](http://127.0.0.1:8000/).

- [Interactive prototype](prototype.html) — bookmark the post, select three collections, then remove Typography and check Saved.
- [Discovery lab](discovery.html) and [research workbook](docs/research.xlsx) — baseline audit, interviews and survey questions.
- [Requirements](docs/requirements.docx) and [experiment plan](docs/experiment.md) — scope, acceptance criteria, measurement and rollout.
- [Comparative study](study.html) — compare one change per picker opening with batch confirmation using the same content.
- [QA notes](docs/qa.md) — scripted checks and limitations.

## What would change the decision?

The scripted task took ten actions in both workflows. Confirming a batch can consume the taps saved by selecting several collections together. Check whether the native issue is a regression and measure accidental removals and retrieval before recommending a redesign.

There are no participant results or production metrics in this repository. The control is a simulation. The calculators use illustrative values.

## Reproduce the analysis

Select **QA / synthetic** for practice. For real trials, obtain consent and use anonymous codes. Test each condition with the same code and opposite trial order. Stop timing before recording ratings. Export both CSVs, then run the following from the repository root with Python 3 and SQLite 3.25+.

```sh
python analytics/analyze.py trials.csv events.csv
```

[SQL views](analytics/analytics.sql) calculate paired changes, completion rates and event counts. QA records are excluded from human results. Records stay in browser storage where supported. Keep backups, notes and trial exports private.
