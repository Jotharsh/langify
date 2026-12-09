import { useMemo, useState } from 'react'
import { CheckSquare, ExternalLink, ListPlus, Search, Square } from 'lucide-react'
import { SUPPORTED_LANGUAGES } from '../lib/languageDetector'
import type { DetectedTrack, DetectionMethod } from '../types/spotify'

interface LanguageDashboardProps {
  tracks: DetectedTrack[]
  onReassignTrack: (trackId: string, newLanguage: string) => void
  onBulkReassign: (trackIds: string[], newLanguage: string) => void
  onOpenExporter: () => void
}

const METHOD_BADGE_STYLES: Record<DetectionMethod, string> = {
  Script: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  'Artist Genre': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'Title Heuristic': 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  Manual: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Unresolved: 'bg-zinc-700/40 text-zinc-400 border-zinc-700',
}

const PAGE_SIZE = 100

export function LanguageDashboard({
  tracks,
  onReassignTrack,
  onBulkReassign,
  onOpenExporter,
}: LanguageDashboardProps) {
  const [selectedLang, setSelectedLang] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkLanguage, setBulkLanguage] = useState<string>('Tamil')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)

  const languageCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const t of tracks) {
      counts.set(t.language, (counts.get(t.language) || 0) + 1)
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [tracks])

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tracks.filter((t) => {
      if (selectedLang !== 'All' && t.language !== selectedLang) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.artists.some((a) => a.toLowerCase().includes(q)) ||
        t.albumName.toLowerCase().includes(q) ||
        t.signal.toLowerCase().includes(q)
      )
    })
  }, [tracks, selectedLang, searchQuery])

  const visibleTracks = filteredTracks.slice(0, visibleCount)

  const allVisibleSelected =
    visibleTracks.length > 0 && visibleTracks.every((t) => selectedIds.has(t.id))

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (allVisibleSelected) {
        for (const t of visibleTracks) next.delete(t.id)
      } else {
        for (const t of visibleTracks) next.add(t.id)
      }
      return next
    })
  }

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleBulkApply = () => {
    if (selectedIds.size === 0) return
    onBulkReassign(Array.from(selectedIds), bulkLanguage)
    setSelectedIds(new Set())
  }

  const languageOptions = useMemo(() => {
    const set = new Set<string>(SUPPORTED_LANGUAGES)
    for (const [lang] of languageCounts) set.add(lang)
    return Array.from(set)
  }, [languageCounts])

  return (
    <div className="space-y-4">
      {/* Header + Export CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedLang('All')
              setVisibleCount(PAGE_SIZE)
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              selectedLang === 'All'
                ? 'bg-emerald-500 text-zinc-950 font-semibold'
                : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
            }`}
          >
            All ({tracks.length})
          </button>

          {languageCounts.map(([lang, count]) => (
            <button
              key={lang}
              type="button"
              onClick={() => {
                setSelectedLang(lang)
                setVisibleCount(PAGE_SIZE)
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedLang === lang
                  ? 'bg-emerald-500 text-zinc-950 font-semibold'
                  : 'border border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              {lang} ({count})
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenExporter}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400"
        >
          <ListPlus className="h-4 w-4" />
          Export Playlists
        </button>
      </div>

      {/* Search & Bulk Action Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setVisibleCount(PAGE_SIZE)
            }}
            placeholder="Search track, artist, album, or signal..."
            className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-emerald-400">
              {selectedIds.size} selected
            </span>
            <select
              value={bulkLanguage}
              onChange={(e) => setBulkLanguage(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500 focus:outline-none"
            >
              {languageOptions.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleBulkApply}
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Assign Language
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Track Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/50">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800/80 bg-zinc-950/50 text-zinc-400">
                <th className="w-10 px-4 py-3">
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    className="flex items-center text-zinc-400 hover:text-white"
                    title="Select all visible"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </th>
                <th className="px-3 py-3 font-medium">Track</th>
                <th className="hidden md:table-cell px-3 py-3 font-medium">Album</th>
                <th className="px-3 py-3 font-medium">Method & Signal</th>
                <th className="px-4 py-3 font-medium text-right">Language</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {visibleTracks.map((track) => {
                const isSelected = selectedIds.has(track.id)
                return (
                  <tr
                    key={track.id}
                    className={`transition hover:bg-zinc-800/35 ${
                      isSelected ? 'bg-emerald-500/5' : ''
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleRow(track.id)}
                        className="flex items-center text-zinc-500 hover:text-zinc-200"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        {track.albumImage ? (
                          <img
                            src={track.albumImage}
                            alt=""
                            loading="lazy"
                            className="h-10 w-10 shrink-0 rounded-md object-cover bg-zinc-800"
                          />
                        ) : (
                          <div className="h-10 w-10 shrink-0 rounded-md bg-zinc-800" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate max-w-[220px] sm:max-w-[300px] font-medium text-zinc-100">
                              {track.name}
                            </span>
                            {track.externalUrl && (
                              <a
                                href={track.externalUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="shrink-0 text-zinc-500 hover:text-emerald-400"
                                title="Open track in Spotify"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <div className="truncate max-w-[240px] sm:max-w-[320px] text-zinc-400">
                            {track.artists.join(', ')}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="hidden md:table-cell px-3 py-2.5 text-zinc-400">
                      <span className="block truncate max-w-[180px]">{track.albumName}</span>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            METHOD_BADGE_STYLES[track.method]
                          }`}
                        >
                          {track.method}
                        </span>
                        <span className="truncate max-w-[180px] text-[11px] text-zinc-500" title={track.signal}>
                          {track.signal}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-2.5 text-right">
                      <select
                        value={track.language}
                        onChange={(e) => onReassignTrack(track.id, e.target.value)}
                        className="rounded-lg border border-zinc-700/80 bg-zinc-950 px-2.5 py-1.5 text-xs font-medium text-zinc-200 focus:border-emerald-500 focus:outline-none"
                      >
                        {languageOptions.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                )
              })}

              {visibleTracks.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-sm text-zinc-500">
                    No tracks match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {visibleCount < filteredTracks.length && (
          <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-950/40 px-4 py-3 text-xs text-zinc-400">
            <span>
              Showing {visibleTracks.length} of {filteredTracks.length} tracks
            </span>
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-200 hover:border-zinc-600 hover:text-white"
            >
              Load {Math.min(PAGE_SIZE, filteredTracks.length - visibleCount)} more
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
