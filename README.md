# ClassEcho (working title)

A voice-first notebook for school teachers in India, built for the **Build for Bharat** hackathon (Round 2).
The teacher dictates what she notices in class; the app turns those moments into a running, per-child picture of understanding, and guides short oral checks that she controls.

> **Working title.** The final name is not chosen yet. All children in the demo are **fictional**.

## Run it

```bash
docker compose up
```

Then open **http://localhost:3000**.

* No `.env` file and **no API keys** are needed. The app starts with nothing configured.
* To use another host port: `PORT=3100 docker compose up` (see `.env.example`).
* Data is stored in a Docker volume (`classecho-data`), so it survives restarts. "Clear all data" in the Class tab wipes it.

Without Docker (Node 18+, **no npm install needed** because there are no dependencies):

```bash
npm start      # http://localhost:3000
npm test       # 23 automated tests (engine + full API flow)
```

## How voice works (read this)

**The app contains no voice code.** There is no microphone access, no speech recognition and no speech API.

Voice enters through **Wispr Flow**, a dictation app that runs on the teacher's computer, outside this app. Wispr Flow types what it hears into whatever text field is focused, so the observation box and the "child's answer" box simply receive ordinary text. If you type by hand, that is just manual entry.

* The app does not detect, connect to or depend on Wispr Flow.
* Dictated text is **not a verbatim transcript**. Before anything becomes evidence, the teacher must tick that she has checked the wording (observations) and the child's words and level (oral checks).
* If Wispr Flow is unavailable, the teacher types instead. Nothing else changes.

## What it does

1. **Class** – add students (name, class, subject) or load a demo class of 8 fictional children with pre-written past observations, all labelled *Demo data*. Shows small groups who need the same practice and which concept is worth reteaching.
2. **Observe** – dictate an observation, e.g. *"Asha solved the first two sums but froze when the fractions had different denominators."* The app suggests the student, the concept and how it went, plus 2–3 clarifying questions to ask the child right away, and shows **why** (the words it matched). The teacher corrects every tag, ticks "I have checked", then saves.
3. **Oral check** – pick a child and a concept. The app shows the child's history, then walks a rubric (*Explain it → Give an example → Apply it → Spot the mistake*). For each step it suggests the next question **and why**, takes the child's answer, and drafts an assessment with the evidence it used. The teacher asks the questions herself, edits the draft level, ticks "I have checked", and confirms. **The app never speaks to the child.**
4. **Student picture** – concept scores, a timeline, and for every score a trail showing which observation or oral check moved it and by how much, with the answers behind it. Also the next question to ask this child.
5. **Rubric & rules** – edit the rubric steps (on/off, order, weight), set **strictness of marking** and, separately, **variety of questions**. Includes the full knowledge base so the teacher can inspect exactly how the rules work.

Concepts covered (Class 5 fractions): fraction as part of a whole; equivalent fractions; comparing fractions; adding fractions (including different denominators); mixed numbers and improper fractions; fraction of a quantity.

## What is real and what is prototype logic

| Part | Status |
|---|---|
| Notebook: students, observations, oral checks, evidence trail, saving, rubric controls | **Real** |
| Score arithmetic (running average: oral check weight 0.5, observation 0.25, start 0.5) | **Real**, shown in the UI |
| Tagging observations, choosing questions, drafting assessments | **Prototype logic: transparent rules, not an AI model.** Keyword and pattern matching over a hand-written concept knowledge base (`server/engine/kb.js`) |
| Speech recognition | **Not in this app** (Wispr Flow, outside) |
| Demo class and its history | **Demo data**, hand-written, fictional |

How the rules adapt (all visible in the UI's "Why?" panels):

* **Dictation clean-up:** "one half", "1 by 2", "three-quarters" are normalised to `1/2`, `1/2`, `3/4` before matching.
* **Per-question key ideas:** each question has its own expected ideas and wrong-answer patterns (e.g. for `1/2 + 1/3`, an answer of `2/5` is recognised as "added numerators and denominators").
* **Misconception → probe:** if an answer matches a known misconception, the next question probes that exact misconception instead of moving on.
* **Not yet → easier retry:** a "Not yet" on a step triggers an easier question for the same step.
* **History-aware start:** a low score on this concept starts with an easier question; earlier misconception flags are shown.
* **Negation and self-correction:** "we can't add the bottoms" is not counted as the misconception; in "spot the mistake" a child who says the claim is wrong is not marked as making the mistake.
* **Strictness** changes only how much of the expected answer is needed for each level. **Variety** changes only which questions are picked. They are independent.

## Known limitations

* **Rules can be fooled.** Unusual wording, long rambling answers or answers that mention the right number inside wrong working can be mis-assessed. This is why the teacher reviews and can override every draft.
* **English only** (plus a few Roman-script Hinglish words such as "galat", "sahi", "nahi pata"). Text in Devanagari or other scripts is **flagged and not analysed**; the teacher chooses tags and level herself. Wispr Flow's support for specific Indian languages is not verified by this project.
* **One unit:** Class 5 fractions. Other topics or subjects are reported as "not covered", never guessed.
* Student matching uses first names; two children with the same first name need a manual choice.
* Single-teacher, no login, no multi-device sync. Data lives in one JSON file. Not designed for real children's data; use fictional names only.
* Not tested on a real Wispr Flow session in CI; the app only sees text, and tests type text directly.
* The Docker image has not been built in the author's sandbox (Docker was unavailable there); `npm start`/`npm test` were run on Node 18. The Dockerfile is a plain `node:20-alpine` copy with no dependencies.

## Project layout

```
server/server.js          HTTP server and JSON API (no dependencies)
server/engine/kb.js       concept knowledge base (questions, key ideas, misconceptions)
server/engine/analyze.js  normalising, tagging, answer analysis, next-question choice
server/engine/scoring.js  score trail, insights (groups, reteach)
server/store.js           JSON file storage
server/demo.js            fictional demo class
public/                   plain HTML/CSS/JS front end (no build step)
test/                     node:test suites
docs/pitch-deck.md        pitch deck text
docs/demo-script.md       3-minute demo video script
```

## Optional AI (not included)

A real model could later improve question wording and answer assessment. That would be strictly optional behind an environment variable, with the keyless path unchanged. It is **not implemented** in this prototype, and no part of the app asks for a key.

## Licence

MIT.
