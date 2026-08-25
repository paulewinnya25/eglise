import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  ASSET_CATEGORY_LABELS,
  ASSET_CONDITION_LABELS,
  type Asset,
  type AssetCategory,
  type AssetCondition,
} from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useChurch } from '@/contexts/ChurchContext'

const emptyForm = {
  name: '',
  description: '',
  category: 'EQUIPMENT' as AssetCategory,
  value: '',
  purchase_date: '',
  location: '',
  condition: 'GOOD' as AssetCondition,
}

export function AssetsPage() {
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canEdit = hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD')
  const [assets, setAssets] = useState<Asset[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Asset | null>(null)
  const [form, setForm] = useState(emptyForm)

  async function load() {
    if (!church) return
    setLoading(true)
    const { data, error } = await supabase
      .from('assets')
      .select('*')
      .eq('church_id', church.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })

    if (error) toast.error(error.message)
    else setAssets((data as Asset[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [church?.id])

  if (!isModuleEnabled('assets')) {
    return <div className="panel p-8 text-center text-sm">Module Patrimoine désactivé.</div>
  }

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(asset: Asset) {
    setEditing(asset)
    setForm({
      name: asset.name,
      description: asset.description || '',
      category: asset.category,
      value: asset.value != null ? String(asset.value) : '',
      purchase_date: asset.purchase_date || '',
      location: asset.location || '',
      condition: asset.condition,
    })
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!church) return
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category,
      value: form.value ? Number(form.value) : null,
      purchase_date: form.purchase_date || null,
      location: form.location.trim() || null,
      condition: form.condition,
      church_id: church.id,
    }

    const result = editing
      ? await supabase.from('assets').update(payload).eq('id', editing.id)
      : await supabase.from('assets').insert(payload)

    if (result.error) {
      toast.error(result.error.message)
      return
    }
    toast.success(editing ? 'Bien mis à jour' : 'Bien ajouté')
    setOpen(false)
    load()
  }

  async function remove(id: string) {
    if (!confirm('Retirer ce bien ?')) return
    const { error } = await supabase.from('assets').update({ is_active: false }).eq('id', id)
    if (error) toast.error(error.message)
    else {
      toast.success('Bien retiré')
      load()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Patrimoine</h1>
          <p className="page-subtitle">Biens et équipements du ministère</p>
        </div>
        {canEdit && (
          <button className="btn-primary" onClick={openCreate}>
            <Plus size={16} /> Ajouter un bien
          </button>
        )}
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Chargement…</p>
        ) : assets.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Aucun bien enregistré.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--sand)] text-xs uppercase tracking-wide text-[var(--sea)]">
                <tr>
                  <th className="px-4 py-3">Nom</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">État</th>
                  <th className="px-4 py-3">Valeur</th>
                  <th className="px-4 py-3">Lieu</th>
                  <th className="px-4 py-3">Achat</th>
                  {canEdit && <th className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id} className="border-t border-[var(--line)]">
                    <td className="px-4 py-3 font-medium">{a.name}</td>
                    <td className="px-4 py-3">{ASSET_CATEGORY_LABELS[a.category]}</td>
                    <td className="px-4 py-3">{ASSET_CONDITION_LABELS[a.condition]}</td>
                    <td className="px-4 py-3">{formatCurrency(a.value)}</td>
                    <td className="px-4 py-3">{a.location || '—'}</td>
                    <td className="px-4 py-3">{formatDate(a.purchase_date)}</td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button className="btn-secondary py-1.5 text-xs" onClick={() => openEdit(a)}>
                            Modifier
                          </button>
                          <button
                            className="btn-secondary py-1.5 text-xs text-red-700"
                            onClick={() => remove(a.id)}
                          >
                            Retirer
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={open}
        title={editing ? 'Modifier le bien' : 'Nouveau bien'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="label">Nom</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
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
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Catégorie</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AssetCategory })}
              >
                {Object.entries(ASSET_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">État</label>
              <select
                className="input"
                value={form.condition}
                onChange={(e) => setForm({ ...form, condition: e.target.value as AssetCondition })}
              >
                {Object.entries(ASSET_CONDITION_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Valeur</label>
              <input
                className="input"
                type="number"
                min="0"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Date d&apos;achat</label>
              <input
                className="input"
                type="date"
                value={form.purchase_date}
                onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Emplacement</label>
            <input
              className="input"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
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
    </div>
  )
}
