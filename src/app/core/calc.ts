/**
 * Pure calculation logic — a direct port of the Excel workbook rules for a PREPAID meter.
 *
 * The meter shows the REMAINING balance, which goes down as power is used.
 *   Day units   (08:30 → 16:30) = 08:30 balance + day top-ups   − 16:30 balance
 *   Night units (16:30 → 08:30) = 16:30 balance + night top-ups − next day's 08:30 balance
 *
 * A top-up is assigned to a period by the time it was loaded:
 *   08:30–16:29 → that day's DAY period
 *   16:30–23:59 → that day's NIGHT period
 *   00:00–08:29 → the PREVIOUS day's NIGHT period
 */
import { DayRow, MeterSettings, MonthRow, Reading, TopUp } from './models';

const DAY_START = 8 * 60 + 30;   // 08:30
const DAY_END = 16 * 60 + 30;    // 16:30

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function todayIso(now = new Date()): string {
  const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function minutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function topupPeriod(t: Pick<TopUp, 'topup_date' | 'topup_time'>): { logDate: string; period: 'day' | 'night' } {
  const mins = minutes(t.topup_time);
  if (mins < DAY_START) return { logDate: addDays(t.topup_date, -1), period: 'night' };
  if (mins < DAY_END) return { logDate: t.topup_date, period: 'day' };
  return { logDate: t.topup_date, period: 'night' };
}

export function effectiveTariff(topups: TopUp[], settings: MeterSettings): number {
  const units = topups.reduce((s, t) => s + Number(t.units_added), 0);
  const paid = topups.reduce((s, t) => s + Number(t.amount_paid), 0);
  return units > 0 ? paid / units : settings.fallback_tariff;
}

/** Builds one row per calendar day from the first to the last reading date. */
export function buildDays(readings: Reading[], topups: TopUp[], settings: MeterSettings, tariff: number): DayRow[] {
  if (!readings.length) return [];
  const byDate = new Map(readings.map(r => [r.reading_date, r]));
  const dates = readings.map(r => r.reading_date).sort();
  const first = dates[0], last = dates[dates.length - 1];

  const tops = new Map<string, { day: number; night: number }>();
  for (const t of topups) {
    const { logDate, period } = topupPeriod(t);
    const agg = tops.get(logDate) ?? { day: 0, night: 0 };
    agg[period] += Number(t.units_added);
    tops.set(logDate, agg);
  }

  const rows: DayRow[] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const r = byDate.get(d) ?? null;
    const next = byDate.get(addDays(d, 1)) ?? null;
    const b0830 = r?.balance_0830 ?? null;
    const b1630 = r?.balance_1630 ?? null;
    const nextMorning = next?.balance_0830 ?? null;
    const top = tops.get(d) ?? { day: 0, night: 0 };

    const dayUnits = b0830 !== null && b1630 !== null ? round2(b0830 + top.day - b1630) : null;
    const nightUnits = b1630 !== null && nextMorning !== null ? round2(b1630 + top.night - nextMorning) : null;

    let total: number | null = null;
    if (dayUnits !== null && nightUnits !== null) total = round2(dayUnits + nightUnits);
    // If the 16:30 reading was missed, the 24 h total can still be derived from two mornings.
    else if (b1630 === null && b0830 !== null && nextMorning !== null) total = round2(b0830 + top.day + top.night - nextMorning);

    const check = (dayUnits !== null && dayUnits < 0) || (nightUnits !== null && nightUnits < 0) || (total !== null && total < 0);
    if (check) total = null;

    let status: DayRow['status'];
    if (check) status = 'check';
    else if (total !== null) status = total > settings.high_usage_kwh ? 'high' : 'normal';
    else if (b0830 !== null || b1630 !== null) status = 'awaiting';
    else status = 'empty';

    rows.push({
      date: d, reading: r, b0830, b1630, topDay: round2(top.day), topNight: round2(top.night),
      dayUnits, nightUnits, total, cost: total !== null ? round2(total * tariff) : null, status,
    });
  }
  return rows;
}

/** Latest known balance = most recent reading + every top-up loaded after it. */
export function currentBalance(readings: Reading[], topups: TopUp[]): { balance: number; at: string } | null {
  let best: { balance: number; at: string } | null = null;
  for (const r of readings) {
    const cands: [number | null, string][] = [[r.balance_0830, '08:30'], [r.balance_1630, '16:30']];
    for (const [b, t] of cands) {
      if (b === null) continue;
      const at = `${r.reading_date}T${t}`;
      if (!best || at > best.at) best = { balance: Number(b), at };
    }
  }
  if (!best) return null;
  const after = topups
    .filter(t => `${t.topup_date}T${t.topup_time.slice(0, 5)}` > best!.at)
    .reduce((s, t) => s + Number(t.units_added), 0);
  return { balance: round2(best.balance + after), at: best.at };
}

export function buildMonths(rows: DayRow[], topups: TopUp[]): MonthRow[] {
  const months = new Map<string, MonthRow>();
  const get = (m: string) => {
    let row = months.get(m);
    if (!row) {
      row = { month: m, daysRecorded: 0, dayUnits: 0, nightUnits: 0, total: 0, avgPerDay: 0, peakDay: 0, cost: 0, topupCount: 0, unitsBought: 0, amountPaid: 0 };
      months.set(m, row);
    }
    return row;
  };
  for (const r of rows) {
    if (r.status === 'check') continue;
    const m = get(r.date.slice(0, 7));
    if (r.dayUnits !== null) m.dayUnits += r.dayUnits;
    if (r.nightUnits !== null) m.nightUnits += r.nightUnits;
    if (r.total !== null) {
      m.total += r.total; m.daysRecorded++; m.cost += r.cost ?? 0;
      m.peakDay = Math.max(m.peakDay, r.total);
    }
  }
  for (const t of topups) {
    const m = get(t.topup_date.slice(0, 7));
    m.topupCount++; m.unitsBought += Number(t.units_added); m.amountPaid += Number(t.amount_paid);
  }
  return [...months.values()]
    .map(m => ({
      ...m,
      dayUnits: round2(m.dayUnits), nightUnits: round2(m.nightUnits), total: round2(m.total),
      cost: round2(m.cost), unitsBought: round2(m.unitsBought), amountPaid: round2(m.amountPaid),
      avgPerDay: m.daysRecorded ? round2(m.total / m.daysRecorded) : 0,
    }))
    .sort((a, b) => b.month.localeCompare(a.month));
}

export function average(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x !== null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

export function pctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / previous) * 100;
}
