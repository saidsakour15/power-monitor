export interface Reading {
  id?: number;
  reading_date: string;          // YYYY-MM-DD
  balance_0830: number | null;   // remaining kWh shown on meter at 08:30
  balance_1630: number | null;   // remaining kWh shown on meter at 16:30
  remarks: string | null;
}

export const PAYMENT_METHODS = ['M-Pesa', 'Tigo Pesa', 'Airtel Money', 'HaloPesa', 'Bank', 'Agent / Vendor', 'Other'] as const;

export interface TopUp {
  id?: number;
  topup_date: string;            // YYYY-MM-DD
  topup_time: string;            // HH:MM or HH:MM:SS
  amount_paid: number;
  units_added: number;
  token_ref: string | null;
  method: string | null;
  remarks: string | null;
}

export interface MeterSettings {
  facility_name: string;
  meter_number: string | null;
  location: string | null;
  fallback_tariff: number;
  currency: string;
  high_usage_kwh: number;
  low_balance_kwh: number;
  responsible_officer: string | null;
}

export const DEFAULT_SETTINGS: MeterSettings = {
  facility_name: 'My facility',
  meter_number: null,
  location: null,
  fallback_tariff: 357,
  currency: 'TZS',
  high_usage_kwh: 15,
  low_balance_kwh: 10,
  responsible_officer: null,
};

export type DayStatus = 'normal' | 'high' | 'check' | 'awaiting' | 'empty';

export interface DayRow {
  date: string;
  reading: Reading | null;
  b0830: number | null;
  b1630: number | null;
  topDay: number;
  topNight: number;
  dayUnits: number | null;
  nightUnits: number | null;
  total: number | null;
  cost: number | null;
  status: DayStatus;
}

export interface MonthRow {
  month: string;                 // YYYY-MM
  daysRecorded: number;
  dayUnits: number;
  nightUnits: number;
  total: number;
  avgPerDay: number;
  peakDay: number;
  cost: number;
  topupCount: number;
  unitsBought: number;
  amountPaid: number;
}
