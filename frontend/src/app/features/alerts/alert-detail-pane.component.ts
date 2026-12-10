import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AlertService, AiSource } from '../../core/services/alert.service';
import { Alert } from '../../shared/models/alert.model';
import { AlertsGlyphComponent } from '../../shared/ui/alerts-glyph.component';
import {
  AlertStatus, STATUS_LABEL, STATUS_ORDER, SEVERITY_LABEL,
  assigneeId, dayKey, eventCount, fmtDayTime, fmtDayYear, fmtHms, fmtSpan, humanize,
  noteAuthor, populatedEvents, ruleName, ruleOf,
} from './alerts-format';

export interface AssigneeOption { id: string; name: string; }

@Component({
  selector: 'app-alert-detail-pane',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, AlertsGlyphComponent],
  template: `
    @if (loading()) {
      <div class="state" role="status">
        <span class="spin" aria-hidden="true"></span>
        <p>Loading alert</p>
      </div>
    } @else if (error()) {
      <div class="state" role="alert">
        <p class="state-title">Could not load this alert</p>
        <p class="muted">{{ error() }}</p>
        <button type="button" class="btn" (click)="retry.emit()">Try again</button>
      </div>
    } @else if (alert()) {
      @let a = alert()!;
      <div class="dh">
        <div class="pager">
          <button type="button" class="ib" aria-label="Previous alert" [disabled]="!hasPrev()" (click)="prev.emit()">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m4 10 4-4 4 4" /></svg>
          </button>
          <button type="button" class="ib" aria-label="Next alert" [disabled]="!hasNext()" (click)="next.emit()">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4" /></svg>
          </button>
          @if (position() > 0) {
            <span class="pos mono"><b>{{ position() }}</b> / {{ total() }}</span>
          }
        </div>
        <span class="id mono">{{ a._id }}</span>
      </div>

      <div class="dbody">
        <div class="col">
          <h2 class="title">{{ a.title }}</h2>
          <div class="tags">
            <span class="chip"><app-alerts-glyph [value]="a.severity" [size]="13" />{{ sevLabel[a.severity] }} severity</span>
            <span class="chip"><app-alerts-glyph [value]="a.status" [size]="13" />{{ statusLabel[a.status] }}</span>
            <span class="chip mono plain">{{ count() }} {{ count() === 1 ? 'event' : 'events' }}</span>
          </div>

          <section class="why" aria-labelledby="why-h">
            <h3 id="why-h">Why this fired</h3>
            @if (rule(); as r) {
              <p class="lead">{{ r.description || a.description }}</p>
              <dl class="logic">
                <div><dt>Rule</dt><dd>{{ r.name }}</dd></div>
                @for (c of conditions(); track c.key) {
                  <div><dt>{{ c.key }}</dt><dd class="mono">{{ c.value }}</dd></div>
                }
              </dl>
            } @else {
              <p class="lead">{{ a.description }}</p>
            }
            @if (events().length) {
              <p class="match">
                <span class="muted">In this alert: </span>{{ matchSummary().types }} involving
                <b class="mono">{{ matchSummary().users }}</b>, <b class="mono">{{ matchSummary().ips }}</b>
                and <b class="mono">{{ matchSummary().hosts }}</b>.
              </p>
            }
          </section>

          <section class="ev" aria-labelledby="ev-h">
            <div class="evh">
              <h3 id="ev-h">Evidence timeline</h3>
              <span class="muted">
                @if (events().length < count()) { {{ events().length }} of {{ count() }} events, oldest first }
                @else { {{ count() }} {{ count() === 1 ? 'event' : 'events' }}, oldest first }
              </span>
            </div>
            @if (events().length === 0) {
              <p class="muted empty">No evidence events are attached to this alert.</p>
            } @else {
              <div class="cols" aria-hidden="true">
                <span></span>
                <div class="grid5"><span>Time UTC</span><span>Event</span><span>User</span><span>Source IP</span><span>Host</span></div>
              </div>
              <ol>
                @for (e of events(); track e._id; let i = $index) {
                  @if (i === 0 || dayOf(e.timestamp) !== dayOf(events()[i - 1].timestamp)) {
                    <li class="day mono" aria-hidden="true">{{ day(e.timestamp) }}</li>
                  }
                  <li class="er" [class.last]="i === events().length - 1">
                    <span class="dot"><app-alerts-glyph [value]="e.severity" [size]="11" /></span>
                    <div class="evbody">
                      <div class="grid5 l1">
                        <span class="mono">{{ hms(e.timestamp) }}</span>
                        <span class="ty" [title]="sevLabel[e.severity] + ' severity'">{{ human(e.eventType) }}</span>
                        <span class="mono trunc">{{ e.username || '-' }}</span>
                        <span class="mono trunc dimmer">{{ e.sourceIp || '-' }}</span>
                        <span class="mono trunc dimmer">{{ e.hostname || '-' }}</span>
                      </div>
                      <div class="msg mono">{{ e.message }}</div>
                    </div>
                  </li>
                }
              </ol>
            }
          </section>

          <section class="sec" aria-labelledby="ai-h">
            <div class="evh">
              <h3 id="ai-h">AI explanation</h3>
              @if (aiExplanation()) {
                <span class="tag">{{ aiLabel() }}</span>
              }
              @if (canEdit()) {
                <button type="button" class="btn sm push" (click)="generate()" [disabled]="aiLoading()">
                  {{ aiExplanation() ? 'Regenerate' : 'Generate' }}
                </button>
              }
            </div>
            @if (aiLoading()) {
              <p class="muted" role="status">Generating explanation</p>
            } @else if (aiExplanation()) {
              <div class="ai-body" [innerHTML]="markdown(aiExplanation())"></div>
              @if (a.aiGeneratedAt) {
                <p class="muted small mono">Generated {{ dt(a.aiGeneratedAt) }} UTC</p>
              }
            } @else {
              <p class="muted">No explanation yet.{{ canEdit() ? ' Generate one to summarise this alert.' : '' }}</p>
            }
          </section>

          <section class="sec" aria-labelledby="notes-h">
            <div class="evh">
              <h3 id="notes-h">Notes</h3>
              <span class="muted mono">{{ a.notes.length || 0 }}</span>
            </div>
            @for (n of a.notes || []; track n.createdAt) {
              <div class="note">
                <div class="nh"><b>{{ author(n) }}</b><span class="mono muted">{{ dt(n.createdAt) }} UTC</span></div>
                <p>{{ n.content }}</p>
              </div>
            } @empty {
              <p class="muted">No investigation notes yet.</p>
            }
            @if (canEdit()) {
              <div class="addnote">
                <label class="sr" for="note-input">Add investigation note</label>
                <textarea id="note-input" rows="3" [(ngModel)]="newNote" placeholder="Add an investigation note"
                  (keydown.control.enter)="addNote()" (keydown.meta.enter)="addNote()"></textarea>
                <button type="button" class="btn" (click)="addNote()" [disabled]="!newNote.trim() || noteLoading()">Add note</button>
              </div>
            }
          </section>
        </div>

        <aside class="props" aria-label="Alert properties">
          <dl>
            <div class="pr">
              <dt><label for="status-sel">Status</label></dt>
              <dd>
                <app-alerts-glyph [value]="a.status" />
                @if (canEdit()) {
                  <select id="status-sel" [value]="a.status" (change)="onStatus($event)">
                    @for (s of statuses; track s) { <option [value]="s" [selected]="s === a.status">{{ statusLabel[s] }}</option> }
                  </select>
                } @else { <span>{{ statusLabel[a.status] }}</span> }
              </dd>
            </div>
            <div class="pr">
              <dt>Severity</dt>
              <dd><app-alerts-glyph [value]="a.severity" />{{ sevLabel[a.severity] }}</dd>
            </div>
            <div class="pr">
              <dt><label for="assignee-sel">Assignee</label></dt>
              <dd>
                @if (canEdit()) {
                  <select id="assignee-sel" (change)="onAssignee($event)">
                    <option value="" [selected]="!assignee()">Unassigned</option>
                    @for (o of assigneeChoices(); track o.id) { <option [value]="o.id" [selected]="o.id === assignee()">{{ o.name }}</option> }
                  </select>
                } @else { <span>{{ assigneeName() || 'Unassigned' }}</span> }
              </dd>
            </div>
            <div class="pr"><dt>Rule</dt><dd class="wrap">{{ rn() }}</dd></div>
            <div class="pr"><dt>First seen</dt><dd class="mono">{{ dt(a.firstSeen) }} UTC</dd></div>
            <div class="pr"><dt>Last seen</dt><dd class="mono">{{ dt(a.lastSeen) }} UTC</dd></div>
            <div class="pr"><dt>Span</dt><dd class="mono">{{ span() }}</dd></div>
          </dl>

          @if (canEdit()) {
            <div class="acts">
              <button type="button" class="btn" [disabled]="a.status === 'acknowledged'" (click)="statusChange.emit('acknowledged')">
                <app-alerts-glyph value="acknowledged" />Acknowledge<kbd>a</kbd>
              </button>
              <button type="button" class="btn pri" [disabled]="a.status === 'investigating'" (click)="statusChange.emit('investigating')">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>Investigate<kbd>i</kbd>
              </button>
              <button type="button" class="btn" [disabled]="a.status === 'resolved'" (click)="statusChange.emit('resolved')">
                <app-alerts-glyph value="resolved" />Resolve
              </button>
              <button type="button" class="btn" [disabled]="creatingIncident()" (click)="createIncident.emit()">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 14 13H2z" /><path d="M8 6.500v3M8 11.200v.1" /></svg>
                {{ creatingIncident() ? 'Creating incident' : 'Create incident' }}
              </button>
              <button type="button" class="btn" [disabled]="a.status === 'false_positive'" (click)="statusChange.emit('false_positive')">
                <app-alerts-glyph value="false_positive" />Mark false positive
              </button>
            </div>
          }
        </aside>
      </div>
    } @else {
      <div class="state">
        <p class="state-title">No alert selected</p>
        <p class="muted">Pick an alert from the queue to review it.</p>
      </div>
    }
  `,
  styles: [`
    :host { display: grid; grid-template-rows: auto 1fr; min-height: 0; min-width: 0; background: var(--bg-primary); color: var(--fg-primary); font-size: 14px; }
    .mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
    .muted { color: var(--fg-muted); }
    .small { font-size: 13px; margin-top: 8px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
    button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
    :focus-visible { outline: 2px solid var(--accent-primary); outline-offset: -2px; }

    .state { grid-row: 1 / -1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 32px; text-align: center; }
    .state p { margin: 0; }
    .state-title { font-weight: 600; font-size: 15px; }
    .spin { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--border-secondary); border-top-color: var(--accent-primary); animation: spin .8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 3s; } }

    .dh { display: flex; align-items: center; gap: 12px; padding: 8px 20px; border-bottom: 1px solid var(--border-primary); min-height: 48px; }
    .pager { display: flex; align-items: center; gap: 2px; }
    .ib { width: 32px; height: 32px; border-radius: 6px; display: grid; place-items: center; color: var(--fg-secondary); }
    .ib:hover:not(:disabled) { background: var(--bg-hover); color: var(--fg-primary); }
    .ib:disabled { opacity: .35; cursor: default; }
    .pos { padding: 0 8px; color: var(--fg-secondary); }
    .pos b { color: var(--fg-primary); font-weight: 600; }
    .id { margin-left: auto; color: var(--fg-muted); }

    .dbody { display: grid; grid-template-columns: minmax(0, 1fr) 236px; min-height: 0; }
    .col { overflow: auto; padding: 20px 24px 32px; min-width: 0; }
    h2.title { margin: 0 0 10px; font-size: 22px; line-height: 1.25; font-weight: 600; letter-spacing: -.02em; }
    h3 { margin: 0; font-size: 14px; font-weight: 600; }
    .tags { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 18px; }
    .chip { display: inline-flex; gap: 7px; align-items: center; height: 26px; padding: 0 10px 0 8px; border: 1px solid var(--border-secondary); border-radius: 13px; font-weight: 500; white-space: nowrap; }
    .chip.plain { font-weight: 400; padding-left: 10px; }

    .why { background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-card); padding: 16px 18px; margin-bottom: 22px; }
    .why h3 { margin-bottom: 8px; }
    .lead { margin: 0; font-size: 15px; line-height: 1.55; }
    .logic { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, max-content)); gap: 8px 28px; margin: 14px 0 0; padding-top: 12px; border-top: 1px solid var(--border-primary); }
    .logic dt { color: var(--fg-muted); font-size: 12px; }
    .logic dd { margin: 1px 0 0; font-size: 14px; }
    .match { margin: 12px 0 0; color: var(--fg-secondary); line-height: 1.55; }
    .match b { color: var(--fg-primary); font-weight: 500; }

    .evh { display: flex; align-items: baseline; gap: 10px; margin-bottom: 6px; }
    .push { margin-left: auto; }
    .tag { font-size: 12px; border: 1px solid var(--border-secondary); border-radius: 4px; padding: 1px 6px; color: var(--fg-secondary); }
    .ev, .sec { margin-bottom: 26px; }
    .empty { margin: 8px 0; }
    .grid5 { display: grid; grid-template-columns: 74px 140px 100px 126px minmax(0, 1fr); gap: 8px; }
    .cols { display: grid; grid-template-columns: 22px 1fr; gap: 0 10px; color: var(--fg-muted); font-size: 12px; height: 28px; align-items: center; border-bottom: 1px solid var(--border-primary); }
    ol { list-style: none; margin: 0; padding: 0; }
    .day { color: var(--fg-muted); height: 28px; display: flex; align-items: center; gap: 10px; margin-top: 4px; }
    .day::after { content: ""; flex: 1; border-top: 1px solid var(--border-primary); }
    .er { display: grid; grid-template-columns: 22px 1fr; gap: 0 10px; padding: 7px 8px 7px 0; position: relative; }
    .er:hover { background: var(--bg-secondary); }
    .dot { display: grid; place-items: start center; padding-top: 4px; position: relative; }
    .er:not(.last) .dot::after { content: ""; position: absolute; top: 22px; bottom: -9px; left: 50%; border-left: 1px solid var(--border-secondary); }
    .l1 { align-items: baseline; }
    .ty { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .trunc { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .dimmer { color: var(--fg-secondary); }
    .msg { color: var(--fg-muted); margin-top: 2px; word-break: break-word; }
    .evbody { min-width: 0; }

    .ai-body { line-height: 1.6; color: var(--fg-primary); max-width: 72ch; }
    :host ::ng-deep .ai-body h1, :host ::ng-deep .ai-body h2, :host ::ng-deep .ai-body h3 { font-size: 14px; margin: 12px 0 4px; }
    :host ::ng-deep .ai-body code { font-family: var(--font-mono); background: var(--bg-tertiary); padding: 0 4px; border-radius: 4px; }
    :host ::ng-deep .ai-body ul { margin: 6px 0; padding-left: 20px; }

    .note { border-top: 1px solid var(--border-primary); padding: 10px 0; }
    .nh { display: flex; gap: 12px; align-items: baseline; font-size: 14px; }
    .nh b { font-weight: 600; }
    .note p { margin: 4px 0 0; white-space: pre-wrap; line-height: 1.5; }
    .addnote { display: grid; gap: 8px; justify-items: start; margin-top: 8px; }
    textarea { width: 100%; resize: vertical; font: inherit; color: var(--fg-primary); background: var(--bg-secondary); border: 1px solid var(--border-secondary); border-radius: 6px; padding: 8px 10px; }
    textarea::placeholder { color: var(--fg-muted); }

    .props { border-left: 1px solid var(--border-primary); padding: 16px 18px 20px; overflow: auto; background: var(--bg-secondary); display: flex; flex-direction: column; }
    dl { margin: 0; }
    .pr { display: grid; gap: 2px; padding: 8px 0; }
    .pr dt { color: var(--fg-muted); font-size: 12px; }
    .pr dd { margin: 0; display: flex; align-items: center; gap: 8px; min-height: 24px; }
    .pr dd.wrap { align-items: flex-start; }
    select { font: inherit; color: var(--fg-primary); background: var(--bg-secondary); border: 1px solid var(--border-secondary); border-radius: 6px; height: 30px; padding: 0 6px; min-width: 0; flex: 1; }
    select option { background: var(--bg-secondary); color: var(--fg-primary); }

    .acts { display: grid; gap: 8px; margin-top: auto; padding-top: 16px; border-top: 1px solid var(--border-primary); }
    .btn { height: 36px; border-radius: 6px; border: 1px solid var(--border-secondary); background: var(--bg-tertiary); display: flex; align-items: center; gap: 9px; padding: 0 12px; font-weight: 500; text-align: left; }
    .btn.sm { height: 28px; padding: 0 10px; font-size: 13px; }
    .btn:hover:not(:disabled) { background: var(--bg-hover); }
    .btn:disabled { color: var(--fg-muted); cursor: default; opacity: .7; }
    .btn.pri { background: var(--accent-primary); border-color: var(--accent-primary); color: var(--fg-inverse); font-weight: 600; }
    .btn.pri:hover:not(:disabled) { background: var(--accent-primary); filter: brightness(1.08); }
    .btn.pri:disabled { opacity: .5; color: var(--fg-inverse); }
    .btn kbd { margin-left: auto; font: 500 12px var(--font-mono); border: 1px solid var(--border-secondary); border-radius: 4px; padding: 1px 6px; min-width: 22px; text-align: center; }
    .btn.pri kbd { border-color: currentColor; opacity: .75; }

    @media (max-width: 1100px) {
      .dbody { grid-template-columns: 1fr; overflow: auto; }
      .props { border-left: 0; border-top: 1px solid var(--border-primary); }
      .col { overflow: visible; }
    }
  `],
})
export class AlertDetailPaneComponent {
  private readonly alertService = inject(AlertService);
  private readonly snackBar = inject(MatSnackBar);

