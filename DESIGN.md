---
name: CyberSentinel
description: Enterprise security monitoring platform — dark-mode-first, traceable, analyst-centric
colors:
  brand-50: "#e8faf8"
  brand-100: "#bff2ec"
  brand-200: "#86e1d2"
  brand-300: "#4cd0b8"
  brand-400: "#20c9a8"
  brand-500: "#14b896"
  brand-600: "#0e9478"
  brand-700: "#0d745e"
  brand-800: "#0e5e4d"
  brand-900: "#0b4d3f"
  brand-950: "#042e25"
  neutral-0: "#ffffff"
  neutral-50: "#f8fafc"
  neutral-100: "#f1f5f9"
  neutral-200: "#e2e8f0"
  neutral-300: "#cbd5e1"
  neutral-400: "#94a3b8"
  neutral-500: "#64748b"
  neutral-600: "#475569"
  neutral-700: "#334155"
  neutral-800: "#1e293b"
  neutral-900: "#0f172a"
  neutral-950: "#020617"
  success-500: "#10b981"
  warning-500: "#f59e0b"
  error-500: "#ef4444"
  info-500: "#3b82f6"
  high-500: "#f97316"
  purple-500: "#a855f7"
  bg-primary: "#020617"
  bg-secondary: "#0f172a"
  bg-tertiary: "#1e293b"
  bg-hover: "#334155"
  bg-elevated: "#0e1a2f"
  bg-overlay: "rgba(2, 6, 23, 0.8)"
  fg-primary: "#f8fafc"
  fg-secondary: "#94a3b8"
  fg-muted: "#64748b"
  fg-inverse: "#020617"
  border-primary: "#1e293b"
  border-secondary: "#334155"
  border-focus: "#20c9a8"
  accent-primary: "#20c9a8"
  accent-secondary: "#14b896"
  accent-muted: "rgba(32, 201, 168, 0.12)"
  accent-border: "rgba(32, 201, 168, 0.3)"
  status-critical: "#ef4444"
  status-high: "#f97316"
  status-medium: "#f59e0b"
  status-low: "#20c9a8"
  status-info: "#3b82f6"
  status-new: "#3b82f6"
  status-acknowledged: "#f59e0b"
  status-investigating: "#a855f7"
  status-resolved: "#10b981"
  status-false-positive: "#64748b"
typography:
  sans:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', Consolas, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.1
  headline:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.025em"
rounded:
  none: "0"
  xs: "2px"
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  2xl: "24px"
  full: "9999px"
  button: "8px"
  card: "12px"
  input: "8px"
  badge: "9999px"
  modal: "16px"
spacing:
  0: "0"
  px: "1px"
  0-5: "2px"
  1: "4px"
  1-5: "6px"
  2: "8px"
  2-5: "10px"
  3: "12px"
  3-5: "14px"
  4: "16px"
  5: "20px"
  6: "24px"
  7: "28px"
  8: "32px"
  9: "36px"
  10: "40px"
  12: "48px"
  14: "56px"
  16: "64px"
  20: "80px"
  24: "96px"
  32: "128px"
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.fg-inverse}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "{colors.accent-secondary}"
    textColor: "{colors.fg-inverse}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
  button-secondary:
    backgroundColor: "{colors.bg-tertiary}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
  button-secondary-hover:
    backgroundColor: "{colors.bg-hover}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
  button-outlined:
    backgroundColor: "transparent"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.button}"
    padding: "12px 24px"
  card:
    backgroundColor: "{colors.bg-secondary}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.card}"
    padding: "24px"
  card-elevated:
    backgroundColor: "{colors.bg-tertiary}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.card}"
    padding: "24px"
  input:
    backgroundColor: "{colors.bg-tertiary}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.input}"
    padding: "10px 16px"
  input-focus:
    backgroundColor: "{colors.bg-tertiary}"
    textColor: "{colors.fg-primary}"
    rounded: "{rounded.input}"
    padding: "10px 16px"
  badge-primary:
    backgroundColor: "{colors.accent-muted}"
    textColor: "{colors.accent-primary}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  badge-success:
    backgroundColor: "rgba(16, 185, 129, 0.12)"
    textColor: "{colors.success-500}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  badge-warning:
    backgroundColor: "rgba(245, 158, 11, 0.12)"
    textColor: "{colors.warning-500}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  badge-error:
    backgroundColor: "rgba(239, 68, 68, 0.12)"
    textColor: "{colors.error-500}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  badge-critical:
    backgroundColor: "rgba(239, 68, 68, 0.12)"
    textColor: "{colors.status-critical}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
