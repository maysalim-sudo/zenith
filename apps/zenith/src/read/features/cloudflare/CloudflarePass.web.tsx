import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect } from 'react';
import { USER_AGENT } from '@/read/sources/http';
import { siteOf } from '@/read/sources/sites';
import { finishPass, usePassRequest } from './passStore';

/**
 * The desktop app's Cloudflare check: the site opens in its own window (src-tauri/src/pass.rs) with
 * Read's User-Agent; when the pass cookie arrives the window closes and Read goes on. Closing the
 * window is "not now". In a plain browser there's no way to pass: it counts as not passed.
 */
export function CloudflarePass() {
  const site = usePassRequest();
  useEffect(() => {
    if (!site) return;
    if (!isTauri()) {
      finishPass(false);
      return;
    }
    const { name, base } = siteOf(site);
    invoke<boolean>('pass_site', { req: { url: base + '/', userAgent: USER_AGENT, title: `Checking ${name}… tick the box if there is one`, visible: true, timeoutMs: null } })
      .then(finishPass, () => finishPass(false));
  }, [site]);
  return null;
}
