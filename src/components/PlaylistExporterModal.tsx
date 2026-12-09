import { useMemo, useState } from 'react'
import { CheckCircle2, ExternalLink, Globe, Loader2, Lock, X } from 'lucide-react'
import { createPlaylistWithTracks } from '../lib/spotifyApi'
import type { CreatedPlaylist, DetectedTrack } from '../types/spotify'

interface PlaylistExporterModalProps {
  tracks: DetectedTrack[]
  onClose: () => void
}

export function PlaylistExporterModal({ tracks, onClose }: PlaylistExporterModalProps) {
  const languageGroups = useMemo(() => {
    const map = new Map<string, DetectedTrack[]>()
    for (const t of tracks) {
      const arr = map.get(t.language) || []
      arr.push(t)
      map.set(t.language, arr)
    }
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length)
  }, [tracks])

  const [selectedLangs, setSelectedLangs] = useState<Set<string>>(() => {
    const initial = new Set<string>()
    for (const [lang] of languageGroups) {
      if (lang !== 'Unknown / Instrumental') {
        initial.add(lang)
      }
    }
    return initial
  })

  const [mode, setMode] = useState<'individual' | 'combined'>('individual')
  const [nameInput, setNameInput] = useState('Liked — {language}')
  const [combinedName, setCombinedName] = useState('Langify Mix')
  const [description, setDescription] = useState('Created with Langify — sorted by language.')
  const [isPublic, setIsPublic] = useState(false)

  const [exporting, setExporting] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedPlaylist[]>([])

  const toggleLang = (lang: string) => {
    setSelectedLangs((prev) => {
      const next = new Set(prev)
      if (next.has(lang)) next.delete(lang)
      else next.add(lang)
      return next
    })
  }

  const selectedTrackTotal = useMemo(() => {
    return languageGroups
      .filter(([lang]) => selectedLangs.has(lang))
      .reduce((sum, [, list]) => sum + list.length, 0)
  }, [languageGroups, selectedLangs])

  const handleExport = async () => {
    if (selectedLangs.size === 0) return
    setExporting(true)
    setError(null)
    const results: CreatedPlaylist[] = []

    try {
      if (mode === 'individual') {
        const groups = languageGroups.filter(([lang]) => selectedLangs.has(lang))
        for (let i = 0; i < groups.length; i++) {
          const [lang, list] = groups[i]
          const playlistName = nameInput.includes('{language}')
            ? nameInput.replace(/\{language\}/g, lang)
            : `${nameInput.trim() || 'Liked'} — ${lang}`

          setStatusText(`Creating "${playlistName}" (${i + 1}/${groups.length})...`)
          const uris = list.map((t) => t.uri)
          const res = await createPlaylistWithTracks(
            playlistName,
            description,
            isPublic,
            uris,
            lang,
            (added, total) => {
              setStatusText(`Adding tracks to "${playlistName}": ${added}/${total}`)
            },
          )
          results.push(res)
        }
      } else {
        const uris = languageGroups
          .filter(([lang]) => selectedLangs.has(lang))
          .flatMap(([, list]) => list.map((t) => t.uri))

        const finalName = combinedName.trim() || 'Langify Mix'
        setStatusText(`Creating "${finalName}" (${uris.length} tracks)...`)
        const res = await createPlaylistWithTracks(
          finalName,
          description,
          isPublic,
          uris,
          Array.from(selectedLangs).join(', '),
          (added, total) => {
            setStatusText(`Adding tracks to "${finalName}": ${added}/${total}`)
          },
        )
        results.push(res)
      }

      setCreated(results)
      setStatusText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Playlist export failed.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Export to Spotify Playlists</h3>
            <p className="text-xs text-zinc-400">
              Creates playlists directly in your Spotify account in batches of 100 tracks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {created.length > 0 ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-semibold">
                Created {created.length} playlist{created.length > 1 ? 's' : ''}!
              </span>
            </div>

            <div className="space-y-2">
              {created.map((pl) => (
                <div
                  key={pl.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{pl.name}</div>
                    <div className="text-xs text-zinc-400">{pl.trackCount} tracks</div>
                  </div>
                  <a
                    href={pl.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                  >
                    Open in Spotify
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-sm font-medium text-white hover:bg-zinc-700"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            {/* Mode Toggle */}
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-2">Export Mode</label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
                <button
                  type="button"
                  onClick={() => setMode('individual')}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    mode === 'individual'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  One Playlist per Language
                </button>
                <button
                  type="button"
                  onClick={() => setMode('combined')}
                  className={`rounded-lg py-2 text-xs font-medium transition ${
                    mode === 'combined'
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Combine into One Playlist
                </button>
              </div>
            </div>

            {/* Language Checkboxes */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-400">
                  Languages ({selectedTrackTotal} tracks selected)
                </label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedLangs(new Set(languageGroups.map(([l]) => l)))}
                    className="text-emerald-400 hover:underline"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedLangs(new Set())}
                    className="text-zinc-400 hover:underline"
                  >
                    None
                  </button>
                </div>
              </div>
              <div className="grid max-h-44 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                {languageGroups.map(([lang, list]) => (
                  <label
                    key={lang}
                    className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/70 px-3 py-2 text-xs hover:border-zinc-700"
                  >
                    <span className="flex items-center gap-2 truncate text-zinc-200">
                      <input
                        type="checkbox"
                        checked={selectedLangs.has(lang)}
                        onChange={() => toggleLang(lang)}
                        className="accent-emerald-500"
                      />
                      <span className="truncate">{lang}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-zinc-500">{list.length}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Playlist Name & Description */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  {mode === 'individual'
                    ? 'Playlist Name Pattern (use {language})'
                    : 'Playlist Name'}
                </label>
                <input
                  type="text"
                  value={mode === 'individual' ? nameInput : combinedName}
                  onChange={(e) =>
                    mode === 'individual'
                      ? setNameInput(e.target.value)
                      : setCombinedName(e.target.value)
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  {isPublic ? (
                    <Globe className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Lock className="h-4 w-4 text-zinc-400" />
                  )}
                  <span>{isPublic ? 'Public playlist' : 'Private playlist'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPublic((p) => !p)}
                  className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
                >
                  Switch to {isPublic ? 'Private' : 'Public'}
                </button>
              </div>
            </div>

            {exporting && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                <span>{statusText}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={exporting}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting || selectedTrackTotal === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {exporting ? 'Creating...' : `Create Playlist${mode === 'individual' && selectedLangs.size > 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
