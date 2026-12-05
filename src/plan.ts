import type { Habit, Plan } from './types';

export const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** Eski kayıtlarla uyumlu, eksiksiz plan */
export function planOf(h: Habit): Plan {
  const legacyHour = h.reminderHours?.[h.reminderHours.length - 1] ?? 21;
  return {
    time: h.time ?? { h: legacyHour, m: 0 },
    durationMin: h.durationMin ?? 20,
    preReminders: h.preReminders ?? [60],
    weekday: h.weekday ?? new Date(h.createdAt).getDay(),
    monthDay: h.monthDay ?? 1,
  };
}

const DAY_SUFFIX: Record<number, string> = { 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u', 0: 'u' };
/** "ayın 15'i", "ayın 2'si", "ayın 20'si" */
export function dayOfMonthText(d: number): string {
  const tens: Record<number, string> = { 10: 'u', 20: 'si' };
  const suf = d % 10 === 0 ? tens[d] ?? 'u' : DAY_SUFFIX[d % 10];
  return `ayın ${d}'${suf}`;
}

export function whenText(freq: Habit['frequency'], weekday: number, monthDay: number): string {
  if (freq === 'daily') return 'Her gün';
  if (freq === 'weekly') return `Her ${WEEKDAYS[weekday].toLocaleLowerCase('tr')}`;
  return `Her ${dayOfMonthText(monthDay)}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const fmtTime = (t: { h: number; m: number }) => `${pad(t.h)}:${pad(t.m)}`;

export function fmtBefore(min: number): string {
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} saat ${m} dakika` : `${h} saat`;
  }
  return `${min} dakika`;
}

export function fmtDuration(min: number): string {
  return min >= 60 && min % 60 === 0 ? `${min / 60} saat` : min > 60 ? `${Math.floor(min / 60)} sa ${min % 60} dk` : `${min} dk`;
}

export function planSummary(h: Habit): string {
  const p = planOf(h);
  const when = whenText(h.frequency, p.weekday, p.monthDay);
  return `${when} ${fmtTime(p.time)} · ${fmtDuration(p.durationMin)}`;
}

/** Önümüzdeki uygulama zamanları (başlangıç anları) */
export function upcomingStarts(h: Habit, from: Date, count: number): Date[] {
  const p = planOf(h);
  const out: Date[] = [];
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate(), p.time.h, p.time.m, 0);
  // Bugünün başlangıcı geçmiş olsa bile "yaptın mı?" sorusu için dünü/bugünü de dahil et
  d.setDate(d.getDate() - 1);
  let guard = 0;
  while (out.length < count && guard++ < 800) {
    const ok =
      h.frequency === 'daily' ||
      (h.frequency === 'weekly' && d.getDay() === p.weekday) ||
      (h.frequency === 'monthly' && d.getDate() === p.monthDay);
    if (ok) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}
