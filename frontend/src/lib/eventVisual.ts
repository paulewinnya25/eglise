import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { Church, ChurchEvent, EventVisualData } from '@/types'

export type VisualTheme =
  | 'navy_gold'
  | 'forest'
  | 'dusk'
  | 'dawn'
  | 'worship'
  | 'celebration'

type ThemeConfig = {
  primary: string
  accent: string
  text: string
  label: string
  description: string
  image: string
  layout: NonNullable<EventVisualData['layout']>
  overlay: number
}

export const THEME_CONFIG: Record<VisualTheme, ThemeConfig> = {
  navy_gold: {
    label: 'Nuit & or',
    description: 'Église illuminée',
    primary: '#0c1a2a',
    accent: '#d4bc97',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1438231916411-ffee272fff6b?auto=format&fit=crop&w=1400&q=80',
    layout: 'classic',
    overlay: 0.62,
  },
  forest: {
    label: 'Forêt',
    description: 'Nature & lumière',
    primary: '#10261a',
    accent: '#c4d4a8',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=80',
    layout: 'photo_banner',
    overlay: 0.55,
  },
  dusk: {
    label: 'Crépuscule',
    description: 'Ciel du soir',
    primary: '#2a1538',
    accent: '#e8b4bc',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=1400&q=80',
    layout: 'centered',
    overlay: 0.5,
  },
  dawn: {
    label: 'Aube',
    description: 'Lever de soleil',
    primary: '#1a3350',
    accent: '#f0d9a8',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1400&q=80',
    layout: 'photo_banner',
    overlay: 0.48,
  },
  worship: {
    label: 'Adoration',
    description: 'Mains levées',
    primary: '#1a1028',
    accent: '#f5c16c',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1400&q=80',
    layout: 'classic',
    overlay: 0.58,
  },
  celebration: {
    label: 'Célébration',
    description: 'Communauté joyeuse',
    primary: '#3a1c14',
    accent: '#f2c14e',
    text: '#ffffff',
    image:
      'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1400&q=80',
    layout: 'centered',
    overlay: 0.52,
  },
}

export const VISUAL_THEME_OPTIONS = (Object.keys(THEME_CONFIG) as VisualTheme[]).map((value) => ({
  value,
  label: THEME_CONFIG[value].label,
  description: THEME_CONFIG[value].description,
  image: THEME_CONFIG[value].image,
}))

