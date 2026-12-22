import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

export const REPO_URL = 'https://github.com/Yippi846/price-beat';
export const WEB_URL_FALLBACK = 'https://price-beat-2kgo6h.freebuff.site';
export const APK_URL_FALLBACK = 'https://github.com/Yippi846/price-beat/releases/latest/download/price-beat.apk';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function nativePlatform(): string {
  return Capacitor.getPlatform();
}

/** Open a link. In the Android/iOS app this opens the system browser. */
export async function openExternal(url: string): Promise<void> {
  if (isNativePlatform()) {
    await Browser.open({ url });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
