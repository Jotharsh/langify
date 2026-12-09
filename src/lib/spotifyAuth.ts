const CLIENT_ID_KEY = 'langify_client_id'
const TOKEN_DATA_KEY = 'langify_token_data'
const PKCE_VERIFIER_KEY = 'langify_pkce_verifier'
const PKCE_STATE_KEY = 'langify_pkce_state'

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize'
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token'

export const SPOTIFY_SCOPES = [
  'user-library-read',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-public',
  'playlist-modify-private',
].join(' ')

interface TokenData {
  accessToken: string
  refreshToken?: string
  expiresAt: number
}

/**
 * Dynamic redirect URI matching current origin + pathname so it works on both
 * localhost and GitHub Pages subpaths without hardcoded URLs.
 */
export function getRedirectUri(): string {
  return `${window.location.origin}${window.location.pathname}`
}

export function getSavedClientId(): string {
  const stored = localStorage.getItem(CLIENT_ID_KEY)?.trim()
  if (stored) return stored
  const envId = import.meta.env.VITE_SPOTIFY_CLIENT_ID
  return typeof envId === 'string' ? envId.trim() : ''
}

export function saveClientId(clientId: string): void {
  const trimmed = clientId.trim()
  if (trimmed) {
    localStorage.setItem(CLIENT_ID_KEY, trimmed)
  } else {
    localStorage.removeItem(CLIENT_ID_KEY)
  }
}

function generateRandomString(length: number): string {
  const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~'
  const randomValues = new Uint8Array(length)
  crypto.getRandomValues(randomValues)
  return Array.from(randomValues, (val) => charset[val % charset.length]).join('')
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return base64UrlEncode(digest)
}

function saveTokenData(data: TokenData): void {
  localStorage.setItem(TOKEN_DATA_KEY, JSON.stringify(data))
}

function loadTokenData(): TokenData | null {
  const raw = localStorage.getItem(TOKEN_DATA_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as TokenData
  } catch {
    return null
  }
}

export function clearAuthTokens(): void {
  localStorage.removeItem(TOKEN_DATA_KEY)
  sessionStorage.removeItem(PKCE_VERIFIER_KEY)
  sessionStorage.removeItem(PKCE_STATE_KEY)
}

export async function startSpotifyAuth(clientId: string): Promise<void> {
  const trimmedId = clientId.trim()
  if (!trimmedId) {
    throw new Error('Spotify Client ID is required.')
  }

  saveClientId(trimmedId)

  const verifier = generateRandomString(64)
  const state = generateRandomString(24)
  const challenge = await computeCodeChallenge(verifier)

  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier)
  sessionStorage.setItem(PKCE_STATE_KEY, state)

  const params = new URLSearchParams({
    client_id: trimmedId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    scope: SPOTIFY_SCOPES,
    state,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  })

  window.location.assign(`${SPOTIFY_AUTH_URL}?${params.toString()}`)
}

export async function handleAuthCallback(): Promise<{ handled: boolean; error?: string }> {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const state = params.get('state')
  const authError = params.get('error')

  if (!code && !authError) {
    return { handled: false }
  }

  // Clean query params immediately so reload doesn't re-trigger exchange
  window.history.replaceState({}, document.title, getRedirectUri())

  if (authError) {
    return { handled: true, error: `Spotify authorization denied: ${authError}` }
  }

  const expectedState = sessionStorage.getItem(PKCE_STATE_KEY)
  const verifier = sessionStorage.getItem(PKCE_VERIFIER_KEY)
  sessionStorage.removeItem(PKCE_STATE_KEY)
  sessionStorage.removeItem(PKCE_VERIFIER_KEY)

  if (!state || state !== expectedState) {
    return { handled: true, error: 'OAuth state mismatch. Please try connecting again.' }
  }

  if (!verifier) {
    return { handled: true, error: 'Missing PKCE verifier in session. Please try connecting again.' }
  }

  const clientId = getSavedClientId()
  if (!clientId) {
    return { handled: true, error: 'Missing Spotify Client ID.' }
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code: code!,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  })

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    const errText = await response.text()
    return { handled: true, error: `Token exchange failed (${response.status}): ${errText}` }
  }

  const json = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }

  saveTokenData({
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  })

  return { handled: true }
}

export async function refreshAccessToken(): Promise<string | null> {
  const tokenData = loadTokenData()
  const clientId = getSavedClientId()
  if (!tokenData?.refreshToken || !clientId) {
    clearAuthTokens()
    return null
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'refresh_token',
    refresh_token: tokenData.refreshToken,
  })

  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!response.ok) {
    clearAuthTokens()
    return null
  }

  const json = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
  }

  saveTokenData({
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? tokenData.refreshToken,
    expiresAt: Date.now() + json.expires_in * 1000,
  })

  return json.access_token
}

export async function getValidAccessToken(): Promise<string | null> {
  const tokenData = loadTokenData()
  if (!tokenData) return null

  // Refresh 60 seconds before expiry
  if (Date.now() < tokenData.expiresAt - 60_000) {
    return tokenData.accessToken
  }

  return refreshAccessToken()
}
