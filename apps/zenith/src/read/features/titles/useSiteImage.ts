import { useEffect, useState } from 'react';
import { imageHeaders } from '@/read/sources/http';
import { isDesktopApp } from '@/ui/desktop';
import { pictureStore } from './pictureStore';

// Some sites (Ravenscans) refuse pictures fetched by the image viewer, which has its own network
// stack without the site's cookies, while the app's own requests get through. For those sites the
// picture is fetched by the app and handed to the viewer as data.

const cache = new Map<string, string>();
const CACHE_MAX = 80;

function remember(uri: string, data: string) {
  cache.set(uri, data);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
}

async function fetchAsData(uri: string, referer: string): Promise<string> {
  const res = await fetch(uri, { headers: imageHeaders(referer) });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

interface SiteImage {
  source: { uri: string; headers?: Record<string, string> } | null;
  failed: boolean;
}

// The desktop app: the image viewer would fetch a picture again for each place that shows it, and
// again when that place is drawn again. Fetched here once instead, and shared.
const pictures = pictureStore<Blob>({ limit: 300e6, open: (b) => URL.createObjectURL(b), close: (u) => URL.revokeObjectURL(u) });

async function fetchBlob(uri: string, referer: string): Promise<Blob> {
  const res = await fetch(uri, { headers: imageHeaders(referer) });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  return res.blob();
}

function useSharedImage(uri: string | null, referer: string): SiteImage {
  const [got, setGot] = useState<{ uri: string; url: string | null } | null>(() => (uri && pictures.peek(uri) ? { uri, url: pictures.peek(uri) } : null));
  useEffect(() => {
    if (!uri) return;
    let live = true;
    const held = pictures.hold(uri, () => fetchBlob(uri, referer));
    held.ready.then(
      (url) => live && setGot({ uri, url }),
      () => live && setGot({ uri, url: null })
    );
    return () => {
      live = false;
      held.release();
    };
  }, [uri, referer]);
  if (!uri || got?.uri !== uri) return { source: null, failed: false };
  return { source: got.url ? { uri: got.url } : null, failed: !got.url };
}

/** What to give the image viewer: the address itself, or the picture fetched by the app (always on the desktop, on the phone for sites that want it). */
export const useSiteImage: (uri: string | null, referer: string, viaApp: boolean) => SiteImage = isDesktopApp ? useSharedImage : usePhoneImage;

function usePhoneImage(uri: string | null, referer: string, viaApp: boolean): SiteImage {
  const [data, setData] = useState<string | null>(() => (uri && viaApp ? (cache.get(uri) ?? null) : null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!uri || !viaApp) return;
    const hit = cache.get(uri);
    if (hit) return setData(hit);
    let live = true;
    setData(null);
    setFailed(false);
    fetchAsData(uri, referer).then(
      (d) => {
        remember(uri, d);
        if (live) setData(d);
      },
      () => live && setFailed(true)
    );
    return () => {
      live = false;
    };
  }, [uri, referer, viaApp]);
  if (!uri) return { source: null, failed: false };
  if (!viaApp) return { source: { uri, headers: imageHeaders(referer) }, failed: false };
  return { source: data ? { uri: data } : null, failed };
}
