import { invoke, isTauri } from '@tauri-apps/api/core';
import { decodeBody, requestFor, type HttpAnswer } from './desktopHttp';

// In the desktop app (Tauri), the page's web requests go through Rust (src-tauri/src/net.rs): the
// Zenith server, the manga sites and their pictures, with no browser origin rules and the sites'
// own headers. In a plain browser nothing changes.

interface RustAnswer extends HttpAnswer {
  url: string;
  headers: Record<string, string>;
}

if (isTauri()) {
  const pageFetch = globalThis.fetch.bind(globalThis);
  const origin = globalThis.location.origin;
  globalThis.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const fromRequest = typeof Request !== 'undefined' && input instanceof Request;
    const req = requestFor(fromRequest ? (input as Request).url : (input as string | URL), fromRequest ? { method: (input as Request).method, headers: (input as Request).headers, ...init } : init, origin);
    if (!req) return pageFetch(input, init);
    const signal = init.signal;
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const answer = invoke<RustAnswer>('http_request', { req }).catch((e) => {
      throw new TypeError(`Network request failed: ${e}`);
    });
    const aborted = new Promise<never>((_, reject) => signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))));
    const a = await (signal ? Promise.race([answer, aborted]) : answer);
    const res = new Response(decodeBody(a) as BodyInit | null, { status: a.status, headers: a.headers });
    Object.defineProperty(res, 'url', { value: a.url });
    return res;
  };
}
