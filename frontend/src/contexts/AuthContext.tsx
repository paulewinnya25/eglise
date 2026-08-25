import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { Profile, UserRole } from '@/types'
import toast from 'react-hot-toast'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (payload: {
    email: string
    password: string
    firstName: string
    lastName: string
    role: UserRole
  }) => Promise<void>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  hasRole: (...roles: UserRole[]) => boolean
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    console.error(error)
    return null
  }
  return data as Profile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session?.user) {
        const p = await fetchProfile(data.session.user.id)
        if (mounted) setProfile(p)
      }
      if (mounted) setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, next) => {
      setSession(next)
      if (next?.user) {
        const p = await fetchProfile(next.user.id)
        setProfile(p)
      } else {
        setProfile(null)
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          toast.error(error.message === 'Invalid login credentials'
            ? 'Email ou mot de passe incorrect'
            : error.message)
          throw error
        }
        toast.success('Connexion réussie')
      },
      async signUp({ email, password, firstName, lastName, role }) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: firstName,
              last_name: lastName,
              role,
            },
          },
        })
        if (error) {
          toast.error(error.message)
          throw error
        }
        // S'assurer que le rôle est bien enregistré sur le profil
        if (data.user?.id) {
          await supabase
            .from('profiles')
            .update({
              role,
              first_name: firstName,
              last_name: lastName,
            })
            .eq('id', data.user.id)
        }
        toast.success('Compte créé. Vous pouvez vous connecter.')
      },
      async signOut() {
        const { error } = await supabase.auth.signOut()
        if (error) {
          toast.error(error.message)
          throw error
        }
        setProfile(null)
      },
      async refreshProfile() {
        if (!session?.user) return
        const p = await fetchProfile(session.user.id)
        setProfile(p)
      },
      hasRole(...roles) {
        if (!profile) return false
        return roles.includes(profile.role)
      },
    }),
    [session, profile, loading]
  )

  return createElement(AuthContext.Provider, { value }, children)
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
