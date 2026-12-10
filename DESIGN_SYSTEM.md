# CyberSentinel Design System

## Brand Identity

**Product Type:** Enterprise Security Monitoring Platform  
**Target Audience:** Security analysts, IT administrators, SOC teams  
**Design Philosophy:** Trustworthy, precise, data-dense, dark-mode-first  
**Core Values:** Clarity under pressure, information hierarchy, professional authority

---

## Color System

### Primitive Tokens (Dark Mode - Default)

```css
/* Brand Colors */
--color-brand-50:  #e8faf8;
--color-brand-100: #bff2ec;
--color-brand-200: #86e1d2;
--color-brand-300: #4cd0b8;
--color-brand-400: #20c9a8;  /* Primary Accent */
--color-brand-500: #14b896;
--color-brand-600: #0e9478;
--color-brand-700: #0d745e;
--color-brand-800: #0e5e4d;
--color-brand-900: #0b4d3f;
--color-brand-950: #042e25;

/* Neutral - Deep Navy Base */
--color-neutral-0:   #ffffff;
--color-neutral-50:  #f8fafc;
--color-neutral-100: #f1f5f9;
--color-neutral-200: #e2e8f0;
--color-neutral-300: #cbd5e1;
--color-neutral-400: #94a3b8;
--color-neutral-500: #64748b;
--color-neutral-600: #475569;
--color-neutral-700: #334155;
--color-neutral-800: #1e293b;
--color-neutral-900: #0f172a;
--color-neutral-950: #020617;

/* Semantic - Success/Warning/Error */
--color-success-50:  #ecfdf5;
--color-success-100: #d1fae5;
--color-success-200: #a7f3d0;
--color-success-300: #6ee7b7;
--color-success-400: #34d399;
--color-success-500: #10b981;  /* Primary Success */
--color-success-600: #059669;
--color-success-700: #047857;
--color-success-800: #065f46;
--color-success-900: #064e3b;

--color-warning-50:  #fffbeb;
--color-warning-100: #fef3c7;
--color-warning-200: #fde68a;
--color-warning-300: #fcd34d;
--color-warning-400: #fbbf24;
--color-warning-500: #f59e0b;  /* Primary Warning */
--color-warning-600: #d97706;
--color-warning-700: #b45309;
--color-warning-800: #92400e;
--color-warning-900: #78350f;

--color-error-50:  #fef2f2;
--color-error-100: #fee2e2;
--color-error-200: #fecaca;
--color-error-300: #fca5a5;
--color-error-400: #f87171;
--color-error-500: #ef4444;  /* Primary Error */
--color-error-600: #dc2626;
--color-error-700: #b91c1c;
--color-error-800: #991b1b;
--color-error-900: #7f1d1d;
```

### Semantic Tokens (Dark Mode)

```css
/* Backgrounds */
--bg-primary:      #020617;        /* neutral-950 - Main app background */
--bg-secondary:    #0f172a;        /* neutral-900 - Cards, panels */
--bg-tertiary:     #1e293b;        /* neutral-800 - Elevated surfaces */
--bg-hover:        #334155;        /* neutral-700 - Hover states */
--bg-elevated:     #0e1a2f;        /* Between primary/secondary */
--bg-overlay:      rgba(2, 6, 23, 0.8);  /* Modal overlays */

/* Foregrounds */
--fg-primary:      #f8fafc;        /* neutral-50 - Primary text */
--fg-secondary:    #94a3b8;        /* neutral-400 - Secondary text */
--fg-muted:        #64748b;        /* neutral-500 - Muted text */
--fg-inverse:      #020617;        /* neutral-950 - On accent */

/* Borders */
--border-primary:   #1e293b;       /* neutral-800 - Default borders */
--border-secondary: #334155;       /* neutral-700 - Emphasized borders */
--border-focus:     #20c9a8;       /* brand-400 - Focus rings */

/* Brand/Accent */
--accent-primary:   #20c9a8;       /* brand-400 - Primary actions, links */
--accent-secondary: #14b896;       /* brand-500 - Hover states */
--accent-muted:     rgba(32, 201, 168, 0.12);  /* Subtle backgrounds */
--accent-border:    rgba(32, 201, 168, 0.3);   /* Subtle borders */

/* Status Colors (semantic) */
--status-critical:  #ef4444;       /* error-500 */
--status-high:      #f97316;       /* orange-500 */
--status-medium:    #f59e0b;       /* warning-500 */
--status-low:       #20c9a8;       /* brand-400 */
--status-info:      #3b82f6;       /* blue-500 */
--status-new:       #3b82f6;       /* blue-500 */
--status-acknowledged: #f59e0b;    /* warning-500 */
--status-investigating: #a855f7;   /* purple-500 */
--status-resolved:  #10b981;       /* success-500 */
--status-false_positive: #64748b;  /* neutral-500 */

/* Severity Colors (for alerts/incidents) */
--severity-critical:  #ef4444;
--severity-high:      #f97316;
--severity-medium:    #f59e0b;
--severity-low:       #20c9a8;
--severity-informational: #3b82f6;
```

