import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Department } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useChurch } from '@/contexts/ChurchContext'

const emptyForm = { name: '', description: '', color: '#1B4D6E' }

export function DepartmentsPage() {
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canEdit = hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD')
  const [items, setItems] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)
  const [form, setForm] = useState(emptyForm)

  async function load() {
    if (!church) return
    setLoading(true)
    const { data, error } = await supabase
      .from('departments')
      .select('*')
      .eq('church_id', church.id)
      .eq('is_active', true)
      .order('name')

    if (error) toast.error(error.message)
    else setItems((data as Department[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [church?.id])

  if (!isModuleEnabled('departments')) {
    return <div className="panel p-8 text-center text-sm">Module Départements désactivé.</div>
  }

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setOpen(true)
  }

  function openEdit(dept: Department) {
    setEditing(dept)
    setForm({
      name: dept.name,
      description: dept.description || '',
      color: dept.color,
    })
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!church) return
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      color: form.color,
      church_id: church.id,
    }

    const result = editing
      ? await supabase.from('departments').update(payload).eq('id', editing.id)
      : await supabase.from('departments').insert(payload)

    if (result.error) {
      toast.error(result.error.message)
      return
    }
    toast.success(editing ? 'Département mis à jour' : 'Département créé')
    setOpen(false)
    load()
  }

  async function deactivate(id: string) {
    if (!confirm('Désactiver ce département ?')) return
    const { error } = await supabase.from('departments').update({ is_active: false }).eq('id', id)
    if (error) toast.error(error.message)
    else {
      toast.success('Département désactivé')
      load()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Départements</h1>
          <p className="page-subtitle">Organisez les ministères et services</p>
        </div>
        {canEdit && (
          <button className="btn-primary" onClick={openCreate}>
            <Plus size={16} /> Nouveau
          </button>
        )}
      </div>

      {loading ? (
        <div className="panel p-8 text-center text-sm text-[var(--sea)]">Chargement…</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((dept) => (
            <article key={dept.id} className="panel overflow-hidden">
              <div className="h-1.5" style={{ background: dept.color }} />
              <div className="p-5">
                <h2 className="font-display text-2xl font-semibold">{dept.name}</h2>
                <p className="mt-2 text-sm text-[var(--sea)]">
                  {dept.description || 'Aucune description'}
                </p>
                {canEdit && (
                  <div className="mt-4 flex gap-2">
                    <button className="btn-secondary py-1.5 text-xs" onClick={() => openEdit(dept)}>
                      Modifier
                    </button>
                    <button
                      className="btn-secondary py-1.5 text-xs text-red-700"
                      onClick={() => deactivate(dept.id)}
                    >
                      Désactiver
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
          {items.length === 0 && (
            <p className="text-sm text-[var(--sea)]">Aucun département pour le moment.</p>
          )}
        </div>
      )}

      <Modal
        open={open}
        title={editing ? 'Modifier le département' : 'Nouveau département'}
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
              className="input min-h-[90px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Couleur</label>
            <input
              className="h-10 w-full cursor-pointer rounded-xl border border-[var(--line)] bg-white p-1"
              type="color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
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
