import { FormEvent, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Download, ImagePlus, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDateTime } from '@/lib/utils'
import {
  drawEventPoster,
  generateEventVisual,
  VISUAL_THEME_OPTIONS,
  type VisualTheme,
} from '@/lib/eventVisual'
import {
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  type ChurchEvent,
  type Department,
  type EventStatus,
  type EventType,
} from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'

const emptyForm = {
  title: '',
  description: '',
  start_date: '',
  end_date: '',
  location: '',
  event_type: 'SERVICE' as EventType,
  status: 'PLANNED' as EventStatus,
  department_id: '',
  invitation_message: '',
  visual_theme: 'navy_gold' as VisualTheme,
}

function toLocalInput(iso?: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function EventsPage() {
  const { user } = useAuth()
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canEdit = hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD')
  const invitationsOn = isModuleEnabled('invitations')
  const [events, setEvents] = useState<ChurchEvent[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [visualOpen, setVisualOpen] = useState(false)
  const [editing, setEditing] = useState<ChurchEvent | null>(null)
  const [previewEvent, setPreviewEvent] = useState<ChurchEvent | null>(null)
  const [form, setForm] = useState(emptyForm)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  async function load() {
    if (!church) return
    setLoading(true)
    const [ev, deps] = await Promise.all([
      supabase
        .from('events')
        .select('*, departments(id, name, color)')
        .eq('church_id', church.id)
        .eq('is_active', true)
        .order('start_date', { ascending: false }),
      supabase
        .from('departments')
        .select('*')
        .eq('church_id', church.id)
        .eq('is_active', true)
        .order('name'),
    ])
    if (ev.error) toast.error(ev.error.message)
    else setEvents((ev.data as ChurchEvent[]) ?? [])
    if (!deps.error) setDepartments((deps.data as Department[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [church?.id])

  useEffect(() => {
    if (!visualOpen || !previewEvent || !church || !canvasRef.current) return
    const visual =
      previewEvent.visual_data ||
      generateEventVisual(previewEvent, church, (previewEvent.visual_theme as VisualTheme) || 'navy_gold')
    const canvas = canvasRef.current
    canvas.width = 1080
    canvas.height = 1350
    drawEventPoster(canvas, visual)
  }, [visualOpen, previewEvent, church])

  if (!isModuleEnabled('events')) {
    return <div className="panel p-8 text-center text-sm">Module Événements désactivé.</div>
  }

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(event: ChurchEvent) {
    setEditing(event)
    setForm({
      title: event.title,
      description: event.description || '',
      start_date: toLocalInput(event.start_date),
      end_date: toLocalInput(event.end_date),
      location: event.location || '',
      event_type: event.event_type,
      status: event.status,
      department_id: event.department_id || '',
      invitation_message: event.invitation_message || '',
      visual_theme: (event.visual_theme as VisualTheme) || 'navy_gold',
    })
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || !church) return

    const draft = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      start_date: new Date(form.start_date).toISOString(),
      end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
      location: form.location.trim() || null,
      event_type: form.event_type,
      status: form.status,
      department_id: form.department_id || null,
      invitation_message: form.invitation_message.trim() || null,
      visual_theme: form.visual_theme,
      created_by: editing?.created_by ?? user.id,
      church_id: church.id,
    }

    const visual = invitationsOn
      ? generateEventVisual(draft, church, form.visual_theme)
      : null

    const payload = { ...draft, visual_data: visual }

    const result = editing
      ? await supabase.from('events').update(payload).eq('id', editing.id)
      : await supabase.from('events').insert(payload)

    if (result.error) {
      toast.error(result.error.message)
      return
    }
    toast.success(editing ? 'Événement mis à jour' : 'Événement créé' + (visual ? ' · visuel généré' : ''))
    setOpen(false)
    load()
  }

  async function remove(id: string) {
    if (!confirm('Supprimer cet événement ?')) return
    const { error } = await supabase.from('events').update({ is_active: false }).eq('id', id)
    if (error) toast.error(error.message)
    else {
      toast.success('Événement supprimé')
      load()
    }
  }

  function openVisual(event: ChurchEvent) {
    setPreviewEvent(event)
    setVisualOpen(true)
  }

  function downloadVisual() {
    const canvas = canvasRef.current
    if (!canvas || !previewEvent) return
    const link = document.createElement('a')
    link.download = `invitation-${previewEvent.title.replace(/\s+/g, '-').toLowerCase()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  async function regenerateVisual(theme: VisualTheme) {
    if (!previewEvent || !church) return
    const visual = generateEventVisual(previewEvent, church, theme)
    const { error } = await supabase
      .from('events')
      .update({ visual_data: visual, visual_theme: theme })
      .eq('id', previewEvent.id)
    if (error) {
      toast.error(error.message)
      return
    }
    const updated = { ...previewEvent, visual_data: visual, visual_theme: theme }
    setPreviewEvent(updated)
    setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
    toast.success('Visuel régénéré')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Événements & invitations</h1>
          <p className="page-subtitle">Cultes, réunions et visuels d&apos;invitation automatiques</p>
        </div>
        {canEdit && (
          <button className="btn-primary" onClick={openCreate}>
            <Plus size={16} /> Nouvel événement
          </button>
        )}
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Chargement…</p>
        ) : events.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Aucun événement.</p>
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-[var(--ink)]">{event.title}</p>
                  <p className="mt-1 text-xs text-[var(--sea)]">
                    {EVENT_TYPE_LABELS[event.event_type]} · {EVENT_STATUS_LABELS[event.status]} ·{' '}
                    {formatDateTime(event.start_date)}
                    {event.location ? ` · ${event.location}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {invitationsOn && (
                    <button className="btn-secondary py-1.5 text-xs" onClick={() => openVisual(event)}>
                      <ImagePlus size={14} /> Visuel
                    </button>
                  )}
                  {canEdit && (
                    <>
                      <button className="btn-secondary py-1.5 text-xs" onClick={() => openEdit(event)}>
                        Modifier
                      </button>
                      <button
                        className="btn-secondary py-1.5 text-xs text-red-700"
                        onClick={() => remove(event.id)}
                      >
                        Supprimer
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={open}
        title={editing ? "Modifier l'événement" : 'Nouvel événement'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="label">Titre</label>
            <input
              className="input"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[80px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          {invitationsOn && (
            <>
              <div>
                <label className="label">Texte d&apos;invitation</label>
                <textarea
                  className="input min-h-[70px]"
                  value={form.invitation_message}
                  onChange={(e) => setForm({ ...form, invitation_message: e.target.value })}
                  placeholder="Message affiché sur le visuel…"
                />
              </div>
              <div>
                <label className="label">Thème du visuel</label>
                <select
                  className="input"
                  value={form.visual_theme}
                  onChange={(e) => setForm({ ...form, visual_theme: e.target.value as VisualTheme })}
                >
                  {VISUAL_THEME_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Début</label>
              <input
                className="input"
                type="datetime-local"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Fin</label>
              <input
                className="input"
                type="datetime-local"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Lieu</label>
            <input
              className="input"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={form.event_type}
                onChange={(e) => setForm({ ...form, event_type: e.target.value as EventType })}
              >
                {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Statut</label>
              <select
                className="input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
              >
                {Object.entries(EVENT_STATUS_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Département</label>
            <select
              className="input"
              value={form.department_id}
              onChange={(e) => setForm({ ...form, department_id: e.target.value })}
            >
              <option value="">— Aucun —</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn-primary">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={visualOpen} title="Visuel d'invitation" onClose={() => setVisualOpen(false)}>
        <div className="space-y-3">
          <canvas ref={canvasRef} className="w-full rounded-xl border border-[var(--line)]" />
          <div className="flex flex-wrap gap-2">
            {VISUAL_THEME_OPTIONS.map((t) => (
              <button
                key={t.value}
                type="button"
                className="btn-secondary py-1.5 text-xs"
                onClick={() => regenerateVisual(t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary w-full" onClick={downloadVisual}>
            <Download size={16} /> Télécharger le PNG
          </button>
        </div>
      </Modal>
    </div>
  )
}
