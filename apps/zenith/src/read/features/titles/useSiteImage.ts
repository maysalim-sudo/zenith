import { useEffect, useState } from 'react';
import { imageHeaders } from '@/read/sources/http';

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

/** What to give the image viewer: the address itself, or (viaApp) the picture fetched by the app. */
export function useSiteImage(uri: string | null, referer: string, viaApp: boolean): { source: { uri: string; headers?: Record<string, string> } | null; failed: boolean } {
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
