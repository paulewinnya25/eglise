import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDate, fullName } from '@/lib/utils'
import { ROLE_LABELS, type Profile, type UserRole } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/contexts/AuthContext'

const roles = Object.keys(ROLE_LABELS) as UserRole[]

export function MembersPage() {
  const { hasRole } = useAuth()
  const canEdit = hasRole('ADMIN', 'PASTOR')
  const [members, setMembers] = useState<Profile[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Profile | null>(null)
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    role: 'MEMBER' as UserRole,
    is_active: true,
  })

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) toast.error(error.message)
    else setMembers((data as Profile[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = members.filter((m) => {
    const q = search.toLowerCase()
    if (!q) return true
    return (
      m.first_name.toLowerCase().includes(q) ||
      m.last_name.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.phone || '').toLowerCase().includes(q)
    )
  })

  function openEdit(member: Profile) {
    setEditing(member)
    setForm({
      first_name: member.first_name,
      last_name: member.last_name,
      email: member.email,
      phone: member.phone || '',
      role: member.role,
      is_active: member.is_active,
    })
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return

    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone.trim() || null,
        role: form.role,
        is_active: form.is_active,
      })
      .eq('id', editing.id)

    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Membre mis à jour')
    setOpen(false)
    setEditing(null)
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Membres</h1>
          <p className="page-subtitle">{members.length} profils enregistrés</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sea)]" />
          <input
            className="input pl-9"
            placeholder="Rechercher…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Aucun membre trouvé.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--sand)] text-xs uppercase tracking-wide text-[var(--sea)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Nom</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Rôle</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium">Depuis</th>
                  {canEdit && <th className="px-4 py-3 font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id} className="border-t border-[var(--line)]">
                    <td className="px-4 py-3 font-medium">{fullName(m.first_name, m.last_name)}</td>
                    <td className="px-4 py-3 text-[var(--sea)]">{m.email}</td>
                    <td className="px-4 py-3">{ROLE_LABELS[m.role]}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          m.is_active
                            ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700'
                            : 'rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600'
                        }
                      >
                        {m.is_active ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--sea)]">{formatDate(m.created_at)}</td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <button className="btn-secondary py-1.5 text-xs" onClick={() => openEdit(m)}>
                          Modifier
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {!canEdit && (
        <p className="flex items-center gap-2 text-xs text-[var(--sea)]">
          <Plus size={12} /> Les nouveaux membres s&apos;inscrivent via la page d&apos;inscription.
        </p>
      )}

      <Modal open={open} title="Modifier le membre" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Prénom</label>
              <input
                className="input"
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Nom</label>
              <input
                className="input"
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Email</label>
            <input className="input" disabled value={form.email} />
          </div>
          <div>
            <label className="label">Téléphone</label>
            <input
              className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Rôle</label>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
            />
            Compte actif
          </label>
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
