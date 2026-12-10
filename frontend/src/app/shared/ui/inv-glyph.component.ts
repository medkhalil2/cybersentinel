import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const SEVERITIES = ['critical', 'high', 'medium', 'low', 'informational'];

/** Incident statuses reuse the alert status glyph shapes. */
const STATUS_ALIAS: Record<string, string> = {
  under_investigation: 'investigating',
  contained: 'acknowledged',
};

/**
 * Severity / status glyph. Shape (not only colour) encodes the level:
 * critical diamond, high triangle, medium square, low disc, informational ring;
 * new ring, acknowledged/contained half, investigating dotted half, resolved check,
 * false positive slashed ring. Always pair with a text label.
 */
@Component({
  selector: 'app-inv-glyph',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.color]': 'color()', '[style.width.px]': 'size()', '[style.height.px]': 'size()', 'aria-hidden': 'true' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 14 14" fill="none">
      @switch (shape()) {
        @case ('critical') { <path d="M7 1 13 7 7 13 1 7z" fill="currentColor" /> }
        @case ('high') { <path d="M7 1.5 13 12H1z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" /> }
        @case ('medium') { <rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" /> }
        @case ('low') { <circle cx="7" cy="7" r="5.2" fill="currentColor" /> }
        @case ('informational') { <circle cx="7" cy="7" r="4.8" stroke="currentColor" stroke-width="1.8" /> }
        @case ('new') { <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" /> }
        @case ('acknowledged') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill="currentColor" />
        }
        @case ('investigating') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M7 7V3.2A3.8 3.8 0 1 1 3.2 7z" fill="currentColor" />
        }
        @case ('resolved') {
          <circle cx="7" cy="7" r="5.3" fill="currentColor" />
          <path d="m4.6 7.2 1.7 1.7 3.1-3.3" stroke="var(--bg-primary)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('false_positive') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M3.8 10.2 10.2 3.8" stroke="currentColor" stroke-width="1.6" />
        }
      }
    </svg>
  `,
  styles: [`:host { display: inline-flex; flex: none; }`],
})
export class InvGlyphComponent {
  readonly value = input.required<string>();
  readonly size = input(14);
  protected readonly shape = computed(() => STATUS_ALIAS[this.value()] ?? this.value());
  protected readonly color = computed(() => {
    const v = this.value();
    if (SEVERITIES.includes(v)) return `var(--severity-${v})`;
    return `var(--status-${STATUS_ALIAS[v] ?? v})`;
  });
}
