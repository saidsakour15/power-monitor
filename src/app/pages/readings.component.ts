import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { todayIso } from '../core/calc';
import { DataService } from '../core/data.service';
import { DayRow } from '../core/models';
import { ToastService } from '../core/toast.service';
import { downloadCsv } from '../shared/csv';
import { DayPipe, fmtDate, NumPipe } from '../shared/format';
import { IconComponent } from '../shared/icon.component';
import { StatusBadgeComponent } from '../shared/status-badge.component';

const atLeastOne = (g: AbstractControl): ValidationErrors | null =>
  g.get('balance_0830')!.value === null && g.get('balance_1630')!.value === null ? { atLeastOne: true } : null;

@Component({
  selector: 'app-readings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, StatusBadgeComponent, NumPipe, DayPipe],
  templateUrl: './readings.component.html',
  styles: `
    .entry { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; align-items: start; }
    .entry .wide { grid-column: span 4; }
    @media (max-width: 900px) { .entry { grid-template-columns: 1fr 1fr; } .entry .wide { grid-column: span 2; } }
    @media (max-width: 480px) { .entry { grid-template-columns: 1fr; } .entry .wide { grid-column: span 1; } }
    .preview { display: flex; flex-wrap: wrap; gap: 8px 20px; margin-top: 16px; padding: 12px 14px; border-radius: 10px;
      background: var(--color-bg-surface-muted); border: 1px solid var(--color-border-default); font-size: .88rem; color: var(--color-text-secondary); }
    .preview b { color: var(--color-text-primary); }
    .filters { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .filters select { width: auto; }
    .top { color: var(--color-success-text); font-weight: 600; }
    .actions { display: flex; gap: 4px; justify-content: flex-end; }
    tr.editing td { background: var(--color-brand-primary-subtle); }
    .remarks { max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
  `,
})
export class ReadingsComponent {
  data = inject(DataService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  today = todayIso();
  saving = signal(false);
  confirmDelete = signal<number | null>(null);
  month = signal<string>('all');

  form = this.fb.group({
    reading_date: [this.today, [Validators.required]],
    balance_0830: [null as number | null, [Validators.min(0), Validators.max(999999)]],
    balance_1630: [null as number | null, [Validators.min(0), Validators.max(999999)]],
    remarks: ['', [Validators.maxLength(500)]],
  }, { validators: atLeastOne });

  private dateValue = toSignal(this.form.controls.reading_date.valueChanges, { initialValue: this.today });
  private formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  existing = computed(() => this.data.readings().find(r => r.reading_date === this.dateValue()) ?? null);

  /** Live preview of what will be calculated for the chosen date. */
  preview = computed(() => {
    const v = this.formValue();
    const a = v.balance_0830 ?? null, b = v.balance_1630 ?? null;
    const row = this.data.days().find(d => d.date === v.reading_date);
    const topDay = row?.topDay ?? 0;
    return { day: a !== null && b !== null ? Math.round((a + topDay - b) * 100) / 100 : null, topDay };
  });

  months = computed(() => [...new Set(this.data.days().map(d => d.date.slice(0, 7)))].sort().reverse());
  rows = computed(() => {
    const m = this.month();
    return [...this.data.days()].reverse().filter(d => d.status !== 'empty' && (m === 'all' || d.date.startsWith(m)));
  });

  constructor() {
    // When the date changes, load that day's saved values (edit mode) or clear the inputs.
    this.form.controls.reading_date.valueChanges.subscribe(date => {
      const r = this.data.readings().find(x => x.reading_date === date);
      this.form.patchValue({ balance_0830: r?.balance_0830 ?? null, balance_1630: r?.balance_1630 ?? null, remarks: r?.remarks ?? '' }, { emitEvent: false });
      this.form.updateValueAndValidity();
    });
    // Data may arrive after the form is built: prefill today's saved values if the user hasn't typed yet.
    effect(() => {
      const r = this.existing();
      untracked(() => {
        if (r && this.form.pristine) this.form.patchValue({ balance_0830: r.balance_0830, balance_1630: r.balance_1630, remarks: r.remarks ?? '' });
      });
    });
  }

  edit(row: DayRow) {
    this.form.controls.reading_date.setValue(row.date);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    if (v.reading_date! > this.today) { this.toast.error('The reading date cannot be in the future.'); return; }
    this.saving.set(true);
    try {
      await this.data.saveReading({ reading_date: v.reading_date!, balance_0830: v.balance_0830, balance_1630: v.balance_1630, remarks: v.remarks?.trim() || null });
      this.toast.success(`Reading for ${fmtDate(v.reading_date!)} saved`);
    } catch (e) { this.toast.error(e); }
    finally { this.saving.set(false); }
  }

  async remove(id: number) {
    try {
      await this.data.deleteReading(id);
      this.confirmDelete.set(null);
      this.toast.success('Reading deleted');
    } catch (e) { this.toast.error(e); }
  }

  exportCsv() {
    const cur = this.data.settings().currency;
    downloadCsv(`daily-log-${this.today}.csv`,
      ['Date', 'Balance 08:30 (kWh)', 'Balance 16:30 (kWh)', 'Top-up day (kWh)', 'Top-up night (kWh)', 'Day units', 'Night units', '24h total', `Cost (${cur})`, 'Status', 'Remarks'],
      this.rows().map(d => [d.date, d.b0830, d.b1630, d.topDay, d.topNight, d.dayUnits, d.nightUnits, d.total, d.cost, d.status, d.reading?.remarks ?? '']));
  }
}
