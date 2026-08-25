import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Download, ImagePlus, Plus, Save, Search, Trash2, Type } from 'lucide-react'
import {
  drawEventPoster,
  fileToCompressedDataUrl,
  generateEventVisual,
  THEME_CONFIG,
  VISUAL_THEME_OPTIONS,
  type VisualTheme,
} from '@/lib/eventVisual'
import {
  corsSafeImageUrl,
  IMAGE_CATEGORIES,
  localFallbackSearch,
  searchImageBank,
  type BankImage,
} from '@/lib/imageBank'
import type { Church, ChurchEvent, EventVisualData, VisualImageLayer, VisualTextLayer } from '@/types'
import { supabase } from '@/lib/supabase'

export function VisualEditor({
  event,
  church,
  canEdit,
  onClose,
  onSaved,
}: {
  event: ChurchEvent
  church: Church
  canEdit: boolean
  onClose: () => void
  onSaved: (updated: ChurchEvent) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visual, setVisual] = useState<EventVisualData>(() =>
    event.visual_data?.backgroundImage
      ? event.visual_data
      : generateEventVisual(event, church, (event.visual_theme as VisualTheme) || 'navy_gold', event.visual_data)
  )
  const [rendering, setRendering] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newText, setNewText] = useState('')
  const [bankQuery, setBankQuery] = useState('')
  const [bankResults, setBankResults] = useState<BankImage[]>([])
  const [bankLoading, setBankLoading] = useState(false)
  const [bankMode, setBankMode] = useState<'background' | 'overlay'>('background')

  useEffect(() => {
    let cancelled = false
    async function paint() {
      if (!canvasRef.current) return
      setRendering(true)
      const canvas = canvasRef.current
      canvas.width = 1080
      canvas.height = 1350
      await drawEventPoster(canvas, visual)
      if (!cancelled) setRendering(false)
    }
    paint()
    return () => {
      cancelled = true
    }
  }, [visual])

  async function runBankSearch(query: string) {
    const q = query.trim()
    if (!q) return
    setBankQuery(q)
    setBankLoading(true)
    try {
      const results = await searchImageBank(q)
      setBankResults(results.length ? results : localFallbackSearch(q))
      if (!results.length) toast('Peu de résultats — suggestions locales affichées')
    } catch {
      setBankResults(localFallbackSearch(q))
      toast.error('Recherche en ligne indisponible — suggestions locales')
    } finally {
      setBankLoading(false)
    }
  }

  function applyBankImage(img: BankImage) {
    const src = corsSafeImageUrl(img.full || img.thumb)
    if (bankMode === 'background') {
      setVisual((v) => ({ ...v, customBackground: src, backgroundImage: src }))
      toast.success('Fond mis à jour depuis la banque')
    } else {
      const layer: VisualImageLayer = {
        id: crypto.randomUUID(),
        src,
        x: 80,
        y: 200,
        width: 400,
        height: 400,
        opacity: 1,
      }
      setVisual((v) => ({ ...v, extraImages: [...(v.extraImages || []), layer] }))
      toast.success('Image ajoutée sur le visuel')
    }
  }

  function applyTheme(theme: VisualTheme) {
    const next = generateEventVisual(event, church, theme, {
      ...visual,
      customBackground: null,
      extraTexts: visual.extraTexts,
      extraImages: visual.extraImages,
    })
    setVisual(next)
  }

  async function onBackgroundUpload(file: File | null) {
    if (!file) return
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 1600, 0.75)
      setVisual((v) => ({ ...v, customBackground: dataUrl }))
      toast.success('Image de fond ajoutée')
    } catch {
      toast.error('Impossible de charger l\'image')
    }
  }

  async function onOverlayUpload(file: File | null) {
    if (!file) return
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 900, 0.7)
      const layer: VisualImageLayer = {
        id: crypto.randomUUID(),
        src: dataUrl,
        x: 80,
        y: 180,
        width: 360,
        height: 360,
        opacity: 1,
      }
      setVisual((v) => ({ ...v, extraImages: [...(v.extraImages || []), layer] }))
      toast.success('Image ajoutée sur le visuel')
    } catch {
      toast.error('Impossible d\'ajouter l\'image')
    }
  }

  function addTextLayer() {
    if (!newText.trim()) return
    const layer: VisualTextLayer = {
      id: crypto.randomUUID(),
      text: newText.trim(),
      x: 80,
      y: 420 + (visual.extraTexts?.length || 0) * 48,
      size: 36,
      color: '#ffffff',
      align: 'left',
    }
    setVisual((v) => ({ ...v, extraTexts: [...(v.extraTexts || []), layer] }))
    setNewText('')
  }

  async function save() {
    setSaving(true)
    const { error } = await supabase
      .from('events')
      .update({
        visual_data: visual,
        visual_theme: visual.theme,
        invitation_message: visual.invitationText,
      })
      .eq('id', event.id)
    setSaving(false)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Visuel enregistré')
    onSaved({ ...event, visual_data: visual, visual_theme: visual.theme, invitation_message: visual.invitationText })
  }

  function download() {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `invitation-${(visual.headline || 'event').replace(/\s+/g, '-').toLowerCase()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/50 p-2 sm:p-4">
      <div className="relative flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl lg:flex-row">
        <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3 lg:hidden">
          <h2 className="font-display text-xl font-semibold">Éditeur de visuel</h2>
          <button className="btn-secondary py-1.5 text-xs" onClick={onClose}>
            Fermer
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[var(--sand)] p-3 sm:p-5">
          <div className="mx-auto max-w-md">
            <canvas
              ref={canvasRef}
              className="w-full rounded-xl border border-[var(--line)] bg-black shadow-lg"
            />
            {rendering && (
              <p className="mt-2 text-center text-xs text-[var(--sea)]">Rendu du visuel…</p>
            )}
          </div>
        </div>

        <aside className="flex w-full flex-col border-t border-[var(--line)] lg:w-[380px] lg:border-l lg:border-t-0">
          <div className="hidden items-center justify-between border-b border-[var(--line)] px-4 py-3 lg:flex">
            <h2 className="font-display text-2xl font-semibold">Éditeur de visuel</h2>
            <button className="btn-secondary py-1.5 text-xs" onClick={onClose}>
              Fermer
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <section>
              <p className="label">Thèmes avec images</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {VISUAL_THEME_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => canEdit && applyTheme(t.value)}
                    className={`overflow-hidden rounded-xl border text-left transition ${
                      visual.theme === t.value
                        ? 'border-[var(--navy)] ring-2 ring-[var(--navy)]/30'
                        : 'border-[var(--line)]'
                    }`}
                  >
                    <img src={t.image} alt={t.label} className="h-16 w-full object-cover" />
                    <div className="px-2 py-1.5">
                      <p className="text-xs font-medium">{t.label}</p>
                      <p className="text-[10px] text-[var(--sea)]">{t.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <p className="label">Textes principaux</p>
              <input
                className="input"
                disabled={!canEdit}
                value={visual.subtitle}
                onChange={(e) => setVisual({ ...visual, subtitle: e.target.value })}
                placeholder="Nom de l'église"
              />
              <input
                className="input"
                disabled={!canEdit}
                value={visual.headline}
                onChange={(e) => setVisual({ ...visual, headline: e.target.value })}
                placeholder="Titre"
              />
              <input
                className="input"
                disabled={!canEdit}
                value={visual.dateLabel}
                onChange={(e) => setVisual({ ...visual, dateLabel: e.target.value })}
                placeholder="Date"
              />
              <input
                className="input"
                disabled={!canEdit}
                value={visual.locationLabel}
                onChange={(e) => setVisual({ ...visual, locationLabel: e.target.value })}
                placeholder="Lieu"
              />
              <textarea
                className="input min-h-[70px]"
                disabled={!canEdit}
                value={visual.invitationText}
                onChange={(e) => setVisual({ ...visual, invitationText: e.target.value })}
                placeholder="Message d'invitation"
              />
              <div>
                <label className="label">Intensité du voile ({Math.round((visual.overlayOpacity ?? 0.55) * 100)}%)</label>
                <input
                  type="range"
                  min={0.2}
                  max={0.85}
                  step={0.05}
                  disabled={!canEdit}
                  value={visual.overlayOpacity ?? 0.55}
                  onChange={(e) =>
                    setVisual({ ...visual, overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </section>

            {canEdit && (
              <>
                <section className="space-y-2">
                  <p className="label">Banque d&apos;images</p>
                  <p className="text-[11px] text-[var(--sea)]">
                    Cherchez « croix », « église », « bible »… puis appliquez au fond ou en calque.
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sea)]"
                      />
                      <input
                        className="input pl-9"
                        placeholder="Rechercher une image…"
                        value={bankQuery}
                        onChange={(e) => setBankQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            runBankSearch(bankQuery)
                          }
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-secondary shrink-0"
                      onClick={() => runBankSearch(bankQuery)}
                      disabled={bankLoading}
                    >
                      {bankLoading ? '…' : 'OK'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {IMAGE_CATEGORIES.map((cat) => (
                      <button
                        key={cat.key}
                        type="button"
                        className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] hover:bg-[var(--sand)]"
                        onClick={() => runBankSearch(cat.query)}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      className={`rounded-lg px-2 py-1 ${
                        bankMode === 'background' ? 'bg-[var(--navy)] text-white' : 'bg-[var(--sand)]'
                      }`}
                      onClick={() => setBankMode('background')}
                    >
                      Comme fond
                    </button>
                    <button
                      type="button"
                      className={`rounded-lg px-2 py-1 ${
                        bankMode === 'overlay' ? 'bg-[var(--navy)] text-white' : 'bg-[var(--sand)]'
                      }`}
                      onClick={() => setBankMode('overlay')}
                    >
                      Comme image
                    </button>
                  </div>
                  {bankResults.length > 0 && (
                    <div className="grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto">
                      {bankResults.map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          title={img.title}
                          className="overflow-hidden rounded-lg border border-[var(--line)] hover:ring-2 hover:ring-[var(--navy)]/40"
                          onClick={() => applyBankImage(img)}
                        >
                          <img
                            src={img.thumb}
                            alt={img.title}
                            className="h-16 w-full object-cover"
                            loading="lazy"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="space-y-2">
                  <p className="label">Images (fichier)</p>
                  <label className="btn-secondary w-full cursor-pointer">
                    <ImagePlus size={16} /> Remplacer le fond
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onBackgroundUpload(e.target.files?.[0] || null)}
                    />
                  </label>
                  <label className="btn-secondary w-full cursor-pointer">
                    <Plus size={16} /> Ajouter une image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => onOverlayUpload(e.target.files?.[0] || null)}
                    />
                  </label>
                  {(visual.extraImages?.length || 0) > 0 && (
                    <div className="space-y-2">
                      {visual.extraImages!.map((img) => (
                        <div key={img.id} className="rounded-xl border border-[var(--line)] p-2 text-xs">
                          <div className="mb-1 flex justify-between">
                            <span>Image</span>
                            <button
                              type="button"
                              onClick={() =>
                                setVisual((v) => ({
                                  ...v,
                                  extraImages: (v.extraImages || []).filter((i) => i.id !== img.id),
                                }))
                              }
                            >
                              <Trash2 size={14} className="text-red-600" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <label>
                              X
                              <input
                                className="input py-1"
                                type="number"
                                value={img.x}
                                onChange={(e) =>
                                  setVisual((v) => ({
                                    ...v,
                                    extraImages: (v.extraImages || []).map((i) =>
                                      i.id === img.id ? { ...i, x: Number(e.target.value) } : i
                                    ),
                                  }))
                                }
                              />
                            </label>
                            <label>
                              Y
                              <input
                                className="input py-1"
                                type="number"
                                value={img.y}
                                onChange={(e) =>
                                  setVisual((v) => ({
                                    ...v,
                                    extraImages: (v.extraImages || []).map((i) =>
                                      i.id === img.id ? { ...i, y: Number(e.target.value) } : i
                                    ),
                                  }))
                                }
                              />
                            </label>
                            <label>
                              Largeur
                              <input
                                className="input py-1"
                                type="number"
                                value={img.width}
                                onChange={(e) =>
                                  setVisual((v) => ({
                                    ...v,
                                    extraImages: (v.extraImages || []).map((i) =>
                                      i.id === img.id ? { ...i, width: Number(e.target.value) } : i
                                    ),
                                  }))
                                }
                              />
                            </label>
                            <label>
                              Hauteur
                              <input
                                className="input py-1"
                                type="number"
                                value={img.height}
                                onChange={(e) =>
                                  setVisual((v) => ({
                                    ...v,
                                    extraImages: (v.extraImages || []).map((i) =>
                                      i.id === img.id ? { ...i, height: Number(e.target.value) } : i
                                    ),
                                  }))
                                }
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {visual.customBackground && (
                    <button
                      type="button"
                      className="btn-secondary w-full text-xs"
                      onClick={() =>
                        setVisual((v) => ({
                          ...v,
                          customBackground: null,
                          backgroundImage: THEME_CONFIG[v.theme as VisualTheme]?.image,
                        }))
                      }
                    >
                      Revenir à l&apos;image du thème
                    </button>
                  )}
                </section>

                <section className="space-y-2">
                  <p className="label">Textes supplémentaires</p>
                  <div className="flex gap-2">
                    <input
                      className="input"
                      value={newText}
                      onChange={(e) => setNewText(e.target.value)}
                      placeholder="Nouveau texte…"
                    />
                    <button type="button" className="btn-secondary shrink-0" onClick={addTextLayer}>
                      <Type size={16} />
                    </button>
                  </div>
                  {(visual.extraTexts || []).map((t) => (
                    <div key={t.id} className="rounded-xl border border-[var(--line)] p-2 text-xs">
                      <div className="mb-1 flex justify-between gap-2">
                        <input
                          className="input py-1"
                          value={t.text}
                          onChange={(e) =>
                            setVisual((v) => ({
                              ...v,
                              extraTexts: (v.extraTexts || []).map((x) =>
                                x.id === t.id ? { ...x, text: e.target.value } : x
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setVisual((v) => ({
                              ...v,
                              extraTexts: (v.extraTexts || []).filter((x) => x.id !== t.id),
                            }))
                          }
                        >
                          <Trash2 size={14} className="text-red-600" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <label>
                          X
                          <input
                            className="input py-1"
                            type="number"
                            value={t.x}
                            onChange={(e) =>
                              setVisual((v) => ({
                                ...v,
                                extraTexts: (v.extraTexts || []).map((x) =>
                                  x.id === t.id ? { ...x, x: Number(e.target.value) } : x
                                ),
                              }))
                            }
                          />
                        </label>
                        <label>
                          Y
                          <input
                            className="input py-1"
                            type="number"
                            value={t.y}
                            onChange={(e) =>
                              setVisual((v) => ({
                                ...v,
                                extraTexts: (v.extraTexts || []).map((x) =>
                                  x.id === t.id ? { ...x, y: Number(e.target.value) } : x
                                ),
                              }))
                            }
                          />
                        </label>
                        <label>
                          Taille
                          <input
                            className="input py-1"
                            type="number"
                            value={t.size}
                            onChange={(e) =>
                              setVisual((v) => ({
                                ...v,
                                extraTexts: (v.extraTexts || []).map((x) =>
                                  x.id === t.id ? { ...x, size: Number(e.target.value) } : x
                                ),
                              }))
                            }
                          />
                        </label>
                      </div>
                      <label className="mt-1 block">
                        Couleur
                        <input
                          type="color"
                          className="ml-2 h-8 w-16 cursor-pointer rounded border border-[var(--line)]"
                          value={t.color}
                          onChange={(e) =>
                            setVisual((v) => ({
                              ...v,
                              extraTexts: (v.extraTexts || []).map((x) =>
                                x.id === t.id ? { ...x, color: e.target.value } : x
                              ),
                            }))
                          }
                        />
                      </label>
                    </div>
                  ))}
                </section>
              </>
            )}
          </div>

          <div className="flex gap-2 border-t border-[var(--line)] p-3">
            <button type="button" className="btn-secondary flex-1" onClick={download}>
              <Download size={16} /> PNG
            </button>
            {canEdit && (
              <button type="button" className="btn-primary flex-1" onClick={save} disabled={saving}>
                <Save size={16} /> {saving ? '…' : 'Enregistrer'}
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
