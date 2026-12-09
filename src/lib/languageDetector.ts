import { franc } from 'franc-min'
import type {
  DetectedTrack,
  DetectionMethod,
  SpotifyArtistFull,
  SpotifyTrackRaw,
} from '../types/spotify'

export const SUPPORTED_LANGUAGES = [
  'English / Other',
  'English',
  'Tamil',
  'Hindi',
  'Punjabi',
  'Telugu',
  'Malayalam',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Korean',
  'Japanese',
  'Chinese',
  'Spanish',
  'Portuguese',
  'French',
  'German',
  'Italian',
  'Arabic',
  'Turkish',
  'Russian',
  'Thai',
  'Indonesian',
  'Tagalog',
  'Vietnamese',
  'Dutch',
  'Swedish',
  'Unknown / Instrumental',
] as const

interface ScriptRule {
  language: string
  regex: RegExp
  label: string
}

const SCRIPT_RULES: ScriptRule[] = [
  { language: 'Tamil', regex: /[\u0B80-\u0BFF]/, label: 'Tamil script' },
  { language: 'Hindi', regex: /[\u0900-\u097F]/, label: 'Devanagari script' },
  { language: 'Telugu', regex: /[\u0C00-\u0C7F]/, label: 'Telugu script' },
  { language: 'Kannada', regex: /[\u0C80-\u0CFF]/, label: 'Kannada script' },
  { language: 'Malayalam', regex: /[\u0D00-\u0D7F]/, label: 'Malayalam script' },
  { language: 'Bengali', regex: /[\u0980-\u09FF]/, label: 'Bengali script' },
  { language: 'Punjabi', regex: /[\u0A00-\u0A7F]/, label: 'Gurmukhi script' },
  { language: 'Gujarati', regex: /[\u0A80-\u0AFF]/, label: 'Gujarati script' },
  {
    language: 'Korean',
    regex: /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/,
    label: 'Hangul script',
  },
  {
    language: 'Japanese',
    regex: /[\u3040-\u309F\u30A0-\u30FF]/,
    label: 'Hiragana/Katakana script',
  },
  { language: 'Arabic', regex: /[\u0600-\u06FF]/, label: 'Arabic script' },
  { language: 'Russian', regex: /[\u0400-\u04FF]/, label: 'Cyrillic script' },
  { language: 'Thai', regex: /[\u0E00-\u0E7F]/, label: 'Thai script' },
  { language: 'Greek', regex: /[\u0370-\u03FF]/, label: 'Greek script' },
  { language: 'Hebrew', regex: /[\u0590-\u05FF]/, label: 'Hebrew script' },
]

const CJK_REGEX = /[\u4E00-\u9FFF]/

interface GenreRule {
  language: string
  keywords: string[]
}

const GENRE_RULES: GenreRule[] = [
  {
    language: 'Tamil',
    keywords: ['tamil', 'kollywood', 'chennai', 'carnatic'],
  },
  {
    language: 'Malayalam',
    keywords: ['malayalam', 'mollywood'],
  },
  {
    language: 'Telugu',
    keywords: ['telugu', 'tollywood'],
  },
  {
    language: 'Kannada',
    keywords: ['kannada', 'sandalwood'],
  },
  {
    language: 'Punjabi',
    keywords: ['punjabi', 'bhangra'],
  },
  {
    language: 'Hindi',
    keywords: [
      'hindi',
      'bollywood',
      'desi',
      'indian indie',
      'filmi',
      'hindustani',
      'ghazal',
      'qawwali',
      'sufi',
      'indipop',
    ],
  },
  {
    language: 'Bengali',
    keywords: ['bengali', 'bangla', 'rabindra'],
  },
  {
    language: 'Marathi',
    keywords: ['marathi'],
  },
  {
    language: 'Gujarati',
    keywords: ['gujarati'],
  },
  {
    language: 'Korean',
    keywords: ['k-pop', 'korean', 'k-rap', 'k-indie', 'k-r&b', 'trot'],
  },
  {
    language: 'Japanese',
    keywords: ['j-pop', 'japanese', 'anime', 'j-rock', 'j-rap', 'city pop', 'vocaloid', 'shibuya-kei'],
  },
  {
    language: 'Chinese',
    keywords: ['c-pop', 'mandopop', 'cantopop', 'chinese', 'taiwanese'],
  },
  {
    language: 'Spanish',
    keywords: [
      'reggaeton',
      'latin',
      'spanish',
      'urbano latino',
      'trap latino',
      'bachata',
      'salsa',
      'cumbia',
      'mariachi',
      'corrido',
      'flamenco',
      'espanol',
      'ranchera',
      'norteno',
      'banda',
    ],
  },
  {
    language: 'Portuguese',
    keywords: [
      'brazilian',
      'bossa nova',
      'mpb',
      'sertanejo',
      'funk carioca',
      'portuguese',
      'pagode',
      'samba',
      'forro',
      'baile funk',
    ],
  },
  {
    language: 'French',
    keywords: ['french', 'chanson', 'variete francaise'],
  },
  {
    language: 'German',
    keywords: ['german', 'deutsch', 'schlager', 'neue deutsche'],
  },
  {
    language: 'Italian',
    keywords: ['italian', 'italo', 'musica italiana'],
  },
  {
    language: 'Arabic',
    keywords: ['arabic', 'arab', 'khaleeji', 'egyptian', 'levantine', 'rai'],
  },
  {
    language: 'Turkish',
    keywords: ['turkish', 'anadolu'],
  },
  {
    language: 'Russian',
    keywords: ['russian'],
  },
  {
    language: 'Thai',
    keywords: ['thai', 't-pop', 'luk thung'],
  },
  {
    language: 'Indonesian',
    keywords: ['indonesian', 'dangdut', 'indo pop'],
  },
  {
    language: 'Tagalog',
    keywords: ['opm', 'pinoy', 'tagalog', 'filipino'],
  },
  {
    language: 'Vietnamese',
    keywords: ['v-pop', 'vietnamese'],
  },
  {
    language: 'Dutch',
    keywords: ['dutch', 'nederpop'],
  },
  {
    language: 'Swedish',
    keywords: ['swedish', 'svensk'],
  },
]

