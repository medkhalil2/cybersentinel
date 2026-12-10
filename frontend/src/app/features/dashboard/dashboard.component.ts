import { Component, signal, computed, inject, OnInit, OnDestroy } from '@angular/core';
import { DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { NgxEchartsDirective, provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts/core';
import type { EChartsOption } from 'echarts';
import { LineChart } from 'echarts/charts';
import { TooltipComponent, GridComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Subscription, forkJoin, timer } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AlertService } from '../../core/services/alert.service';
import { DashboardService } from '../../core/services/dashboard.service';
import { Alert } from '../../shared/models/alert.model';
import { DashboardSummary, TrendsData } from '../../shared/models/dashboard.model';
import {
  DashSeverityGlyphComponent,
  DashStatusGlyphComponent,
  severityLabel,
  statusLabel,
} from './dashboard-glyphs.component';

echarts.use([LineChart, TooltipComponent, GridComponent, LegendComponent, CanvasRenderer]);

const SEVERITY_ORDER: readonly string[] = ['critical', 'high', 'medium', 'low', 'informational'];
const OPEN_STATUSES: readonly string[] = ['new', 'acknowledged', 'investigating'];

interface Choice {
  value: string;
  short: string;
  label: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    TitleCasePipe,
    RouterLink,
    MatIconModule,
    MatProgressSpinnerModule,
    NgxEchartsDirective,
    DashSeverityGlyphComponent,
    DashStatusGlyphComponent,
  ],
  template: `
    <div class="dash">
      <div class="toolbar" role="toolbar" aria-label="Dashboard controls">
        <div class="seg-group" role="group" aria-label="Time range">
          @for (r of ranges; track r.value) {
            <button
              type="button"
              class="seg-btn"
              [attr.aria-pressed]="selectedRange() === r.value"
              [attr.aria-label]="r.label"
              (click)="setRange(r.value)"
            >{{ r.short }}</button>
          }
        </div>

        <span class="spacer"></span>

        @if (lastUpdated()) {
          <span class="updated">Updated <span class="num">{{ lastUpdated() | date:'HH:mm:ss' }}</span></span>
        }
        <button
          type="button"
          class="tool-btn"
          [attr.aria-pressed]="autoRefresh()"
          (click)="toggleAutoRefresh()"
        >
          <mat-icon aria-hidden="true">autorenew</mat-icon>
          Auto-refresh
          <span class="state">{{ autoRefresh() ? 'On' : 'Off' }}</span>
        </button>
        <button type="button" class="tool-btn" (click)="refresh()" [disabled]="refreshing()">
          <mat-icon aria-hidden="true" [class.spin]="refreshing()">refresh</mat-icon>
          Refresh
        </button>
      </div>

      @if (loadError()) {
        <div class="notice" role="alert">
          <app-dash-severity-glyph level="critical" />
          <div class="notice-text">
            <strong>Dashboard data is unavailable</strong>
            <span>{{ loadError() }}</span>
          </div>
          <button type="button" class="tool-btn" (click)="refresh()">Try again</button>
        </div>
      }

      @if (summary(); as s) {
        @if (isEmpty()) {
          <section class="panel empty-panel" aria-labelledby="empty-title">
            <h2 id="empty-title">
              @if (selectedRange() === 'all') { No data yet } @else { No activity in this range }
            </h2>
            <p>
              @if (selectedRange() === 'all') {
                Import log files and the dashboard fills with events, detections and trends.
              } @else {
                Nothing was recorded in the selected range. Widen it or import more logs.
              }
            </p>
            <div class="empty-actions">
              @if (canManage()) {
                <a class="primary-btn" routerLink="/imports">Import logs</a>
              } @else {
                <span class="muted">Ask an analyst or admin to import logs.</span>
              }
              @if (selectedRange() !== 'all') {
                <button type="button" class="tool-btn" (click)="setRange('all')">Show all activity</button>
              }
            </div>
          </section>
        } @else {
          <div class="grid">
            <!-- Needs attention -->
            <section class="panel p-attention" aria-labelledby="attention-title">
              <header class="panel-head">
                <h2 id="attention-title">Needs attention</h2>
                <span class="meta">Open high and critical, newest first</span>
                <a class="head-link" routerLink="/alerts">All alerts</a>
              </header>
              @if (attention(); as rows) {
                @if (rows.length) {
                  <ul class="list">
                    @for (a of rows; track a._id) {
                      <li>
                        <a class="alert-row" routerLink="/alerts" [queryParams]="{ id: a._id }">
                          <app-dash-severity-glyph class="alert-glyph" [level]="a.severity" />
                          <span class="alert-title">{{ a.title }}</span>
                          <span class="num alert-count">{{ eventCount(a) | number }}</span>
                          <span class="alert-sub">
                            <span class="sev-text">{{ sevLabel(a.severity) }}</span>
                            <span class="status-text">
                              <app-dash-status-glyph [status]="a.status" [size]="12" />
                              {{ stLabel(a.status) }}
                            </span>
                            <span class="num">{{ a.lastSeen | date:'d MMM HH:mm':'UTC' }} UTC</span>
                            <span class="push">events</span>
                          </span>
                        </a>
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="panel-empty">
                    @if (attentionError()) {
                      Could not load alerts. Use Refresh to try again.
                    } @else {
                      No open high or critical alerts{{ selectedRange() === 'all' ? '' : ' in this range' }}.
                    }
                  </p>
                }
              } @else {
                <p class="panel-empty">Loading alerts</p>
              }
            </section>

            <!-- Severity distribution -->
            <section class="panel p-severity" aria-labelledby="severity-title">
              <header class="panel-head">
                <h2 id="severity-title">Alerts by severity</h2>
                <span class="meta"><span class="num">{{ totalAlertsBySeverity() | number }}</span> total</span>
              </header>
              @if (totalAlertsBySeverity() > 0) {
                <div class="sev-bar" role="img" [attr.aria-label]="severityAria()">
                  @for (row of severityRows(); track row.key) {
                    @if (row.value > 0) {
                      <span class="seg" [class]="'sev-' + row.key" [style.flex-grow]="row.value"></span>
                    }
                  }
                </div>
                <ul class="list sev-list">
                  @for (row of severityRows(); track row.key) {
                    <li class="sev-row" [class.zero]="row.value === 0">
                      <app-dash-severity-glyph [level]="row.key" />
                      <span class="sev-name">{{ row.label }}</span>
                      <span class="num sev-count">{{ row.value | number }}</span>
                      <span class="num sev-pct">{{ row.pct }}%</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="panel-empty">No alerts{{ selectedRange() === 'all' ? '' : ' in this range' }}.</p>
              }
              <div class="foot-row">
                <span>Open incidents</span>
                <span class="num foot-num">{{ s.summary.openIncidents | number }}</span>
                @if (canManage()) {
                  <a class="head-link" routerLink="/incidents">Incidents</a>
                }
              </div>
            </section>

            <!-- Trend -->
            <section class="panel p-trend" aria-labelledby="trend-title">
              <header class="panel-head wrap">
                <h2 id="trend-title">{{ selectedMetric() | titlecase }} over time</h2>
                <span class="spacer"></span>
                <div class="seg-group small" role="group" aria-label="Trend metric">
                  @for (m of metrics; track m.value) {
                    <button
                      type="button"
                      class="seg-btn"
                      [attr.aria-pressed]="selectedMetric() === m.value"
                      (click)="setMetric(m.value)"
                    >{{ m.label }}</button>
                  }
                </div>
                <div class="seg-group small" role="group" aria-label="Trend interval">
                  @for (i of intervals; track i.value) {
                    <button
                      type="button"
                      class="seg-btn"
                      [attr.aria-pressed]="selectedInterval() === i.value"
                      (click)="setInterval(i.value)"
                    >{{ i.label }}</button>
                  }
                </div>
              </header>
              @if (trendsChartOption(); as option) {
                <div class="chart" role="img" [attr.aria-label]="'Line chart of ' + selectedMetric() + ' over time'">
                  <div echarts [options]="option" class="echarts"></div>
                </div>
              } @else {
                <p class="panel-empty">No {{ selectedMetric() }} data for this range and interval.</p>
              }
            </section>

            <!-- Events by type -->
            <section class="panel p-events" aria-labelledby="events-title">
              <header class="panel-head">
                <h2 id="events-title">Events by type</h2>
                <span class="meta"><span class="num">{{ s.summary.totalEvents | number }}</span> total</span>
              </header>
              @if (eventRows().length) {
                <ul class="list">
                  @for (row of eventRows(); track row.type) {
                    <li class="rank-row">
                      <span class="rank-label" [title]="row.type">{{ row.label }}</span>
                      <span class="num rank-count">{{ row.count | number }}</span>
                      <span class="num rank-pct">{{ row.pct }}%</span>
                      <span class="bar" aria-hidden="true"><span class="bar-fill" [style.width.%]="row.width"></span></span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="panel-empty">
                  No events yet.
                  @if (canManage()) { <a class="inline-link" routerLink="/imports">Import logs</a> }
                </p>
              }
            </section>

            <!-- Top rules -->
            <section class="panel p-rules" aria-labelledby="rules-title">
              <header class="panel-head">
                <h2 id="rules-title">Top rules</h2>
                <span class="meta"><span class="num">{{ s.summary.activeRules | number }}</span> enabled</span>
                @if (canManage()) {
                  <a class="head-link" routerLink="/rules">Rules</a>
                }
              </header>
              @if (topRules().length) {
                <ul class="list">
                  @for (rule of topRules(); track rule._id) {
                    <li class="rule-row">
                      <app-dash-severity-glyph [level]="rule.severity" />
                      <span class="rule-name">{{ rule.name }}</span>
                      <span class="sev-text">{{ sevLabel(rule.severity) }}</span>
                      <span class="num rule-count">{{ rule.count | number }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="panel-empty">No rules have fired yet.</p>
              }
            </section>

            <!-- Recent imports -->
            <section class="panel p-imports" aria-labelledby="imports-title">
              <header class="panel-head">
                <h2 id="imports-title">Recent imports</h2>
                <span class="spacer"></span>
                @if (canManage()) {
                  <a class="head-link" routerLink="/imports">Imports</a>
                }
              </header>
              @if (recentImports().length) {
                <table class="imports">
                  <thead>
                    <tr>
                      <th scope="col">File</th>
                      <th scope="col">Status</th>
                      <th scope="col" class="r">Accepted</th>
                      <th scope="col" class="r">Rejected</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (imp of recentImports(); track imp._id) {
                      <tr>
                        <td class="file-cell">
                          <span class="file-name" [title]="imp.filename">{{ imp.filename }}</span>
                          <span class="file-sub num">
                            {{ imp.sourceType }} · {{ imp.totalRecords | number }} rows · {{ imp.createdAt | date:'d MMM HH:mm':'UTC' }} UTC
                          </span>
                        </td>
                        <td>
                          <span class="status-text">
                            <app-dash-status-glyph [status]="imp.status" />
                            {{ stLabel(imp.status) }}
                          </span>
                        </td>
                        <td class="num r">{{ imp.acceptedRecords | number }}</td>
                        <td class="num r" [class.dim]="imp.rejectedRecords === 0">{{ imp.rejectedRecords | number }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              } @else {
                <p class="panel-empty">
                  No imports yet.
                  @if (canManage()) { <a class="inline-link" routerLink="/imports">Import logs</a> }
                </p>
              }
            </section>
          </div>
        }
      } @else if (refreshing()) {
        <div class="loading" role="status">
          <mat-spinner diameter="20" />
          <span>Loading dashboard</span>
        </div>
      }
    </div>
  `,
  providers: [provideEchartsCore({ echarts })],
  styles: [`
    :host { display: block; }

    .dash {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 12px 20px 32px;
      color: var(--fg-primary);
      font-size: 14px;
      line-height: 1.45;
    }

    .num {
      font-family: var(--font-mono);
      font-variant-numeric: tabular-nums;
    }
    .spacer { flex: 1; }
    .muted { color: var(--fg-secondary); }

    /* Toolbar */
    .toolbar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      min-height: 36px;
    }
    .updated { color: var(--fg-muted); font-size: 14px; margin-right: 4px; }

    .seg-group {
      display: inline-flex;
      gap: 2px;
      padding: 2px;
      border: 1px solid var(--border-primary);
      border-radius: 8px;
      background: var(--bg-secondary);
    }
    .seg-btn {
      min-width: 40px;
      height: 28px;
      padding: 0 10px;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: var(--fg-secondary);
      font: inherit;
      font-size: 14px;
      cursor: pointer;
    }
    .seg-btn:hover { background: var(--bg-tertiary); color: var(--fg-primary); }
    .seg-btn[aria-pressed='true'] {
      background: var(--bg-hover);
      border-color: var(--accent-primary);
      color: var(--fg-primary);
      font-weight: 600;
    }
    .seg-group.small .seg-btn { height: 26px; min-width: 0; padding: 0 9px; }

    .tool-btn, .primary-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 32px;
      padding: 0 12px;
      border-radius: var(--radius-button);
      font: inherit;
      font-size: 14px;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .tool-btn {
      border: 1px solid var(--border-secondary);
      background: transparent;
      color: var(--fg-primary);
    }
    .tool-btn:hover:not(:disabled) { background: var(--bg-tertiary); }
    .tool-btn:disabled { opacity: 0.5; cursor: default; }
    .tool-btn[aria-pressed='true'] { border-color: var(--accent-primary); background: var(--bg-hover); }
    .tool-btn .state { font-family: var(--font-mono); color: var(--fg-secondary); font-size: 13px; }
    .tool-btn mat-icon { width: 18px; height: 18px; font-size: 18px; line-height: 18px; color: var(--fg-secondary); }
    .primary-btn {
      border: 1px solid var(--accent-primary);
      background: var(--accent-primary);
      color: var(--fg-inverse);
      font-weight: 600;
    }
    .primary-btn:hover { background: var(--accent-secondary); border-color: var(--accent-secondary); }

    .spin { animation: dash-spin 1s linear infinite; }
    @keyframes dash-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }

    .seg-btn:focus-visible,
    .tool-btn:focus-visible,
    .primary-btn:focus-visible,
    .head-link:focus-visible,
    .inline-link:focus-visible,
    .alert-row:focus-visible {
      outline: 2px solid var(--accent-primary);
      outline-offset: 1px;
    }
    .alert-row:focus-visible { outline-offset: -2px; }

    /* Notice */
    .notice {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 16px;
      border: 1px solid var(--border-secondary);
      border-radius: var(--radius-card);
      background: var(--bg-secondary);
    }
    .notice-text { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .notice-text span { color: var(--fg-secondary); }

    .loading {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 24px 4px;
      color: var(--fg-secondary);
    }

    /* Grid + panels */
    .grid {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      gap: 12px;
      align-items: stretch;
    }
    .p-attention { grid-column: span 7; }
    .p-severity { grid-column: span 5; }
    .p-trend { grid-column: span 8; }
    .p-events { grid-column: span 4; }
    .p-rules { grid-column: span 6; }
    .p-imports { grid-column: span 6; }
    @media (max-width: 1100px) {
      .p-attention, .p-severity, .p-trend, .p-events, .p-rules, .p-imports { grid-column: span 12; }
    }

    .panel {
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
      border: 1px solid var(--border-primary);
      border-radius: var(--radius-card);
      background: var(--bg-secondary);
      box-shadow: none;
    }
    .panel-head {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 40px;
      padding: 4px 16px;
      border-bottom: 1px solid var(--border-primary);
    }
    .panel-head.wrap { flex-wrap: wrap; row-gap: 6px; padding-top: 6px; padding-bottom: 6px; }
    .panel-head h2 {
      margin: 0;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: -0.005em;
      white-space: nowrap;
    }
    .meta {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--fg-muted);
      font-size: 13px;
    }
    .head-link, .inline-link {
      color: var(--fg-secondary);
      font-size: 13px;
      text-decoration: none;
      border-radius: 4px;
      white-space: nowrap;
    }
    .head-link:hover, .inline-link:hover { color: var(--fg-primary); text-decoration: underline; }
    .inline-link { font-size: 14px; color: var(--fg-primary); text-decoration: underline; margin-left: 6px; }

    .list { list-style: none; margin: 0; padding: 0; }
    .panel-empty { margin: 0; padding: 20px 16px; color: var(--fg-secondary); }

    /* Needs attention rows (triage row pattern) */
    .alert-row {
      display: grid;
      grid-template-columns: 20px minmax(0, 1fr) auto;
      column-gap: 10px;
      row-gap: 2px;
      align-items: center;
      min-height: 56px;
      padding: 8px 16px;
      border-top: 1px solid var(--border-primary);
      color: inherit;
      text-decoration: none;
    }
    .list li:first-child .alert-row { border-top: 0; }
    .alert-row:hover { background: var(--bg-tertiary); }
    .alert-glyph { grid-row: 1 / 3; align-self: start; margin-top: 4px; }
    .alert-title {
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .alert-count { text-align: right; }
    .alert-sub {
      grid-column: 2 / 4;
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--fg-muted);
      white-space: nowrap;
      overflow: hidden;
    }
    .alert-sub .push { margin-left: auto; }
    .sev-text { color: var(--fg-secondary); font-weight: 500; }
    .status-text { display: inline-flex; align-items: center; gap: 6px; color: var(--fg-secondary); }

    /* Severity distribution */
    .sev-bar {
      display: flex;
      gap: 2px;
      height: 12px;
      margin: 16px 16px 8px;
      border-radius: 4px;
      overflow: hidden;
      background: var(--bg-tertiary);
    }
    .seg { min-width: 4px; flex-basis: 0; }
    .seg.sev-critical { background: var(--severity-critical); }
    .seg.sev-high { background: var(--severity-high); }
    .seg.sev-medium { background: var(--severity-medium); }
    .seg.sev-low { background: var(--severity-low); }
    .seg.sev-informational { background: var(--severity-informational); }
    .sev-list { padding: 0 0 4px; }
    .sev-row {
      display: grid;
      grid-template-columns: 14px minmax(0, 1fr) auto 48px;
      align-items: center;
      gap: 10px;
      min-height: 36px;
      padding: 0 16px;
    }
    .sev-row.zero { color: var(--fg-muted); }
    .sev-count { text-align: right; font-weight: 600; }
    .sev-row.zero .sev-count { font-weight: 400; }
    .sev-pct { text-align: right; color: var(--fg-muted); font-size: 13px; }
    .foot-row {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 40px;
      margin-top: auto;
      padding: 0 16px;
      border-top: 1px solid var(--border-primary);
      color: var(--fg-secondary);
    }
    .foot-num { color: var(--fg-primary); font-weight: 600; margin-right: auto; }

    /* Chart */
    .chart { height: 260px; padding: 8px 12px 8px 8px; }
    .echarts { width: 100%; height: 100%; }

    /* Ranked lists */
    .rank-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto 44px;
      column-gap: 10px;
      row-gap: 6px;
      align-items: center;
      padding: 9px 16px 10px;
      border-top: 1px solid var(--border-primary);
    }
    .list li:first-child.rank-row { border-top: 0; }
    .rank-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rank-count { text-align: right; font-weight: 600; }
    .rank-pct { text-align: right; color: var(--fg-muted); font-size: 13px; }
    .bar {
      grid-column: 1 / 4;
      display: block;
      height: 6px;
      border-radius: 3px;
      background: var(--bg-tertiary);
      overflow: hidden;
    }
    .bar-fill { display: block; height: 100%; min-width: 2px; border-radius: 3px; background: var(--fg-muted); }

    .rule-row {
      display: grid;
      grid-template-columns: 14px minmax(0, 1fr) auto 56px;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      padding: 0 16px;
      border-top: 1px solid var(--border-primary);
    }
    .list li:first-child.rule-row { border-top: 0; }
    .rule-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rule-count { text-align: right; font-weight: 600; }

    /* Imports table */
    .imports { width: 100%; border-collapse: collapse; }
    .imports th {
      height: 36px;
      padding: 0 16px;
      border-bottom: 1px solid var(--border-primary);
      color: var(--fg-muted);
      font-size: 12px;
      font-weight: 500;
      text-align: left;
    }
    .imports td {
      height: 52px;
      padding: 6px 16px;
      border-top: 1px solid var(--border-primary);
      vertical-align: middle;
    }
    .imports tbody tr:first-child td { border-top: 0; }
    .imports .r { text-align: right; }
    .imports .dim { color: var(--fg-muted); }
    .file-cell { width: 100%; max-width: 0; }
    .file-name, .file-sub {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .file-name { font-weight: 500; }
    .file-sub { color: var(--fg-muted); font-size: 13px; }
    @media (max-width: 720px) {
      .imports th:nth-child(2), .imports td:nth-child(2) { display: none; }
    }

    /* Empty state */
    .empty-panel { padding: 40px 24px; align-items: flex-start; gap: 8px; }
    .empty-panel h2 { margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.01em; }
    .empty-panel p { margin: 0; max-width: 56ch; color: var(--fg-secondary); }
    .empty-actions { display: flex; align-items: center; gap: 8px; margin-top: 12px; }
  `],
})
export class DashboardComponent implements OnInit, OnDestroy {
  private dashboardService = inject(DashboardService);
  private alertService = inject(AlertService);
  private auth = inject(AuthService);