export function generateEventVisual(
  event: Pick<ChurchEvent, 'title' | 'description' | 'start_date' | 'location' | 'invitation_message'>,
  church: Pick<Church, 'name' | 'primary_color' | 'accent_color'>,
  theme: VisualTheme = 'navy_gold',
  previous?: EventVisualData | null
): EventVisualData {
  const cfg = THEME_CONFIG[theme] || THEME_CONFIG.navy_gold
  const dateLabel = format(parseISO(event.start_date), "EEEE d MMMM yyyy '·' HH:mm", {
    locale: fr,
  })

  return {
    theme,
    headline: previous?.headline || event.title,
    subtitle: previous?.subtitle || church.name,
    dateLabel: previous?.dateLabel || dateLabel,
    locationLabel: previous?.locationLabel || event.location || 'Lieu à confirmer',
    invitationText:
      previous?.invitationText ||
      event.invitation_message ||
      event.description ||
      `Vous êtes cordialement invité(e) à ${event.title}. Venez partager ce moment avec nous !`,
    primary: cfg.primary,
    accent: cfg.accent,
    backgroundImage: cfg.image,
    overlayOpacity: cfg.overlay,
    layout: cfg.layout,
    extraTexts: previous?.extraTexts || [],
    extraImages: previous?.extraImages || [],
    customBackground: previous?.customBackground || null,
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const scale = Math.max(dw / img.width, dh / img.height)
  const sw = dw / scale
  const sh = dh / scale
  const sx = (img.width - sw) / 2
  const sy = (img.height - sh) / 2
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}

export async function drawEventPoster(canvas: HTMLCanvasElement, visual: EventVisualData) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const w = canvas.width
  const h = canvas.height
  const layout = visual.layout || 'classic'
  const overlay = visual.overlayOpacity ?? 0.55
  const bgSrc = visual.customBackground || visual.backgroundImage

  ctx.clearRect(0, 0, w, h)

  // Background photo or fallback gradient
  if (bgSrc) {
    const img = await loadImage(bgSrc)
    if (img) {
      if (layout === 'photo_banner') {
        drawCover(ctx, img, 0, 0, w, h * 0.52)
        const grad = ctx.createLinearGradient(0, h * 0.4, 0, h * 0.55)
        grad.addColorStop(0, 'rgba(0,0,0,0)')
        grad.addColorStop(1, visual.primary)
        ctx.fillStyle = grad
        ctx.fillRect(0, h * 0.4, w, h * 0.16)
        ctx.fillStyle = visual.primary
        ctx.fillRect(0, h * 0.52, w, h * 0.48)
      } else {
        drawCover(ctx, img, 0, 0, w, h)
        ctx.fillStyle = hexAlpha(visual.primary, overlay)
        ctx.fillRect(0, 0, w, h)
      }
    } else {
      fillFallback(ctx, w, h, visual.primary)
    }
  } else {
    fillFallback(ctx, w, h, visual.primary)
  }

  // Soft vignette
  const vignette = ctx.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75)
  vignette.addColorStop(0, 'rgba(0,0,0,0)')
  vignette.addColorStop(1, 'rgba(0,0,0,0.35)')
  ctx.fillStyle = vignette
  ctx.fillRect(0, 0, w, h)

  // Extra user images (under text)
  for (const layer of visual.extraImages || []) {
    const img = await loadImage(layer.src)
    if (!img) continue
    ctx.save()
    ctx.globalAlpha = layer.opacity ?? 1
    ctx.drawImage(img, layer.x, layer.y, layer.width, layer.height)
    ctx.restore()
  }

  const contentTop = layout === 'photo_banner' ? h * 0.56 : layout === 'centered' ? h * 0.28 : 70
  const textColor = '#ffffff'
  const alignCenter = layout === 'centered'

  // Accent line
  ctx.fillStyle = visual.accent
  if (alignCenter) {
    ctx.fillRect(w / 2 - 40, contentTop, 80, 5)
  } else {
    ctx.fillRect(56, contentTop, 80, 5)
  }

  ctx.fillStyle = visual.accent
  ctx.font = '600 26px Georgia, serif'
  ctx.textAlign = alignCenter ? 'center' : 'left'
  const subX = alignCenter ? w / 2 : 56
  ctx.fillText((visual.subtitle || '').toUpperCase(), subX, contentTop + 48)

  ctx.fillStyle = textColor
  ctx.font = '700 64px Georgia, serif'
  const headlineY = contentTop + 120
  wrapText(ctx, visual.headline || '', subX, headlineY, w - 120, 70, alignCenter)

  // Info card
  const cardY = layout === 'photo_banner' ? h - 320 : h - 340
  ctx.fillStyle = 'rgba(0,0,0,0.35)'
  roundRect(ctx, 48, cardY, w - 96, 250, 24)
  ctx.fill()
  ctx.strokeStyle = hexAlpha(visual.accent, 0.45)
  ctx.lineWidth = 2
  roundRect(ctx, 48, cardY, w - 96, 250, 24)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = visual.accent
  ctx.font = '600 20px Outfit, sans-serif'
  ctx.fillText('DATE', 80, cardY + 48)
  ctx.fillStyle = textColor
  ctx.font = '500 28px Outfit, sans-serif'
  wrapText(ctx, visual.dateLabel || '', 80, cardY + 88, w - 180, 32, false)

  ctx.fillStyle = visual.accent
  ctx.font = '600 20px Outfit, sans-serif'
  ctx.fillText('LIEU', 80, cardY + 140)
  ctx.fillStyle = textColor
  ctx.font = '500 28px Outfit, sans-serif'
  wrapText(ctx, visual.locationLabel || '', 80, cardY + 180, w - 180, 32, false)

  ctx.fillStyle = hexAlpha('#ffffff', 0.9)
  ctx.font = '400 22px Outfit, sans-serif'
  wrapText(ctx, visual.invitationText || '', 80, cardY + 230, w - 180, 28, false)

  // Extra texts
  ctx.textAlign = 'left'
  for (const t of visual.extraTexts || []) {
    ctx.fillStyle = t.color || '#ffffff'
    ctx.font = `600 ${t.size || 28}px Georgia, serif`
    ctx.textAlign = t.align || 'left'
    ctx.fillText(t.text, t.x, t.y)
  }

  ctx.textAlign = 'left'
}

function fillFallback(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primary: string
) {
  const gradient = ctx.createLinearGradient(0, 0, w, h)
  gradient.addColorStop(0, primary)
  gradient.addColorStop(1, shade(primary, -25))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, w, h)
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  center: boolean
) {
  const words = text.split(/\s+/)
  let line = ''
  let yy = y
  const prev = ctx.textAlign
  if (center) ctx.textAlign = 'center'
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
  ctx.textAlign = prev
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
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

/** Compresse une image uploadée en JPEG dataURL pour le JSON */
export function fileToCompressedDataUrl(file: File, maxW = 1400, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Lecture impossible'))
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width)
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        const ctx = c.getContext('2d')
        if (!ctx) return reject(new Error('Canvas indisponible'))
        ctx.drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', quality))
      }
      img.onerror = () => reject(new Error('Image invalide'))
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
