import { useCallback, useEffect, useState } from 'react'
import { Languages, LogOut, Settings, Sparkles } from 'lucide-react'
import { ConnectSetup } from './components/ConnectSetup'
import { LanguageDashboard } from './components/LanguageDashboard'
import { PlaylistExporterModal } from './components/PlaylistExporterModal'
import { ScanControls, type ScanSource } from './components/ScanControls'
import { SettingsModal } from './components/SettingsModal'
import { clearCachedTracks, getAllCachedTracks, putCachedTracks } from './lib/cache'
import { detectTrackLanguage } from './lib/languageDetector'
import {
  fetchArtistsBatch,
  fetchCurrentUser,
  fetchLikedSongs,
  fetchPlaylistTracks,
  fetchUserPlaylists,
  type FetchedTrackEntry,
} from './lib/spotifyApi'
import {
  clearAuthTokens,
  getSavedClientId,
  getValidAccessToken,
  handleAuthCallback,
  startSpotifyAuth,
} from './lib/spotifyAuth'
import type {
  DetectedTrack,
  ScanLimit,
  ScanProgress,
  SpotifyPlaylistSummary,
  SpotifyUser,
} from './types/spotify'

export function App() {
  const [initializing, setInitializing] = useState(true)
  const [clientId, setClientId] = useState(() => getSavedClientId())
  const [user, setUser] = useState<SpotifyUser | null>(null)
  const [authError, setAuthError] = useState<string | null>(null)

  const [source, setSource] = useState<ScanSource>('liked')
  const [scanLimit, setScanLimit] = useState<ScanLimit>(500)
  const [playlists, setPlaylists] = useState<SpotifyPlaylistSummary[]>([])
  const [playlistsLoading, setPlaylistsLoading] = useState(false)
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('')

  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState<string | null>(null)
  const [progress, setProgress] = useState<ScanProgress | null>(null)

  const [tracks, setTracks] = useState<DetectedTrack[]>([])
  const [cachedCount, setCachedCount] = useState(0)

  const [showSettings, setShowSettings] = useState(false)
  const [showExporter, setShowExporter] = useState(false)

  const loadPlaylists = useCallback(async () => {
    setPlaylistsLoading(true)
    try {
      const list = await fetchUserPlaylists()
      setPlaylists(list)
      if (list.length > 0) {
        setSelectedPlaylistId((prev) => prev || list[0].id)
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to load playlists.')
    } finally {
      setPlaylistsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    async function init() {
      try {
        const callback = await handleAuthCallback()
        if (callback.error && active) {
          setAuthError(callback.error)
        }

        const token = await getValidAccessToken()
        if (token && active) {
          const profile = await fetchCurrentUser()
          if (active) {
            setUser(profile)
            void loadPlaylists()
          }
        }

        const cached = await getAllCachedTracks()
        if (active) {
          setCachedCount(cached.size)
          if (cached.size > 0 && token) {
            const sorted = Array.from(cached.values()).sort(
              (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
            )
            setTracks(sorted)
          }
        }
      } catch (err) {
        if (active) {
          setAuthError(err instanceof Error ? err.message : 'Failed to restore session.')
        }
      } finally {
        if (active) setInitializing(false)
      }
    }

    init()
    return () => {
      active = false
    }
  }, [loadPlaylists])

  const handleConnect = async (id: string) => {
    setAuthError(null)
    setClientId(id)
    await startSpotifyAuth(id)
  }

  const handleLogout = () => {
    clearAuthTokens()
    setUser(null)
    setTracks([])
    setPlaylists([])
    setSelectedPlaylistId('')
    setScanError(null)
  }

  const handleClearCache = async () => {
    await clearCachedTracks()
    setCachedCount(0)
    setTracks([])
  }

  const handleStartScan = useCallback(async () => {
    setScanning(true)
    setScanError(null)

    try {
      const cachedMap = await getAllCachedTracks()
      let entries: FetchedTrackEntry[] = []

      if (source === 'liked') {
        setProgress({
          phase: 'fetching-tracks',
          loaded: 0,
          total: 0,
          message: 'Fetching your Liked Songs from Spotify...',
        })

        const res = await fetchLikedSongs(scanLimit, (loaded, total) => {
          setProgress({
            phase: 'fetching-tracks',
            loaded,
            total,
            message: 'Fetching your Liked Songs from Spotify...',
          })
        })
        entries = res.entries
      } else {
        const playlist = playlists.find((p) => p.id === selectedPlaylistId)
        const label = playlist ? `"${playlist.name}"` : 'selected playlist'

        setProgress({
          phase: 'fetching-tracks',
          loaded: 0,
          total: playlist?.tracks.total || 0,
          message: `Fetching tracks from ${label}...`,
        })

        entries = await fetchPlaylistTracks(selectedPlaylistId, (loaded, total) => {
          setProgress({
            phase: 'fetching-tracks',
            loaded,
            total,
            message: `Fetching tracks from ${label}...`,
          })
        })
      }

      const uncachedEntries = entries.filter((e) => !cachedMap.has(e.track.id))

      let artistsMap = new Map<string, { id: string; name: string; genres: string[] }>()
      if (uncachedEntries.length > 0) {
        const artistIds = uncachedEntries.flatMap((e) =>
          e.track.artists.map((a) => a.id).filter(Boolean),
        )
        const uniqueArtistCount = new Set(artistIds).size

        setProgress({
          phase: 'fetching-artists',
          loaded: 0,
          total: uniqueArtistCount,
          message: `Fetching genres for ${uniqueArtistCount} artists...`,
        })

        artistsMap = await fetchArtistsBatch(artistIds, (loaded, total) => {
          setProgress({
            phase: 'fetching-artists',
            loaded,
            total,
            message: `Fetching genres for ${total} artists...`,
          })
        })
      }

      setProgress({
        phase: 'detecting',
        loaded: 0,
        total: entries.length,
        message: 'Detecting track languages...',
      })

      const newlyDetected: DetectedTrack[] = []
      const finalTracks: DetectedTrack[] = []
      const seenTrackIds = new Set<string>()

      for (const entry of entries) {
        if (seenTrackIds.has(entry.track.id)) continue
        seenTrackIds.add(entry.track.id)

        const existing = cachedMap.get(entry.track.id)
        if (existing) {
          finalTracks.push(existing)
        } else {
          const detected = detectTrackLanguage(entry.track, entry.addedAt, artistsMap)
          newlyDetected.push(detected)
          finalTracks.push(detected)
        }
      }

      if (newlyDetected.length > 0) {
        await putCachedTracks(newlyDetected)
      }

      const updatedCache = await getAllCachedTracks()
      setCachedCount(updatedCache.size)
      setTracks(finalTracks)
      setProgress({
        phase: 'done',
        loaded: finalTracks.length,
        total: finalTracks.length,
        message: 'Scan complete',
      })
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Scan failed.')
    } finally {
      setScanning(false)
    }
  }, [source, scanLimit, playlists, selectedPlaylistId])

  const handleReassignTrack = useCallback(async (trackId: string, newLanguage: string) => {
    let updatedItem: DetectedTrack | null = null
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== trackId) return t
        updatedItem = {
          ...t,
          language: newLanguage,
          method: 'Manual',
          signal: 'User override',
        }
        return updatedItem
      }),
    )
    if (updatedItem) {
      await putCachedTracks([updatedItem])
    }
  }, [])

  const handleBulkReassign = useCallback(async (trackIds: string[], newLanguage: string) => {
    const idSet = new Set(trackIds)
    const updatedItems: DetectedTrack[] = []
    setTracks((prev) =>
      prev.map((t) => {
        if (!idSet.has(t.id)) return t
        const next: DetectedTrack = {
          ...t,
          language: newLanguage,
          method: 'Manual',
          signal: 'User override',
        }
        updatedItems.push(next)
        return next
      }),
    )
    if (updatedItems.length > 0) {
      await putCachedTracks(updatedItems)
    }
  }, [])

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0a0a0c]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20">
              <Languages className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">Langify</h1>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                  <Sparkles className="h-2.5 w-2.5" />
                  Client-Side
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Sort Spotify Liked Songs &amp; Playlists by language
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {user && (
              <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 py-1 pl-2.5 pr-1.5">
                {user.images?.[0]?.url && (
                  <img
                    src={user.images[0].url}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover"
                  />
                )}
                <span className="max-w-[120px] truncate text-xs font-medium text-zinc-200">
                  {user.display_name || user.id}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Disconnect Spotify"
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {initializing ? (
          <div className="flex flex-col items-center justify-center py-24 text-sm text-zinc-400">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-emerald-500" />
            <span className="mt-3">Checking Spotify session...</span>
          </div>
        ) : !user ? (
          <ConnectSetup
            initialClientId={clientId}
            authError={authError}
            onConnect={handleConnect}
          />
        ) : (
          <div className="space-y-6">
            <ScanControls
              source={source}
              onSourceChange={setSource}
              scanLimit={scanLimit}
              onScanLimitChange={setScanLimit}
              playlists={playlists}
              playlistsLoading={playlistsLoading}
              selectedPlaylistId={selectedPlaylistId}
              onSelectPlaylist={setSelectedPlaylistId}
              onRefreshPlaylists={loadPlaylists}
              onStartScan={handleStartScan}
              onClearCache={handleClearCache}
              scanning={scanning}
              progress={progress}
              cachedCount={cachedCount}
              trackCount={tracks.length}
            />

            {scanError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                {scanError}
              </div>
            )}

            {tracks.length > 0 ? (
              <LanguageDashboard
                tracks={tracks}
                onReassignTrack={handleReassignTrack}
                onBulkReassign={handleBulkReassign}
                onOpenExporter={() => setShowExporter(true)}
              />
            ) : (
              !scanning && (
                <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 px-6 py-16 text-center">
                  <p className="text-sm font-medium text-zinc-300">
                    Ready to Langify your music
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Select <strong className="text-zinc-300">Liked Songs</strong> or{' '}
                    <strong className="text-zinc-300">My Playlists</strong> above and click{' '}
                    <strong className="text-zinc-300">Start Langify</strong>.
                  </p>
                </div>
              )
            )}
          </div>
        )}
      </main>

      {showSettings && (
        <SettingsModal
          currentClientId={clientId}
          onSaveClientId={setClientId}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showExporter && (
        <PlaylistExporterModal tracks={tracks} onClose={() => setShowExporter(false)} />
      )}
    </div>
  )
}

export default App
