import { trackId } from './spotify-ids';
import { getImage } from 'astro:assets';
import { inFileOrder } from './content';

/** The cover from our own domain (downloaded at build); Spotify's URL only if that fails, so the build never breaks on it. */
async function ownCopy(url: string) {
  try {
    return (await getImage({ src: url, width: 160, height: 160, format: 'webp' })).src;
  } catch {
    return url;
  }
}

export type Track = { id: string; uri: string; href: string; title: string; artist: string; cover: string };

/** Spotify's public oEmbed (no key): title and cover art; undefined when Spotify does not answer in 5 s. */
async function oembed(url: string): Promise<{ title?: string; thumbnail_url?: string } | undefined> {
  try {
    const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The widget's tracks from src/content/tracks.json, in file order, with title and cover from Spotify at build.
 * The stored title/cover keep the build going when Spotify is down. Memoised: one build asks Spotify once per track.
 */
let tracks: Promise<Track[]> | undefined;
export const getTracks = () =>
  (tracks ??= inFileOrder('tracks').then((entries) =>
    Promise.all(
      entries.map(async ({ id, data }) => {
        const tid = trackId(data.url)!; // the collection schema already rejects non-track links
        const o = await oembed(data.url);
        const title = o?.title ?? data.title;
        const remote = o?.thumbnail_url ?? data.cover;
        if (!title || !remote) throw new Error(`tracks.json "${id}": Spotify did not answer and there is no stored title/cover`);
        const cover = await ownCopy(remote);
        return { id, uri: `spotify:track:${tid}`, href: `https://open.spotify.com/track/${tid}`, title, artist: data.artist, cover };
      }),
    ),
  ));
