import { useEffect, useState } from 'react'
import { CalendarDays, Church, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import type { ChurchEvent, TreasuryRecord } from '@/types'
import { EVENT_TYPE_LABELS } from '@/types'
import { useAuth } from '@/contexts/AuthContext'

interface Stats {
  members: number
  departments: number
  events: number
  assets: number
  income: number
  expense: number
}

export function DashboardPage() {
  const { profile, hasRole } = useAuth()
  const [stats, setStats] = useState<Stats>({
    members: 0,
    departments: 0,
    events: 0,
    assets: 0,
    income: 0,
    expense: 0,
  })
  const [upcoming, setUpcoming] = useState<ChurchEvent[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const [members, departments, events, assets, treasury, upcomingRes] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('departments').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('events').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('assets').select('id', { count: 'exact', head: true }).eq('is_active', true),
        hasRole('ADMIN', 'PASTOR', 'TREASURER')
          ? supabase.from('treasury_records').select('type, amount').eq('is_active', true)
          : Promise.resolve({ data: [] as Pick<TreasuryRecord, 'type' | 'amount'>[], error: null }),
        supabase
          .from('events')
          .select('*')
          .eq('is_active', true)
          .gte('start_date', new Date().toISOString())
          .order('start_date', { ascending: true })
          .limit(5),
      ])

      if (cancelled) return

      const income =
        treasury.data?.filter((r) => r.type === 'INCOME').reduce((s, r) => s + Number(r.amount), 0) ?? 0
      const expense =
        treasury.data?.filter((r) => r.type === 'EXPENSE').reduce((s, r) => s + Number(r.amount), 0) ?? 0

      setStats({
        members: members.count ?? 0,
        departments: departments.count ?? 0,
        events: events.count ?? 0,
        assets: assets.count ?? 0,
        income,
        expense,
      })
      setUpcoming((upcomingRes.data as ChurchEvent[]) ?? [])
      setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [profile?.role])

  const cards = [
    { label: 'Membres', value: stats.members, icon: Users, to: '/membres' },
    { label: 'Départements', value: stats.departments, icon: BuildingIcon, to: '/departements' },
    { label: 'Événements', value: stats.events, icon: CalendarDays, to: '/evenements' },
    { label: 'Patrimoine', value: stats.assets, icon: Church, to: '/patrimoine' },
  ]

  return (
    <div className="space-y-8">
      <div className="animate-rise">
        <h1 className="page-title">Tableau de bord</h1>
        <p className="page-subtitle">
          Bonjour {profile?.first_name || ''} — vue d&apos;ensemble du ministère
        </p>
      </div>

      {loading ? (
        <div className="panel p-10 text-center text-sm text-[var(--sea)]">Chargement…</div>
      ) : (
        <>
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
            {hasRole('ADMIN', 'PASTOR', 'TREASURER') && (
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
                <p className="mt-4 text-sm text-[var(--sea)]">
                  Solde :{' '}
                  <span className="font-semibold text-[var(--ink)]">
                    {formatCurrency(stats.income - stats.expense)}
                  </span>
                </p>
                <Link to="/tresorerie" className="btn-secondary mt-4">
                  Voir la trésorerie
                </Link>
              </section>
            )}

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
