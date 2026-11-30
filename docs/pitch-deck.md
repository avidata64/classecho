# ClassEcho (working title) — Pitch deck text

Plain text, 14 pages, so it converts directly to a PDF (limit: 30). Figures carry a source and the date it was checked (30 Nov 2026). Anything not from a source is labelled **ESTIMATE** with its assumptions.

---

## Page 1 — Title
**ClassEcho (working title)**
A voice-first notebook that turns what a teacher notices in class into a running picture of each child's understanding.
Build for Bharat, Round 2 · Prototype · Class 5 fractions.

## Page 2 — The problem
Teachers notice the most useful things about learning in the moment: "Asha froze when the denominators were different." Those moments are spoken, half-formed, and gone by the next period.
- With a large class, a teacher has no practical way to write them down, tag them to a child and a concept, and see the pattern over weeks.
- Result: reteaching is decided from the last test, not from what the teacher actually saw. Individual misconceptions (for example, adding both numerators and denominators) stay hidden until an exam.
- Typing on a phone between periods is slow; paper notes are not searchable and never become a per-child picture.

## Page 3 — Who has the problem
Primary: school teachers of Class 3–8 maths in India, starting with Class 5 fractions.
Context for the learning need (source: ASER 2024, rural India, reported by Careers360 / Vision IAS, Jan 2025): about 30.7% of Class 5 children could solve a 3-digit by 1-digit division problem in 2024, up from 25.6% in 2022. ASER does not test fractions, so no fractions figure is claimed here.
Secondary: school leaders, and tutors in small coaching centres.

## Page 4 — The solution
Three actions, all controlled by the teacher:
1. **Observe.** Dictate what you noticed. The app suggests the child, the concept and 2–3 questions to ask the child right now. The teacher corrects the tags and confirms.
2. **Oral check.** The teacher asks short questions; the app suggests the next one based on what the child just said, drafts an assessment with the evidence it used, and the teacher confirms or changes it.
3. **Student picture.** Concept scores that move with each piece of evidence, each linked back to the answers and observations behind it. The app also suggests the next question for a child, small groups that need the same practice, and which concept is worth reteaching.

## Page 5 — How voice works (honest version)
The app has no microphone code and no speech API. Voice comes from **Wispr Flow**, a dictation app on the teacher's computer that types into whatever field is focused. The app receives ordinary text.
- Dictation is not treated as a verbatim record. The teacher must confirm the wording before it counts as evidence.
- If dictation is unavailable, the teacher types. Nothing else changes.

## Page 6 — What is built today (prototype)
Working end to end: demo class (8 fictional children) → dictated observation → reviewed and saved → full oral check with four rubric steps → teacher-confirmed assessment → student picture updates with the new score and its evidence trail.
- Rubric controls: edit steps, strictness of marking and variety of questions separately.
- Transparent logic: a Class 5 fractions knowledge base with per-question key ideas, misconception patterns and probing questions, inspectable in the app. The UI labels this "prototype rules, not an AI model".
- Runs keyless with `docker compose up` on port 3000. 23 automated tests.

## Page 7 — Why it adapts (not one script)
- Normalises dictated fractions ("one half", "1 by 2") before analysis.
- Each question has its own expected ideas and wrong-answer patterns (answer "2/5" to 1/2 + 1/3 is recognised as adding across).
- A matched misconception triggers a probing question on that exact misconception.
- "Not yet" triggers an easier retry; weak history starts with an easier question.
- Every suggestion and level shows its evidence ("Why?").
- Unsupported scripts or topics are explained and left to the teacher, not guessed.

## Page 8 — Market size (with sources)
Teachers in India:
- UDISE+ 2023-24: about **98.1 lakh (9.8 million)** teachers (98,07,600), of whom about **37.3 lakh** were in private unaided recognised schools. Source: UDISE+ 2023-24 tables published by the Ministry of Education (dsel.education.gov.in); the private-unaided split was read from a secondary compilation (educationforallinindia.com) and should be checked against the official Table before publication.
- UDISE+ 2024-25: total teachers crossed **1 crore (10 million)**; nearly 4 in 10 are in private schools. Source: All India Radio / PIB report, 28 Aug 2025 (newsonair.gov.in).

