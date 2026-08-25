import { FormEvent, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  TREASURY_CATEGORY_LABELS,
  type TreasuryCategory,
  type TreasuryRecord,
  type TreasuryRecordType,
} from '@/types'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'

const emptyForm = {
  type: 'INCOME' as TreasuryRecordType,
  amount: '',
  description: '',
  category: 'OFFERINGS' as TreasuryCategory,
  date: new Date().toISOString().slice(0, 10),
}

export function TreasuryPage() {
  const { user } = useAuth()
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canView = hasRole('ADMIN', 'PASTOR', 'TREASURER')
  const canEdit = hasRole('ADMIN', 'TREASURER')
  const [records, setRecords] = useState<TreasuryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)

  async function load() {
    if (!canView || !church) {
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error } = await supabase
      .from('treasury_records')
      .select('*')
      .eq('church_id', church.id)
      .eq('is_active', true)
      .order('date', { ascending: false })

    if (error) toast.error(error.message)
    else setRecords((data as TreasuryRecord[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [canView, church?.id])

  if (!isModuleEnabled('treasury')) {
    return <div className="panel p-8 text-center text-sm">Module Trésorerie désactivé.</div>
  }

  const totals = useMemo(() => {
    const income = records.filter((r) => r.type === 'INCOME').reduce((s, r) => s + Number(r.amount), 0)
    const expense = records.filter((r) => r.type === 'EXPENSE').reduce((s, r) => s + Number(r.amount), 0)
    return { income, expense, balance: income - expense }
  }, [records])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!church) return
    const { error } = await supabase.from('treasury_records').insert({
      type: form.type,
      amount: Number(form.amount),
      description: form.description.trim(),
      category: form.category,
      date: new Date(form.date).toISOString(),
      user_id: user?.id ?? null,
      church_id: church.id,
    })
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success('Mouvement enregistré')
    setOpen(false)
    setForm(emptyForm)
    load()
  }

  async function remove(id: string) {
    if (!confirm('Supprimer ce mouvement ?')) return
    const { error } = await supabase.from('treasury_records').update({ is_active: false }).eq('id', id)
    if (error) toast.error(error.message)
    else {
      toast.success('Supprimé')
      load()
    }
  }

  if (!canView) {
    return (
      <div className="panel p-8 text-center">
        <h1 className="page-title">Trésorerie</h1>
        <p className="mt-2 text-sm text-[var(--sea)]">
          Accès réservé aux administrateurs, pasteurs et trésoriers.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Trésorerie</h1>
          <p className="page-subtitle">Offrandes, dîmes et dépenses</p>
        </div>
        {canEdit && (
          <button className="btn-primary" onClick={() => setOpen(true)}>
            <Plus size={16} /> Nouveau mouvement
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-emerald-700">Entrées</p>
          <p className="mt-1 font-display text-3xl font-semibold">{formatCurrency(totals.income)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-rose-700">Sorties</p>
          <p className="mt-1 font-display text-3xl font-semibold">{formatCurrency(totals.expense)}</p>
        </div>
        <div className="panel p-4">
          <p className="text-xs uppercase tracking-wide text-[var(--sea)]">Solde</p>
          <p className="mt-1 font-display text-3xl font-semibold">{formatCurrency(totals.balance)}</p>
        </div>
      </div>

      <div className="panel overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Chargement…</p>
        ) : records.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--sea)]">Aucun mouvement.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--sand)] text-xs uppercase tracking-wide text-[var(--sea)]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Catégorie</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Montant</th>
                  {canEdit && <th className="px-4 py-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-t border-[var(--line)]">
                    <td className="px-4 py-3">{formatDate(r.date)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          r.type === 'INCOME'
                            ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700'
                            : 'rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-700'
                        }
                      >
                        {r.type === 'INCOME' ? 'Entrée' : 'Sortie'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{TREASURY_CATEGORY_LABELS[r.category]}</td>
                    <td className="px-4 py-3">{r.description}</td>
                    <td className="px-4 py-3 font-medium">{formatCurrency(Number(r.amount))}</td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <button
                          className="btn-secondary py-1.5 text-xs text-red-700"
                          onClick={() => remove(r.id)}
                        >
                          Supprimer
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

      <Modal open={open} title="Nouveau mouvement" onClose={() => setOpen(false)}>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as TreasuryRecordType })}
              >
                <option value="INCOME">Entrée</option>
                <option value="EXPENSE">Sortie</option>
              </select>
            </div>
            <div>
              <label className="label">Montant</label>
              <input
                className="input"
                type="number"
                min="0"
                step="1"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Catégorie</label>
            <select
              className="input"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as TreasuryCategory })}
            >
              {Object.entries(TREASURY_CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Description</label>
            <input
              className="input"
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Date</label>
            <input
              className="input"
              type="date"
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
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
