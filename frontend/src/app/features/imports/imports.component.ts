import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar } from '@angular/material/snack-bar';
import { EventService } from '../../core/services/event.service';
import { Import, ImportFilters, ImportResponse } from '../../shared/models/import.model';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-imports',
  standalone: true,
  imports: [
    CommonModule, MatButtonModule, MatIconModule, MatPaginatorModule,
    MatProgressSpinnerModule, MatTooltipModule, MatProgressBarModule,
  ],
  template: `
    <div class="imports-page">
      <div
        class="dropzone"
        [class.drag-active]="dragActive()"
        [class.busy]="uploading()"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
        (drop)="onDrop($event)"
      >
        @if (!uploading()) {
          <mat-icon aria-hidden="true">upload_file</mat-icon>
          <div class="dz-text">
            <span class="dz-title">Drop a log file here or <button type="button" class="link" (click)="fileInput.click()">browse</button></span>
            <span class="dz-hint">.jsonl, .json, .csv. Up to <span class="mono">10 MB</span> and <span class="mono">10,000</span> records.</span>
          </div>
        } @else {
          <mat-spinner diameter="20"></mat-spinner>
          <div class="dz-text">
            <span class="dz-title">Processing <span class="mono">{{ currentFileName() }}</span></span>
            <mat-progress-bar mode="determinate" [value]="uploadProgress()"></mat-progress-bar>
          </div>
          <span class="dz-hint">{{ uploadStatus() }}</span>
        }
        <input #fileInput type="file" accept=".json,.jsonl,.ndjson,.csv" (change)="onFileSelected($event)" hidden />
      </div>

      @if (lastResult(); as r) {
        <section class="result" aria-live="polite">
          <p class="summary mono">
            <span class="label">{{ r.rejectedRecords === 0 ? 'Import completed' : 'Import completed with errors' }}</span>
            <span>total {{ r.totalRecords }}</span>
            <span>accepted {{ r.acceptedRecords }}</span>
            @if (r.rejectedRecords > 0) { <span>rejected {{ r.rejectedRecords }}</span> }
            @if (r.duplicateRecords > 0) { <span>duplicates {{ r.duplicateRecords }}</span> }
            <span>alerts {{ r.alertsGenerated }}</span>
            <span>{{ r.processingTimeMs }} ms</span>
          </p>
          @if (r.errors && r.errors.length > 0) {
            <div class="table-wrap">
              <table class="dense">
                <caption class="sr-only">Import errors, first 10</caption>
                <thead><tr><th class="c-line">Line</th><th>Error (first 10)</th></tr></thead>
                <tbody>
                  @for (error of r.errors.slice(0, 10); track error.line) {
                    <tr><td class="mono c-line">{{ error.line }}</td><td>{{ error.message }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      }

      <div class="history-head">
        <h2>History</h2>
        <span class="mono count">{{ totalImports() }}</span>
      </div>

      @if (isLoading()) {
        <div class="state"><mat-spinner diameter="24"></mat-spinner><span>Loading import history</span></div>
      } @else if (imports().length === 0) {
        <div class="state"><span>No imports yet. Drop a log file above to start.</span></div>
      } @else {
        <div class="table-wrap">
          <table class="dense">
            <thead>
              <tr>
                <th>File</th>
                <th>Type</th>
                <th>Status</th>
                <th class="num">Total</th>
                <th class="num">Accepted</th>
                <th class="num">Rejected</th>
                <th>Date</th>
                <th>Uploaded by</th>
              </tr>
            </thead>
            <tbody>
              @for (imp of imports(); track imp._id) {
                <tr>
                  <td class="mono file">{{ imp.filename }}</td>
                  <td class="mono muted">{{ imp.sourceType }}</td>
                  <td>
                    <span class="status">
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" [style.color]="statusColor(imp.status)">
                        @switch (imp.status) {
                          @case ('completed') { <path d="M2 6.5 5 9.5 10.5 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /> }
                          @case ('failed') { <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="1.5" /><path d="M2.8 9.2 9.2 2.8" stroke="currentColor" stroke-width="1.5" /> }
                          @default { <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" stroke-width="1.5" /> }
                        }
                      </svg>
                      {{ imp.status }}
                    </span>
                  </td>
                  <td class="mono num">{{ imp.totalRecords }}</td>
                  <td class="mono num">{{ imp.acceptedRecords }}</td>
                  <td class="mono num">{{ imp.rejectedRecords }}</td>
                  <td class="mono muted">{{ formatDate(imp.createdAt) }}</td>
                  <td>{{ getUploaderName(imp) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <mat-paginator
          [length]="totalImports()"
          [pageSize]="pageSize()"
          [pageIndex]="currentPage() - 1"
          [pageSizeOptions]="[10, 25, 50, 100]"
          (page)="onPageChange($event)"
          showFirstLastButtons
          aria-label="Select page">
        </mat-paginator>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .imports-page { padding: 16px 24px; display: flex; flex-direction: column; gap: 16px; }
    .mono { font-family: var(--font-mono); }
    .muted { color: var(--fg-secondary); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }

    .dropzone {
      display: flex; align-items: center; gap: 16px; height: 96px; padding: 0 24px;
      border: 1px dashed var(--border-secondary); border-radius: var(--radius-card);
      background: var(--bg-secondary); color: var(--fg-secondary);
    }
    .dropzone.drag-active { border-color: var(--accent-primary); border-style: solid; background: var(--bg-tertiary); }
    .dropzone mat-icon { color: var(--fg-secondary); }
    .dz-text { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 0; }
    .dz-title { font-size: 14px; color: var(--fg-primary); }
    .dz-hint { font-size: 13px; color: var(--fg-secondary); }
    .link { background: none; border: 0; padding: 0; font: inherit; color: var(--fg-primary); text-decoration: underline; cursor: pointer; }
    .link:focus-visible { outline: 2px solid var(--accent-primary); outline-offset: 2px; border-radius: 2px; }

    .result { display: flex; flex-direction: column; gap: 8px; }
    .summary { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 14px; color: var(--fg-primary); }
    .summary .label { font-family: var(--font-sans, inherit); font-weight: 600; }

    .history-head { display: flex; align-items: baseline; gap: 8px; }
    .history-head h2 { margin: 0; font-size: 14px; font-weight: 600; color: var(--fg-primary); }
    .count { font-size: 13px; color: var(--fg-secondary); }

    .table-wrap { background: var(--bg-secondary); border: 1px solid var(--border-primary); border-radius: var(--radius-card); overflow-x: auto; }
    .dense { width: 100%; border-collapse: collapse; font-size: 14px; }
    .dense th { height: 36px; padding: 0 12px; text-align: left; font-weight: 500; font-size: 13px; color: var(--fg-secondary); border-bottom: 1px solid var(--border-primary); white-space: nowrap; }
    .dense td { height: 44px; padding: 0 12px; border-bottom: 1px solid var(--border-primary); color: var(--fg-primary); }
    .dense tbody tr:last-child td { border-bottom: 0; }
    .dense tbody tr:hover { background: var(--bg-tertiary); }
    .dense .num { text-align: right; }
    .dense .file { font-size: 13px; }
    .dense td.muted { font-size: 13px; }
    .c-line { width: 80px; }
    .status { display: inline-flex; align-items: center; gap: 8px; text-transform: capitalize; }

    .state { display: flex; align-items: center; justify-content: center; gap: 12px; height: 96px; color: var(--fg-secondary);
      border: 1px dashed var(--border-secondary); border-radius: var(--radius-card); }
    mat-paginator { background: transparent; }
  `],
})
export class ImportsComponent implements OnInit {
  private eventService = inject(EventService);
  private snackBar = inject(MatSnackBar);

