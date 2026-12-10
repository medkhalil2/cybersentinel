import { Alert, AlertNote, DetectionRule, User } from '../../shared/models/alert.model';
import { Event } from '../../shared/models/event.model';

export type AlertStatus = Alert['status'];
export type AlertSeverity = Alert['severity'];

export const STATUS_ORDER: AlertStatus[] = ['new', 'acknowledged', 'investigating', 'resolved', 'false_positive'];
export const SEVERITY_ORDER: AlertSeverity[] = ['critical', 'high', 'medium', 'low', 'informational'];

export const STATUS_LABEL: Record<AlertStatus, string> = {
  new: 'New',
  acknowledged: 'Acknowledged',
  investigating: 'Investigating',
  resolved: 'Resolved',
  false_positive: 'False positive',
};

export const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  informational: 'Informational',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n: number) => String(n).padStart(2, '0');

/** All timestamps are shown in UTC so the queue, evidence and rail agree. */
export function fmtDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
export function fmtDayYear(iso: string): string {
  return `${fmtDay(iso)} ${new Date(iso).getUTCFullYear()}`;
}
export function fmtHm(iso: string): string {
  const d = new Date(iso);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}
export function fmtHms(iso: string): string {
  const d = new Date(iso);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
}
export function fmtDayTime(iso: string): string {
  return `${fmtDay(iso)} ${fmtHm(iso)}`;
}
export function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/** "15 Jan 20:00 to 20:14", or "15 Jan 00:03 to 21 Jan 23:59" across days. */
export function fmtRange(first: string, last: string): string {
  return `${fmtDayTime(first)} to ${dayKey(first) === dayKey(last) ? fmtHm(last) : fmtDayTime(last)}`;
}

export function fmtSpan(first: string, last: string): string {
  const m = Math.round((new Date(last).getTime() - new Date(first).getTime()) / 60000);
  if (m < 1) return 'under 1 min';
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
  const h = Math.floor((m % 1440) / 60);
  return `${Math.floor(m / 1440)} d${h ? ` ${h} h` : ''}`;
}

export function humanize(key: string): string {
  const s = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function ruleOf(alert: Alert): DetectionRule | null {
  return alert.ruleId && typeof alert.ruleId === 'object' ? alert.ruleId : null;
}
export function ruleName(alert: Alert): string {
  return ruleOf(alert)?.name ?? String(alert.ruleId ?? '');
}
export function eventCount(alert: Alert): number {
  return Array.isArray(alert.eventIds) ? alert.eventIds.length : 0;
}
export function populatedEvents(alert: Alert): Event[] {
  if (!Array.isArray(alert.eventIds)) return [];
  return (alert.eventIds as unknown[])
    .filter((e): e is Event => !!e && typeof e === 'object')
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}
export function assigneeOf(alert: Alert): User | null {
  return alert.assignedTo && typeof alert.assignedTo === 'object' ? alert.assignedTo : null;
}
export function assigneeId(alert: Alert): string {
  if (!alert.assignedTo) return '';
  return typeof alert.assignedTo === 'object' ? alert.assignedTo._id : alert.assignedTo;
}
export function noteAuthor(note: AlertNote): string {
  return note.author && typeof note.author === 'object' ? note.author.name : 'Unknown';
}
