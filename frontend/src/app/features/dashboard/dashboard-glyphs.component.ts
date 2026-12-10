import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export const SEVERITY_LABELS: Record<string, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  informational: 'Informational',
};

export const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  acknowledged: 'Acknowledged',
  investigating: 'Investigating',
  resolved: 'Resolved',
  false_positive: 'False positive',
  pending: 'Pending',
  processing: 'Processing',
  completed: 'Completed',
  partial: 'Partial',
  failed: 'Failed',
};

export function severityLabel(level: string): string {
  return SEVERITY_LABELS[level] ?? level;
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

/** Severity glyph: shape differs by level so colour is never the only cue. */
@Component({
  selector: 'app-dash-severity-glyph',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.color]': 'color()' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false">
      @switch (key()) {
        @case ('critical') {
          <path d="M7 1 13 7 7 13 1 7z" fill="currentColor" />
        }
        @case ('high') {
          <path d="M7 1.5 13 12H1z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
        }
        @case ('medium') {
          <rect x="2" y="2" width="10" height="10" rx="2" fill="currentColor" />
        }
        @case ('low') {
          <circle cx="7" cy="7" r="5.2" fill="currentColor" />
        }
        @default {
          <circle cx="7" cy="7" r="4.8" stroke="currentColor" stroke-width="1.8" />
        }
      }
    </svg>
  `,
  styles: [`
    :host { display: inline-flex; flex: none; line-height: 0; }
  `],
})
export class DashSeverityGlyphComponent {
  readonly level = input.required<string>();
  readonly size = input(14);

  readonly key = computed(() => (this.level() in SEVERITY_LABELS ? this.level() : 'informational'));
  readonly color = computed(() => `var(--severity-${this.key()})`);
}

const STATUS_COLOR: Record<string, string> = {
  new: 'var(--status-new)',
  pending: 'var(--status-new)',
  acknowledged: 'var(--status-acknowledged)',
  partial: 'var(--status-acknowledged)',
  investigating: 'var(--status-investigating)',
  processing: 'var(--status-investigating)',
  resolved: 'var(--status-resolved)',
  completed: 'var(--status-resolved)',
  false_positive: 'var(--status-false_positive)',
  failed: 'var(--severity-critical)',
};

/** Status glyph: new = ring, acknowledged = half, investigating = three-quarter, resolved = check, false positive = slashed. */
@Component({
  selector: 'app-dash-status-glyph',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.color]': 'color()' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 14 14" fill="none" aria-hidden="true" focusable="false">
      @switch (shape()) {
        @case ('half') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M7 3.2a3.8 3.8 0 0 1 0 7.6z" fill="currentColor" />
        }
        @case ('quarters') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M7 7V3.2A3.8 3.8 0 1 1 3.2 7z" fill="currentColor" />
        }
        @case ('check') {
          <circle cx="7" cy="7" r="5.3" fill="currentColor" />
          <path d="m4.6 7.2 1.7 1.7 3.1-3.3" stroke="var(--fg-inverse)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        }
        @case ('slash') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="M3.8 10.2 10.2 3.8" stroke="currentColor" stroke-width="1.6" />
        }
        @case ('cross') {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
          <path d="m5 5 4 4M9 5 5 9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        }
        @default {
          <circle cx="7" cy="7" r="5.3" stroke="currentColor" stroke-width="1.6" />
        }
      }
    </svg>
  `,
  styles: [`
    :host { display: inline-flex; flex: none; line-height: 0; }
  `],
})
export class DashStatusGlyphComponent {
  readonly status = input.required<string>();
  readonly size = input(14);

  readonly color = computed(() => STATUS_COLOR[this.status()] ?? 'var(--status-new)');
  readonly shape = computed(() => {
    switch (this.status()) {
      case 'acknowledged':
      case 'partial':
        return 'half';
      case 'investigating':
      case 'processing':
        return 'quarters';
      case 'resolved':
      case 'completed':
        return 'check';
      case 'false_positive':
        return 'slash';
      case 'failed':
        return 'cross';
      default:
        return 'ring';
    }
  });
}