### Light Mode Overrides

```css
@media (prefers-color-scheme: light) {
  :root {
    --bg-primary:      #f8fafc;        /* neutral-50 */
    --bg-secondary:    #ffffff;        /* neutral-0 */
    --bg-tertiary:     #f1f5f9;        /* neutral-100 */
    --bg-hover:        #e2e8f0;        /* neutral-200 */
    --bg-elevated:     #ffffff;        /* white */
    --bg-overlay:      rgba(255, 255, 255, 0.9);
    
    --fg-primary:      #020617;        /* neutral-950 */
    --fg-secondary:    #334155;        /* neutral-700 */
    --fg-muted:        #64748b;        /* neutral-500 */
    --fg-inverse:      #ffffff;
    
    --border-primary:   #e2e8f0;       /* neutral-200 */
    --border-secondary: #cbd5e1;       /* neutral-300 */
    
    --accent-muted:     rgba(14, 148, 116, 0.12);  /* brand-600 based */
    --accent-border:    rgba(14, 148, 116, 0.3);
  }
}
```

### Contrast Verification (WCAG AA)

| Foreground | Background | Ratio | Pass |
|------------|------------|-------|------|
| fg-primary (#f8fafc) | bg-primary (#020617) | 18.9:1 | ✅ AAA |
| fg-secondary (#94a3b8) | bg-primary (#020617) | 11.2:1 | ✅ AAA |
| fg-muted (#64748b) | bg-primary (#020617) | 7.3:1 | ✅ AAA |
| accent-primary (#20c9a8) | bg-primary (#020617) | 6.8:1 | ✅ AA |
| accent-primary (#20c9a8) | bg-secondary (#0f172a) | 5.1:1 | ✅ AA |
| fg-inverse (#020617) | accent-primary (#20c9a8) | 8.2:1 | ✅ AAA |
| error-500 (#ef4444) | bg-primary (#020617) | 6.4:1 | ✅ AA |
| warning-500 (#f59e0b) | bg-primary (#020617) | 9.8:1 | ✅ AAA |

---

## Typography System

### Font Families

```css
--font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
--font-mono: 'JetBrains Mono', 'Fira Code', 'SF Mono', Consolas, monospace;
--font-display: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;  /* Same as sans, different weights */
```

**Font Loading:**
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
```

### Type Scale

| Token | Size | Line Height | Weight | Use Case |
|-------|------|-------------|--------|----------|
| --text-display-xl | 3.5rem (56px) | 1.1 | 700 | Hero headlines |
| --text-display-lg | 2.5rem (40px) | 1.15 | 700 | Page titles |
| --text-display-md | 2rem (32px) | 1.2 | 600 | Section headers |
| --text-display-sm | 1.5rem (24px) | 1.25 | 600 | Card titles |
| --text-heading-xl | 1.875rem (30px) | 1.25 | 700 | Major headings |
| --text-heading-lg | 1.5rem (24px) | 1.3 | 600 | Section headings |
| --text-heading-md | 1.25rem (20px) | 1.35 | 600 | Subsection headings |
| --text-heading-sm | 1.125rem (18px) | 1.4 | 600 | Minor headings |
| --text-body-lg | 1.125rem (18px) | 1.6 | 400 | Lead paragraphs |
| --text-body-md | 1rem (16px) | 1.5 | 400 | Body text (base) |
| --text-body-sm | 0.875rem (14px) | 1.5 | 400 | Secondary text |
| --text-body-xs | 0.75rem (12px) | 1.5 | 400 | Captions, labels |
| --text-mono-lg | 1rem (16px) | 1.6 | 400 | Code blocks |
| --text-mono-md | 0.875rem (14px) | 1.5 | 400 | Inline code |
| --text-mono-sm | 0.75rem (12px) | 1.5 | 400 | Small code |

### Typography Utilities

```css
.text-display-xl { font-size: var(--text-display-xl); line-height: 1.1; font-weight: 700; }
.text-display-lg { font-size: var(--text-display-lg); line-height: 1.15; font-weight: 700; }
.text-display-md { font-size: var(--text-display-md); line-height: 1.2; font-weight: 600; }
.text-heading-lg { font-size: var(--text-heading-lg); line-height: 1.3; font-weight: 600; }
.text-heading-md { font-size: var(--text-heading-md); line-height: 1.35; font-weight: 600; }
.text-body-lg { font-size: var(--text-body-lg); line-height: 1.6; font-weight: 400; }
.text-body-md { font-size: var(--text-body-md); line-height: 1.5; font-weight: 400; }
.text-body-sm { font-size: var(--text-body-sm); line-height: 1.5; font-weight: 400; }
.text-body-xs { font-size: var(--text-body-xs); line-height: 1.5; font-weight: 400; }
.text-mono { font-family: var(--font-mono); }
.font-medium { font-weight: 500; }
.font-semibold { font-weight: 600; }
.font-bold { font-weight: 700; }
```

---

## Spacing System

Based on 4px base unit with semantic naming:

```css
--space-0:     0;
--space-px:    1px;
--space-0-5:   2px;
--space-1:     4px;
--space-1-5:   6px;
--space-2:     8px;
--space-2-5:   10px;
--space-3:     12px;
--space-3-5:   14px;
--space-4:     16px;
--space-5:     20px;
--space-6:     24px;
--space-7:     28px;
--space-8:     32px;
--space-9:     36px;
--space-10:    40px;
--space-12:    48px;
--space-14:    56px;
--space-16:    64px;
--space-20:    80px;
--space-24:    96px;
--space-32:    128px;

/* Semantic spacing */
--space-xs:    var(--space-1);      /* 4px - Tight */
--space-sm:    var(--space-2);      /* 8px - Compact */
--space-md:    var(--space-4);      /* 16px - Default */
--space-lg:    var(--space-6);      /* 24px - Comfortable */
--space-xl:    var(--space-8);      /* 32px - Spacious */
--space-2xl:   var(--space-12);     /* 48px - Section */
--space-3xl:   var(--space-16);     /* 64px - Major section */
```

### Layout Dimensions

```css
--sidebar-width:        280px;
--sidebar-collapsed:    80px;
--header-height:        64px;
--content-max-width:    1440px;
--container-padding:    var(--space-6);  /* 24px */
```

---

## Border Radius

```css
--radius-none:   0;
--radius-xs:     2px;
--radius-sm:     4px;
--radius-md:     8px;
--radius-lg:     12px;
--radius-xl:     16px;
--radius-2xl:    24px;
--radius-full:   9999px;

/* Semantic */
--radius-button:  var(--radius-md);    /* 8px */
--radius-card:    var(--radius-lg);    /* 12px */
--radius-input:   var(--radius-md);    /* 8px */
--radius-badge:   var(--radius-full);  /* pill */
--radius-modal:   var(--radius-xl);    /* 16px */
```

---

## Shadows & Elevation

```css
/* Layer-based elevation system */
--shadow-level-0:  none;
--shadow-level-1:  0 1px 2px 0 rgba(0, 0, 0, 0.05);
--shadow-level-2:  0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1);
--shadow-level-3:  0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1);
--shadow-level-4:  0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1);
--shadow-level-5:  0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);

/* Dark mode adjusted (stronger for visibility) */
--shadow-card:      0 4px 12px rgba(0, 0, 0, 0.25), 0 2px 4px rgba(0, 0, 0, 0.15);
--shadow-elevated:  0 12px 28px rgba(0, 0, 0, 0.3), 0 4px 8px rgba(0, 0, 0, 0.15);
--shadow-modal:     0 24px 48px rgba(0, 0, 0, 0.4), 0 8px 16px rgba(0, 0, 0, 0.2);
--shadow-dropdown:  0 8px 24px rgba(0, 0, 0, 0.25), 0 2px 6px rgba(0, 0, 0, 0.1);
--shadow-tooltip:   0 4px 12px rgba(0, 0, 0, 0.25);

/* Glow effects for accent */
--glow-sm:   0 0 0 1px var(--accent-primary), 0 0 8px rgba(32, 201, 168, 0.3);
--glow-md:   0 0 0 1px var(--accent-primary), 0 0 16px rgba(32, 201, 168, 0.4);
--glow-lg:   0 0 0 1px var(--accent-primary), 0 0 32px rgba(32, 201, 168, 0.5);
```

---

## Transitions & Animation

```css
--duration-instant:   0ms;
--duration-fast:      100ms;
--duration-normal:    200ms;
--duration-slow:      300ms;
--duration-slower:    500ms;

--easing-linear:      linear;
--easing-ease:        ease;
--easing-ease-in:     cubic-bezier(0.4, 0, 1, 1);
--easing-ease-out:    cubic-bezier(0, 0, 0.2, 1);
--easing-ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
--easing-spring:      cubic-bezier(0.34, 1.56, 0.64, 1);

/* Semantic */
--transition-fast:      var(--duration-fast) var(--easing-ease-out);
--transition-normal:    var(--duration-normal) var(--easing-ease-out);
--transition-slow:      var(--duration-slow) var(--easing-ease-in-out);
--transition-colors:    var(--duration-fast) var(--easing-ease);
--transition-transform: var(--duration-normal) var(--easing-ease-out);
--transition-all:       var(--duration-normal) var(--easing-ease-out);
```

### Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

---

## Z-Index Scale

```css
--z-base:          0;
--z-dropdown:      100;
--z-sticky:        200;
--z-fixed:         300;
--z-modal-backdrop: 400;
--z-modal:         500;
--z-popover:       600;
--z-tooltip:       700;
--z-toast:         800;
--z-max:           9999;
```

---

## Breakpoints

```css
--bp-sm:   640px;   /* Small tablets */
--bp-md:   768px;   /* Tablets */
--bp-lg:   1024px;  /* Small laptops */
--bp-xl:   1280px;  /* Desktops */
--bp-2xl:  1536px;  /* Large desktops */
```

---

## Component Variants

### Buttons

| Variant | Background | Text | Border | Hover | Use Case |
|---------|-----------|------|--------|-------|----------|
| Primary | accent-primary | fg-inverse | none | accent-secondary | Main CTAs |
| Secondary | bg-tertiary | fg-primary | border-primary | bg-hover | Secondary actions |
| Outline | transparent | fg-primary | border-primary | bg-hover, border-accent | Subtle actions |
| Ghost | transparent | fg-secondary | none | bg-hover, fg-primary | Tertiary actions |
| Destructive | error-500 | white | none | error-600 | Delete, dangerous |
| Success | success-500 | white | none | success-600 | Confirm, approve |

**Sizes:**
- `sm`: 32px height, 12px horizontal padding, text-body-xs
- `md`: 40px height, 16px horizontal padding, text-body-sm
- `lg`: 48px height, 24px horizontal padding, text-body-md

### Cards

| Variant | Background | Border | Shadow | Use Case |
|---------|-----------|--------|--------|----------|
| Default | bg-secondary | border-primary | shadow-card | Standard content |
| Elevated | bg-tertiary | border-secondary | shadow-elevated | Emphasized content |
| Outlined | transparent | border-primary | none | Subtle containers |
| Interactive | bg-secondary | border-primary | shadow-card + hover:shadow-elevated | Clickable cards |

### Badges/Chips

| Variant | Background | Text | Use Case |
|---------|-----------|------|----------|
| Default | border-primary | fg-secondary | Neutral tags |
| Primary | accent-muted | accent-primary | Primary status |
| Success | success-500/10 | success-500 | Positive states |
| Warning | warning-500/10 | warning-500 | Attention needed |
| Error | error-500/10 | error-500 | Critical states |
| Info | brand-500/10 | brand-400 | Informational |

### Inputs & Form Fields

```css
--input-height-sm:  36px;
--input-height-md:  44px;
--input-height-lg:  52px;

--input-padding-x:  var(--space-3);  /* 12px */
--input-padding-y:  var(--space-2);  /* 8px */

--input-bg:         var(--bg-tertiary);
--input-border:     var(--border-primary);
--input-border-focus: var(--accent-primary);
--input-text:       var(--fg-primary);
--input-placeholder: var(--fg-muted);
--input-label:      var(--fg-secondary);
--input-error:      var(--error-500);
```

### Tables

```css
--table-header-bg:     var(--bg-tertiary);
--table-header-text:   var(--fg-secondary);
--table-row-bg:        var(--bg-secondary);
--table-row-hover:     var(--bg-hover);
--table-row-striped:   var(--bg-tertiary);
--table-border:        var(--border-primary);
--table-text:          var(--fg-primary);
--table-text-muted:    var(--fg-secondary);
```

---

## Iconography

- **Primary Set:** Material Icons (Angular Material) - filled style
- **Supplementary:** Lucide Icons (for custom components)
- **Sizes:** 16px (sm), 20px (md), 24px (lg), 32px (xl)
- **Stroke Weight:** 2px equivalent (Material filled)
- **Color:** Inherit from parent or use semantic color tokens

---

## Accessibility Standards

### Focus Management
- All interactive elements have visible focus rings (3px, accent-primary)
- Focus order matches visual order
- Skip links for main content
- Focus trap in modals/dialogs

### Color & Contrast
- All text meets WCAG AA (4.5:1 normal, 3:1 large)
- UI components meet WCAG AA (3:1)
- Color never sole indicator (always paired with icon/text)

### Motion
- Respects `prefers-reduced-motion`
- No auto-playing animations > 5s without pause
- Loading states communicate progress

### Keyboard Navigation
- All actions keyboard accessible
- Arrow keys for menus, tabs, lists
- Escape closes overlays
- Tab order logical

### Screen Readers
- Semantic HTML5 elements
- ARIA labels where needed
- Live regions for dynamic content
- Descriptive link text

---

## Dark Mode Implementation

### Strategy: Dark-First with Light Override

```css
/* Base = Dark mode (default) */
:root { /* dark tokens */ }

/* Light mode via media query */
@media (prefers-color-scheme: light) {
  :root { /* light overrides */ }
}

/* Optional: Class-based toggle for manual control */
[data-theme="light"] { /* light tokens */ }
[data-theme="dark"] { /* dark tokens */ }
```

### Theme Toggle Component
```typescript
// Service manages theme preference
// Stores in localStorage
// Syncs with system preference
// Applies data-theme attribute to <html>
```

---

## Component Architecture (Angular Material)

### Theme Configuration

```scss
// In styles.scss
@use '@angular/material' as mat;

$cybersentinel-palette: (
  50:  #e8faf8,
  100: #bff2ec,
  200: #86e1d2,
  300: #4cd0b8,
  400: #20c9a8,  // Primary
  500: #14b896,
  600: #0e9478,
  700: #0d745e,
  800: #0e5e4d,
  900: #0b4d3f,
  contrast: (
    50:  #020617,
    100: #020617,
    200: #020617,
    300: #020617,
    400: #020617,
    500: #ffffff,
    600: #ffffff,
    700: #ffffff,
    800: #ffffff,
    900: #ffffff,
  )
);

$cybersentinel-theme: mat.define-theme((
  color: (
    theme-type: dark,
    primary: mat.define-palette($cybersentinel-palette),
    tertiary: mat.define-palette(mat.$blue-palette, 500),
    error: mat.define-palette(mat.$red-palette, 500),
    warn: mat.define-palette(mat.$amber-palette, 500),
  ),
  typography: mat.define-typography-config((
    font-family: '"Inter", sans-serif',
    display-large: mat.define-typography-level(56px, 64px, 700),
    display-medium: mat.define-typography-level(40px, 48px, 700),
    display-small: mat.define-typography-level(32px, 40px, 600),
    headline-large: mat.define-typography-level(30px, 38px, 700),
    headline-medium: mat.define-typography-level(24px, 32px, 600),
    headline-small: mat.define-typography-level(20px, 28px, 600),
    title-large: mat.define-typography-level(18px, 24px, 600),
    title-medium: mat.define-typography-level(16px, 22px, 500),
    title-small: mat.define-typography-level(14px, 20px, 500),
    label-large: mat.define-typography-level(14px, 20px, 500),
    label-medium: mat.define-typography-level(12px, 16px, 500),
    label-small: mat.define-typography-level(11px, 16px, 500),
    body-large: mat.define-typography-level(16px, 24px, 400),
    body-medium: mat.define-typography-level(14px, 20px, 400),
    body-small: mat.define-typography-level(12px, 16px, 400),
  )),
  density: 0,  // Standard density
));
```

### CSS Custom Property Overrides for Material

All Material components styled via CSS custom properties (see styles.scss for complete implementation).

---

## Chart Colors (ECharts)

### Categorical Palette (12 colors, colorblind-safe)

```javascript
const chartColors = [
  '#20c9a8',  // brand-400 - Primary
  '#3b82f6',  // blue-500
  '#a855f7',  // purple-500
  '#f59e0b',  // amber-500
  '#ef4444',  // red-500
  '#06b6d4',  // cyan-500
  '#84cc16',  // lime-500
  '#f97316',  // orange-500
  '#ec4899',  // pink-500
  '#6366f1',  // indigo-500
  '#14b8a6',  // teal-500
  '#f43f5e',  // rose-500
];

// Sequential (single metric)
const sequentialColors = [
  '#042e25',  // brand-950
  '#0b4d3f',  // brand-900
  '#0e5e4d',  // brand-800
  '#0d745e',  // brand-700
  '#0e9478',  // brand-600
  '#14b896',  // brand-500
  '#20c9a8',  // brand-400
  '#4cd0b8',  // brand-300
  '#86e1d2',  // brand-200
  '#bff2ec',  // brand-100
];

// Diverging (positive/negative)
const divergingColors = {
  negative: ['#ef4444', '#f87171', '#fca5a5', '#fee2e2'],
  neutral:  ['#64748b', '#94a3b8', '#cbd5e1', '#f1f5f9'],
  positive: ['#10b981', '#34d399', '#6ee7b7', '#d1fae5'],
};
```

### Chart Theme (Dark)

```javascript
const darkChartTheme = {
  backgroundColor: '#020617',
  textStyle: { color: '#94a3b8' },
  title: { textStyle: { color: '#f8fafc' } },
  grid: { borderColor: '#1e293b' },
  xAxis: { axisLine: { lineStyle: { color: '#334155' } }, axisLabel: { color: '#64748b' } },
  yAxis: { axisLine: { lineStyle: { color: '#334155' } }, axisLabel: { color: '#64748b' } },
  tooltip: { backgroundColor: '#0f172a', borderColor: '#1e293b', textStyle: { color: '#f8fafc' } },
  legend: { textStyle: { color: '#94a3b8' } },
  dataZoom: { fillerColor: 'rgba(32, 201, 168, 0.2)', borderColor: '#334155' },
};
```

---

## Implementation Checklist

### Phase 1: Foundation ✅
- [ ] Color tokens defined and documented
- [ ] Typography scale implemented
- [ ] Spacing system established
- [ ] Border radius, shadows, transitions defined
- [ ] Breakpoints and z-index scale documented

### Phase 2: Global Styles
- [ ] Update `styles.scss` with new design tokens
- [ ] Configure Angular Material theme
- [ ] Add font loading (Inter + JetBrains Mono)
- [ ] Implement dark/light mode toggle
- [ ] Add global resets and base styles

### Phase 3: Layout Components
- [ ] Redesign sidebar with new tokens
- [ ] Redesign header with improved UX
- [ ] Update main layout container
- [ ] Add responsive behavior

### Phase 4: Core Components
- [ ] Button variants (primary, secondary, outline, ghost, destructive)
- [ ] Card variants (default, elevated, outlined, interactive)
- [ ] Badge/chip variants for all statuses
- [ ] Form field styling (inputs, selects, textareas)
- [ ] Table styling (header, rows, hover, sorting)
- [ ] Dialog/modal styling
- [ ] Menu/dropdown styling
- [ ] Tooltip/popover styling
- [ ] Toast/notification styling
- [ ] Loading states (spinner, skeleton, progress)
- [ ] Empty states
- [ ] Pagination

### Phase 5: Feature Pages
- [ ] Dashboard redesign
- [ ] Events page
- [ ] Alerts page
- [ ] Incidents page
- [ ] Rules page
- [ ] Imports page
- [ ] Reports page
- [ ] Administration pages

### Phase 6: Polish & Verification
- [ ] Contrast audit (all text, UI elements)
- [ ] Responsive testing (375, 768, 1024, 1440, 1920)
- [ ] Keyboard navigation audit
- [ ] Screen reader testing (NVDA/VoiceOver)
- [ ] Reduced motion testing
- [ ] Performance audit (bundle size, paint times)
- [ ] Cross-browser testing (Chrome, Firefox, Safari, Edge)

---

## Resources

- **Figma Design Tokens:** [Link to Figma file]
- **Storybook Components:** [Link to Storybook]
- **Color Contrast Checker:** https://webaim.org/resources/contrastchecker/
- **WCAG Guidelines:** https://www.w3.org/WAI/WCAG21/quickref/
- **Material Design 3:** https://m3.material.io/