const FRANC_ISO_MAP: Record<string, string> = {
  eng: 'English',
  spa: 'Spanish',
  fra: 'French',
  deu: 'German',
  por: 'Portuguese',
  ita: 'Italian',
  nld: 'Dutch',
  swe: 'Swedish',
  tur: 'Turkish',
  ind: 'Indonesian',
  tgl: 'Tagalog',
  vie: 'Vietnamese',
  rus: 'Russian',
  arb: 'Arabic',
  hin: 'Hindi',
  tam: 'Tamil',
  tel: 'Telugu',
  mal: 'Malayalam',
  kan: 'Kannada',
  ben: 'Bengali',
  pan: 'Punjabi',
  kor: 'Korean',
  jpn: 'Japanese',
  cmn: 'Chinese',
}

const TITLE_LANGUAGE_MARKERS: { regex: RegExp; language: string; signal: string }[] = [
  { regex: /\b(tamil|kollywood)\b/i, language: 'Tamil', signal: 'Title/album keyword' },
  { regex: /\b(hindi|bollywood)\b/i, language: 'Hindi', signal: 'Title/album keyword' },
  { regex: /\b(telugu|tollywood)\b/i, language: 'Telugu', signal: 'Title/album keyword' },
  { regex: /\b(malayalam|mollywood)\b/i, language: 'Malayalam', signal: 'Title/album keyword' },
  { regex: /\b(kannada|sandalwood)\b/i, language: 'Kannada', signal: 'Title/album keyword' },
  { regex: /\b(punjabi|bhangra)\b/i, language: 'Punjabi', signal: 'Title/album keyword' },
  { regex: /\b(en español|versión acústica)\b/i, language: 'Spanish', signal: 'Title keyword' },
  { regex: /\b(ao vivo|acústico)\b/i, language: 'Portuguese', signal: 'Title keyword' },
  { regex: /\b(version française)\b/i, language: 'French', signal: 'Title keyword' },
]

const INSTRUMENTAL_REGEX =
  /\b(instrumental|lo-?fi|interlude|ost|soundtrack|symphony|concerto|sonata|prelude|nocturne|overture|karaoke)\b/i

