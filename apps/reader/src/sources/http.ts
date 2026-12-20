import type { SourceId } from './types.ts';

// Talking to the sites from the phone. The Cloudflare pass (a WebView) uses the
// same User-Agent, so the cookies it earns are accepted on these requests.

export const USER_AGENT = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const TIMEOUT_MS = 20_000;

/**
 * Headers for a site's pictures (covers, pages). Some sites (Ravenscans) turn away picture
 * requests that don't look like a browser, so they carry the same User-Agent as page requests.
 */
export function imageHeaders(referer: string): Record<string, string> {
  return { Referer: referer, 'User-Agent': USER_AGENT, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' };
}

/** The site answered with a Cloudflare check instead of its page. */
export class SiteBlocked extends Error {
  site: SourceId;
  constructor(site: SourceId) {
    super(`${site} is asking for a browser check`);
    this.site = site;
    this.name = 'SiteBlocked';
  }
}

export function isChallenge(status: number, mitigated: string | null, body: string): boolean {
  if (mitigated === 'challenge') return true;
  return (status === 403 || status === 503) && /Just a moment|cf-challenge|challenge-platform/i.test(body);
}

export async function fetchText(
  site: SourceId,
  url: string,
  opts: { method?: 'GET' | 'POST'; referer?: string; signal?: AbortSignal; body?: string } = {}
): Promise<string> {
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
  opts.signal?.addEventListener('abort', () => timeout.abort());
  try {
    const res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,*/*',
        ...(opts.referer ? { Referer: opts.referer } : {}),
        ...(opts.method === 'POST' ? { 'X-Requested-With': 'XMLHttpRequest' } : {}),
        ...(opts.body ? { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' } : {}),
      },
      body: opts.body,
      signal: timeout.signal,
    });
    const body = await res.text();
    if (isChallenge(res.status, res.headers.get('cf-mitigated'), body)) throw new SiteBlocked(site);
    if (!res.ok) throw new Error(`${site} answered ${res.status}`);
    return body;
  } finally {
    clearTimeout(timer);
  }
}
