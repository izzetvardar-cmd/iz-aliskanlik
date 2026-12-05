export type Frequency = 'daily' | 'weekly' | 'monthly';

export interface Habit {
  id: string;
  name: string;
  why: string;
  frequency: Frequency;
  /** Hatırlatma saatleri (0-23) */
  reminderHours: number[];
  createdAt: string;
  /** Tamamlanan dönemlerin anahtarları (bkz. period.ts) */
  completions: string[];
}
