// How the desktop app's page hands a `fetch` to Rust (src-tauri/src/net.rs) and reads the answer.
// Pure, so tests run it; desktopFetch.web.ts does the calling.

export interface HttpRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
}

export interface HttpAnswer {
  status: number;
  body: string;
  base64: boolean;
}

function headersOf(h: HeadersInit | undefined): Record<string, string> {
  if (!h) return {};
  if (typeof Headers !== 'undefined' && h instanceof Headers) {
    const out: Record<string, string> = {};
    h.forEach((v, k) => (out[k] = v));
    return out;
  }
  if (Array.isArray(h)) return Object.fromEntries(h);
  return { ...(h as Record<string, string>) };
}

/**
 * The request for Rust, or null when the page should fetch it itself: its own files (same origin)
 * anything that isn't an http(s) address, and Tauri's own addresses (on Windows its messages go to
 * http://ipc.localhost; sent through Rust, each would wrap itself in another without end).
 */
export function requestFor(input: string | URL, init: RequestInit, pageOrigin: string): HttpRequest | null {
  let url: URL;
  try {
    url = new URL(String(input), pageOrigin);
  } catch {
    return null;
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin === pageOrigin || url.hostname.endsWith('.localhost')) return null;
  const req: HttpRequest = { url: url.href, method: (init.method ?? 'GET').toUpperCase(), headers: headersOf(init.headers) };
  if (typeof init.body === 'string') req.body = init.body;
  return req;
}

/** The answer's body for a Response: text, bytes (base64 from Rust), or none (204, 205, 304). */
export function decodeBody(a: HttpAnswer): string | Uint8Array | null {
  if (a.status === 204 || a.status === 205 || a.status === 304) return null;
  if (!a.base64) return a.body;
  const bin = atob(a.body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
