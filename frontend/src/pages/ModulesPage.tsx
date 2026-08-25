import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useChurch } from '@/contexts/ChurchContext'
import { ALL_MODULES, MODULE_LABELS, type ModuleKey } from '@/types'
import { supabase } from '@/lib/supabase'

export function ModulesPage() {
  const { church, hasRole, isModuleEnabled, toggleModule, refresh } = useChurch()
  const canEdit = hasRole('ADMIN')
  const [threshold, setThreshold] = useState(String(church?.absence_threshold_days ?? 14))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setThreshold(String(church?.absence_threshold_days ?? 14))
  }, [church?.id, church?.absence_threshold_days])

  if (!canEdit) {
    return (
      <div className="panel p-8 text-center text-sm text-[var(--sea)]">
        Seuls les administrateurs de l&apos;église peuvent configurer les modules.
      </div>
    )
  }

  async function onToggle(key: ModuleKey) {
    try {
      await toggleModule(key, !isModuleEnabled(key))
      toast.success('Module mis à jour')
    } catch {
      //
    }
  }

  async function saveThreshold(e: FormEvent) {
    e.preventDefault()
    if (!church) return
    setSaving(true)
    const { error } = await supabase
      .from('churches')
      .update({ absence_threshold_days: Number(threshold) || 14 })
      .eq('id', church.id)
    setSaving(false)
    if (error) toast.error(error.message)
    else {
      toast.success('Seuil d\'absence enregistré')
      await refresh()
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Modules</h1>
        <p className="page-subtitle">
          Activez uniquement les fonctionnalités dont {church?.name} a besoin.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {ALL_MODULES.map((key) => {
          const on = isModuleEnabled(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => onToggle(key)}
              className="panel flex items-center justify-between p-4 text-left transition hover:-translate-y-0.5"
            >
              <div>
                <p className="font-medium">{MODULE_LABELS[key]}</p>
                <p className="text-xs text-[var(--sea)]">{on ? 'Activé' : 'Désactivé'}</p>
              </div>
              <span
                className={
                  on
                    ? 'rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700'
                    : 'rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600'
                }
              >
                {on ? 'ON' : 'OFF'}
              </span>
            </button>
          )
        })}
      </div>

      <form onSubmit={saveThreshold} className="panel max-w-md space-y-3 p-5">
        <h2 className="font-display text-2xl font-semibold">Alerte d&apos;absence</h2>
        <p className="text-sm text-[var(--sea)]">
          Nombre de jours sans présence avant alerte aux responsables.
        </p>
        <input
          className="input"
          type="number"
          min={1}
          value={threshold}
          onChange={(e) => setThreshold(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={saving}>
          Enregistrer
        </button>
      </form>
    </div>
  )
}
