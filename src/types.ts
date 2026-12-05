export type Frequency = 'daily' | 'weekly' | 'monthly';

export interface Habit {
  id: string;
  name: string;
  why: string;
  frequency: Frequency;
  /** Alışkanlığı yapmak istediği saat */
  time?: { h: number; m: number };
  /** Ne kadar sürecek (dakika) */
  durationMin?: number;
  /** Başlamadan kaç dakika önce hatırlatılsın */
  preReminders?: number[];
  /** Haftalıkta gün (0 = Pazar ... 6 = Cumartesi) */
  weekday?: number;
  /** Aylıkta ayın günü (1-28) */
  monthDay?: number;
  /** Eski sürüm: hatırlatma saatleri */
  reminderHours: number[];
  createdAt: string;
  /** Tamamlanan dönemlerin anahtarları (bkz. period.ts) */
  completions: string[];
}

export type Plan = Required<Pick<Habit, 'time' | 'durationMin' | 'preReminders' | 'weekday' | 'monthDay'>>;