  readonly alert = input<Alert | null>(null);
  readonly loading = input(false);
  readonly error = input('');
  readonly position = input(0);
  readonly total = input(0);
  readonly hasPrev = input(false);
  readonly hasNext = input(false);
  readonly canEdit = input(false);
  readonly assignees = input<AssigneeOption[]>([]);
  readonly creatingIncident = input(false);

  readonly prev = output<void>();
  readonly next = output<void>();
  readonly retry = output<void>();
  readonly statusChange = output<AlertStatus>();
  readonly assign = output<string | null>();
  readonly createIncident = output<void>();
  /** Emitted when notes or the AI explanation changed the alert. */
  readonly updated = output<Alert>();

  readonly statuses = STATUS_ORDER;
  readonly statusLabel = STATUS_LABEL;
  readonly sevLabel = SEVERITY_LABEL;

  newNote = '';
  readonly noteLoading = signal(false);
  readonly aiLoading = signal(false);
  private readonly aiSource = signal<{ id: string; source: AiSource } | null>(null);

  readonly events = computed(() => { const a = this.alert(); return a ? populatedEvents(a) : []; });
  readonly count = computed(() => { const a = this.alert(); return a ? eventCount(a) : 0; });
  readonly rule = computed(() => { const a = this.alert(); return a ? ruleOf(a) : null; });
  readonly rn = computed(() => { const a = this.alert(); return a ? ruleName(a) : ''; });
  readonly span = computed(() => { const a = this.alert(); return a ? fmtSpan(a.firstSeen, a.lastSeen) : ''; });
  readonly assignee = computed(() => { const a = this.alert(); return a ? assigneeId(a) : ''; });
  readonly aiExplanation = computed(() => this.alert()?.aiExplanation ?? '');

