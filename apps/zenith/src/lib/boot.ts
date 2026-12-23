/** How long start-up may take before the app says so. */
export const STUCK_MS = 10_000;

/** What "Copy details" hands to a friend to send: the message, where, when, and the top of the stack. */
export function crashDetails(error: { message?: string; stack?: string } | null | undefined, platform: string, when: Date): string {
  const stack = (error?.stack ?? '').split('\n').slice(0, 12).join('\n');
  return [`Zenith crash`, `${when.toISOString()} · ${platform}`, error?.message || 'Unknown error', stack].filter(Boolean).join('\n');
}
