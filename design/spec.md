# Design spec: CyberSentinel analyst home (shared input for all three directions)

**What it is.** The screen an analyst lands on after sign-in: current security posture plus the alert queue they must triage. CyberSentinel is a self-hosted SIEM-lite for small SOC / IT teams (import logs -> normalize -> detect -> alert -> investigate -> report). Alerts come from 7 deterministic, inspectable detection rules; every alert links to the source events that caused it.

**Audience / situation.** Analyst on a long shift, dark room, often a second monitor. Needs: what is on fire, what changed, which alert next, why it fired (evidence), without clicking five times. Secondary: a viewer (stakeholder) glancing at posture.

**Core messages (in priority order).**
1. Which alerts need me now (severity, status, rule, when, how many events behind it).
2. Why an alert fired: the evidence is the log events themselves (timestamps, user, source IP).
3. Overall volume and shape over time (1,765 events, 15-19 Jan 2026; auth failures vs successes etc).
4. Open incident count and rule coverage (6 enabled rules).

**Tone.** Precise, authoritative, calm under pressure. No marketing fluff, no gamified decoration.

**Format.** Single-file HTML, desktop 1440x900 first screen (the page may scroll for a second screen). Static data only, but real: use `design/data.json` verbatim (live API export). Interactions that must really work: hover/selection states. No lorem, no invented numbers.

**Durable brand commitments (do not change in any direction).** Name CyberSentinel. Dark-mode-first. Deep navy base #020617, professional teal accent #20c9a8 (not "hacker green"). Inter for UI, JetBrains Mono for data. Severity vocabulary: informational/low/medium/high/critical; status vocabulary: new, acknowledged, investigating, resolved, false positive. Colour must never be the only carrier of meaning (pair with text/shape). No militaristic emblems. WCAG AA contrast.

**Readability floors (hard).** Body text >= 14px, labels >= 12px, body contrast >= 4.5:1, clickable targets >= 32px tall on desktop.

**What the current app gets wrong (so you do not repeat it).** Four equal KPI tiles with a big icon each, then charts in generic cards; filter bar taller than the data it filters; eyebrow labels over every title; sidebar, header and page all competing; the alert queue (the actual job) sits below the fold.
