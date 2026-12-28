import { useEffect, useState } from 'react';

/** The time to the minute: moves by itself, and at once when the window is shown again. */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const d = new Date();
      setNow((was) => (Math.floor(was.getTime() / 60_000) === Math.floor(d.getTime() / 60_000) ? was : d));
      timer = setTimeout(tick, 60_000 - (d.getTime() % 60_000) + 20);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);
  return now;
}
