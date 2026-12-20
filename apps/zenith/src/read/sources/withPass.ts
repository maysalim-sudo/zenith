import { SiteBlocked } from './http.ts';
import type { SourceId } from './types.ts';

/** Runs `load`; a Cloudflare check on the way asks for the in-app pass, then tries once more. */
export async function withPass<T>(site: SourceId, load: () => Promise<T>, pass: (site: SourceId) => Promise<boolean>): Promise<T> {
  try {
    return await load();
  } catch (err) {
    if (!(err instanceof SiteBlocked)) throw err;
    if (!(await pass(site))) throw err;
    return load();
  }
}
