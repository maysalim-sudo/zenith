import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect } from 'react';
import { USER_AGENT } from '@/read/sources/http';
import { siteOf } from '@/read/sources/sites';
import { finishBackground, useBackgroundSite } from './backgroundPass';

/** How long a check may take to pass by itself before it counts as "needs you" (as on the phone). */
const GIVE_UP_MS = 15_000;

/** The desktop app's background pass: the site in a hidden window (src-tauri/src/pass.rs). */
export function HiddenPass() {
  const site = useBackgroundSite();
  useEffect(() => {
    if (!site) return;
    if (!isTauri()) {
      finishBackground(false);
      return;
    }
    invoke<boolean>('pass_site', { req: { url: siteOf(site).base + '/', userAgent: USER_AGENT, title: siteOf(site).name, visible: false, timeoutMs: GIVE_UP_MS } })
      .then(finishBackground, () => finishBackground(false));
  }, [site]);
  return null;
}
