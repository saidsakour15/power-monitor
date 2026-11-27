import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DataService } from '../core/data.service';
import { MeterSettings } from '../core/models';
import { ToastService } from '../core/toast.service';
import { NumPipe } from '../shared/format';
import { IconComponent } from '../shared/icon.component';

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, IconComponent, NumPipe],
  styles: `
    .sections { display: grid; gap: 20px; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
    @media (max-width: 960px) { .sections { grid-template-columns: 1fr; } }
    .stack { display: grid; gap: 16px; }
    .rules { margin: 0; padding-left: 18px; display: grid; gap: 6px; color: var(--color-text-secondary); font-size: .9rem; }
  `,
  template: `
    <div class="page">
      <div class="page-header"><div><h1>Settings</h1><p>Set these once — every page reads from here.</p></div></div>
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="sections">
          <section class="card">
            <div class="card-header"><div><h2>Meter</h2><p>Shown in the top bar and exports</p></div></div>
            <div class="stack">
              <div class="field"><label for="f_name">Facility / building name</label>
                <input id="f_name" class="input" formControlName="facility_name" maxlength="120" required />
                @if (form.controls.facility_name.invalid && form.controls.facility_name.touched) { <span class="error">Required (max 120 characters)</span> }</div>
              <div class="form-grid">
                <div class="field"><label for="f_meter">Meter number</label><input id="f_meter" class="input" formControlName="meter_number" maxlength="40" /></div>
                <div class="field"><label for="f_loc">Location</label><input id="f_loc" class="input" formControlName="location" maxlength="120" /></div>
              </div>
              <div class="field"><label for="f_off">Responsible officer</label><input id="f_off" class="input" formControlName="responsible_officer" maxlength="120" /></div>
            </div>
          </section>

          <section class="card">
            <div class="card-header"><div><h2>Tariff &amp; alerts</h2><p>Used for cost figures and warnings</p></div></div>
            <div class="stack">
              <div class="form-grid">
                <div class="field"><label for="f_cur">Currency</label>
                  <input id="f_cur" class="input" formControlName="currency" maxlength="3" style="text-transform:uppercase" />
                  @if (form.controls.currency.invalid && form.controls.currency.touched) { <span class="error">3-letter code, e.g. TZS</span> }</div>
                <div class="field"><label for="f_tar">Fallback tariff per kWh</label>
                  <input id="f_tar" class="input num" type="number" step="0.01" min="0" formControlName="fallback_tariff" />
                  <span class="hint">Used only until your first top-up. Now using {{ data.tariff() | num }}.</span></div>
              </div>
              <div class="form-grid">
                <div class="field"><label for="f_high">High-usage alert</label>
                  <div class="input-unit"><input id="f_high" class="input num" type="number" step="0.1" min="0.1" formControlName="high_usage_kwh" /><span>kWh/day</span></div>
                  <span class="hint">Days above this are flagged High.</span></div>
                <div class="field"><label for="f_low">Low-balance alert</label>
                  <div class="input-unit"><input id="f_low" class="input num" type="number" step="0.1" min="0" formControlName="low_balance_kwh" /><span>kWh</span></div>
                  <span class="hint">The dashboard warns below this.</span></div>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header"><div><h2>How calculations work</h2><p>Prepaid meter — the balance goes down</p></div></div>
            <ul class="rules">
              <li><b>Day units</b> = 08:30 balance + day top-ups − 16:30 balance</li>
              <li><b>Night units</b> = 16:30 balance + night top-ups − next day's 08:30 balance</li>
              <li>Top-ups 08:30–16:29 count in that day's day period; 16:30–23:59 in that night; 00:00–08:29 in the previous night.</li>
              <li>If a 16:30 reading is missed, the 24-hour total still comes from two morning readings.</li>
              <li><b>Check</b> = the balance rose with no top-up recorded; the day is excluded from totals.</li>
            </ul>
          </section>
        </div>
        <div class="form-actions">
          <button class="btn btn-outline" type="button" (click)="fill(data.settings())" [disabled]="form.pristine">Discard changes</button>
          <button class="btn btn-primary" type="submit" [disabled]="saving()"><app-icon name="check" [size]="18" />{{ saving() ? 'Saving…' : 'Save settings' }}</button>
        </div>
      </form>
    </div>
  `,
})
export class SettingsComponent {
  data = inject(DataService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  saving = signal(false);

  form = this.fb.nonNullable.group({
    facility_name: ['', [Validators.required, Validators.maxLength(120)]],
    meter_number: ['', Validators.maxLength(40)],
    location: ['', Validators.maxLength(120)],
    responsible_officer: ['', Validators.maxLength(120)],
    currency: ['TZS', [Validators.required, Validators.pattern(/^[A-Za-z]{3}$/)]],
    fallback_tariff: [0, [Validators.required, Validators.min(0), Validators.max(999999)]],
    high_usage_kwh: [15, [Validators.required, Validators.min(0.1), Validators.max(99999)]],
    low_balance_kwh: [10, [Validators.required, Validators.min(0), Validators.max(99999)]],
  });

  constructor() {
    effect(() => { const s = this.data.settings(); untracked(() => this.form.pristine && this.fill(s)); });
  }

  fill(s: MeterSettings) {
    this.form.reset({
      facility_name: s.facility_name, meter_number: s.meter_number ?? '', location: s.location ?? '',
      responsible_officer: s.responsible_officer ?? '', currency: s.currency, fallback_tariff: s.fallback_tariff,
      high_usage_kwh: s.high_usage_kwh, low_balance_kwh: s.low_balance_kwh,
    });
  }

  async save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue();
    this.saving.set(true);
    try {
      await this.data.saveSettings({
        ...v, facility_name: v.facility_name.trim(), currency: v.currency.toUpperCase(),
        meter_number: v.meter_number.trim() || null, location: v.location.trim() || null, responsible_officer: v.responsible_officer.trim() || null,
      });
      this.fill(this.data.settings());
      this.toast.success('Settings saved');
    } catch (e) { this.toast.error(e); }
    finally { this.saving.set(false); }
  }
}
