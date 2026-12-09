import { useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { getRedirectUri, saveClientId } from '../lib/spotifyAuth'

interface SettingsModalProps {
  currentClientId: string
  onSaveClientId: (clientId: string) => void
  onClose: () => void
}

export function SettingsModal({ currentClientId, onSaveClientId, onClose }: SettingsModalProps) {
  const [clientId, setClientId] = useState(currentClientId)
  const [copied, setCopied] = useState(false)
  const redirectUri = getRedirectUri()

  const handleCopy = async () => {
    await navigator.clipboard.writeText(redirectUri)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    saveClientId(clientId)
    onSaveClientId(clientId.trim())
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h3 className="text-base font-semibold text-white">Spotify App Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Spotify Client ID
            </label>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="Spotify Client ID"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Redirect URI (for Spotify Dashboard)
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
              <span className="truncate">{redirectUri}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="ml-auto shrink-0 rounded bg-zinc-800 px-2 py-1 text-[11px] font-sans text-zinc-200 hover:bg-zinc-700"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