function cleanTrackTitle(title: string): string {
  return title
    .replace(/\(feat\.[^)]+\)/gi, '')
    .replace(/\(ft\.[^)]+\)/gi, '')
    .replace(/\(with [^)]+\)/gi, '')
    .replace(/\(from [^)]+\)/gi, '')
    .replace(/\[[^\]]+\]/g, '')
    .replace(/\s*-\s*(remaster(ed)?|live|acoustic|radio edit|single version|deluxe).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function detectTier1Script(
  trackName: string,
  artistNames: string[],
): { language: string; method: DetectionMethod; signal: string } | null {
  const combined = `${trackName} ${artistNames.join(' ')}`
  for (const rule of SCRIPT_RULES) {
    if (rule.regex.test(combined)) {
      return {
        language: rule.language,
        method: 'Script',
        signal: rule.label,
      }
    }
  }
  return null
}

function detectTier2Genre(
  track: SpotifyTrackRaw,
  artistsMap: Map<string, SpotifyArtistFull>,
): { language: string; method: DetectionMethod; signal: string } | null {
  for (const brief of track.artists) {
    const full = artistsMap.get(brief.id)
    if (!full || full.genres.length === 0) continue

    for (const genre of full.genres) {
      const lower = genre.toLowerCase()
      for (const rule of GENRE_RULES) {
        if (rule.keywords.some((kw) => lower.includes(kw))) {
          return {
            language: rule.language,
            method: 'Artist Genre',
            signal: `${full.name}: "${genre}"`,
          }
        }
      }
    }
  }
  return null
}

function detectTier2TitleAndFranc(
  trackName: string,
  albumName: string,
): { language: string; method: DetectionMethod; signal: string } | null {
  const combined = `${trackName} ${albumName}`

  for (const marker of TITLE_LANGUAGE_MARKERS) {
    if (marker.regex.test(combined)) {
      return {
        language: marker.language,
        method: 'Title Heuristic',
        signal: marker.signal,
      }
    }
  }

  // Fallback CJK check if no Kana was found in Tier 1 and no Japanese genre matched in Tier 2
  if (CJK_REGEX.test(trackName)) {
    return {
      language: 'Chinese',
      method: 'Script',
      signal: 'CJK script',
    }
  }

  const cleaned = cleanTrackTitle(trackName)
  if (cleaned.length >= 12) {
    const iso = franc(cleaned, { minLength: 10 })
    const mapped = FRANC_ISO_MAP[iso]
    if (mapped) {
      return {
        language: mapped,
        method: 'Title Heuristic',
        signal: `N-gram (${iso})`,
      }
    }
  }

  return null
}

export function detectTrackLanguage(
  track: SpotifyTrackRaw,
  addedAt: string,
  artistsMap: Map<string, SpotifyArtistFull>,
): DetectedTrack {
  const artistNames = track.artists.map((a) => a.name)
  const artistIds = track.artists.map((a) => a.id).filter(Boolean)
  const primaryArtistId = artistIds[0] || ''
  const albumImage =
    track.album.images[2]?.url ||
    track.album.images[1]?.url ||
    track.album.images[0]?.url ||
    ''

  // Tier 1: Unicode Script Detection
  const tier1 = detectTier1Script(track.name, artistNames)
  if (tier1) {
    return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, tier1)
  }

  // Tier 2a: Spotify Artist Genre Matching
  const tier2Genre = detectTier2Genre(track, artistsMap)
  if (tier2Genre) {
    return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, tier2Genre)
  }

  // Tier 2b: Title/Album Markers
  for (const marker of TITLE_LANGUAGE_MARKERS) {
    if (marker.regex.test(`${track.name} ${track.album.name}`)) {
      return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, {
        language: marker.language,
        method: 'Title Heuristic',
        signal: marker.signal,
      })
    }
  }

  // Instrumental check before n-gram so "Midnight Lo-Fi Beats (Instrumental)" lands in Unknown / Instrumental
  if (INSTRUMENTAL_REGEX.test(`${track.name} ${track.album.name}`)) {
    return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, {
      language: 'Unknown / Instrumental',
      method: 'Unresolved',
      signal: 'Instrumental/OST marker',
    })
  }

  // Tier 2c: CJK fallback & franc-min n-gram
  const tier2Title = detectTier2TitleAndFranc(track.name, track.album.name)
  if (tier2Title) {
    return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, tier2Title)
  }

  // Tier 3: Unresolved Latin fallback
  return buildDetectedTrack(track, addedAt, artistNames, primaryArtistId, artistIds, albumImage, {
    language: 'English / Other',
    method: 'Unresolved',
    signal: 'Latin script fallback',
  })
}

function buildDetectedTrack(
  track: SpotifyTrackRaw,
  addedAt: string,
  artists: string[],
  primaryArtistId: string,
  artistIds: string[],
  albumImage: string,
  detection: { language: string; method: DetectionMethod; signal: string },
): DetectedTrack {
  return {
    id: track.id,
    uri: track.uri,
    name: track.name,
    artists,
    primaryArtistId,
    artistIds,
    albumName: track.album.name,
    albumImage,
    addedAt,
    durationMs: track.duration_ms,
    externalUrl: track.external_urls?.spotify || '',
    language: detection.language,
    method: detection.method,
    signal: detection.signal,
  }
}
