import { APK_URL_FALLBACK, isNativePlatform, nativePlatform, openExternal, WEB_URL_FALLBACK } from './native';

declare const __APP_VERSION__: string;

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0';

const RELEASE_API = 'https://api.github.com/repos/Yippi846/price-beat/releases/latest';
const RAW_VERSION = 'https://raw.githubusercontent.com/Yippi846/price-beat/main/version.json';

export interface UpdateInfo {
  version: string;
  notes: string[];
  androidUrl?: string;
  webUrl?: string;
  iosUrl?: string;
  publishedAt?: string;
}

export interface UpdateCheck {
  updateAvailable: boolean;
  info?: UpdateInfo;
  error?: string;
}

/** Compare dotted versions. Returns true when latest is newer than current. */
export function isNewerVersion(latest: string, current: string): boolean {
  const parse = (value: string) =>
    value
      .replace(/^v/i, '')
      .split(/[.-]/)
      .map((part) => Number.parseInt(part, 10))
      .map((n) => (Number.isFinite(n) ? n : 0));
  const a = parse(latest);
  const b = parse(current);
  const length = Math.max(a.length, b.length, 3);
  for (let i = 0; i < length; i += 1) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

function notesFromText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s*#>-]+/, '').trim())
    .filter((line) => line.length > 0 && !/^v?\d+\.\d+\.\d+/.test(line));
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function infoFromVersionJson(data: unknown): UpdateInfo | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.version !== 'string') return null;
  const notes = Array.isArray(d.notes)
    ? d.notes.filter((n): n is string => typeof n === 'string')
    : typeof d.notes === 'string'
      ? notesFromText(d.notes)
      : [];
  return {
    version: d.version.replace(/^v/i, ''),
    notes,
    androidUrl: typeof d.androidUrl === 'string' ? d.androidUrl : typeof d.androidApk === 'string' ? d.androidApk : undefined,
    webUrl: typeof d.webUrl === 'string' ? d.webUrl : undefined,
    iosUrl: typeof d.iosUrl === 'string' ? d.iosUrl : undefined,
    publishedAt: typeof d.publishedAt === 'string' ? d.publishedAt : undefined,
  };
}

/**
 * Check GitHub Releases (latest release, with the APK and version.json) first.
 * Fall back to version.json on the main branch.
 */
export async function checkForUpdate(current: string = APP_VERSION): Promise<UpdateCheck> {
  try {
    const release = (await fetchJson(RELEASE_API)) as {
      tag_name?: string;
      body?: string;
      published_at?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };
    const asset = (release.assets ?? []).find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk'));
    const versionAsset = (release.assets ?? []).find((a) => a.name === 'version.json');
    let info: UpdateInfo | null = null;
    if (versionAsset?.browser_download_url) {
      try {
        info = infoFromVersionJson(await fetchJson(versionAsset.browser_download_url));
      } catch {
        info = null;
      }
    }
    const tagVersion = (release.tag_name ?? '').replace(/^v/i, '');
    if (!info && tagVersion) {
      info = {
        version: tagVersion,
        notes: notesFromText(release.body ?? ''),
        publishedAt: release.published_at,
      };
    }
    if (info) {
      // When the release has no version.json asset, read the update file on main
      // for the Android/iOS links. The release notes still win.
      if (!versionAsset) {
        try {
          const raw = infoFromVersionJson(await fetchJson(RAW_VERSION));
          if (raw) {
            info.androidUrl = info.androidUrl || raw.androidUrl;
            info.iosUrl = info.iosUrl || raw.iosUrl;
            info.webUrl = info.webUrl || raw.webUrl;
            if (info.notes.length === 0) info.notes = raw.notes;
          }
        } catch {
          // Links fall back to the defaults below.
        }
      }
      if (asset?.browser_download_url) info.androidUrl = asset.browser_download_url;
      info.webUrl = info.webUrl || WEB_URL_FALLBACK;
      info.androidUrl = info.androidUrl || APK_URL_FALLBACK;
      return { updateAvailable: isNewerVersion(info.version, current), info };
    }
  } catch {
    // Try the raw version file next.
  }

  try {
    const info = infoFromVersionJson(await fetchJson(RAW_VERSION));
    if (!info) return { updateAvailable: false, error: 'The version file could not be read.' };
    info.webUrl = info.webUrl || WEB_URL_FALLBACK;
    info.androidUrl = info.androidUrl || APK_URL_FALLBACK;
    return { updateAvailable: isNewerVersion(info.version, current), info };
  } catch {
    return { updateAvailable: false, error: 'Could not reach the update server. Check your internet connection.' };
  }
}

/**
 * Apply an update after Ani taps "Update now".
 * - Android app: opens the APK download link in the phone browser.
 * - iPhone app: opens the iOS/web link (Ani has no Mac, so the web app).
 * - Web/PWA: clears the app cache and reloads the latest files.
 */
export async function applyUpdate(info: UpdateInfo): Promise<void> {
  if (isNativePlatform()) {
    if (nativePlatform() === 'android') {
      await openExternal(info.androidUrl || APK_URL_FALLBACK);
      return;
    }
    await openExternal(info.webUrl || WEB_URL_FALLBACK);
    return;
  }
  if ('caches' in window) {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    } catch {
      // Cache API can be blocked in private mode. Reload still runs.
    }
  }
  if ('serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    } catch {
      // Ignore and reload.
    }
  }
  const next = new URL(window.location.href);
  next.searchParams.set('v', String(Date.now()));
  window.location.replace(next.toString());
}