  readonly assigneeName = computed(() => {
    const id = this.assignee();
    return this.assigneeChoices().find(o => o.id === id)?.name ?? '';
  });

  /** Known assignees plus whoever is currently assigned, so the select can always show the current value. */
  readonly assigneeChoices = computed<AssigneeOption[]>(() => {
    const list = [...this.assignees()];
    const a = this.alert();
    const cur = a?.assignedTo;
    if (cur && typeof cur === 'object' && !list.some(o => o.id === cur._id)) list.push({ id: cur._id, name: cur.name });
    return list;
  });

  readonly conditions = computed(() => {
    const r = this.rule();
    if (!r?.conditions) return [];
    return Object.entries(r.conditions).map(([k, v]) => ({
      key: humanize(k),
      value: v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v),
    }));
  });

  readonly matchSummary = computed(() => {
    const ev = this.events();
    const counts = new Map<string, number>();
    for (const e of ev) counts.set(e.eventType, (counts.get(e.eventType) ?? 0) + 1);
    const types = [...counts].map(([t, n]) => `${n} ${humanize(t).toLowerCase()}`).join(' and ');
    const distinct = (vals: (string | undefined)[], noun: string) => {
      const set = [...new Set(vals.filter((v): v is string => !!v))];
      if (set.length === 1) return set[0];
      return set.length === 0 ? `no ${noun}` : `${set.length} ${noun}`;
    };
    return {
      types: `${types} events`,
      users: distinct(ev.map(e => e.username), 'accounts'),
      ips: distinct(ev.map(e => e.sourceIp), 'source IPs'),
      hosts: distinct(ev.map(e => e.hostname), 'hosts'),
    };
  });

  readonly aiLabel = computed(() => {
    const a = this.alert();
    const s = this.aiSource();
    if (!a || !s || s.id !== a._id) return 'Saved explanation';
    return s.source === 'ai' ? 'AI generated' : 'Template (AI not configured)';
  });

  dt = fmtDayTime;
  hms = fmtHms;
  day = fmtDayYear;
  dayOf = dayKey;
  human = humanize;
  author = noteAuthor;

  onStatus(ev: Event) {
    this.statusChange.emit((ev.target as HTMLSelectElement).value as AlertStatus);
  }

  onAssignee(ev: Event) {
    this.assign.emit((ev.target as HTMLSelectElement).value || null);
  }

  generate() {
    const a = this.alert();
    if (!a) return;
    this.aiLoading.set(true);
    this.alertService.explainAlert(a._id).subscribe({
      next: result => {
        this.aiSource.set({ id: a._id, source: result.source });
        this.aiLoading.set(false);
        this.updated.emit({ ...a, aiExplanation: result.explanation, aiGeneratedAt: new Date().toISOString() });
        this.snackBar.open(result.source === 'ai' ? 'AI explanation generated' : 'Template explanation generated (AI not configured)', 'Dismiss', { duration: 3000 });
      },
      error: () => {
        this.aiLoading.set(false);
        this.snackBar.open('Failed to generate explanation', 'Dismiss', { duration: 3000 });
      },
    });
  }

  addNote() {
    const a = this.alert();
    const content = this.newNote.trim();
    if (!a || !content || this.noteLoading()) return;
    this.noteLoading.set(true);
    this.alertService.addNote(a._id, content).subscribe({
      next: updated => {
        // Keep populated events and rule from the already-loaded detail if the response is leaner.
        this.updated.emit({ ...a, notes: updated.notes ?? a.notes });
        this.newNote = '';
        this.noteLoading.set(false);
        this.snackBar.open('Note added', 'Dismiss', { duration: 3000 });
      },
      error: () => {
        this.noteLoading.set(false);
        this.snackBar.open('Failed to add note', 'Dismiss', { duration: 3000 });
      },
    });
  }

  // Minimal markdown for AI output. The text is untrusted (it echoes event
  // data), so HTML is escaped first; only the tags built here reach innerHTML.
  markdown(text: string): string {
    const inline = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        .replace(/`(.+?)`/g, '<code>$1</code>');

    const out: string[] = [];
    let inList = false;
    const closeList = () => {
      if (inList) out.push('</ul>');
      inList = false;
    };

    for (const line of text.split('\n')) {
      const item = /^\s*(?:[-*]|\d+\.)\s+(.+)$/.exec(line);
      const heading = /^#{1,3}\s+(.+)$/.exec(line);
      if (item) {
        if (!inList) out.push('<ul>');
        inList = true;
        out.push(`<li>${inline(item[1])}</li>`);
      } else if (heading) {
        closeList();
        out.push(`<h3>${inline(heading[1])}</h3>`);
      } else if (line.trim() === '') {
        closeList();
      } else {
        closeList();
        out.push(`<p>${inline(line)}</p>`);
      }
    }
    closeList();
    return out.join('');
  }
}
