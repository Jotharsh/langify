import { Database, Heart, ListMusic, Loader2, Play, RefreshCw, Trash2 } from 'lucide-react'
import type { ScanLimit, ScanProgress, SpotifyPlaylistSummary } from '../types/spotify'

export type ScanSource = 'liked' | 'playlist'

interface ScanControlsProps {
  source: ScanSource
  onSourceChange: (source: ScanSource) => void
  scanLimit: ScanLimit
  onScanLimitChange: (limit: ScanLimit) => void
  playlists: SpotifyPlaylistSummary[]
  playlistsLoading: boolean
  selectedPlaylistId: string
  onSelectPlaylist: (id: string) => void
  onRefreshPlaylists: () => void
  onStartScan: () => void
  onClearCache: () => void
  scanning: boolean
  progress: ScanProgress | null
  cachedCount: number
  trackCount: number
}

const LIMIT_OPTIONS: { value: ScanLimit; label: string }[] = [
  { value: 200, label: 'Latest 200' },
  { value: 500, label: 'Latest 500' },
  { value: 1000, label: 'Latest 1,000' },
  { value: 'all', label: 'All Liked Songs' },
]

export function ScanControls({
  source,
  onSourceChange,
  scanLimit,
  onScanLimitChange,
  playlists,
  playlistsLoading,
  selectedPlaylistId,
  onSelectPlaylist,
  onRefreshPlaylists,
  onStartScan,
  onClearCache,
  scanning,
  progress,
  cachedCount,
  trackCount,
}: ScanControlsProps) {
  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : 0

  const canStart =
    !scanning && (source === 'liked' || (source === 'playlist' && Boolean(selectedPlaylistId)))

  return (
    <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-5 shadow-lg space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">Choose Tracks to Langify</h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Scan your Liked Songs or pick any of your Spotify playlists, then filter and create new
            language playlists.
          </p>
        </div>

        {/* Source Switcher */}
        <div className="flex rounded-xl border border-zinc-800 bg-zinc-950 p-1 self-start">
          <button
            type="button"
            disabled={scanning}
            onClick={() => onSourceChange('liked')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              source === 'liked'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            } disabled:opacity-50`}
          >
            <Heart className="h-3.5 w-3.5" />
            Liked Songs
          </button>
          <button
            type="button"
            disabled={scanning}
            onClick={() => onSourceChange('playlist')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              source === 'playlist'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:text-zinc-200'
            } disabled:opacity-50`}
          >
            <ListMusic className="h-3.5 w-3.5" />
            My Playlists ({playlists.length})
          </button>
        </div>
      </div>

      {/* Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
        {source === 'liked' ? (
          <div className="flex flex-wrap rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {LIMIT_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                disabled={scanning}
                onClick={() => onScanLimitChange(opt.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  scanLimit === opt.value
                    ? 'bg-zinc-800 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                } disabled:opacity-50`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 min-w-[240px] max-w-xl items-center gap-2">
            <select
              value={selectedPlaylistId}
              disabled={scanning || playlistsLoading}
              onChange={(e) => onSelectPlaylist(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none disabled:opacity-50"
            >
              {playlistsLoading ? (
                <option value="">Loading your playlists...</option>
              ) : playlists.length === 0 ? (
                <option value="">No playlists found</option>
              ) : (
                playlists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name} ({pl.tracks.total} tracks)
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              disabled={scanning || playlistsLoading}
              onClick={onRefreshPlaylists}
              title="Refresh playlists"
              className="rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 hover:border-zinc-700 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${playlistsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!canStart}
            onClick={onStartScan}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {scanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                {trackCount > 0 ? 'Langify / Rescan' : 'Start Langify'}
              </>
            )}
          </button>

          {cachedCount > 0 && !scanning && (
            <button
              type="button"
              onClick={onClearCache}
              title="Clear IndexedDB cache"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
            >
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              <span>{cachedCount} cached</span>
              <Trash2 className="ml-0.5 h-3.5 w-3.5 text-zinc-500 hover:text-rose-400" />
            </button>
          )}
        </div>
      </div>

      {scanning && progress && (
        <div className="space-y-2 border-t border-zinc-800/80 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-300">{progress.message}</span>
            <span className="font-mono text-zinc-400">
              {progress.total > 0 ? `${progress.loaded} / ${progress.total} (${pct}%)` : '...'}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${progress.total > 0 ? pct : 15}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
