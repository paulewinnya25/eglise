import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { Church, ChurchEvent, EventVisualData } from '@/types'

const THEMES = {
  navy_gold: { primary: '#0c1a2a', accent: '#d4bc97', text: '#ffffff' },
  forest: { primary: '#1a3a2a', accent: '#c4d4a8', text: '#ffffff' },
  dusk: { primary: '#2a1a3a', accent: '#e8b4bc', text: '#ffffff' },
  dawn: { primary: '#1f3a5f', accent: '#f0d9a8', text: '#ffffff' },
} as const

export type VisualTheme = keyof typeof THEMES

export function generateEventVisual(
  event: Pick<ChurchEvent, 'title' | 'description' | 'start_date' | 'location' | 'invitation_message'>,
  church: Pick<Church, 'name' | 'primary_color' | 'accent_color'>,
  theme: VisualTheme = 'navy_gold'
): EventVisualData {
  const colors = THEMES[theme]
  const dateLabel = format(parseISO(event.start_date), "EEEE d MMMM yyyy '·' HH:mm", {
    locale: fr,
  })

  return {
    theme,
    headline: event.title,
    subtitle: church.name,
    dateLabel,
    locationLabel: event.location || 'Lieu à confirmer',
    invitationText:
      event.invitation_message ||
      event.description ||
      `Vous êtes cordialement invité(e) à ${event.title}. Venez partager ce moment avec nous !`,
    primary: church.primary_color || colors.primary,
    accent: church.accent_color || colors.accent,
  }
}

export function drawEventPoster(
  canvas: HTMLCanvasElement,
  visual: EventVisualData
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height

  const gradient = ctx.createLinearGradient(0, 0, w, h)
  gradient.addColorStop(0, visual.primary)
  gradient.addColorStop(1, shade(visual.primary, -20))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, w, h)

  // Decorative arcs
  ctx.strokeStyle = hexAlpha(visual.accent, 0.35)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(w * 0.85, h * 0.15, 120, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(w * 0.1, h * 0.9, 160, 0, Math.PI * 2)
  ctx.stroke()

  // Accent bar
  ctx.fillStyle = visual.accent
  ctx.fillRect(48, 56, 72, 6)

  ctx.fillStyle = visual.accent
  ctx.font = '500 22px Georgia, serif'
  ctx.fillText(visual.subtitle.toUpperCase(), 48, 110)

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 52px Georgia, serif'
  wrapText(ctx, visual.headline, 48, 180, w - 96, 58)

  ctx.fillStyle = hexAlpha('#ffffff', 0.85)
  ctx.font = '400 22px Outfit, sans-serif'
  ctx.fillText(visual.dateLabel, 48, h - 180)
  ctx.fillText(visual.locationLabel, 48, h - 145)

  ctx.fillStyle = hexAlpha('#ffffff', 0.75)
  ctx.font = '400 18px Outfit, sans-serif'
  wrapText(ctx, visual.invitationText, 48, h - 100, w - 96, 26)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(/\s+/)
  let line = ''
  let yy = y
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy)
      line = word
      yy += lineHeight
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, yy)
}

function hexAlpha(hex: string, alpha: number) {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function shade(hex: string, percent: number) {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  const r = Math.min(255, Math.max(0, (num >> 16) + Math.round(2.55 * percent)))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(2.55 * percent)))
  const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(2.55 * percent)))
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

export const VISUAL_THEME_OPTIONS: { value: VisualTheme; label: string }[] = [
  { value: 'navy_gold', label: 'Nuit & or' },
  { value: 'forest', label: 'Forêt' },
  { value: 'dusk', label: 'Crépuscule' },
  { value: 'dawn', label: 'Aube' },
]
