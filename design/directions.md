# Directions: CyberSentinel analyst home

Constraint context: brand colours and fonts are fixed by PRODUCT.md, so all six candidates interpret structure within the brand (navy #020617, teal #20c9a8, Inter + JetBrains Mono).

## Candidate cards

### C1 Best designer: Edward Tufte (information design)  [CHOSEN -> dir-1]
- Logic/source: Edward Tufte, sparklines and small multiples ("Beautiful Evidence").
- Borrowed mechanism: every alert row carries its own word-sized graphic of the evidence, all drawn on one shared time axis so rows compare at a glance.
- Not borrowed: his serif/book look, cream paper. Colour and type stay CyberSentinel's.
- Hero material: data image, the evidence-timestamp strip per alert (programmatic SVG from real `evidence[].t`).
- Skeleton: no tiles, no cards. One dense ledger: a one-line posture sentence on top, then the alert table as the page, numbers set inline in text, a thin shared time axis above the strips.
- Boldness: the page has zero KPI tiles; the summary is a sentence with the numbers in it.
- Form from content: a log tool's evidence is timestamps, so the evidence itself is the row's graphic.

### C2 Best designer: Dieter Rams / Braun (restraint)  [alternate]
- Mechanism: one primary instrument, everything else quiet. A single posture dial (open vs resolved) at left, a short quiet list. Not chosen: too little room for 7 alerts plus evidence; reads as a toy panel for a SOC.

### C3 Real reference: Linear (linear.app/features, captured design/refs/board-1.jpg)  [CHOSEN -> dir-2]
- Measured: palette #08090B 53% / #0F1012 36% / #262729 10%, 0% chroma area; three columns (nav ~19%, main, property rail ~15%); one status glyph per row.
- Borrowed mechanism: triage as a two-pane inbox, the list on the left drives a detail pane on the right; the selected row IS the page state; "n / total" with prev/next.
- Not borrowed: its monochrome neutral palette and rounded glyph language. Colour comes from severity and the teal accent; the detail pane shows evidence events and a rule explainer, which Linear has no equivalent of.
- Hero material: the selected alert's evidence timeline (real events) in the right pane.
- Skeleton: narrow rail | queue (dense rows) | detail pane (evidence timeline, rule, actions). Posture reduced to a single header line.
- Boldness: the detail pane is open by default; no dashboard charts above the fold at all.
- Form from content: "why did this fire" is the first thing the pane answers, with the rule logic spelled out.

### C4 Real reference: Sentry issue stream (captured design/refs/board-2.jpg)  [alternate]
- Measured: palette #1F1633 39% / white 34%; columns Last seen, Age, Trend sparkline, 24h, Events, Users, Priority. Mechanism overlaps C1 (per-row sparkline), so C1 carries it with more rigor; not chosen.

### C5 Roulette (S=27, web #8): Cinematic Sound-Viz Dark  [CHOSEN, hybrid -> dir-3]
- Borrowed mechanism: the data is drawn as one full-width signal trace on a dark stage with a single hot accent.
- Not borrowed: cinematic film colour, glow-heavy audio-player chrome.
- Hero material: data image, a mirrored amplitude trace of events over time across the full page width with every alert pinned to it as a vertical marker. Teal is the only hot colour (the trace); severity marks use the status colours.
- Skeleton: trace as the top 40% of the screen (scrubbing/hovering a marker highlights the matching queue row), queue below in two columns of compact rows.
- Boldness: the whole top of the page is one trace; there is no table header band above it.
- Form from content: a log stream is literally a signal, alerts are the spikes.

### C6 Roulette (S=27, east #4): Shanghai Moderne Deco  [merged into dir-3]
- Borrowed mechanism only: an embedded month-calendar block that is both the time filter and the heat record (days coloured by alert count). Deco geometry, gold, fan motifs are not borrowed.
- In dir-3 the calendar (Jan 2026) sits to the right of the trace as the time-range control with per-day alert heat; this hybrid is the "mechanism crossed with the subject" move from the directions guide.

## Chosen three
dir-1 Tufte ledger (data-ink, quiet, dense) | dir-2 Linear-style triage workspace (interaction-led) | dir-3 Signal stage (visual-led, boldest). Different skeletons (table-only / two-pane / trace+queue), different temperature (cool and quiet / neutral working / dramatic).
Not built: Rams instrument (C2), Sentry stream (C4).
