import AsyncStorage from '@react-native-async-storage/async-storage';
import { ymdKey } from './period';

/**
 * Kendinle randevu: arkadaşına ayırdığın bir saati kendine ayırmak.
 * Bir randevu planı (tek seferlik ya da her hafta), sessiz an ve tek soru.
 */

export type PlaceKind = 'sea' | 'hill' | 'garden' | 'cafe' | 'park' | 'other';

export const PLACES: { k: PlaceKind; label: string; emoji: string; at: string }[] = [
  { k: 'sea', label: 'Sahil', emoji: '🌊', at: 'sahilde' },
  { k: 'hill', label: 'Yüksek bir yer', emoji: '⛰️', at: 'yüksek bir yerde' },
  { k: 'garden', label: 'Çay bahçesi', emoji: '🍵', at: 'çay bahçesinde' },
  { k: 'cafe', label: 'Kafe', emoji: '☕', at: 'bir kafede' },
  { k: 'park', label: 'Park', emoji: '🌳', at: 'parkta' },
  { k: 'other', label: 'Başka bir yer', emoji: '📍', at: 'sevdiğin bir yerde' },
];
export const placeInfo = (k: PlaceKind) => PLACES.find((p) => p.k === k) ?? PLACES[PLACES.length - 1];

export const DURATIONS = [30, 45, 60, 90];

export interface Meeting {
  id: string;
  /** İlk (ya da tek) buluşmanın başlangıcı, ISO */
  start: string;
  /** Her hafta aynı gün ve saatte */
  weekly: boolean;
  place: PlaceKind;
  /** İsteğe bağlı yer adı, ör. "Moda sahili" */
  placeName?: string;
  durationMin: number;
  createdAt: string;
}

export interface MeetSession {
  id: string;
  meetingId?: string;
  /** Buluşmanın günü (YYYY-AA-GG) */
  day: string;
  startedAt: string;
  minutes: number;
  place: PlaceKind;
  placeName?: string;
  question: string;
  answer?: string;
}

/** Şu an süren sessiz an (uygulama kapansa bile kaldığı yerden sürsün) */
export interface ActiveMoment {
  meetingId?: string;
  day: string;
  place: PlaceKind;
  placeName?: string;
  durationMin: number;
  /** Sayaç başladıysa: başlangıç ve bitiş (ms) */
  startedAt?: number;
  endAt?: number;
  /** Süre bitince gönderilen bildirimin kimliği */
  endNotif?: string;
}

/** Oturunca gelen tek, yumuşak soru. Sırayla değişir. */
export const QUESTIONS = [
  'Bugün neye ihtiyacın var?',
  'Son zamanlarda seni ne yordu?',
  'Şu an içinden geçen ilk şey ne?',
  'Kendine en son ne zaman teşekkür ettin?',
  'Bırakmak istediğin bir şey var mı?',
  'Seni bu hafta gerçekten ne mutlu etti?',
  'Kendine şu an ne söylemek isterdin?',
  'Neyi biraz daha yavaş yapmak istersin?',
];
export const questionFor = (n: number) => QUESTIONS[n % QUESTIONS.length];

const PLAN = 'iz.meet.v1';
const LOG = 'iz.meetLog.v1';
const NOW = 'iz.meetNow.v1';

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
async function save(key: string, v: unknown) {
  try {
    if (v == null) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

export const loadMeeting = () => load<Meeting | null>(PLAN, null);
export const saveMeeting = (m: Meeting | null) => save(PLAN, m);
export const loadMeetLog = () => load<MeetSession[]>(LOG, []);
export const saveMeetLog = (l: MeetSession[]) => save(LOG, l);
export const loadActive = () => load<ActiveMoment | null>(NOW, null);
export const saveActive = (a: ActiveMoment | null) => save(NOW, a);

const DAY = 24 * 3600_000;

/**
 * Sıradaki buluşmalar (bitmemiş ve henüz yaşanmamış olanlar), en yakından başlayarak.
 * Süresi henüz dolmamış bir buluşma da listede kalır.
 */
export function upcoming(m: Meeting, log: MeetSession[], now: Date = new Date(), count = 4): Date[] {
  const first = new Date(m.start);
  const done = new Set(log.filter((s) => s.meetingId === m.id).map((s) => s.day));
  const live = (d: Date) => d.getTime() + m.durationMin * 60_000 > now.getTime() && !done.has(ymdKey(d));
  if (!m.weekly) return live(first) ? [first] : [];
  const out: Date[] = [];
  // Bu haftadaki aynı gün ve saatten başla
  // Geçen haftaki aynı günden başla (süresi henüz dolmamış olabilir)
  const shift = (first.getDay() - now.getDay() + 7) % 7 - 7;
  for (let i = 0; out.length < count && i < count + 3; i++) {
    const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift + 7 * i, first.getHours(), first.getMinutes());
    if (x.getTime() >= first.getTime() - 60_000 && live(x)) out.push(x);
  }
  return out;
}

export const nextMeeting = (m: Meeting | null, log: MeetSession[], now: Date = new Date()) =>
  m ? upcoming(m, log, now, 1)[0] : undefined;

/** Buluşma ne durumda: henüz uzakta, yaklaşıyor (30 dk), ya da şimdi */
export function phase(at: Date, durationMin: number, now: Date = new Date()): 'later' | 'soon' | 'now' {
  const t = now.getTime();
  if (t >= at.getTime() - 5 * 60_000 && t < at.getTime() + durationMin * 60_000) return 'now';
  if (t >= at.getTime() - 30 * 60_000) return 'soon';
  return 'later';
}

export const fmtDur = (m: number) => (m < 60 ? `${m} dakika` : m % 60 === 0 ? `${m / 60} saat` : `${Math.floor(m / 60)},5 saat`);
export const fmtTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** "Bugün", "Yarın" ya da "Cumartesi, 13 Aralık" */
export function fmtDay(d: Date, now: Date = new Date()): string {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((b - a) / DAY);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Yarın';
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const placeLabel = (m: { place: PlaceKind; placeName?: string }) => m.placeName?.trim() || placeInfo(m.place).label;