  readonly canManage = this.auth.isAnalyst;

  readonly ranges: Choice[] = [
    { value: '24h', short: '24h', label: 'Last 24 hours' },
    { value: '7d', short: '7d', label: 'Last 7 days' },
    { value: '30d', short: '30d', label: 'Last 30 days' },
    { value: '90d', short: '90d', label: 'Last 90 days' },
    { value: 'all', short: 'All', label: 'All activity' },
  ];
  readonly metrics = [
    { value: 'alerts', label: 'Alerts' },
    { value: 'events', label: 'Events' },
    { value: 'incidents', label: 'Incidents' },
    { value: 'severity', label: 'Severity' },
  ];
  readonly intervals = [
    { value: 'hour', label: 'Hour' },
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ];

  // State
  refreshing = signal(false);
  loadError = signal<string | null>(null);
  lastUpdated = signal<Date | null>(null);
  autoRefresh = signal(false);
  private autoRefreshSub?: Subscription;
  private summarySub?: Subscription;
  private trendsSub?: Subscription;
  private attentionSub?: Subscription;
  private themeObserver?: MutationObserver;
  private themeTick = signal(0);

  // Filters
  selectedRange = signal('all');
  selectedMetric = signal('alerts');
  selectedInterval = signal('hour');

  // Data
  summary = signal<DashboardSummary | null>(null);
  trends = signal<TrendsData | null>(null);
  attention = signal<Alert[] | null>(null);
  attentionError = signal(false);