  imports = signal<Import[]>([]);
  isLoading = signal(false);
  totalImports = signal(0);
  pageSize = signal(20);
  currentPage = signal(1);

  uploading = signal(false);
  dragActive = signal(false);
  uploadProgress = signal(0);
  uploadStatus = signal('');
  currentFileName = signal('');
  lastResult = signal<ImportResponse | null>(null);

  displayedColumns = ['filename', 'sourceType', 'status', 'totalRecords', 'acceptedRecords', 'rejectedRecords', 'createdAt', 'uploadedBy'];

  ngOnInit() {
    this.loadImports();
  }

  loadImports() {
    this.isLoading.set(true);
    
    const filters: ImportFilters = {
      page: this.currentPage(),
      limit: this.pageSize(),
      sortBy: 'createdAt',
      sortOrder: 'desc',
    };

    this.eventService.getImports(filters).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: (response) => {
        this.imports.set(response.data);
        this.totalImports.set(response.pagination.total);
      },
      error: () => {
        this.imports.set([]);
        this.totalImports.set(0);
      },
    });
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      this.uploadFile(input.files[0]);
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive.set(false);
    
    if (event.dataTransfer?.files && event.dataTransfer.files[0]) {
      this.uploadFile(event.dataTransfer.files[0]);
    }
  }

  uploadFile(file: File) {
    // Validate file type: the server parses by extension, so check the same thing
    const allowedExts = ['.json', '.jsonl', '.ndjson', '.csv'];
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedExts.includes(ext)) {
      this.snackBar.open('Invalid file type. Allowed: JSON, JSONL, CSV', 'Dismiss', { duration: 5000 });
      return;
    }

    // Validate file size
    if (file.size > 10 * 1024 * 1024) {
      this.snackBar.open('File size exceeds 10MB limit', 'Dismiss', { duration: 5000 });
      return;
    }

    this.uploading.set(true);
    this.currentFileName.set(file.name);
    this.uploadProgress.set(0);
    this.uploadStatus.set('Uploading...');
    this.lastResult.set(null);

    // Simulate progress
    const progressInterval = setInterval(() => {
      this.uploadProgress.update(p => Math.min(p + 10, 90));
    }, 200);

    this.eventService.importLog(file).subscribe({
      next: (result) => {
        clearInterval(progressInterval);
        this.uploadProgress.set(100);
        this.uploadStatus.set('Processing complete');
        this.uploading.set(false);
        this.lastResult.set(result);
        this.snackBar.open(`Import completed: ${result.acceptedRecords} accepted, ${result.rejectedRecords} rejected`, 'Dismiss', { duration: 5000 });
        this.loadImports();
      },
      error: (err) => {
        clearInterval(progressInterval);
        this.uploading.set(false);
        this.snackBar.open(err.error?.error || 'Upload failed', 'Dismiss', { duration: 5000 });
      },
    });
  }

  onPageChange(event: any) {
    this.currentPage.set(event.pageIndex + 1);
    this.pageSize.set(event.pageSize);
    this.loadImports();
  }

  formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString();
  }

  statusColor(status: string): string {
    switch (status) {
      case 'completed': return 'var(--status-resolved)';
      case 'failed': return 'var(--severity-critical)';
      case 'partial': return 'var(--status-acknowledged)';
      case 'processing': return 'var(--status-investigating)';
      default: return 'var(--status-new)';
    }
  }

  getUploaderName(imp: Import): string {
    if (typeof imp.uploadedBy === 'object') return imp.uploadedBy.name;
    return 'Unknown';
  }
}