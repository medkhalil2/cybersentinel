import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DashboardService } from '../../core/services/dashboard.service';
import { ReportData } from '../../shared/models/dashboard.model';
import { InvGlyphComponent } from '../../shared/ui/inv-glyph.component';
import { formatUtc, formatUtcDate, humanize } from '../../shared/ui/inv-format';

/** One line of a distribution table: label, count and an optional severity / status glyph. */
interface DistRow { label: string; count: number; glyph?: string }

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, MatDatepickerModule, MatNativeDateModule, MatProgressSpinnerModule, InvGlyphComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  private dashboardService = inject(DashboardService);
  private snackBar = inject(MatSnackBar);

  readonly humanize = humanize;
  readonly formatUtc = formatUtc;
  readonly formatUtcDate = formatUtcDate;

  loading = signal(false);
  generating = signal(false);
  printing = signal(false);
  reportData = signal<ReportData | null>(null);

  startDate: Date | null = null;
  endDate: Date | null = null;

  summaryRows = computed(() => {
    const s = this.reportData()?.summary;
    if (!s) return [];
    return [
      { label: 'Total events', value: s.totalEvents },
      { label: 'Total alerts', value: s.totalAlerts },
      { label: 'Critical and high alerts', value: s.criticalAlerts + s.highAlerts },
      { label: 'Open incidents', value: s.openIncidents },
      { label: 'Active rules', value: s.activeRules },
    ];
  });

  events = computed(() => {
    const e = this.reportData()?.events;
    return {
      byType: (e?.byType ?? []).map<DistRow>(r => ({ label: humanize(r.type), count: r.count })),
      bySource: (e?.bySource ?? []).map<DistRow>(r => ({ label: r.source, count: r.count })),
      bySeverity: (e?.bySeverity ?? []).map<DistRow>(r => ({ label: humanize(r.severity), count: r.count, glyph: r.severity })),
      topIps: (e?.topSources ?? []).map<DistRow>(r => ({ label: r.sourceIp, count: r.count })),
      topUsers: (e?.topUsers ?? []).map<DistRow>(r => ({ label: r.username, count: r.count })),
    };
  });

  alerts = computed(() => {
    const a = this.reportData()?.alerts;
    return {
      bySeverity: (a?.bySeverity ?? []).map<DistRow>(r => ({ label: humanize(r.severity), count: r.count, glyph: r.severity })),
      byStatus: (a?.byStatus ?? []).map<DistRow>(r => ({ label: humanize(r.status), count: r.count, glyph: r.status })),
      topRules: a?.topRules ?? [],
    };
  });

  incidents = computed(() => {
    const i = this.reportData()?.incidents;
    return {
      byStatus: (i?.byStatus ?? []).map<DistRow>(r => ({ label: humanize(r.status), count: r.count, glyph: r.status })),
      bySeverity: (i?.bySeverity ?? []).map<DistRow>(r => ({ label: humanize(r.severity), count: r.count, glyph: r.severity })),
      recent: i?.recent ?? [],
    };
  });

  topRuleMax = computed(() => Math.max(1, ...this.alerts().topRules.map(r => r.count)));

  ngOnInit() {
    // Default to last 30 days
    this.endDate = new Date();
    this.startDate = new Date();
    this.startDate.setDate(this.startDate.getDate() - 30);
    this.loadReport();
  }

  private filters(): { startDate?: string; endDate?: string } {
    const filters: { startDate?: string; endDate?: string } = {};
    if (this.startDate) filters.startDate = this.startDate.toISOString();
    if (this.endDate) {
      const end = new Date(this.endDate);
      end.setHours(23, 59, 59, 999);
      filters.endDate = end.toISOString();
    }
    return filters;
  }

  loadReport() {
    this.loading.set(true);
    this.dashboardService.getReport(this.filters()).subscribe({
      next: data => {
        this.reportData.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.snackBar.open('Failed to load report', 'Dismiss', { duration: 3000 });
      },
    });
  }

  /** Open the server-rendered HTML report in a new window (to save as PDF), optionally printing it. */
  generateReport(print = false) {
    const busy = print ? this.printing : this.generating;
    busy.set(true);
    this.dashboardService.getHtmlReport(this.filters()).subscribe({
      next: html => {
        busy.set(false);
        const win = window.open('', '_blank');
        if (win) {
          win.document.write(html);
          win.document.close();
          if (print) {
            if (win.document.readyState === 'complete') win.print();
            else win.addEventListener('load', () => win.print());
          }
        }
      },
      error: () => {
        busy.set(false);
        this.snackBar.open('Failed to generate report', 'Dismiss', { duration: 3000 });
      },
    });
  }

  printReport() {
    this.generateReport(true);
  }

  /** Download everything on the page as CSV (section, group, name, count, detail). */
  exportCsv() {
    const r = this.reportData();
    if (!r) return;
    const rows: (string | number)[][] = [['section', 'group', 'name', 'count', 'detail']];
    for (const s of this.summaryRows()) rows.push(['summary', 'totals', s.label, s.value, '']);
    const dist = (section: string, group: string, list: DistRow[]) => list.forEach(d => rows.push([section, group, d.label, d.count, '']));
    const e = this.events();
    dist('events', 'by type', e.byType);
    dist('events', 'by source', e.bySource);
    dist('events', 'by severity', e.bySeverity);
    dist('events', 'top source IPs', e.topIps);
    dist('events', 'top users', e.topUsers);
    const a = this.alerts();
    dist('alerts', 'by severity', a.bySeverity);
    dist('alerts', 'by status', a.byStatus);
    a.topRules.forEach(t => rows.push(['alerts', 'top rules', t.name, t.count, t.severity]));
    const i = this.incidents();
    dist('incidents', 'by status', i.byStatus);
    dist('incidents', 'by severity', i.bySeverity);
    i.recent.forEach(t => rows.push(['incidents', 'recent', t.title, t.alertIds?.length ?? 0, `${t.severity}; ${t.status}; ${formatUtcDate(t.createdAt)}`]));

    const csv = rows.map(row => row.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `cybersentinel-report-${formatUtcDate(r.generatedAt || new Date().toISOString())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  total(rows: DistRow[]): number {
    return rows.reduce((n, r) => n + r.count, 0);
  }

  max(rows: DistRow[]): number {
    return Math.max(1, ...rows.map(r => r.count));
  }
}
