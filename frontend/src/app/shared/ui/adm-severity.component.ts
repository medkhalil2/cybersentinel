import { Component, Input } from '@angular/core';

/** Severity glyph (shape differs per level) followed by its text label. */
@Component({
  selector: 'adm-severity',
  standalone: true,
  template: `
    <span class="sev" [style.color]="'var(--severity-' + level + ')'">
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        @switch (level) {
          @case ('critical') { <path d="M6 0.5 11.5 6 6 11.5 0.5 6Z" fill="currentColor" /> }
          @case ('high') { <path d="M6 1 11.5 11 0.5 11Z" fill="currentColor" /> }
          @case ('medium') { <rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="currentColor" /> }
          @case ('low') { <circle cx="6" cy="6" r="5" fill="currentColor" /> }
          @default { <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" stroke-width="1.5" /> }
        }
      </svg>
      <span class="sev-label">{{ level }}</span>
    </span>
  `,
  styles: [`
    .sev { display: inline-flex; align-items: center; gap: 8px; }
    .sev svg { flex: none; }
    .sev-label { color: var(--fg-primary); text-transform: capitalize; font-size: 14px; }
  `],
})
export class AdmSeverityComponent {
  @Input() level: string = 'informational';
}
