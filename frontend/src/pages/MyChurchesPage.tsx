import { FormEvent, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Check, Plus } from 'lucide-react'
import toast from 'react-hot-toast'
import { useChurch } from '@/contexts/ChurchContext'
import { formatDate } from '@/lib/utils'
import { ROLE_LABELS, type Church, type ChurchMember } from '@/types'
import { Modal } from '@/components/ui/Modal'

export function MyChurchesPage() {
  const { churches, myMemberships, church, setChurchId, createChurch, refresh, loading } =
    useChurch()
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', slug: '', city: '', description: '' })

  function roleFor(churchId: string) {
    return myMemberships.find((m) => m.church_id === churchId)?.role
  }

  function enterChurch(id: string) {
    setChurchId(id)
    toast.success('Église sélectionnée')
    navigate('/')
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const created = await createChurch(form)
      setCreateOpen(false)
      setForm({ name: '', slug: '', city: '', description: '' })
      await refresh()
      setChurchId(created.id)
      navigate('/')
    } catch {
      //
    } finally {
      setSaving(false)
    }
  }

  const cards: { church: Church; membership?: ChurchMember }[] = churches.map((c) => ({
    church: c,
    membership: myMemberships.find((m) => m.church_id === c.id),
  }))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Mes églises</h1>
          <p className="page-subtitle">
            Toutes les églises que vous avez créées ou auxquelles vous appartenez
          </p>
        </div>
        <button className="btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus size={16} /> Nouvelle église
        </button>
      </div>

      {loading ? (
        <div className="panel p-8 text-center text-sm text-[var(--sea)]">Chargement…</div>
      ) : cards.length === 0 ? (
        <div className="panel p-10 text-center">
          <Building2 className="mx-auto text-[var(--gold)]" size={36} />
          <p className="mt-3 font-display text-2xl font-semibold">Aucune église pour le moment</p>
          <p className="mt-1 text-sm text-[var(--sea)]">
            Créez votre première église pour accéder au tableau de bord.
          </p>
          <button className="btn-primary mt-5" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> Créer une église
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ church: c, membership }) => {
            const active = church?.id === c.id
            const role = membership?.role || roleFor(c.id)
            return (
              <article
                key={c.id}
                className={`panel overflow-hidden transition ${
                  active ? 'ring-2 ring-[var(--navy)]/30' : ''
                }`}
              >
                <div className="h-1.5" style={{ background: c.primary_color || '#14324f' }} />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-semibold">{c.name}</h2>
                      <p className="mt-1 text-xs text-[var(--sea)]">
                        {[c.city, c.country].filter(Boolean).join(' · ') || '—'}
                      </p>
                    </div>
                    {active && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                        <Check size={12} /> Active
                      </span>
                    )}
                  </div>
                  {c.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-[var(--sea)]">{c.description}</p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full bg-[var(--sand)] px-2.5 py-1">
                      {role ? ROLE_LABELS[role] : 'Membre'}
                    </span>
                    <span className="rounded-full bg-[var(--sand)] px-2.5 py-1">
                      Depuis {formatDate(membership?.joined_at || c.created_at)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={active ? 'btn-secondary mt-4 w-full' : 'btn-primary mt-4 w-full'}
                    onClick={() => enterChurch(c.id)}
                  >
                    {active ? 'Déjà sélectionnée — ouvrir' : 'Entrer dans cette église'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} title="Créer une église" onClose={() => setCreateOpen(false)}>
        <form onSubmit={onCreate} className="space-y-3">
          <div>
            <label className="label">Nom</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value,
                  slug: e.target.value
                    .toLowerCase()
                    .replace(/\s+/g, '-')
                    .replace(/[^a-z0-9-]/g, ''),
                })
              }
              placeholder="Ministère Abigail"
            />
          </div>
          <div>
            <label className="label">Identifiant (slug)</label>
            <input
              className="input"
              required
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Ville</label>
            <input
              className="input"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[70px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={saving}>
            {saving ? 'Création…' : 'Créer et ouvrir'}
          </button>
        </form>
      </Modal>
    </div>
  )
}
