import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { Church, ChurchMember, ChurchModule, ModuleKey, UserRole } from '@/types'
import toast from 'react-hot-toast'

interface ChurchContextValue {
  churches: Church[]
  myMemberships: ChurchMember[]
  church: Church | null
  membership: ChurchMember | null
  modules: ChurchModule[]
  loading: boolean
  setChurchId: (id: string) => void
  refresh: () => Promise<void>
  createChurch: (payload: {
    name: string
    slug: string
    city?: string
    description?: string
  }) => Promise<Church>
  hasRole: (...roles: UserRole[]) => boolean
  isModuleEnabled: (key: ModuleKey) => boolean
  toggleModule: (key: ModuleKey, enabled: boolean) => Promise<void>
}

const ChurchContext = createContext<ChurchContextValue | undefined>(undefined)
const STORAGE_KEY = 'active_church_id'

export function ChurchProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth()
  const [churches, setChurches] = useState<Church[]>([])
  const [myMemberships, setMyMemberships] = useState<ChurchMember[]>([])
  const [churchId, setChurchIdState] = useState<string | null>(
    () => localStorage.getItem(STORAGE_KEY)
  )
  const [membership, setMembership] = useState<ChurchMember | null>(null)
  const [modules, setModules] = useState<ChurchModule[]>([])
  const [loading, setLoading] = useState(true)

  const church = useMemo(
    () => churches.find((c) => c.id === churchId) ?? churches[0] ?? null,
    [churches, churchId]
  )

  async function refresh() {
    if (!user) {
      setChurches([])
      setMyMemberships([])
      setMembership(null)
      setModules([])
      setLoading(false)
      return
    }

    setLoading(true)
    const { data: memberships, error } = await supabase
      .from('church_members')
      .select('*, churches(*)')
      .eq('user_id', user.id)
      .eq('is_active', true)

    if (error) {
      console.error(error)
      setLoading(false)
      return
    }

    const rows = (memberships as ChurchMember[]) ?? []
    setMyMemberships(rows)

    const list = rows
      .map((m) => m.churches as unknown as Church)
      .filter(Boolean)

    setChurches(list)

    const activeId =
      (churchId && list.some((c) => c.id === churchId) && churchId) ||
      list[0]?.id ||
      null

    if (activeId && activeId !== churchId) {
      setChurchIdState(activeId)
      localStorage.setItem(STORAGE_KEY, activeId)
    }

    if (activeId) {
      const mine = (memberships ?? []).find((m) => m.church_id === activeId) as ChurchMember
      setMembership(mine ?? null)

      const { data: mods } = await supabase
        .from('church_modules')
        .select('*')
        .eq('church_id', activeId)
      setModules((mods as ChurchModule[]) ?? [])
    } else {
      setMembership(null)
      setModules([])
    }

    setLoading(false)
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useEffect(() => {
    if (!church?.id || !user) return
    ;(async () => {
      const { data: mem } = await supabase
        .from('church_members')
        .select('*')
        .eq('church_id', church.id)
        .eq('user_id', user.id)
        .maybeSingle()
      setMembership((mem as ChurchMember) ?? null)

      const { data: mods } = await supabase
        .from('church_modules')
        .select('*')
        .eq('church_id', church.id)
      setModules((mods as ChurchModule[]) ?? [])
    })()
  }, [church?.id, user?.id])

  const value = useMemo<ChurchContextValue>(
    () => ({
      churches,
      myMemberships,
      church,
      membership,
      modules,
      loading,
      setChurchId(id: string) {
        setChurchIdState(id)
        localStorage.setItem(STORAGE_KEY, id)
      },
      refresh,
      async createChurch({ name, slug, city, description }) {
        if (!user) throw new Error('Non connecté')

        const baseSlug =
          slug
            .trim()
            .toLowerCase()
            .replace(/\s+/g, '-')
            .replace(/[^a-z0-9-]/g, '')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '') || 'eglise'

        async function slugAvailable(candidate: string) {
          const { data } = await supabase
            .from('churches')
            .select('id')
            .eq('slug', candidate)
            .maybeSingle()
          return !data
        }

        let uniqueSlug = baseSlug
        if (!(await slugAvailable(uniqueSlug))) {
          for (let i = 2; i <= 50; i++) {
            const candidate = `${baseSlug}-${i}`
            if (await slugAvailable(candidate)) {
              uniqueSlug = candidate
              break
            }
          }
          if (uniqueSlug === baseSlug) {
            uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`
          }
        }

        const { data: inserted, error } = await supabase
          .from('churches')
          .insert({
            name: name.trim(),
            slug: uniqueSlug,
            city: city?.trim() || null,
            description: description?.trim() || null,
            created_by: user.id,
          })
          .select('id')
          .maybeSingle()

        if (error) {
          const msg =
            error.message.includes('schema cache') || error.message.includes('Could not find the table')
              ? 'Tables manquantes. Exécutez supabase/steps/FIX_churches_403.sql dans Supabase.'
              : error.message.includes('row-level security')
                ? 'RLS bloque la création. Exécutez supabase/steps/FIX_churches_403.sql puis réessayez.'
                : error.code === '23505' || error.message.includes('duplicate key')
                  ? 'Cet identifiant (slug) existe déjà. Modifiez le slug ou réessayez.'
                  : error.message
          toast.error(msg)
          throw error
        }

        let churchId = inserted?.id as string | undefined

        if (!churchId) {
          const { data: found } = await supabase
            .from('churches')
            .select('*')
            .eq('slug', uniqueSlug)
            .eq('created_by', user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
          churchId = found?.id
        }

        if (!churchId) {
          toast.error('Église créée mais illisible (RLS). Lancez FIX_churches_403.sql')
          throw new Error('Church created but not readable')
        }

        await supabase.from('church_members').upsert(
          {
            church_id: churchId,
            user_id: user.id,
            role: 'ADMIN',
            is_active: true,
          },
          { onConflict: 'church_id,user_id' }
        )

        const { data } = await supabase.from('churches').select('*').eq('id', churchId).single()

        if (profile && profile.role === 'MEMBER') {
          await supabase.from('profiles').update({ role: 'ADMIN' }).eq('id', user.id)
        }

        toast.success(
          uniqueSlug !== baseSlug
            ? `Église créée (identifiant : ${uniqueSlug})`
            : 'Église créée'
        )
        await refresh()
        setChurchIdState(churchId)
        localStorage.setItem(STORAGE_KEY, churchId)
        return (data ?? { id: churchId }) as Church
      },
      hasRole(...roles) {
        if (!membership) return false
        return roles.includes(membership.role)
      },
      isModuleEnabled(key) {
        const mod = modules.find((m) => m.module_key === key)
        return mod ? mod.enabled : true
      },
      async toggleModule(key, enabled) {
        if (!church) return
        const { error } = await supabase
          .from('church_modules')
          .upsert(
            { church_id: church.id, module_key: key, enabled },
            { onConflict: 'church_id,module_key' }
          )
        if (error) {
          toast.error(error.message)
          throw error
        }
        setModules((prev) => {
          const exists = prev.find((m) => m.module_key === key)
          if (exists) return prev.map((m) => (m.module_key === key ? { ...m, enabled } : m))
          return [
            ...prev,
            {
              id: crypto.randomUUID(),
              church_id: church.id,
              module_key: key,
              enabled,
              settings: {},
            },
          ]
        })
      },
    }),
    [churches, myMemberships, church, membership, modules, loading, user, profile]
  )

  return createElement(ChurchContext.Provider, { value }, children)
}

export function useChurch() {
  const ctx = useContext(ChurchContext)
  if (!ctx) throw new Error('useChurch must be used within ChurchProvider')
  return ctx
}