  topRules = computed(() => this.summary()?.topRules || []);
  recentImports = computed(() => this.summary()?.recentImports || []);

  isEmpty = computed(() => {
    const s = this.summary();
    if (!s) return false;
    return (
      s.summary.totalEvents === 0 &&
      s.summary.totalAlerts === 0 &&
      !(s.recentImports?.length) &&
      !(s.eventsByType?.length)
    );
  });

  totalAlertsBySeverity = computed(() => {
    const by = this.summary()?.alertsBySeverity || {};
    return Object.values(by).reduce((sum, n) => sum + (n || 0), 0);
  });

  severityRows = computed(() => {
    const by = this.summary()?.alertsBySeverity || {};
    const total = this.totalAlertsBySeverity();
    return SEVERITY_ORDER.map((key) => {
      const value = by[key] || 0;
      return { key, label: severityLabel(key), value, pct: total ? Math.round((value / total) * 100) : 0 };
    });
  });

  severityAria = computed(() =>
    'Alerts by severity: ' +
    this.severityRows().filter(r => r.value > 0).map(r => `${r.value} ${r.label.toLowerCase()}`).join(', ')
  );

  eventRows = computed(() => {
    const list = this.summary()?.eventsByType || [];
    if (!list.length) return [];
    const total = list.reduce((sum, e) => sum + e.count, 0);
    const max = Math.max(...list.map(e => e.count));
    return list.slice(0, 8).map((e) => ({
      type: e.eventType,
      label: this.typeLabel(e.eventType),
      count: e.count,
      pct: total ? Math.round((e.count / total) * 100) : 0,
      width: max ? (e.count / max) * 100 : 0,
    }));
  });

