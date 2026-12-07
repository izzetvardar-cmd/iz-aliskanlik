import AsyncStorage from '@react-native-async-storage/async-storage';
import { Habit } from './types';

const HABITS = 'iz.habits.v1';
const ONBOARDED = 'iz.onboarded.v1';

export async function loadHabits(): Promise<Habit[]> {
  try {
    const raw = await AsyncStorage.getItem(HABITS);
    return raw ? (JSON.parse(raw) as Habit[]) : [];
  } catch {
    return [];
  }
}

export async function saveHabits(habits: Habit[]): Promise<void> {
  try {
    await AsyncStorage.setItem(HABITS, JSON.stringify(habits));
  } catch {}
}

export async function isOnboarded(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDED)) === '1';
  } catch {
    return false;
  }
}

export async function setOnboarded(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDED, '1');
  } catch {}
}

const CALM = 'iz.calm.v1';

/** Sakin mod: seri sayılarını gizler */
export async function isCalm(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(CALM)) === '1';
  } catch {
    return false;
  }
}

export async function setCalm(on: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(CALM, on ? '1' : '0');
  } catch {}
}
