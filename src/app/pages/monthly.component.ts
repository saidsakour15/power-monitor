import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { round2, todayIso } from '../core/calc';
import { DataService } from '../core/data.service';
import { ChartComponent, ChartSeries } from '../shared/chart.component';
import { downloadCsv } from '../shared/csv';
import { DayPipe, NumPipe } from '../shared/format';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-monthly',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ChartComponent, IconComponent, NumPipe, DayPipe],
  styles: `
    tfoot td { font-weight: 700; border-top: 2px solid var(--color-border-strong); border-bottom: 0; }
    .bar { display: inline-block; height: 6px; border-radius: 3px; background: var(--color-chart-total); vertical-align: middle; margin-left: 8px; }
  `,
  template: `
    <div class="page">
      <div class="page-header">
        <div><h1>Monthly Summary</h1><p>Use, cost and top-ups per month — calculated from your daily log.</p></div>
        <button class="btn btn-outline" type="button" (click)="exportCsv()" [disabled]="!rows().length"><app-icon name="download" [size]="18" />Export CSV</button>
      </div>

      <section class="card">
        <div class="card-header"><div><h2>Day vs Night by Month</h2><p>Stacked kWh used</p></div></div>
        <app-chart type="bar" labelStyle="month" [labels]="labels()" [series]="series()" [height]="300" ariaLabel="Monthly day and night consumption" />
      </section>

      <section class="card">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr><th>Month</th><th class="r">Days</th><th class="r">Day kWh</th><th class="r">Night kWh</th><th class="r">Total kWh</th>
                <th class="r">Avg / day</th><th class="r">Peak day</th><th class="r">Cost ({{ cur() }})</th>
                <th class="r">Top-ups</th><th class="r">Bought kWh</th><th class="r">Paid ({{ cur() }})</th></tr>
            </thead>
            <tbody>
              @for (m of rows(); track m.month) {
                <tr>
                  <td><strong>{{ m.month | day: 'month' }}</strong></td>
                  <td class="r num">{{ m.daysRecorded }}</td>
                  <td class="r num">{{ m.dayUnits | num }}</td>
                  <td class="r num">{{ m.nightUnits | num }}</td>
                  <td class="r num"><strong>{{ m.total | num }}</strong><span class="bar" [style.width.px]="maxTotal() ? (m.total / maxTotal()) * 60 : 0"></span></td>
                  <td class="r num">{{ m.avgPerDay | num }}</td>
                  <td class="r num">{{ m.peakDay | num }}</td>
                  <td class="r num">{{ m.cost | num: 0 }}</td>
                  <td class="r num">{{ m.topupCount }}</td>
                  <td class="r num">{{ m.unitsBought | num }}</td>
                  <td class="r num">{{ m.amountPaid | num: 0 }}</td>
                </tr>
              } @empty {
                <tr><td colspan="11" class="empty">Nothing to summarise yet.</td></tr>
              }
            </tbody>
            @if (rows().length) {
              <tfoot>
                <tr>
                  <td>Total</td><td class="r num">{{ total().days }}</td><td class="r num">{{ total().day | num }}</td><td class="r num">{{ total().night | num }}</td>
                  <td class="r num">{{ total().total | num }}</td><td class="r num">{{ total().avg | num }}</td><td class="r num">{{ total().peak | num }}</td>
                  <td class="r num">{{ total().cost | num: 0 }}</td><td class="r num">{{ total().topups }}</td><td class="r num">{{ total().bought | num }}</td><td class="r num">{{ total().paid | num: 0 }}</td>
                </tr>
              </tfoot>
            }
          </table>
        </div>
        <p class="muted" style="font-size:.82rem;margin-top:14px">Cost = units used × effective tariff ({{ data.tariff() | num }} {{ cur() }}/kWh). Paid = money actually spent on tokens that month. Days flagged “Check” are excluded.</p>
      </section>
    </div>
  `,
})
export class MonthlyComponent {
  data = inject(DataService);
  cur = computed(() => this.data.settings().currency);
  rows = this.data.months;
  maxTotal = computed(() => Math.max(0, ...this.rows().map(m => m.total)));
  chrono = computed(() => [...this.rows()].reverse().slice(-12));
  labels = computed(() => this.chrono().map(m => m.month));
  series = computed<ChartSeries[]>(() => [
    { name: 'Day (08:30–16:30)', color: 'var(--color-chart-day)', values: this.chrono().map(m => m.dayUnits) },
    { name: 'Night (16:30–08:30)', color: 'var(--color-chart-night)', values: this.chrono().map(m => m.nightUnits) },
  ]);
  total = computed(() => {
    const r = this.rows(), sum = (k: keyof (typeof r)[number]) => round2(r.reduce((s, m) => s + (m[k] as number), 0));
    const days = sum('daysRecorded'), total = sum('total');
    return { days, day: sum('dayUnits'), night: sum('nightUnits'), total, avg: days ? total / days : 0, peak: Math.max(0, ...r.map(m => m.peakDay)),
      cost: sum('cost'), topups: sum('topupCount'), bought: sum('unitsBought'), paid: sum('amountPaid') };
  });

  exportCsv() {
    const c = this.cur();
    downloadCsv(`monthly-summary-${todayIso()}.csv`,
      ['Month', 'Days recorded', 'Day kWh', 'Night kWh', 'Total kWh', 'Avg per day', 'Peak day', `Cost (${c})`, 'Top-ups', 'Units bought', `Paid (${c})`],
      this.rows().map(m => [m.month, m.daysRecorded, m.dayUnits, m.nightUnits, m.total, m.avgPerDay, m.peakDay, m.cost, m.topupCount, m.unitsBought, m.amountPaid]));
  }
}