  trendsChartOption = computed<EChartsOption | null>(() => this.buildTrendsOption());

  ngOnInit() {
    this.themeObserver = new MutationObserver(() => this.themeTick.update(n => n + 1));
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    this.refresh();
  }

  ngOnDestroy() {
    this.autoRefreshSub?.unsubscribe();
    this.summarySub?.unsubscribe();
    this.trendsSub?.unsubscribe();
    this.attentionSub?.unsubscribe();
    this.themeObserver?.disconnect();
  }

  setRange(range: string) {
    if (this.selectedRange() === range) return;
    this.selectedRange.set(range);
    this.refresh();
  }

  setMetric(metric: string) {
    this.selectedMetric.set(metric);
    this.loadTrends();
  }

  setInterval(interval: string) {
    this.selectedInterval.set(interval);
    this.loadTrends();
  }

  refresh() {
    this.loadDashboard();
    this.loadTrends();
    this.loadAttention();
  }

  toggleAutoRefresh() {
    this.autoRefresh.update(v => !v);
    this.autoRefreshSub?.unsubscribe();
    if (this.autoRefresh()) {
      this.autoRefreshSub = timer(30000, 30000).subscribe(() => this.refresh());
    }
  }

  loadDashboard() {
    this.refreshing.set(true);
    this.loadError.set(null);
    this.summarySub?.unsubscribe();
    this.summarySub = this.dashboardService.getSummary({ startDate: this.getDateFilter(this.selectedRange()) }).subscribe({
      next: (data) => {
        this.summary.set(data);
        this.lastUpdated.set(new Date());
        this.refreshing.set(false);
      },
      error: (err) => {
        this.loadError.set(err.message || 'Failed to load dashboard');
        this.refreshing.set(false);
      },
    });
  }

