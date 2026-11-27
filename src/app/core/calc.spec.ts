import { buildDays, buildMonths, currentBalance, effectiveTariff, topupPeriod } from './calc';
import { DEFAULT_SETTINGS, Reading, TopUp } from './models';

const r = (reading_date: string, a: number | null, b: number | null): Reading => ({ reading_date, balance_0830: a, balance_1630: b, remarks: null });
const t = (topup_date: string, topup_time: string, units: number, paid = units * 357): TopUp =>
  ({ topup_date, topup_time, units_added: units, amount_paid: paid, token_ref: null, method: null, remarks: null });

describe('calc (prepaid meter rules)', () => {
  it('matches the worked example from the workbook (Wed 30.04→26.70, Thu 19.48→14.43)', () => {
    const rows = buildDays([r('2026-10-21', 30.04, 26.7), r('2026-10-22', 19.48, 14.43)], [], DEFAULT_SETTINGS, 357);
    expect(rows[0].dayUnits).toBe(3.34);
    expect(rows[0].nightUnits).toBe(7.22);
    expect(rows[0].total).toBe(10.56);
    expect(rows[0].status).toBe('normal');
    expect(rows[1].dayUnits).toBe(5.05);
    expect(rows[1].nightUnits).toBeNull();
    expect(rows[1].status).toBe('awaiting');
  });

  it('assigns top-ups to the right period by time', () => {
    expect(topupPeriod({ topup_date: '2026-10-24', topup_time: '08:29' })).toEqual({ logDate: '2026-10-23', period: 'night' });
    expect(topupPeriod({ topup_date: '2026-10-24', topup_time: '08:30' })).toEqual({ logDate: '2026-10-24', period: 'day' });
    expect(topupPeriod({ topup_date: '2026-10-24', topup_time: '16:29:59' })).toEqual({ logDate: '2026-10-24', period: 'day' });
    expect(topupPeriod({ topup_date: '2026-10-24', topup_time: '16:30' })).toEqual({ logDate: '2026-10-24', period: 'night' });
  });

  it('adds night top-ups so consumption stays positive', () => {
    const rows = buildDays([r('2026-10-24', 10, 6), r('2026-10-25', 54, 50)], [t('2026-10-24', '18:45', 56)], DEFAULT_SETTINGS, 357);
    expect(rows[0].topNight).toBe(56);
    expect(rows[0].nightUnits).toBe(8);   // 6 + 56 − 54
    expect(rows[0].total).toBe(12);
  });

  it('flags CHECK when balance rises without a recorded top-up and excludes the day', () => {
    const rows = buildDays([r('2026-10-24', 10, 6), r('2026-10-25', 54, 50)], [], DEFAULT_SETTINGS, 357);
    expect(rows[0].status).toBe('check');
    expect(rows[0].total).toBeNull();
  });

  it('derives the 24 h total from two mornings when 16:30 was missed', () => {
    const rows = buildDays([r('2026-10-21', 30, null), r('2026-10-22', 20, null)], [], DEFAULT_SETTINGS, 357);
    expect(rows[0].total).toBe(10);
    expect(rows[0].dayUnits).toBeNull();
  });

  it('flags HIGH above the threshold', () => {
    const rows = buildDays([r('2026-10-21', 40, 30), r('2026-10-22', 20, null)], [], { ...DEFAULT_SETTINGS, high_usage_kwh: 15 }, 357);
    expect(rows[0].status).toBe('high');
  });

  it('computes effective tariff and current balance', () => {
    const tops = [t('2026-10-24', '18:45', 56.02, 20000), t('2026-10-27', '11:10', 28.01, 10000)];
    expect(effectiveTariff(tops, DEFAULT_SETTINGS)).toBeCloseTo(357.0, 0);
    expect(effectiveTariff([], DEFAULT_SETTINGS)).toBe(DEFAULT_SETTINGS.fallback_tariff);
    const bal = currentBalance([r('2026-10-27', 16.8, null)], tops);
    expect(bal).toEqual({ balance: 44.81, at: '2026-10-27T08:30' });
  });

  it('aggregates months', () => {
    const rows = buildDays([r('2026-10-21', 30.04, 26.7), r('2026-10-22', 19.48, 14.43)], [], DEFAULT_SETTINGS, 100);
    const [m] = buildMonths(rows, [t('2026-10-21', '10:00', 10, 3570)]);
    expect(m.month).toBe('2026-10');
    expect(m.total).toBe(10.56);
    expect(m.dayUnits).toBe(8.39);
    expect(m.topupCount).toBe(1);
    expect(m.cost).toBe(1056);
  });
});
