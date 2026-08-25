export interface BankImage {
  id: string
  thumb: string
  full: string
  title: string
  source: string
}

/** Catégories prêtes pour le ministère */
export const IMAGE_CATEGORIES: { key: string; label: string; query: string }[] = [
  { key: 'cross', label: 'Croix', query: 'christian cross' },
  { key: 'church', label: 'Église', query: 'church interior' },
  { key: 'bible', label: 'Bible', query: 'open bible' },
  { key: 'prayer', label: 'Prière', query: 'people praying hands' },
  { key: 'worship', label: 'Adoration', query: 'worship concert lights' },
  { key: 'sky', label: 'Ciel', query: 'sunrise sky clouds' },
  { key: 'nature', label: 'Nature', query: 'peaceful forest light' },
  { key: 'community', label: 'Communauté', query: 'community gathering people' },
  { key: 'celebration', label: 'Célébration', query: 'celebration confetti lights' },
  { key: 'dove', label: 'Colombe', query: 'white dove peace' },
]

const OPENVERSE = 'https://api.openverse.org/v1/images/'

/**
 * Recherche d'images libres (Openverse / Creative Commons).
 * Pas de clé API requise.
 */
export async function searchImageBank(query: string, pageSize = 18): Promise<BankImage[]> {
  const q = query.trim()
  if (!q) return []

  const url = new URL(OPENVERSE)
  url.searchParams.set('q', q)
  url.searchParams.set('page_size', String(pageSize))
  url.searchParams.set('mature', 'false')

  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  })

  if (!res.ok) {
    throw new Error(`Recherche images impossible (${res.status})`)
  }

  const json = (await res.json()) as {
    results?: Array<{
      id: string
      title?: string
      url?: string
      thumbnail?: string
      foreign_landing_url?: string
    }>
  }

  return (json.results || [])
    .filter((r) => r.url || r.thumbnail)
    .map((r) => ({
      id: r.id,
      title: r.title || q,
      thumb: r.thumbnail || r.url || '',
      full: r.url || r.thumbnail || '',
      source: r.foreign_landing_url || 'Openverse',
    }))
}

/** Fallback local si Openverse est indisponible */
export const CURATED_FALLBACK: Record<string, BankImage[]> = {
  croix: [
    {
      id: 'c1',
      title: 'Croix au soleil',
      thumb:
        'https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=400&q=60',
      full: 'https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=1400&q=80',
      source: 'Unsplash',
    },
    {
      id: 'c2',
      title: 'Croix en bois',
      thumb:
        'https://images.unsplash.com/photo-1519892300165-cb5542fb47e1?auto=format&fit=crop&w=400&q=60',
      full: 'https://images.unsplash.com/photo-1519892300165-cb5542fb47e1?auto=format&fit=crop&w=1400&q=80',
      source: 'Unsplash',
    },
  ],
  eglise: [
    {
      id: 'e1',
      title: 'Intérieur d\'église',
      thumb:
        'https://images.unsplash.com/photo-1438231916411-ffee272fff6b?auto=format&fit=crop&w=400&q=60',
      full: 'https://images.unsplash.com/photo-1438231916411-ffee272fff6b?auto=format&fit=crop&w=1400&q=80',
      source: 'Unsplash',
    },
  ],
}

export function localFallbackSearch(query: string): BankImage[] {
  const q = query.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  if (q.includes('croix') || q.includes('cross')) return CURATED_FALLBACK.croix
  if (q.includes('eglise') || q.includes('church')) return CURATED_FALLBACK.eglise
  return [...CURATED_FALLBACK.croix, ...CURATED_FALLBACK.eglise]
}

/** Proxy CORS pour pouvoir dessiner l'image sur le canvas et exporter en PNG */
export function corsSafeImageUrl(url: string, width = 1400) {
  if (!url || url.startsWith('data:')) return url
  const cleaned = url.replace(/^https?:\/\//, '')
  return `https://images.weserv.nl/?url=${encodeURIComponent(cleaned)}&w=${width}&output=jpg`
}