---

# Design System: CyberSentinel

## Overview

**Creative North Star: "The Analyst's Darkroom"**

CyberSentinel's visual system is built for sustained focus under pressure. Like a photographic darkroom, it uses deep, near-black backgrounds to eliminate glare, a single precise accent color to highlight signal, and monospace typography for data that must be read exactly. Every pixel serves the analyst's workflow: ingest → triage → investigate → report.

The palette is intentionally restrained. A deep navy base (#020617) provides the canvas. A professional teal accent (#20c9a8) — not "hacker green," not cyan — marks primary actions, links, and live signal. Status colors (critical, high, medium, low, info) are the only other hues, each tied to a specific severity level. Neutral grays handle everything else: text hierarchy, borders, surface layering.

Typography pairs Inter (UI, readable at small sizes, excellent variable weights) with JetBrains Mono (code, timestamps, hashes, IDs — anything that demands character-by-character accuracy). The type scale is generous: 16px base, 1.5 line height, clear hierarchy from display (56px) down to caption (12px).

Elevation uses tonal layering over shadows: three background levels (primary, secondary, tertiary) create depth without heavy drop shadows. Cards sit on `--bg-secondary` with a subtle border; elevated surfaces use `--bg-tertiary` and a stronger shadow. Hover states lift via `--bg-hover` and a teal border glow. Focus is always a 2px teal ring at 2px offset.

Borders are 1px, subtle (`--border-primary` = #1e293b), present on every card, input, and table. Radius is consistent: 8px for buttons/inputs, 12px for cards, 16px for modals, pill for badges.

**Key Characteristics:**
- Dark-mode-first; light mode as courtesy override
- Single accent color (teal #20c9a8) — rarity is the point
- Data-dense but scannable: tables, cards, grids with consistent rhythm
- Traceable: every alert links to source events; every color has a semantic meaning
- Calm under pressure: no animation for animation's sake; motion only for state feedback

## Colors

The palette is built on a deep navy foundation with a single professional teal accent. All other colors are semantic (status, severity) or neutral. Light mode inverts the background/foreground relationship while preserving the accent.

### Primary

- **Deep Signal Teal** (#20c9a8 / oklch(72% 0.15 175)): Primary accent — primary buttons, active navigation, focus rings, links, live signal indicators. Used sparingly (≤10% of any screen) to preserve signal value.

### Neutral

- **Abyssal Navy** (#020617): `--bg-primary` — Main application background. The canvas.
- **Deep Navy** (#0f172a): `--bg-secondary` — Cards, panels, sidenav, toolbar. The surface.
- **Elevated Navy** (#1e293b): `--bg-tertiary` — Input backgrounds, table headers, hover-affordance surfaces. The raised layer.
- **Hover Navy** (#334155): `--bg-hover` — Row hover, button hover (secondary), interactive feedback.
- **Mid Navy** (#0e1a2f): `--bg-elevated` — Modals, dropdowns, tooltips. Between primary and secondary.
- **Overlay Navy** (rgba(2, 6, 23, 0.8)): `--bg-overlay` — Modal backdrops.
- **Bright Slate** (#f8fafc): `--fg-primary` — Primary text, headings, high-emphasis content.
- **Muted Slate** (#94a3b8): `--fg-secondary` — Secondary text, labels, placeholder, disabled.
- **Dim Slate** (#64748b): `--fg-muted` — Tertiary text, timestamps, metadata, captions.
- **Inverse Navy** (#020617): `--fg-inverse` — Text on teal accent (buttons, badges).
- **Border Navy** (#1e293b): `--border-primary` — Default borders on cards, inputs, tables, dividers.
- **Emphasis Border** (#334155): `--border-secondary` — Hover borders, focused cards, emphasized dividers.
- **Focus Teal** (#20c9a8): `--border-focus` — Focus rings, active input borders.

### Semantic (Status & Severity)

- **Critical Red** (#ef4444): `--status-critical`, `--severity-critical` — Critical alerts, blocking errors, destructive actions.
- **High Orange** (#f97316): `--status-high`, `--severity-high` — High-severity alerts, warnings needing urgent attention.
- **Medium Amber** (#f59e0b): `--status-medium`, `--severity-medium`, `--status-acknowledged` — Medium severity, acknowledged state.
- **Low Teal** (#20c9a8): `--status-low`, `--severity-low` — Low severity, informational signal (shares accent).
- **Info Blue** (#3b82f6): `--status-info`, `--status-new` — Informational, new state.
- **Investigating Purple** (#a855f7): `--status-investigating` — Actively investigating state.
- **Resolved Green** (#10b981): `--status-resolved` — Resolved state, success actions.
- **False Positive Gray** (#64748b): `--status-false_positive` — Dismissed/false positive state.

### Named Rules

**The One Voice Rule.** The primary accent (Deep Signal Teal #20c9a8) is used on ≤10% of any given screen. Its rarity is the point — it marks "act now" or "live signal." Do not use it for decoration, backgrounds, or secondary emphasis.

**The Semantic Color Rule.** Status and severity colors are never decorative. They appear only on badges, status dots, alert rows, and inline indicators where they convey state. Never use `--status-critical` for a heading; never use `--accent-primary` for a success state.

**The Neutral Layering Rule.** Depth is created by stacking `--bg-primary` → `--bg-secondary` → `--bg-tertiary` → `--bg-hover`, not by shadows. Shadows are reserved for modal/dropdown elevation and interactive lift (card hover).

## Typography

**Display Font:** Inter (with system fallbacks)
**Body Font:** Inter (with system fallbacks)
**Label/Mono Font:** JetBrains Mono (with Fira Code, SF Mono, Consolas fallbacks)

**Character:** Inter provides exceptional readability at small sizes with a full weight range (300–800) for hierarchy without changing families. JetBrains Mono brings coding-grade clarity to timestamps, event IDs, hashes, IP addresses, and rule expressions — anywhere a single character matters. The pairing is deliberately boring: it gets out of the analyst's way.

### Hierarchy

- **Display** (700, 3.5rem/56px, 1.1): Hero headlines only — empty states, onboarding, landing.
- **Headline** (700, 2.5rem/40px, 1.15): Page titles, major section headers.
- **Title** (600, 1.5rem/24px, 1.3): Card titles, dialog headers, subsection headers.
- **Body** (400, 1rem/16px, 1.5): Base body text, table cells, form labels, paragraph copy. Max line length 65–75ch in prose.
- **Body Large** (400, 1.125rem/18px, 1.6): Lead paragraphs, descriptions, empty-state body.
- **Body Small** (400, 0.875rem/14px, 1.5): Secondary UI text, table metadata, footnotes.
- **Caption** (400, 0.75rem/12px, 1.5): Timestamps, chip labels, badge text, truncated content.
- **Label** (500, 0.75rem/12px, 1.5, 0.025em tracking, uppercase): Badge text, chip text, table headers, form field labels.
- **Mono Large** (400, 1rem/16px, 1.6): Code blocks, preformatted logs.
- **Mono Medium** (400, 0.875rem/14px, 1.5): Inline code, IDs, hashes, IPs in running text.
- **Mono Small** (400, 0.75rem/12px, 1.5): Small inline code, metadata in dense tables.

### Named Rules

**The Mono-for-Data Rule.** Any value that must be read character-by-character (event IDs, correlation IDs, hashes, IPs, timestamps, rule expressions, JSON paths) uses JetBrains Mono. Never Inter.

**The Label Tracking Rule.** All-caps labels (badges, chips, table headers) use 0.025em letter-spacing and weight 500. Never weight 400; never no tracking.

**The Hierarchy Cap Rule.** Display and Headline appear at most once per screen. Title appears per card/section. Body is the workhorse.

## Layout

The layout follows a classic three-zone application shell: fixed sidenav (280px / 80px collapsed), fixed header (64px), scrollable content area. Maximum content width 1440px with 24px container padding.

**Grid & Rhythm:** 4px base unit (`--space-1`). Semantic steps: xs=4, sm=8, md=16, lg=24, xl=32, 2xl=48, 3xl=64. Dashboard grid uses `repeat(auto-fit, minmax(280px, 1fr))` with 24px gap. Cards stack vertically on mobile (<768px).

**Responsive Breakpoints:** sm=640px, md=768px, lg=1024px, xl=1280px, 2xl=1536px. Sidenav collapses at lg; tables gain horizontal scroll at md; dashboard grid stacks at md.

**Density:** Default density (Material scale 0). Compact mode not implemented — analysts need breathing room for data-dense tables.

**Spacing Philosophy:** Consistent 24px (--space-lg) between major sections, 16px (--space-md) between related elements, 8px (--space-sm) between tightly coupled items (icon + label, badge + badge). No magic numbers.

## Elevation & Depth

The system uses **tonal layering as primary depth**, with shadows reserved for true elevation (modals, dropdowns, tooltips, card hover lift).

### Shadow Vocabulary

- **Card** (`0 4px 12px rgba(0,0,0,0.25), 0 2px 4px rgba(0,0,0,0.15)`): Default card shadow, always present on `.mat-mdc-card` and `.card`.
- **Elevated** (`0 12px 28px rgba(0,0,0,0.3), 0 4px 8px rgba(0,0,0,0.15)`): `.card-elevated`, hovered interactive cards.
- **Modal** (`0 24px 48px rgba(0,0,0,0.4), 0 8px 16px rgba(0,0,0,0.2)`): Dialogs, drawers, full-screen overlays.
- **Dropdown** (`0 8px 24px rgba(0,0,0,0.25), 0 2px 6px rgba(0,0,0,0.1)`): Menus, selects, popovers.
- **Tooltip** (`0 4px 12px rgba(0,0,0,0.25)`): Tooltips only.
- **Glow Small** (`0 0 0 1px var(--accent-primary), 0 0 8px rgba(32,201,168,0.3)`): Input focus, primary button focus.
- **Glow Medium** (`0 0 0 1px var(--accent-primary), 0 0 16px rgba(32,201,168,0.4)`): Elevated card hover, primary button hover.
- **Glow Large** (`0 0 0 1px var(--accent-primary), 0 0 32px rgba(32,201,168,0.5)`): Modal focus, critical alert highlight.

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest (tonal layering only). Shadows appear only as a response to state: hover (card lift), elevation (modal/dropdown), focus (glow ring). No persistent shadows on static cards.

**The Glow-for-Focus Rule.** Focus is always a teal glow (`--glow-sm`/`--glow-md`), never a heavy box-shadow. The accent color signals "you are here" without adding depth.

## Shapes

**Form Language:** Rounded rectangles with consistent radius scale. No sharp corners (except full-width banners), no asymmetric radii, no clipped corners.

- **Buttons/Inputs:** 8px (`--radius-button`, `--radius-input`) — tactile, clickable feel.
- **Cards/Containers:** 12px (`--radius-card`) — substantial, panel-like.
- **Modals/Dialogs:** 16px (`--radius-modal`) — softer, floating feel.
- **Badges/Chips/Pills:** 9999px (`--radius-badge`, `--radius-full`) — capsule shape.
- **Small UI (chips, tags, inline):** 4px (`--radius-sm`).
- **Tables:** No radius on table itself; 8px on wrapper (`.table-wrapper`).

**Borders:** 1px solid `--border-primary` on all cards, inputs, tables, dialogs. Hover state shifts to `--accent-border` (teal 30% opacity). Focus uses 2px solid `--border-focus` (teal) with 2px offset.

**No decorative borders.** Borders always separate surfaces or denote interactive boundaries.

## Components

### Buttons

**Character:** Tactile, confident, instant feedback. Primary uses teal fill + white text; secondary uses tertiary bg + primary text + border; outlined uses transparent bg + primary text + border.

- **Shape:** 8px radius, 12px vertical / 24px horizontal padding, 14px label (weight 500).
- **Primary:** `--accent-primary` bg, `--fg-inverse` text. Hover: `--accent-secondary` bg. Focus: `--glow-sm`. Disabled: 50% opacity.
- **Secondary:** `--bg-tertiary` bg, `--fg-primary` text, `--border-primary` border. Hover: `--bg-hover` bg. Focus: `--glow-sm`.
- **Outlined:** Transparent bg, `--fg-primary` text, `--border-primary` border. Hover: `--accent-primary` border + text. Focus: `--glow-sm`.
- **Icon Buttons:** 40px hit area, `--fg-secondary` icon → `--accent-primary` on hover. No label.

### Chips / Badges

**Style:** Pill radius (9999px), 2px vertical / 8px horizontal padding, 12px label (weight 500, 0.025em tracking, uppercase). Background is muted semantic color (12% opacity), text is full semantic color.

- **Primary:** `--accent-muted` bg, `--accent-primary` text.
- **Success:** `rgba(16,185,129,0.12)` bg, `--success-500` text.
- **Warning:** `rgba(245,158,11,0.12)` bg, `--warning-500` text.
- **Error/Critical:** `rgba(239,68,68,0.12)` bg, `--error-500`/`--status-critical` text.
- **Info:** `rgba(59,130,246,0.12)` bg, `--info-500` text.
- **Neutral:** `--border-primary` bg, `--fg-secondary` text.

**Severity Variants:** Critical, High, Medium, Low, Informational — each maps to its semantic color.
**Status Variants:** New, Acknowledged, Investigating, Resolved, False Positive — each maps to its semantic color.

### Cards / Containers

**Corner Style:** 12px radius (`--radius-card`).
**Background:** `--bg-secondary` (default), `--bg-tertiary` (elevated).
**Shadow Strategy:** Card shadow by default; Elevated shadow on `.card-elevated` and hover of `.card-interactive`.
**Border:** 1px `--border-primary`; hover shifts to `--accent-border`.
**Internal Padding:** 24px (--space-lg) body; 16px/24px header/footer.

**Variants:**
- **Default:** Standard card, border + card shadow.
- **Elevated:** `--bg-tertiary` bg, `--border-secondary` border, elevated shadow.
- **Interactive:** Hover lifts 2px, border → teal, shadow → elevated. Cursor pointer.

### Inputs / Fields

**Style:** 8px radius, 10px vertical / 16px horizontal padding, 16px text, `--bg-tertiary` bg, `--border-primary` border, `--fg-primary` text.
**Focus:** Border → `--accent-primary`, `--glow-sm` ring, no outline.
**Hover (enabled):** Border → `--border-secondary`.
**Error:** Border → `--error-500`, focus glow → error glow.
**Disabled:** 50% opacity, not-allowed cursor.
**Label:** 14px, weight 500, `--fg-secondary`, 4px margin-bottom.
**Error Text:** 12px, `--error-500`, 4px margin-top.
**Hint Text:** 12px, `--fg-muted`, 4px margin-top.

### Navigation

**Sidenav:** 280px expanded / 80px collapsed, `--bg-secondary` bg, right border `--border-primary`. Items: 14px label, `--fg-secondary` default → `--accent-primary` hover/active, 12px vertical / 16px horizontal padding. Active item: `--accent-primary` text + 3px left accent bar.
**Header:** 64px height, `--bg-secondary` bg, bottom border `--border-primary`. Title: 20px weight 600 `--fg-primary`. Actions: icon buttons, `--fg-secondary` → `--accent-primary` hover.
**Tabs:** Not currently used; if added: underline style, `--accent-primary` indicator, `--fg-secondary` inactive → `--fg-primary` active.

### Tables

**Wrapper:** 8px radius, 1px `--border-primary` border, horizontal scroll on overflow.
**Header:** `--bg-tertiary` bg, 12px uppercase label (tracking 0.05em, weight 600, `--fg-secondary`), 8px/16px padding.
**Rows:** `--bg-secondary` bg, hover → `--bg-hover`, 14px text `--fg-primary`, 8px/16px padding, bottom border `--border-primary`.
**Last Row:** No bottom border.
**Cell Content:** Truncate with ellipsis; mono for IDs/hashes/IPs; badges for status/severity.

### Dialogs / Modals

**Container:** `--bg-tertiary` bg, 16px radius, modal shadow, max-width 560px (default), 90vw mobile.
**Header:** 16px/24px padding, border-bottom `--border-primary`, title 20px weight 600.
**Content:** 24px padding, `--fg-secondary` body text.
**Footer:** 16px/24px padding, `--bg-tertiary` bg, border-top `--border-primary`, right-aligned actions (secondary + primary).
**Backdrop:** `--bg-overlay` (rgba(2,6,23,0.8)).

### Tooltips

**Style:** `--bg-elevated` bg, `--fg-primary` text, 8px radius, 4px/8px padding, 12px text, tooltip shadow. Arrow not implemented (CSS-only).

### Signature Component: Status Dot

**Purpose:** Inline severity/status indicator for tables, lists, headers.
**Style:** 8px circle, full semantic color, matching glow (`0 0 8px <color>`). False positive has no glow.
**Variants:** Critical, High, Medium, Low, Info, New, Acknowledged, Investigating, Resolved, False Positive.

## Do's and Don'ts

### Do:

- **Do** use the 4px base unit for all spacing. Every margin, padding, gap, and dimension is a multiple of 4px.
- **Do** reserve Deep Signal Teal (#20c9a8) for primary actions, focus rings, active navigation, and live signal indicators. Its scarcity is its power.
- **Do** use JetBrains Mono for every ID, hash, IP, timestamp, rule expression, and code snippet. If a character could be confused (1/l/I, 0/O), it must be mono.
- **Do** layer backgrounds tonally: `--bg-primary` → `--bg-secondary` → `--bg-tertiary` → `--bg-hover`. This is how depth works.
- **Do** pair every status color with text and/or icon. Color is never the sole carrier of meaning.
- **Do** use 12% opacity muted backgrounds for badges/chips with full-strength semantic text. This ensures contrast in both themes.
- **Do** respect `prefers-reduced-motion` — all animations/transitions disable instantly.
- **Do** keep focus visible: 2px solid teal, 2px offset, on every interactive element.
- **Do** use semantic border radius: 8px (button/input), 12px (card), 16px (modal), pill (badge).
- **Do** write all-caps labels at 12px, weight 500, 0.025em tracking (badges, chips, table headers).

### Don't:

- **Don't** use the primary accent for decoration, large backgrounds, or secondary emphasis. It marks "act now" — nothing else.
- **Don't** use shadows on static cards. Shadows = state response (hover, modal, dropdown) or true elevation.
- **Don't** use `#00ff00` "hacker green," `#00ffff` cyan, or bright `#ff0000` red. The palette is professional teal, semantic orange/amber/blue/purple, and deep navy.
- **Don't** use Inter for data that must be read character-by-character. That's what JetBrains Mono is for.
- **Don't** invent new radius values. The scale (2, 4, 8, 12, 16, 24, pill) covers every need.
- **Don't** use color-only status indicators. Every badge/dot has text; every table row has a badge.
- **Don't** use animations for delight. Motion only for state feedback (fade, slide, glow).
- **Don't** use bounce or elastic easing (`cubic-bezier(0.34, 1.56, 0.64, 1)` is banned). Use `cubic-bezier(0.4, 0, 0.2, 1)` (ease-out) or `cubic-bezier(0, 0, 0.2, 1)` (ease-out-expo).
- **Don't** set fixed heights on content containers. Let content determine height; use min-height for skeleton loaders only.
- **Don't** use the Rising Sun flag rays, Confederate battle flag, Nazi-era insignia, or any stylized variants as motifs, badges, or ornament. Neutral security/technology forms only.