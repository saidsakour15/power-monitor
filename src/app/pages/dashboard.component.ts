import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { addDays, average, pctChange, round2, todayIso } from '../core/calc';
import { DataService } from '../core/data.service';
import { ChartComponent, ChartSeries } from '../shared/chart.component';
import { DonutComponent } from '../shared/donut.component';
import { DayPipe, NumPipe } from '../shared/format';
import { IconComponent } from '../shared/icon.component';
import { SparklineComponent } from '../shared/sparkline.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

type View = 'total' | 'split' | 'balance';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ChartComponent, DonutComponent, SparklineComponent, IconComponent, StatusBadgeComponent, NumPipe, DayPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  data = inject(DataService);
  auth = inject(AuthService);

  view = signal<View>('total');
  range = signal(30);
  readonly views: { id: View; label: string }[] = [
    { id: 'total', label: '24-Hour Use' }, { id: 'split', label: 'Day vs Night' }, { id: 'balance', label: 'Balance' },
  ];

  firstName = computed(() => this.auth.displayName().split(' ')[0]);
  today = todayIso();
  thisMonth = this.today.slice(0, 7);
  prevMonth = (() => { const d = new Date(this.today + 'T00:00:00Z'); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); })();

  /** Continuous window of days ending today (or at the last reading, if later). */
  window = computed(() => {
    const byDate = new Map(this.data.days().map(d => [d.date, d]));
    const lastDay = this.data.days().at(-1)?.date ?? this.today;
    const end = lastDay > this.today ? lastDay : this.today;
    const out = [];
    for (let i = this.range() - 1; i >= 0; i--) {
      const date = addDays(end, -i);
      out.push(byDate.get(date) ?? { date, b0830: null, b1630: null, dayUnits: null, nightUnits: null, total: null, cost: null, status: 'empty' as const });
    }
    return out;
  });

  chartLabels = computed(() => this.window().map(d => d.date));
  chartSeries = computed<ChartSeries[]>(() => {
    const w = this.window();
    switch (this.view()) {
      case 'split': return [
        { name: 'Day (08:30–16:30)', color: 'var(--color-chart-day)', values: w.map(d => d.dayUnits) },
        { name: 'Night (16:30–08:30)', color: 'var(--color-chart-night)', values: w.map(d => d.nightUnits) },
      ];
      case 'balance': return [
        { name: 'Balance at 08:30', color: 'var(--color-chart-balance)', values: w.map(d => d.b0830) },
        { name: 'Balance at 16:30', color: 'var(--color-chart-day)', values: w.map(d => d.b1630) },
      ];
      default: return [{ name: '24-hour total', color: 'var(--color-chart-total)', values: w.map(d => d.total) }];
    }
  });

  private totalsBetween(fromOffset: number, toOffset: number) {
    const end = this.data.days().at(-1)?.date ?? this.today;
    const from = addDays(end, -fromOffset), to = addDays(end, -toOffset);
    return this.data.days().filter(d => d.date > from && d.date <= to).map(d => d.total);
  }

  avg7 = computed(() => average(this.totalsBetween(7, 0)));
  avgPrev7 = computed(() => average(this.totalsBetween(14, 7)));
  avgChange = computed(() => pctChange(this.avg7(), this.avgPrev7()));

  daysLeft = computed(() => {
    const b = this.data.balance()?.balance, a = this.avg7() ?? average(this.data.days().map(d => d.total));
    return b !== undefined && a ? b / a : null;
  });
  lowBalance = computed(() => {
    const b = this.data.balance();
    return !!b && b.balance < this.data.settings().low_balance_kwh;
  });

  private monthUsed(month: string, uptoDay?: number) {
    return round2(this.data.days()
      .filter(d => d.date.startsWith(month) && d.total !== null && (!uptoDay || Number(d.date.slice(8)) <= uptoDay))
      .reduce((s, d) => s + d.total!, 0));
  }
  usedThisMonth = computed(() => this.monthUsed(this.thisMonth));
  usedChange = computed(() => {
    const prev = this.monthUsed(this.prevMonth, Number(this.today.slice(8)));
    return prev ? pctChange(this.usedThisMonth(), prev) : null;
  });

  private spent(month: string) {
    return this.data.topups().filter(t => t.topup_date.startsWith(month)).reduce((s, t) => s + t.amount_paid, 0);
  }
  spentThisMonth = computed(() => this.spent(this.thisMonth));
  spentChange = computed(() => pctChange(this.spentThisMonth(), this.spent(this.prevMonth) || null));

  spark = computed(() => {
    const last14 = this.data.days().slice(-14);
    return { balance: last14.map(d => d.b0830), total: last14.map(d => d.total), cost: last14.map(d => d.cost) };
  });

  split = computed(() => {
    const w = this.data.days().slice(-30).filter(d => d.status !== 'check');
    const day = w.reduce((s, d) => s + (d.dayUnits ?? 0), 0), night = w.reduce((s, d) => s + (d.nightUnits ?? 0), 0);
    return { day: round2(day), night: round2(night), total: round2(day + night) };
  });

  latestTotal = computed(() => [...this.data.days()].reverse().find(d => d.total !== null) ?? null);
  monthCoverage = computed(() => {
    const elapsed = Number(this.today.slice(8));
    const recorded = this.data.days().filter(d => d.date.startsWith(this.thisMonth) && (d.b0830 !== null || d.b1630 !== null)).length;
    return { recorded, elapsed, pct: Math.min(100, (recorded / elapsed) * 100) };
  });

  recent = computed(() => [...this.data.days()].reverse().filter(d => d.status !== 'empty').slice(0, 6));
  recentTopups = computed(() => [...this.data.topups()].reverse().slice(0, 5));
  checkDays = computed(() => this.data.days().filter(d => d.status === 'check').length);

  pct = (v: number) => Math.max(0, Math.min(100, v));
  abs = Math.abs;
}
