import { useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  KeyRound,
  Music2,
  ShieldCheck,
} from 'lucide-react'
import { getRedirectUri } from '../lib/spotifyAuth'

interface ConnectSetupProps {
  initialClientId: string
  authError: string | null
  onConnect: (clientId: string) => Promise<void>
}

export function ConnectSetup({ initialClientId, authError, onConnect }: ConnectSetupProps) {
  const [clientId, setClientId] = useState(initialClientId)
  const [guideOpen, setGuideOpen] = useState(!initialClientId)
  const [copied, setCopied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const redirectUri = getRedirectUri()

  const handleCopy = async () => {
    await navigator.clipboard.writeText(redirectUri)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    if (!clientId.trim()) {
      setLocalError('Enter your Spotify Client ID to continue.')
      return
    }
    setSubmitting(true)
    try {
      await onConnect(clientId.trim())
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to start Spotify auth.')
      setSubmitting(false)
    }
  }

  const error = localError || authError

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/70 p-6 sm:p-8 shadow-2xl backdrop-blur">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Music2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-white">Connect Your Spotify Account</h2>
            <p className="mt-1 text-sm text-zinc-400">
              100% client-side PKCE auth. Your tokens and liked songs never leave your browser.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="spotify-client-id" className="block text-sm font-medium text-zinc-300">
              Spotify Client ID
            </label>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="spotify-client-id"
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="e.g. 9f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c"
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/80 py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
            <p className="mt-1.5 text-xs text-zinc-500">
              Saved locally in your browser&apos;s <code className="text-zinc-400">localStorage</code>.
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Redirecting to Spotify...' : 'Connect with Spotify'}
          </button>
        </form>

        <div className="mt-6 border-t border-zinc-800/80 pt-4">
          <button
            type="button"
            onClick={() => setGuideOpen((prev) => !prev)}
            className="flex w-full items-center justify-between text-left text-sm font-medium text-zinc-300 hover:text-white"
          >
            <span>Setup Guide: Create a free Spotify App (takes ~1 min)</span>
            {guideOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {guideOpen && (
            <div className="mt-4 space-y-3 text-sm text-zinc-400">
              <ol className="list-decimal space-y-2.5 pl-5">
                <li>
                  Open the{' '}
                  <a
                    href="https://developer.spotify.com/dashboard"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                  >
                    Spotify Developer Dashboard
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>{' '}
                  and click <strong className="text-zinc-200">Create app</strong>.
                </li>
                <li>
                  Under <strong className="text-zinc-200">Redirect URIs</strong>, paste this exact URL:
                  <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-xs text-emerald-300">
                    <span className="truncate">{redirectUri}</span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="ml-auto flex shrink-0 items-center gap-1 rounded-md bg-zinc-800 px-2 py-1 text-xs font-sans text-zinc-200 hover:bg-zinc-700"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </li>
                <li>
                  Select <strong className="text-zinc-200">Web API</strong> under APIs used, save the
                  app, then copy its <strong className="text-zinc-200">Client ID</strong> and paste it
                  above.
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
