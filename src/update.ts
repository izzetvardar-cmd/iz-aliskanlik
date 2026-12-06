import { Platform } from 'react-native';
import { BUILD } from './buildInfo';

const API = 'https://api.github.com/repos/izzetvardar-cmd/iz-aliskanlik/releases/latest';
export const APK_URL = 'https://github.com/izzetvardar-cmd/iz-aliskanlik/releases/latest/download/iz.apk';

export type UpdateInfo = { version: string; url: string };
let cache: { at: number; info: UpdateInfo | null } | null = null;

/** GitHub'daki en yeni sürüm bu telefondakinden yeniyse bilgisini döndürür. */
export async function checkUpdate(): Promise<UpdateInfo | null> {
  if (Platform.OS !== 'android' || !BUILD) return null;
  if (cache && Date.now() - cache.at < 6 * 3600 * 1000) return cache.info;
  try {
    const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const j = (await res.json()) as { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
    const m = /^v?\d+\.\d+\.(\d+)$/.exec(String(j.tag_name || ''));
    const latest = m ? +m[1] : 0;
    const asset = (j.assets || []).find((a) => a.name === 'iz.apk');
    const info = latest > BUILD ? { version: String(j.tag_name).replace(/^v/, ''), url: asset?.browser_download_url || APK_URL } : null;
    cache = { at: Date.now(), info };
    return info;
  } catch {
    return null;
  }
}
