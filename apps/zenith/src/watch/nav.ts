import { router } from 'expo-router';
import type { MediaType } from '@zenith/api/lib/types';

/** `at`: the season to open on, and an episode to show in full (the desktop's page). */
export const openTitle = (type: MediaType, id: number, at?: { season: number; episode?: number }) =>
  router.push({
    pathname: '/title/[type]/[id]',
    params: { type, id: String(id), ...(at ? { season: String(at.season) } : null), ...(at?.episode ? { episode: String(at.episode) } : null) },
  });

/** `more`: `from: 'tonight'` goes on with the evening's plan; `at` starts at this second (the desktop's player). */
export const play = (type: MediaType, id: number, season?: number, episode?: number, more?: { from?: 'tonight'; at?: string }) =>
  router.push({
    pathname: '/play/[type]/[id]',
    params: { type, id: String(id), ...(type === 'tv' ? { season: String(season ?? 1), episode: String(episode ?? 1) } : null), ...more },
  });
