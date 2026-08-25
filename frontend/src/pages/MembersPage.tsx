import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatDate, fullName } from '@/lib/utils'
import { ROLE_LABELS, type ChurchMember, type Profile, type UserRole } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useChurch } from '@/contexts/ChurchContext'

const roles = Object.keys(ROLE_LABELS) as UserRole[]

export function MembersPage() {
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canEdit = hasRole('ADMIN', 'PASTOR')
  const [members, setMembers] = useState<ChurchMember[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<ChurchMember | null>(null)
  const [email, setEmail] = useState('')
  const [addRole, setAddRole] = useState<UserRole>('MEMBER')
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    role: 'MEMBER' as UserRole,
    is_active: true,
  })

  async function load() {
    if (!church) return
    setLoading(true)
    const { data, error } = await supabase
      .from('church_members')
      .select('*, profiles(*)')
      .eq('church_id', church.id)
      .order('joined_at', { ascending: false })

    if (error) toast.error(error.message)
    else setMembers((data as ChurchMember[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [church?.id])

  if (!isModuleEnabled('members')) {
    return <div className="panel p-8 text-center text-sm">Module Membres désactivé.</div>
  }

  const filtered = members.filter((m) => {
    const p = m.profiles as Profile | undefined
    if (!p) return false
    const q = search.toLowerCase()
    if (!q) return true
    return (
      p.first_name.toLowerCase().includes(q) ||
      p.last_name.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q)
    )
  })

  function openEdit(member: ChurchMember) {
    const p = member.profiles as Profile
    setEditing(member)
    setForm({
      first_name: p.first_name,
      last_name: p.last_name,
      phone: p.phone || '',
      role: member.role,
      is_active: member.is_active,
    })
    setOpen(true)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    const [{ error: e1 }, { error: e2 }] = await Promise.all([
      supabase
        .from('profiles')
        .update({
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          phone: form.phone.trim() || null,
        })
        .eq('id', editing.user_id),
      supabase
        .from('church_members')
        .update({ role: form.role, is_active: form.is_active })
        .eq('id', editing.id),
    ])
    if (e1 || e2) {
      toast.error(e1?.message || e2?.message || 'Erreur')
      return
    }
    toast.success('Membre mis à jour')
    setOpen(false)
    load()
  }

  async function addByEmail(e: FormEvent) {
    e.preventDefault()
    if (!church) return
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle()

    if (error) {
      toast.error(error.message)
      return
    }
    if (!profile) {
      toast.error('Aucun compte avec cet email. La personne doit d\'abord s\'inscrire.')
      return
    }

    const { error: err2 } = await supabase.from('church_members').upsert(
      {
        church_id: church.id,
        user_id: profile.id,
        role: addRole,
        is_active: true,
      },
      { onConflict: 'church_id,user_id' }
    )
    if (err2) toast.error(err2.message)
    else {
      toast.success('Membre ajouté à l\'église')
      setAddOpen(false)
      setEmail('')
      load()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Membres</h1>
          <p className="page-subtitle">{members.length} membres · {church?.name}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--sea)]" />
            <input
              className="input pl-9"
              placeholder="Rechercher…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canEdit && (
            <button className="btn-primary" onClick={() => setAddOpen(true)}>
              Ajouter
            </button>
          )}
        </div>
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Aucun membre.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--sand)] text-xs uppercase tracking-wide text-[var(--sea)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Nom</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Rôle</th>
                  <th className="px-4 py-3 font-medium">Depuis</th>
                  {canEdit && <th className="px-4 py-3 font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const p = m.profiles as Profile
                  return (
                    <tr key={m.id} className="border-t border-[var(--line)]">
                      <td className="px-4 py-3 font-medium">
                        {fullName(p?.first_name, p?.last_name)}
                      </td>
                      <td className="px-4 py-3 text-[var(--sea)]">{p?.email}</td>
                      <td className="px-4 py-3">{ROLE_LABELS[m.role]}</td>
                      <td className="px-4 py-3 text-[var(--sea)]">{formatDate(m.joined_at)}</td>
                      {canEdit && (
                        <td className="px-4 py-3">
                          <button className="btn-secondary py-1.5 text-xs" onClick={() => openEdit(m)}>
                            Modifier
                          </button>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
            <label className="label">Téléphone</label>
            <input
              className="input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Rôle dans cette église</label>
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
            Membre actif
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

      <Modal open={addOpen} title="Ajouter un membre" onClose={() => setAddOpen(false)}>
        <form onSubmit={addByEmail} className="space-y-3">
          <p className="text-sm text-[var(--sea)]">
            La personne doit déjà avoir un compte (inscription). Ajoutez-la avec son email.
          </p>
          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Rôle</label>
            <select
              className="input"
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as UserRole)}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">
            Ajouter à l&apos;église
          </button>
        </form>
      </Modal>
    </div>
  )
}
