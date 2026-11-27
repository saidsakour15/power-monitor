import { computed, inject, Injectable, signal } from '@angular/core';
import { buildDays, buildMonths, currentBalance, effectiveTariff } from './calc';
import { DEFAULT_SETTINGS, MeterSettings, Reading, TopUp } from './models';
import { SupabaseService } from './supabase.service';

const READING_COLS = 'id, reading_date, balance_0830, balance_1630, remarks';
const TOPUP_COLS = 'id, topup_date, topup_time, amount_paid, units_added, token_ref, method, remarks';
const SETTINGS_COLS = 'facility_name, meter_number, location, fallback_tariff, currency, high_usage_kwh, low_balance_kwh, responsible_officer';

/** Single source of truth for the signed-in user's meter data. Row-level security on the server
 *  guarantees each user can only ever read or write their own rows. */
@Injectable({ providedIn: 'root' })
export class DataService {
  private db = inject(SupabaseService).client;

  readonly readings = signal<Reading[]>([]);
  readonly topups = signal<TopUp[]>([]);
  readonly settings = signal<MeterSettings>(DEFAULT_SETTINGS);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly tariff = computed(() => effectiveTariff(this.topups(), this.settings()));
  readonly days = computed(() => buildDays(this.readings(), this.topups(), this.settings(), this.tariff()));
  readonly months = computed(() => buildMonths(this.days(), this.topups()));
  readonly balance = computed(() => currentBalance(this.readings(), this.topups()));

  async load(force = false) {
    if (this.loading() || (this.loaded() && !force)) return;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [r, t, s] = await Promise.all([
        this.db.from('meter_readings').select(READING_COLS).order('reading_date'),
        this.db.from('meter_topups').select(TOPUP_COLS).order('topup_date').order('topup_time'),
        this.db.from('meter_settings').select(SETTINGS_COLS).maybeSingle(),
      ]);
      for (const res of [r, t, s]) if (res.error) throw res.error;
      this.readings.set((r.data ?? []).map(numReading));
      this.topups.set((t.data ?? []).map(numTopup));
      if (s.data) this.settings.set(numSettings(s.data as MeterSettings));
      else {
        const { error } = await this.db.from('meter_settings').insert(DEFAULT_SETTINGS);
        if (error && error.code !== '23505') throw error;
      }
      this.loaded.set(true);
    } catch (e: any) {
      this.loadError.set(e?.message ?? 'Could not load data');
    } finally {
      this.loading.set(false);
    }
  }

  clear() {
    this.readings.set([]); this.topups.set([]); this.settings.set(DEFAULT_SETTINGS); this.loaded.set(false);
  }

  async saveReading(r: Reading) {
    const payload = { reading_date: r.reading_date, balance_0830: r.balance_0830, balance_1630: r.balance_1630, remarks: r.remarks || null };
    const { data, error } = await this.db.from('meter_readings')
      .upsert(payload, { onConflict: 'user_id,reading_date' }).select(READING_COLS).single();
    if (error) throw error;
    const saved = numReading(data);
    this.readings.update(list => [...list.filter(x => x.reading_date !== saved.reading_date), saved]
      .sort((a, b) => a.reading_date.localeCompare(b.reading_date)));
  }

  async deleteReading(id: number) {
    const { error } = await this.db.from('meter_readings').delete().eq('id', id);
    if (error) throw error;
    this.readings.update(list => list.filter(x => x.id !== id));
  }

  async saveTopup(t: TopUp) {
    const payload = {
      topup_date: t.topup_date, topup_time: t.topup_time, amount_paid: t.amount_paid, units_added: t.units_added,
      token_ref: t.token_ref || null, method: t.method || null, remarks: t.remarks || null,
    };
    const q = t.id
      ? this.db.from('meter_topups').update(payload).eq('id', t.id)
      : this.db.from('meter_topups').insert(payload);
    const { data, error } = await q.select(TOPUP_COLS).single();
    if (error) throw error;
    const saved = numTopup(data);
    this.topups.update(list => [...list.filter(x => x.id !== saved.id), saved]
      .sort((a, b) => (a.topup_date + a.topup_time).localeCompare(b.topup_date + b.topup_time)));
  }

  async deleteTopup(id: number) {
    const { error } = await this.db.from('meter_topups').delete().eq('id', id);
    if (error) throw error;
    this.topups.update(list => list.filter(x => x.id !== id));
  }

  async saveSettings(s: MeterSettings) {
    const { data, error } = await this.db.from('meter_settings').upsert(s, { onConflict: 'user_id' }).select(SETTINGS_COLS).single();
    if (error) throw error;
    this.settings.set(numSettings(data as MeterSettings));
  }
}

// PostgREST returns numeric columns as numbers or strings depending on precision; normalise.
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
function numReading(r: any): Reading {
  return { ...r, balance_0830: n(r.balance_0830), balance_1630: n(r.balance_1630) };
}
function numTopup(t: any): TopUp {
  return { ...t, amount_paid: Number(t.amount_paid), units_added: Number(t.units_added), topup_time: String(t.topup_time).slice(0, 5) };
}
function numSettings(s: MeterSettings): MeterSettings {
  return { ...s, fallback_tariff: Number(s.fallback_tariff), high_usage_kwh: Number(s.high_usage_kwh), low_balance_kwh: Number(s.low_balance_kwh) };
}
