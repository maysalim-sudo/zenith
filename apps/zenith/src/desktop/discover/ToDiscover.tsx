import { useEffect } from 'react';
import { go } from '../shell/go';

/** The phone's search and browse pages are all in Discover on the desktop. */
export function ToDiscover({ href }: { href: string }) {
  useEffect(() => go.to(href), [href]);
  return null;
}