Addressable segments (**ESTIMATE**, assumptions stated; not sourced figures):
- Total teachers ≈ 10 million (sourced above).
- Teachers who teach maths in Classes 3–8: unknown; if roughly one in six teachers teaches a given subject area at upper-primary/primary level and maths is taught by most of them, the pool is on the order of 1–2 million. Replace with a UDISE+ subject/level breakdown before pitching externally.
- Reachable first: English-medium or English-comfortable teachers with a laptop and the habit of dictation, a small fraction of the above. Initial target: **a few thousand teachers**, not millions.

## Page 9 — Dependencies and risks
| Dependency | Role | Cost / availability | If it stops |
|---|---|---|---|
| Wispr Flow | Dictation on the teacher's computer | Paid subscription app. Free tier is word-capped per week (older sources say about 2,000 words/week on desktop; the pricing page now says only "limited words per week"). Pro is listed at about $12/user/month billed annually, ~$15 monthly (third-party sources; check wisprflow.ai/pricing). Language coverage for Indian languages is not verified by us. | Teacher types, or uses another dictation tool or the phone keyboard's voice typing. The app only needs text. |
| Hosting | Run `docker compose up` on a school or personal computer | Free to run locally; cloud hosting later would cost a small monthly amount (ESTIMATE) | Data stays in a local file; export is straightforward |
| AI model (optional, future) | Richer questions and assessments | Per-use API cost; not used today | Default rule-based path keeps working; no key required |

Product risks: rules can mis-assess unusual answers (mitigation: teacher always reviews, all logic inspectable); English-only coverage (mitigation: flag unsupported text; expand languages later); child data privacy (mitigation: local storage, no accounts, fictional data in demo, consent and policy work before any real rollout).

## Page 10 — What happens if dependencies fail
- Wispr Flow stops or becomes too costly: typing and any other dictation tool still fill the same boxes. No data or flow is lost.
- Network down: the app runs locally and needs no internet to work.
- Future AI service down: the rule-based engine is the default path.

## Page 11 — Business model (hypothesis)
Free for individual teachers (keeps adoption easy; no keys, no sign-up). Paid school plan later for shared class data, reports and training support. Pricing is untested and is a hypothesis to validate with pilots.

## Page 12 — Launch plan
1. **Weeks 0–4: five teachers.** Recruit through personal networks and teacher communities. Observe real use; tune the fractions rules from real wording.
2. **Months 2–3: one school.** Pilot with one school's Class 5 maths teachers; measure how many observations and oral checks per teacher per week, and whether the teacher changes what she reteaches.
3. **Months 4–6: grow by content.** Add Class 4 and 6 maths units and Hindi-medium wording; short demo videos for teacher WhatsApp and YouTube communities; school-leader outreach for the paid plan.
Success signals: weekly active teachers, observations saved per teacher, share of drafts the teacher changes (tells us where the rules are wrong).

## Page 13 — Honest limitations
Prototype uses rules, not an AI model. One topic (Class 5 fractions). English plus a few Roman-script Hinglish words. Not tested with real teachers yet. Market figures for addressable teachers are estimates pending a UDISE+ subject-level breakdown.

## Page 14 — Ask and next steps
Feedback on the teacher workflow; introductions to 5 pilot teachers; guidance on Indian-language dictation quality. Next: pilot, expand the knowledge base, evaluate an optional model strictly behind a flag.

---
### Sources (checked 30 Nov 2026)
- UDISE+ 2023-24 report and tables, Ministry of Education: https://dsel.education.gov.in/sites/default/files/statistics/report_in_PDF/udise_report_existing_23_24.pdf
- Teacher count summary (98,07,600 for 2023-24; 1,01,22,420 for 2024-25): https://dsel.education.gov.in/sites/default/files/update/PIB2161543.pdf
- Private unaided teachers 2023-24 (secondary compilation, verify): https://educationforallinindia.com/analysing-school-infrastructure-enrolment-patterns-and-teacher-distribution-towards-nep-2020-goals-based-on-udiseplus-2023-24-data/
- "1 crore teachers in 2024-25": https://www.newsonair.gov.in/1cr-teachers-across-the-country-in-academic-year-2024-25-says-udise-report
- ASER 2024 coverage (Class 5 division 30.7%): https://visionias.in/current-affairs/upsc-daily-news-summary/article/2025-01-29/the-hindu/society/aser-study-shows-post-covid-recovery-but-many-students-still-lag-in-reading-arithmetic
- Wispr Flow pricing: https://wisprflow.ai/pricing and https://docs.wisprflow.ai/articles/4760791189 (free-tier details have changed; verify before submitting)
