import { Linking } from 'react-native';

import { searchLinks, spotifyUri, type Level } from '@/lib/run-music';

/** The Spotify app first, then its website when the app is missing. */
async function open(app: string, web: string): Promise<boolean> {
  for (const link of new Set([app, web])) {
    try {
      await Linking.openURL(link);
      return true;
    } catch {
      // Try the next one.
    }
  }
  return false;
}

export const openPlaylist = (link: string) => open(spotifyUri(link), link);

export function searchSpotify(level: Level) {
  const { app, web } = searchLinks(level);
  return open(app, web);
}
