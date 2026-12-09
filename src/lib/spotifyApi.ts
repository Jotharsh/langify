import { getValidAccessToken, refreshAccessToken } from './spotifyAuth'
import type {
  CreatedPlaylist,
  ScanLimit,
  SpotifyArtistFull,
  SpotifyPlaylistSummary,
  SpotifySavedTrackItem,
  SpotifyTrackRaw,
  SpotifyUser,
} from '../types/spotify'

const SPOTIFY_API_BASE = 'https://api.spotify.com/v1'

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function spotifyFetch<T>(pathOrUrl: string, options: RequestInit = {}): Promise<T> {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${SPOTIFY_API_BASE}${pathOrUrl}`
  let token = await getValidAccessToken()
  if (!token) {
    throw new Error('Spotify session expired. Please reconnect.')
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After') || '2')
      const waitMs = Math.max(1, retryAfter) * 1000 + 250
      await sleep(waitMs)
      continue
    }

    if (response.status === 401 && attempt === 0) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        token = refreshed
        continue
      }
      throw new Error('Spotify session expired. Please reconnect.')
    }

    if (!response.ok) {
      const text = await response.text()
      throw new Error(`Spotify API error (${response.status}): ${text}`)
    }

    return (await response.json()) as T
  }

  throw new Error('Spotify rate limit exceeded after multiple retries.')
}

export async function fetchCurrentUser(): Promise<SpotifyUser> {
  return spotifyFetch<SpotifyUser>('/me')
}

export interface FetchedTrackEntry {
  addedAt: string
  track: SpotifyTrackRaw
}

export async function fetchLikedSongs(
  limitOption: ScanLimit,
  onProgress: (loaded: number, total: number) => void,
): Promise<{ entries: FetchedTrackEntry[]; totalInLibrary: number }> {
  const maxTracks = limitOption === 'all' ? Infinity : limitOption
  const entries: FetchedTrackEntry[] = []
  let offset = 0
  let totalInLibrary = 0

  while (entries.length < maxTracks) {
    const pageLimit = Math.min(50, maxTracks - entries.length)
    const data = await spotifyFetch<{
      items: SpotifySavedTrackItem[]
      total: number
      next: string | null
    }>(`/me/tracks?limit=${pageLimit}&offset=${offset}`)

    totalInLibrary = data.total
    const targetTotal = Math.min(data.total, maxTracks)

    for (const item of data.items) {
      if (item.track && item.track.id) {
        entries.push({
          addedAt: item.added_at,
          track: item.track,
        })
      }
    }

    onProgress(entries.length, targetTotal)

    if (!data.next || data.items.length === 0 || entries.length >= targetTotal) {
      break
    }

    offset += data.items.length
  }

  return { entries, totalInLibrary }
}

export async function fetchUserPlaylists(): Promise<SpotifyPlaylistSummary[]> {
  const playlists: SpotifyPlaylistSummary[] = []
  let nextUrl: string | null = '/me/playlists?limit=50'

  while (nextUrl) {
    const data: {
      items: (SpotifyPlaylistSummary | null)[]
      next: string | null
    } = await spotifyFetch(nextUrl)

    for (const item of data.items) {
      if (item && item.id) {
        playlists.push(item)
      }
    }

    nextUrl = data.next
  }

  return playlists
}

export async function fetchPlaylistTracks(
  playlistId: string,
  onProgress: (loaded: number, total: number) => void,
): Promise<FetchedTrackEntry[]> {
  const entries: FetchedTrackEntry[] = []
  let nextUrl: string | null = `/playlists/${playlistId}/tracks?limit=50`

  while (nextUrl) {
    const data: {
      items: SpotifySavedTrackItem[]
      total: number
      next: string | null
    } = await spotifyFetch(nextUrl)

    for (const item of data.items) {
      if (item.track && item.track.id && !item.track.uri?.startsWith('spotify:local:')) {
        entries.push({
          addedAt: item.added_at || new Date().toISOString(),
          track: item.track,
        })
      }
    }

    onProgress(entries.length, data.total)
    nextUrl = data.next
  }

  return entries
}

export async function fetchArtistsBatch(
  artistIds: string[],
  onProgress?: (loaded: number, total: number) => void,
): Promise<Map<string, SpotifyArtistFull>> {
  const uniqueIds = Array.from(new Set(artistIds.filter(Boolean)))
  const result = new Map<string, SpotifyArtistFull>()

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50)
    const data = await spotifyFetch<{ artists: (SpotifyArtistFull | null)[] }>(
      `/artists?ids=${chunk.join(',')}`,
    )

    for (const artist of data.artists) {
      if (artist && artist.id) {
        result.set(artist.id, artist)
      }
    }

    onProgress?.(Math.min(i + chunk.length, uniqueIds.length), uniqueIds.length)
  }

  return result
}

export async function createPlaylistWithTracks(
  name: string,
  description: string,
  isPublic: boolean,
  uris: string[],
  languageLabel: string,
  onProgress?: (added: number, total: number) => void,
): Promise<CreatedPlaylist> {
  const playlist = await spotifyFetch<{
    id: string
    name: string
    external_urls: { spotify: string }
  }>('/me/playlists', {
    method: 'POST',
    body: JSON.stringify({
      name,
      description,
      public: isPublic,
    }),
  })

  for (let i = 0; i < uris.length; i += 100) {
    const batch = uris.slice(i, i + 100)
    await spotifyFetch(`/playlists/${playlist.id}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ uris: batch }),
    })
    onProgress?.(Math.min(i + batch.length, uris.length), uris.length)
  }

  return {
    id: playlist.id,
    name: playlist.name,
    url: playlist.external_urls.spotify,
    trackCount: uris.length,
    language: languageLabel,
  }
}
