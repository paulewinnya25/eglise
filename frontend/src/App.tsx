import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { RegisterPage } from '@/pages/RegisterPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { MembersPage } from '@/pages/MembersPage'
import { DepartmentsPage } from '@/pages/DepartmentsPage'
import { EventsPage } from '@/pages/EventsPage'
import { TreasuryPage } from '@/pages/TreasuryPage'
import { AssetsPage } from '@/pages/AssetsPage'
import { AttendancePage } from '@/pages/AttendancePage'
import { ChatPage } from '@/pages/ChatPage'
import { MyChurchesPage } from '@/pages/MyChurchesPage'
import { ModulesPage } from '@/pages/ModulesPage'
import type { ReactNode } from 'react'

function Protected({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[var(--navy)] border-t-transparent" />
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (loading) return null
  if (session) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />
      <Route
        path="/"
        element={
          <Protected>
            <AppLayout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="eglises" element={<MyChurchesPage />} />
        <Route path="membres" element={<MembersPage />} />
        <Route path="departements" element={<DepartmentsPage />} />
        <Route path="evenements" element={<EventsPage />} />
        <Route path="presences" element={<AttendancePage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="tresorerie" element={<TreasuryPage />} />
        <Route path="patrimoine" element={<AssetsPage />} />
        <Route path="modules" element={<ModulesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
