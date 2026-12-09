export interface SpotifyImage {
  url: string
  height: number | null
  width: number | null
}

export interface SpotifyArtistBrief {
  id: string
  name: string
}

export interface SpotifyArtistFull extends SpotifyArtistBrief {
  genres: string[]
}

export interface SpotifyTrackRaw {
  id: string
  uri: string
  name: string
  duration_ms: number
  artists: SpotifyArtistBrief[]
  album: {
    name: string
    images: SpotifyImage[]
  }
  external_urls: {
    spotify: string
  }
}

export interface SpotifySavedTrackItem {
  added_at: string
  track: SpotifyTrackRaw | null
}

export interface SpotifyUser {
  id: string
  display_name: string | null
  images?: SpotifyImage[]
  external_urls?: {
    spotify: string
  }
}

export interface SpotifyPlaylistSummary {
  id: string
  name: string
  description: string | null
  images: SpotifyImage[]
  tracks: {
    total: number
  }
  owner: {
    id: string
    display_name: string | null
  }
  public: boolean | null
}

export type DetectionMethod =
  | 'Script'
  | 'Artist Genre'
  | 'Title Heuristic'
  | 'Manual'
  | 'Unresolved'

export interface DetectedTrack {
  id: string
  uri: string
  name: string
  artists: string[]
  primaryArtistId: string
  artistIds: string[]
  albumName: string
  albumImage: string
  addedAt: string
  durationMs: number
  externalUrl: string
  language: string
  method: DetectionMethod
  signal: string
}

export type ScanLimit = 'all' | 200 | 500 | 1000

export interface ScanProgress {
  phase: 'fetching-tracks' | 'fetching-artists' | 'detecting' | 'done'
  loaded: number
  total: number
  message: string
}

export interface CreatedPlaylist {
  id: string
  name: string
  url: string
  trackCount: number
  language: string
}
