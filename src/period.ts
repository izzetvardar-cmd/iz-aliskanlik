import type { Frequency, Habit } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Haftanın başlangıcı: Pazartesi */
export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7; // Pazartesi = 0
  x.setDate(x.getDate() - day);
  return x;
}

export function periodKey(freq: Frequency, d: Date = new Date()): string {
  if (freq === 'daily') return ymd(d);
  if (freq === 'weekly') return 'W' + ymd(startOfWeek(d));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** Bir önceki dönemin içinden bir tarih */
export function previousPeriodDate(freq: Frequency, d: Date): Date {
  const x = new Date(d);
  if (freq === 'daily') x.setDate(x.getDate() - 1);
  else if (freq === 'weekly') x.setDate(x.getDate() - 7);
  else x.setMonth(x.getMonth() - 1, 1);
  return x;
}

export function isDoneNow(h: Habit, now: Date = new Date()): boolean {
  return h.completions.includes(periodKey(h.frequency, now));
}

/** Kesintisiz seri: içinde bulunulan dönem henüz yapılmadıysa bir öncekinden sayar */
export function streak(h: Habit, now: Date = new Date()): number {
  const set = new Set(h.completions);
  let d = new Date(now);
  if (!set.has(periodKey(h.frequency, d))) d = previousPeriodDate(h.frequency, d);
  let n = 0;
  while (set.has(periodKey(h.frequency, d))) {
    n++;
    d = previousPeriodDate(h.frequency, d);
  }
  return n;
}

/** Son n dönemin (eskiden yeniye) tamamlanma durumu */
export function recentPeriods(h: Habit, n: number, now: Date = new Date()): boolean[] {
  const set = new Set(h.completions);
  const out: boolean[] = [];
  let d = new Date(now);
  for (let i = 0; i < n; i++) {
    out.unshift(set.has(periodKey(h.frequency, d)));
    d = previousPeriodDate(h.frequency, d);
  }
  return out;
}

/** Yolun "kalıcılaşması" için hedef tekrar sayısı (araştırmalarda ortalama ~66 gün) */
export const TARGET: Record<Frequency, number> = { daily: 66, weekly: 26, monthly: 12 };

export function strength(h: Habit): number {
  return Math.min(h.completions.length / TARGET[h.frequency], 1);
}

export const FREQ_LABEL: Record<Frequency, string> = {
  daily: 'Her gün',
  weekly: 'Her hafta',
  monthly: 'Her ay',
};

export const PERIOD_WORD: Record<Frequency, string> = {
  daily: 'Bugün',
  weekly: 'Bu hafta',
  monthly: 'Bu ay',
};

export const UNIT_WORD: Record<Frequency, string> = {
  daily: 'gün',
  weekly: 'hafta',
  monthly: 'ay',
};
