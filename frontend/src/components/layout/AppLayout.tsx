import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BellRing,
  Building2,
  CalendarDays,
  Church,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Settings2,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { FormEvent, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'
import { cn, fullName } from '@/lib/utils'
import { ROLE_LABELS, type ModuleKey } from '@/types'
import { Modal } from '@/components/ui/Modal'

const navItems: {
  to: string
  label: string
  icon: typeof LayoutDashboard
  end?: boolean
  module?: ModuleKey
  adminOnly?: boolean
  always?: boolean
}[] = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/eglises', label: 'Mes églises', icon: Building2, always: true },
  { to: '/membres', label: 'Membres', icon: Users, module: 'members' },
  { to: '/departements', label: 'Départements', icon: Building2, module: 'departments' },
  { to: '/evenements', label: 'Événements', icon: CalendarDays, module: 'events' },
  { to: '/presences', label: 'Présences', icon: BellRing, module: 'attendance' },
  { to: '/chat', label: 'Chat', icon: MessageCircle, module: 'chat' },
  { to: '/tresorerie', label: 'Trésorerie', icon: Wallet, module: 'treasury' },
  { to: '/patrimoine', label: 'Patrimoine', icon: Church, module: 'assets' },
  { to: '/modules', label: 'Modules', icon: Settings2, adminOnly: true },
]

export function AppLayout() {
  const { profile, signOut } = useAuth()
  const { church, churches, loading, setChurchId, createChurch, isModuleEnabled, hasRole, membership } =
    useChurch()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ name: '', slug: '', city: '' })

  async function handleLogout() {
    await signOut()
    navigate('/login')
  }

  async function onCreateChurch(e: FormEvent) {
    e.preventDefault()
    try {
      await createChurch(form)
      setCreateOpen(false)
      setForm({ name: '', slug: '', city: '' })
      navigate('/eglises')
    } catch {
      //
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--navy)] border-t-transparent" />
      </div>
    )
  }

  if (!church && location.pathname !== '/eglises') {
    return <Navigate to="/eglises" replace />
  }

  const links = navItems.filter((item) => {
    if (item.always) return true
    if (!church) return false
    if (item.adminOnly && !hasRole('ADMIN')) return false
    if (item.module && !isModuleEnabled(item.module)) return false
    return true
  })

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-[260px] transform border-r bg-[var(--ink)] text-white transition lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{ borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <div className="flex h-full flex-col">
          <div className="border-b border-white/10 px-4 py-5">
            <p className="font-display text-xl font-semibold tracking-wide text-[var(--gold-soft)]">
              {church?.name || 'Mes églises'}
            </p>
            <p className="mt-1 text-xs text-white/55">Multi-églises · modulable</p>
            {churches.length > 0 && (
              <select
                className="mt-3 w-full rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-xs text-white outline-none"
                value={church?.id || ''}
                onChange={(e) => setChurchId(e.target.value)}
              >
                {churches.map((c) => (
                  <option key={c.id} value={c.id} className="text-black">
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-white/15 px-2 py-1.5 text-xs text-white/80 hover:bg-white/5"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={12} /> Nouvelle église
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition',
                    isActive
                      ? 'bg-white/10 text-[var(--gold-soft)]'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                  )
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="border-t border-white/10 p-4">
            <div className="mb-3">
              <p className="truncate text-sm font-medium">
                {fullName(profile?.first_name, profile?.last_name)}
              </p>
              <p className="text-xs text-white/50">
                {membership ? ROLE_LABELS[membership.role] : '…'}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="btn-secondary w-full border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              <LogOut size={16} />
              Déconnexion
            </button>
          </div>
        </div>
      </aside>

      {open && (
        <button
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          aria-label="Fermer le menu"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--line)] bg-white/70 px-4 py-3 backdrop-blur lg:px-8">
          <button
            className="rounded-lg p-2 text-[var(--navy)] lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Ouvrir le menu"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <p className="hidden text-sm text-[var(--sea)] lg:block">
            {church?.city ? `${church.name} · ${church.city}` : church?.name || 'Sélectionnez une église'}
          </p>
          <p className="text-sm font-medium text-[var(--navy)] lg:hidden">
            {church?.name || 'Mes églises'}
          </p>
          <div className="h-8 w-8 rounded-full bg-[var(--navy)] text-center text-xs leading-8 text-[var(--gold-soft)]">
            {(profile?.first_name?.[0] || 'A').toUpperCase()}
          </div>
        </header>

        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>

      <Modal open={createOpen} title="Ajouter une église" onClose={() => setCreateOpen(false)}>
        <form onSubmit={onCreateChurch} className="space-y-3">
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
                  slug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
                })
              }
            />
          </div>
          <div>
            <label className="label">Slug</label>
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
          <button type="submit" className="btn-primary w-full">
            Créer
          </button>
        </form>
      </Modal>
    </div>
  )
}
