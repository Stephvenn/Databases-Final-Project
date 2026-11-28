# Hack Western Judging System — Front-End UI Mockup

An interactive, front-end-only UI mockup of a **Hackathon / Case Competition Judging System**, faithfully modeled on the design system (`HW13 Dashboard` tokens, Figtree typography, snake-ordered floor map, timed rounds, rubric sliders, and bias-adjusted normalization) and workflows of [`hackwestern/hackwestern`](https://github.com/hackwestern/hackwestern).

All three role interfaces share **live client-side state** (persisted in `localStorage` with a one-click **Reset demo** button) — no backend or database is required.

## Included Views

1. **Organizer (`Control Room · Rounds Board · Results & Ranking · Judges & Rubric`)**
   - Live 5-tile KPI overview (current round, teams fully judged, marks submitted, judge utilization, longest active hold)
   - Timed round controller (Start, Pause/Resume, End round now, Catch-up round planner, Reset, and Round settings)
   - Interactive snake-ordered room map (click any table spot to view judges/scores, add a floater, cancel a stop, mark absent/undo absent; Swap Tables modal)
   - Judges-by-round matrix and searchable Rounds Board (`By team` / `By judge`)
   - Live bias-adjusted ranking (`judging_normalize` client-side port) with track filters, expandable judge breakdowns, and CSV export
   - Judge roster with bias deltas, no-show toggles, stop hand-offs, and live **Hackathon ↔ Case Competition** rubric preset switcher

2. **Judge (`Mobile-First App · Next · Questions · Score · My Teams · Map`)**
   - Desktop Phone Frame / Full Width toggle + quick stage switcher (`first`, `rescore`, `final`, `submitted`)
   - Next-table card with directional snake walking hint, live round countdown, and mini floor map
   - Collapsible Question Bank synced to the active rubric (preserves draft scores while open)
   - Hand-drawn 1–10 half-step rubric sliders, Super Like toggle, notes, and Team Not Here confirmation
   - My Teams walking route, unfinished late-scoring alerts, re-scoring pass, and post-submission **Peer Score Comparison**

3. **Participant (`Live Portal · Judging Rounds · Floor Map · My Submission · Schedule & Rubric`)**
   - Respects the Organizer's board visibility toggle
   - Large table assignment card, live round timer, anonymized visit progress (`N of 3 judges done`), and **"Judge missing"** alert button (flags the table in the Organizer Control Room)
   - Interactive Expo Floor Map focused on the team's table
   - Editable submission details card, judging readiness checklist, day-of timeline, and public rubric reference

## Running Locally

```bash
cd frontend
npm install
npm run dev
```

Then open the local URL printed by Vite (default `http://localhost:5173`).
