import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { todayIso, topupPeriod } from '../core/calc';
import { DataService } from '../core/data.service';
import { PAYMENT_METHODS, TopUp } from '../core/models';
import { ToastService } from '../core/toast.service';
import { downloadCsv } from '../shared/csv';
import { DayPipe, NumPipe } from '../shared/format';
import { IconComponent } from '../shared/icon.component';

function nowTime() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-topups',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, NumPipe, DayPipe],
  templateUrl: './topups.component.html',
  styles: `
    .layout { display: grid; gap: 20px; grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr); align-items: start; }
    @media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } }
    .entry { display: grid; gap: 16px; grid-template-columns: repeat(3, minmax(0, 1fr)); }
    @media (max-width: 760px) { .entry { grid-template-columns: 1fr 1fr; } }
    @media (max-width: 460px) { .entry { grid-template-columns: 1fr; } }
    .placed { margin-top: 16px; font-size: .88rem; }
    .stats { display: grid; gap: 14px; }
    .stat { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid var(--color-border-default); font-size: .92rem; }
    .stat:last-child { border-bottom: 0; padding-bottom: 0; }
    .stat span { color: var(--color-text-secondary); }
    .actions { display: flex; gap: 4px; justify-content: flex-end; }
    .token { font-family: ui-monospace, monospace; font-size: .82rem; }
  `,
})
export class TopupsComponent {
  data = inject(DataService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  methods = PAYMENT_METHODS;
  today = todayIso();
  saving = signal(false);
  editingId = signal<number | null>(null);
  confirmDelete = signal<number | null>(null);

  form = this.fb.group({
    topup_date: [this.today, Validators.required],
    topup_time: [nowTime(), [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):[0-5]\d$/)]],
    amount_paid: [null as number | null, [Validators.required, Validators.min(0), Validators.max(999999999)]],
    units_added: [null as number | null, [Validators.required, Validators.min(0.01), Validators.max(999999)]],
    token_ref: ['', [Validators.maxLength(60)]],
    method: ['M-Pesa'],
    remarks: ['', [Validators.maxLength(500)]],
  });

  private value = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  placement = computed(() => {
    const v = this.value();
    if (!v.topup_date || !v.topup_time || !/^\d{2}:\d{2}$/.test(v.topup_time)) return null;
    return topupPeriod({ topup_date: v.topup_date, topup_time: v.topup_time });
  });
  pricePreview = computed(() => {
    const v = this.value();
    return v.amount_paid && v.units_added ? v.amount_paid / v.units_added : null;
  });

  rows = computed(() => [...this.data.topups()].reverse().map(t => ({ ...t, ...topupPeriod(t), price: t.units_added ? t.amount_paid / t.units_added : null })));
  totals = computed(() => {
    const t = this.data.topups();
    return {
      count: t.length,
      units: t.reduce((s, x) => s + x.units_added, 0),
      paid: t.reduce((s, x) => s + x.amount_paid, 0),
      last: t.at(-1)?.topup_date ?? null,
    };
  });

  edit(t: TopUp) {
    this.editingId.set(t.id ?? null);
    this.form.setValue({
      topup_date: t.topup_date, topup_time: t.topup_time.slice(0, 5), amount_paid: t.amount_paid, units_added: t.units_added,
      token_ref: t.token_ref ?? '', method: t.method ?? '', remarks: t.remarks ?? '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset() {
    this.editingId.set(null);
    this.form.reset({ topup_date: this.today, topup_time: nowTime(), amount_paid: null, units_added: null, token_ref: '', method: 'M-Pesa', remarks: '' });
  }

  async save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    if (v.topup_date! > this.today) { this.toast.error('The top-up date cannot be in the future.'); return; }
    this.saving.set(true);
    try {
      await this.data.saveTopup({
        id: this.editingId() ?? undefined, topup_date: v.topup_date!, topup_time: v.topup_time!,
        amount_paid: v.amount_paid!, units_added: v.units_added!, token_ref: v.token_ref?.trim() || null,
        method: v.method || null, remarks: v.remarks?.trim() || null,
      });
      this.toast.success(this.editingId() ? 'Top-up updated' : `Top-up of ${v.units_added} kWh recorded`);
      this.reset();
    } catch (e) { this.toast.error(e); }
    finally { this.saving.set(false); }
  }

  async remove(id: number) {
    try {
      await this.data.deleteTopup(id);
      this.confirmDelete.set(null);
      if (this.editingId() === id) this.reset();
      this.toast.success('Top-up deleted');
    } catch (e) { this.toast.error(e); }
  }

  exportCsv() {
    const cur = this.data.settings().currency;
    downloadCsv(`top-ups-${this.today}.csv`,
      ['Date', 'Time', `Amount paid (${cur})`, 'Units added (kWh)', `Price per kWh (${cur})`, 'Counted in log date', 'Period', 'Token / receipt', 'Method', 'Remarks'],
      this.rows().map(t => [t.topup_date, t.topup_time, t.amount_paid, t.units_added, t.price?.toFixed(2), t.logDate, t.period, t.token_ref, t.method, t.remarks]));
  }
}
