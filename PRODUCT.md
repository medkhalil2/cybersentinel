# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Angular + TypeScript frontend; Node.js + Express.js backend; MongoDB with Mongoose; Angular Material + custom design system; Apache ECharts for visualization.

## Users

**Primary:** Security analysts and SOC teams in small-to-mid organizations who need to ingest, triage, and investigate security events without a full SIEM budget.

**Secondary:** IT administrators who manage user access, detection rules, and platform configuration.

**Viewer role:** Stakeholders who read reports and dashboards but don't operate the platform.

## Product Purpose

CyberSentinel unifies security log ingestion, event normalization, rule-based detection, alert triage, incident investigation, and reporting into a single dark-mode-first workspace. It replaces ad-hoc log review and spreadsheet tracking with a structured workflow: import → normalize → detect → alert → investigate → report.

Success = an analyst can go from raw logs to a printable incident report in one session, with full evidence chain and AI-assisted summaries.

## Positioning

The meaningfully different mechanism: **detection rules as first-class, versioned, testable code** (not opaque vendor signatures), paired with a deterministic normalization pipeline that makes every alert traceable to its source events. Neighboring products either sell closed rule packs or require a full SIEM deployment; CyberSentinel is a self-hosted, inspectable middle ground.

## Operating Context

- Analysts work in a SOC or on-call rotation; dark mode is the default, high contrast is required.
- Events arrive as JSON Lines, JSON Array, or CSV from diverse sources (firewalls, IdPs, EDR, custom apps).
- Detection rules are written in a structured JSON schema, version-controlled, and testable against sample data.
- Alerts follow a status workflow: New → Acknowledged → Investigating → Resolved / False Positive.
- Incidents group related alerts with a timeline, evidence, and investigation notes.
- Reports are printable HTML with charts, statistics, and executive summaries.
- AI assistant (optional) explains alerts, summarizes incidents, and suggests investigation steps; all AI output is advisory and requires human sign-off.
- Audit log captures all mutating actions for compliance.

## Capabilities and Constraints

**Confirmed capabilities:**
- JWT authentication in HTTP-only cookies; Argon2 password hashing; RBAC (Admin / Analyst / Viewer).
- Log import with Zod validation, normalization to unified event model.
- 7 built-in detection rule types (brute force, login-after-failure, unusual login time, disabled account activity, volume spike, privileged account change, new source).
- Alert management with assignment, notes, status transitions, evidence linking.
- Incident management with timeline, related alerts, investigation notes.
- Dashboard with metrics, trend charts, recent activity feed.
- AI security assistant (external LLM API, prompt-injection guarded).
- Report generation (HTML, printable).

**Technical constraints:**
- Self-hosted only; no SaaS offering.
- MongoDB required; no multi-database support.
- Single-tenant; no multi-org isolation.
- AI features require external API key; fully functional without AI.
- Dark mode is product default; light mode supported via prefers-color-scheme and explicit toggle.

**Explicitly undecided:**
- Multi-tenancy / organization hierarchy.
- Real-time streaming ingestion (currently batch import).
- Rule marketplace or community sharing.
- Native mobile app (responsive web only).

## Brand Commitments

**Name:** CyberSentinel — established, not changing.

**Voice:** Precise, authoritative, calm under pressure. No marketing fluff. Technical but accessible to analysts.

**Visual identity (durable, not invented):**
- Deep navy base (#020617) — trust, focus, low eye strain.
- Professional teal accent (#20c9a8) — clarity, signal, not "hacker green."
- Inter for UI, JetBrains Mono for data/code.
- Dark-mode-first; light mode as courtesy.

**No emblems tied to militarism, supremacy, or hate movements.** Neutral security/technology forms only.

## Evidence on Hand

- **Documentation:** `docs/architecture.md`, `docs/detection-rules.md`, `docs/api-documentation.md`, `docs/database-schema.md`, `docs/deployment.md`.
- **Sample datasets:** `sample-data/` — 10 synthetic authentication event files (JSONL and CSV) covering all 7 rule types.
- **Design system:** `DESIGN_SYSTEM.md` (728 lines) and `frontend/src/styles.scss` (1219 lines) — comprehensive token system, component styles, Angular Material overrides.
- **Frontend implementation:** Complete Angular 18 app with modules for Dashboard, Events, Alerts, Incidents, Rules, Reports, Administration (Users, Audit Logs, Settings), Imports.
- **Backend implementation:** Complete Express API with controllers, services, middleware, models, validators for all domains.
- **No screenshots yet:** `screenshots/` directory exists but empty.

## Product Principles

1. **Traceability over opacity** — Every alert links to source events; every rule is inspectable and testable.
2. **Dark-mode-first for sustained focus** — Analysts work long shifts; the UI reduces eye strain and highlights signal.
3. **Data density without clutter** — Tables, cards, and charts show maximum context at a glance; progressive disclosure for detail.
4. **Deterministic over magical** — Normalization and detection are pure functions; same input = same output; no hidden ML black boxes.
5. **Human-in-the-loop for AI** — AI assists, never decides; every AI output is labeled, editable, and requires analyst sign-off.

## Accessibility & Inclusion

- WCAG AA minimum on all text/background combinations (verified in DESIGN_SYSTEM.md contrast table).
- Reduced motion respected via `prefers-reduced-motion`.
- Semantic HTML, focus-visible outlines, ARIA labels on interactive components.
- Keyboard navigation for all workflows.
- Color never sole carrier of meaning (badges combine color + text + icon).