  loadTrends() {
    this.trendsSub?.unsubscribe();
    const metric = this.selectedMetric();
    this.trendsSub = this.dashboardService.getTrends({
      startDate: this.getDateFilter(this.selectedRange()),
      interval: this.selectedInterval(),
      metric,
    }).subscribe({
      next: (data) => this.trends.set(data),
      error: (err) => {
        this.trends.set(null);
        console.error('Failed to load trends:', err);
      },
    });
  }

  loadAttention() {
    this.attentionSub?.unsubscribe();
    const base = {
      limit: 25,
      sortBy: 'lastSeen',
      sortOrder: 'desc' as const,
      startDate: this.getDateFilter(this.selectedRange()),
    };
    this.attentionSub = forkJoin([
      this.alertService.getAlerts({ ...base, severity: 'critical' }),
      this.alertService.getAlerts({ ...base, severity: 'high' }),
    ]).subscribe({
      next: ([critical, high]) => {
        const open = [...critical.data, ...high.data]
          .filter(a => OPEN_STATUSES.includes(a.status))
          .sort((a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime())
          .slice(0, 5);
        this.attention.set(open);
        this.attentionError.set(false);
      },
      error: () => {
        this.attention.set([]);
        this.attentionError.set(true);
      },
    });
  }

  getDateFilter(range: string): string | undefined {
    const day = 24 * 60 * 60 * 1000;
    const span = { '24h': day, '7d': 7 * day, '30d': 30 * day, '90d': 90 * day }[range];
    return span ? new Date(Date.now() - span).toISOString() : undefined;
  }

  sevLabel(level: string): string {
    return severityLabel(level);
  }

  stLabel(status: string): string {
    return statusLabel(status);
  }

  eventCount(alert: Alert): number {
    return alert.eventIds?.length ?? 0;
  }

  typeLabel(type: string): string {
    const text = type.replace(/_/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private cssVar(name: string): string {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  private buildTrendsOption(): EChartsOption | null {
    this.themeTick();
    const t = this.trends();
    if (!t) return null;

    const dates = t.dates ?? [];
    const isSeverity = !!t.series?.length;
    const rawSeries = isSeverity
      ? [...t.series!].sort((a, b) => SEVERITY_ORDER.indexOf(a.name) - SEVERITY_ORDER.indexOf(b.name))
      : t.values?.length
        ? [{ name: this.selectedMetric(), data: t.values }]
        : [];
    if (!dates.length || !rawSeries.length) return null;

    const teal = this.cssVar('--accent-primary');
    const fg = this.cssVar('--fg-primary');
    const fg2 = this.cssVar('--fg-secondary');
    const muted = this.cssVar('--fg-muted');
    const grid = this.cssVar('--border-primary');
    const axis = this.cssVar('--border-secondary');
    const panel = this.cssVar('--bg-secondary');
    const mono = this.cssVar('--font-mono');
    const sans = this.cssVar('--font-sans');
    const multi = rawSeries.length > 1;

    const series = rawSeries.map((s) => {
      const color = isSeverity ? this.cssVar(`--severity-${s.name}`) || teal : teal;
      return {
        name: isSeverity ? severityLabel(s.name) : this.typeLabel(s.name),
        type: 'line' as const,
        data: s.data,
        smooth: false,
        showSymbol: dates.length <= 3,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 1.5, color },
        itemStyle: { color },
        emphasis: { focus: 'series' as const },
      };
    });

    return {
      backgroundColor: 'transparent',
      textStyle: { fontFamily: sans },
      color: series.map(s => s.lineStyle.color),
      tooltip: {
        trigger: 'axis',
        appendToBody: true,
        backgroundColor: panel,
        borderColor: axis,
        borderWidth: 1,
        padding: [6, 10],
        textStyle: { color: fg, fontSize: 13, fontFamily: sans },
        extraCssText: 'box-shadow:none;border-radius:6px;',
        axisPointer: { type: 'line', lineStyle: { color: axis, width: 1 } },
      },
      legend: {
        show: multi,
        top: 0,
        right: 4,
        icon: 'roundRect',
        itemWidth: 10,
        itemHeight: 10,
        itemGap: 14,
        textStyle: { color: fg2, fontSize: 13, fontFamily: sans },
      },
      grid: { left: 4, right: 12, top: multi ? 32 : 12, bottom: 4, containLabel: true },
      xAxis: {
        type: 'category',
        data: dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: axis } },
        axisTick: { show: false },
        axisLabel: { color: muted, fontSize: 12, fontFamily: mono, hideOverlap: true, margin: 10 },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: grid, width: 1 } },
        axisLabel: { color: muted, fontSize: 12, fontFamily: mono },
      },
      series,
    } as EChartsOption;
  }
}
