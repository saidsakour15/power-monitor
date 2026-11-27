import { Pipe, PipeTransform } from '@angular/core';

export function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtDate(iso: string | null | undefined, style: 'short' | 'long' | 'month' | 'axis' = 'short'): string {
  if (!iso) return '—';
  const d = new Date((iso.length === 7 ? iso + '-01' : iso.slice(0, 10)) + 'T00:00:00Z');
  const opts: Intl.DateTimeFormatOptions =
    style === 'month' ? { month: 'short', year: 'numeric' } :
    style === 'axis' ? { day: 'numeric', month: 'short' } :
    style === 'long' ? { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' } :
    { day: '2-digit', month: 'short', year: 'numeric' };
  return d.toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

@Pipe({ name: 'num' })
export class NumPipe implements PipeTransform {
  transform(v: number | null | undefined, digits = 2) { return fmtNum(v, digits); }
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(v: string | null | undefined, style: 'short' | 'long' | 'month' | 'axis' = 'short') { return fmtDate(v, style); }
}
