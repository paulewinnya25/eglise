import { FormEvent, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useChurch } from '@/contexts/ChurchContext'

export function ChurchesSetupPage() {
  const { churches, loading, createChurch } = useChurch()
  const [form, setForm] = useState({ name: '', slug: '', city: '', description: '' })
  const [saving, setSaving] = useState(false)

  if (!loading && churches.length > 0) {
    return <Navigate to="/" replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      await createChurch(form)
    } catch {
      // toast
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-lg py-10">
      <h1 className="page-title">Créer votre église</h1>
      <p className="page-subtitle">
        L&apos;application gère plusieurs églises. Commencez par enregistrer la vôtre.
      </p>

      <form onSubmit={onSubmit} className="panel mt-6 space-y-3 p-5">
        <div>
          <label className="label">Nom de l&apos;église</label>
          <input
            className="input"
            required
            value={form.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: e.target.value,
                slug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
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
            className="input min-h-[80px]"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={saving}>
          {saving ? 'Création…' : 'Créer l\'église'}
        </button>
      </form>
    </div>
  )
}
