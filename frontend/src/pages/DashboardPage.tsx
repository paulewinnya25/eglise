import { useEffect, useState } from 'react'
import { BellRing, CalendarDays, Church, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import type { AbsenceAlert, ChurchEvent, TreasuryRecord } from '@/types'
import { EVENT_TYPE_LABELS } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'

interface Stats {
  members: number
  departments: number
  events: number
  assets: number
  income: number
  expense: number
  openAlerts: number
}

export function DashboardPage() {
  const { profile } = useAuth()
  const { church, hasRole, isModuleEnabled } = useChurch()
  const [stats, setStats] = useState<Stats>({
    members: 0,
    departments: 0,
    events: 0,
    assets: 0,
    income: 0,
    expense: 0,
    openAlerts: 0,
  })
  const [upcoming, setUpcoming] = useState<ChurchEvent[]>([])
  const [alerts, setAlerts] = useState<AbsenceAlert[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!church) return
    let cancelled = false

    async function load() {
      setLoading(true)
      const cid = church!.id
      const [members, departments, events, assets, treasury, upcomingRes, alertsRes] =
        await Promise.all([
          supabase
            .from('church_members')
            .select('id', { count: 'exact', head: true })
            .eq('church_id', cid)
            .eq('is_active', true),
          supabase
            .from('departments')
            .select('id', { count: 'exact', head: true })
            .eq('church_id', cid)
            .eq('is_active', true),
          supabase
            .from('events')
            .select('id', { count: 'exact', head: true })
            .eq('church_id', cid)
            .eq('is_active', true),
          supabase
            .from('assets')
            .select('id', { count: 'exact', head: true })
            .eq('church_id', cid)
            .eq('is_active', true),
          hasRole('ADMIN', 'PASTOR', 'TREASURER')
            ? supabase
                .from('treasury_records')
                .select('type, amount')
                .eq('church_id', cid)
                .eq('is_active', true)
            : Promise.resolve({ data: [] as Pick<TreasuryRecord, 'type' | 'amount'>[], error: null }),
          supabase
            .from('events')
            .select('*')
            .eq('church_id', cid)
            .eq('is_active', true)
            .gte('start_date', new Date().toISOString())
            .order('start_date', { ascending: true })
            .limit(5),
          hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD')
            ? supabase
                .from('absence_alerts')
                .select('*, profiles(*)')
                .eq('church_id', cid)
                .eq('status', 'OPEN')
                .order('created_at', { ascending: false })
                .limit(5)
            : Promise.resolve({ data: [] as AbsenceAlert[], error: null }),
        ])

      if (cancelled) return

      const income =
        treasury.data?.filter((r) => r.type === 'INCOME').reduce((s, r) => s + Number(r.amount), 0) ??
        0
      const expense =
        treasury.data?.filter((r) => r.type === 'EXPENSE').reduce((s, r) => s + Number(r.amount), 0) ??
        0

      setStats({
        members: members.count ?? 0,
        departments: departments.count ?? 0,
        events: events.count ?? 0,
        assets: assets.count ?? 0,
        income,
        expense,
        openAlerts: alertsRes.data?.length ?? 0,
      })
      setUpcoming((upcomingRes.data as ChurchEvent[]) ?? [])
      setAlerts((alertsRes.data as AbsenceAlert[]) ?? [])
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [church?.id, profile?.id])

  const cards = [
    isModuleEnabled('members') && {
      label: 'Membres',
      value: stats.members,
      icon: Users,
      to: '/membres',
    },
    isModuleEnabled('departments') && {
      label: 'Départements',
      value: stats.departments,
      icon: BuildingIcon,
      to: '/departements',
    },
    isModuleEnabled('events') && {
      label: 'Événements',
      value: stats.events,
      icon: CalendarDays,
      to: '/evenements',
    },
    isModuleEnabled('assets') && {
      label: 'Patrimoine',
      value: stats.assets,
      icon: Church,
      to: '/patrimoine',
    },
  ].filter(Boolean) as { label: string; value: number; icon: typeof Users; to: string }[]

  return (
    <div className="space-y-8">
      <div className="animate-rise">
        <h1 className="page-title">Tableau de bord</h1>
        <p className="page-subtitle">
          Bonjour {profile?.first_name || ''} — {church?.name}
        </p>
      </div>

      {loading ? (
        <div className="panel p-10 text-center text-sm text-[var(--sea)]">Chargement…</div>
      ) : (
        <>
          {isModuleEnabled('attendance') && alerts.length > 0 && (
            <section className="panel border-amber-200 bg-amber-50/60 p-4">
              <div className="mb-2 flex items-center gap-2 text-amber-900">
                <BellRing size={18} />
                <h2 className="font-semibold">Alertes d&apos;absence ({stats.openAlerts})</h2>
              </div>
              <ul className="space-y-1 text-sm text-amber-950">
                {alerts.map((a) => (
                  <li key={a.id}>{a.message}</li>
                ))}
              </ul>
              <Link to="/presences" className="btn-secondary mt-3">
                Voir les présences
              </Link>
            </section>
          )}

          <div className="animate-rise-delay grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <Link
                key={card.label}
                to={card.to}
                className="panel group p-5 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-[var(--sea)]">{card.label}</p>
                    <p className="mt-2 font-display text-4xl font-semibold text-[var(--ink)]">
                      {card.value}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--sand)] p-2.5 text-[var(--navy)] transition group-hover:bg-[var(--navy)] group-hover:text-[var(--gold-soft)]">
                    <card.icon size={20} />
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {isModuleEnabled('treasury') && hasRole('ADMIN', 'PASTOR', 'TREASURER') && (
              <section className="panel p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-display text-2xl font-semibold">Trésorerie</h2>
                  <Wallet size={18} className="text-[var(--gold)]" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <p className="text-xs text-emerald-700">Entrées</p>
                    <p className="mt-1 text-lg font-semibold text-emerald-800">
                      {formatCurrency(stats.income)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-4">
                    <p className="text-xs text-rose-700">Sorties</p>
                    <p className="mt-1 text-lg font-semibold text-rose-800">
                      {formatCurrency(stats.expense)}
                    </p>
                  </div>
                </div>
                <Link to="/tresorerie" className="btn-secondary mt-4">
                  Voir la trésorerie
                </Link>
              </section>
            )}

            {isModuleEnabled('events') && (
              <section className="panel p-5">
                <h2 className="font-display text-2xl font-semibold">Prochains événements</h2>
                <div className="mt-4 space-y-3">
                  {upcoming.length === 0 && (
                    <p className="text-sm text-[var(--sea)]">Aucun événement à venir.</p>
                  )}
                  {upcoming.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-xl border border-[var(--line)] bg-white/60 px-3 py-3"
                    >
                      <p className="font-medium text-[var(--ink)]">{event.title}</p>
                      <p className="mt-0.5 text-xs text-[var(--sea)]">
                        {EVENT_TYPE_LABELS[event.event_type]} · {formatDateTime(event.start_date)}
                      </p>
                    </div>
                  ))}
                </div>
                <Link to="/evenements" className="btn-secondary mt-4">
                  Gérer les événements
                </Link>
              </section>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function BuildingIcon(props: { size?: number }) {
  return (
    <svg
      width={props.size ?? 20}
      height={props.size ?? 20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01M16 6h.01M12 6h.01M8 10h.01M16 10h.01M12 10h.01M8 14h.01M16 14h.01M12 14h.01" />
    </svg>
  )
}
