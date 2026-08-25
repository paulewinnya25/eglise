import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Building2,
  CalendarDays,
  Church,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { cn, fullName } from '@/lib/utils'
import { ROLE_LABELS } from '@/types'

const links = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/membres', label: 'Membres', icon: Users },
  { to: '/departements', label: 'Départements', icon: Building2 },
  { to: '/evenements', label: 'Événements', icon: CalendarDays },
  { to: '/tresorerie', label: 'Trésorerie', icon: Wallet },
  { to: '/patrimoine', label: 'Patrimoine', icon: Church },
]

export function AppLayout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    await signOut()
    navigate('/login')
  }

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
          <div className="border-b border-white/10 px-5 py-6">
            <p className="font-display text-2xl font-semibold tracking-wide text-[var(--gold-soft)]">
              Ministère Abigail
            </p>
            <p className="mt-1 text-xs text-white/55">Gestion d&apos;église</p>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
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
                {profile ? ROLE_LABELS[profile.role] : '…'}
              </p>
            </div>
            <button onClick={handleLogout} className="btn-secondary w-full border-white/15 bg-white/5 text-white hover:bg-white/10">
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
            Bienvenue — administration du ministère
          </p>
          <p className="text-sm font-medium text-[var(--navy)] lg:hidden">Ministère Abigail</p>
          <div className="h-8 w-8 rounded-full bg-[var(--navy)] text-center text-xs leading-8 text-[var(--gold-soft)]">
            {(profile?.first_name?.[0] || 'A').toUpperCase()}
          </div>
        </header>

        <main className="px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
