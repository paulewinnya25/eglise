import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'
import { supabase } from '@/lib/supabase'
import { formatDateTime, fullName } from '@/lib/utils'
import type { ChatMessage, ChatThread } from '@/types'

export function ChatPage() {
  const { user, profile } = useAuth()
  const { church, isModuleEnabled, hasRole } = useChurch()
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [body, setBody] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [loading, setLoading] = useState(true)

  async function loadThreads() {
    if (!church) return
    setLoading(true)
    const { data, error } = await supabase
      .from('chat_threads')
      .select('*, profiles:member_id(*)')
      .eq('church_id', church.id)
      .order('created_at', { ascending: false })
    if (error) toast.error(error.message)
    else {
      setThreads((data as ChatThread[]) ?? [])
      if (!activeId && data?.[0]) setActiveId(data[0].id)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (church && isModuleEnabled('chat')) loadThreads()
  }, [church?.id])

  useEffect(() => {
    if (!activeId) return
    ;(async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*, profiles:sender_id(first_name, last_name)')
        .eq('thread_id', activeId)
        .order('created_at', { ascending: true })
      if (error) toast.error(error.message)
      else setMessages((data as ChatMessage[]) ?? [])
    })()
  }, [activeId])

  if (!isModuleEnabled('chat')) {
    return <div className="panel p-8 text-center text-sm">Module Chat désactivé.</div>
  }

  async function createThread(e: FormEvent) {
    e.preventDefault()
    if (!church || !user || !newTitle.trim()) return
    const { data, error } = await supabase
      .from('chat_threads')
      .insert({
        church_id: church.id,
        title: newTitle.trim(),
        thread_type: 'general',
        created_by: user.id,
        is_auto: false,
      })
      .select('*')
      .single()
    if (error) toast.error(error.message)
    else {
      setNewTitle('')
      setActiveId(data.id)
      loadThreads()
    }
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault()
    if (!church || !user || !activeId || !body.trim()) return
    const { error } = await supabase.from('chat_messages').insert({
      thread_id: activeId,
      church_id: church.id,
      sender_id: user.id,
      body: body.trim(),
      is_auto: false,
    })
    if (error) toast.error(error.message)
    else {
      setBody('')
      const { data } = await supabase
        .from('chat_messages')
        .select('*, profiles:sender_id(first_name, last_name)')
        .eq('thread_id', activeId)
        .order('created_at', { ascending: true })
      setMessages((data as ChatMessage[]) ?? [])
    }
  }

  const active = threads.find((t) => t.id === activeId)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Chat & messages</h1>
        <p className="page-subtitle">
          Conversations, annonces et messages automatiques aux absents
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="panel flex max-h-[70vh] flex-col overflow-hidden">
          {(hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD') || true) && (
            <form onSubmit={createThread} className="border-b border-[var(--line)] p-3">
              <input
                className="input"
                placeholder="Nouvelle conversation…"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </form>
          )}
          <div className="flex-1 overflow-y-auto">
            {loading && <p className="p-4 text-sm text-[var(--sea)]">Chargement…</p>}
            {!loading && threads.length === 0 && (
              <p className="p-4 text-sm text-[var(--sea)]">Aucune conversation.</p>
            )}
            {threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveId(t.id)}
                className={`block w-full border-b border-[var(--line)] px-3 py-3 text-left text-sm transition ${
                  activeId === t.id ? 'bg-[var(--sand)]' : 'hover:bg-white/60'
                }`}
              >
                <p className="font-medium">{t.title}</p>
                <p className="text-xs text-[var(--sea)]">
                  {t.is_auto ? 'Auto · absence' : t.thread_type} · {formatDateTime(t.created_at)}
                </p>
              </button>
            ))}
          </div>
        </aside>

        <section className="panel flex max-h-[70vh] flex-col overflow-hidden">
          {!active ? (
            <p className="m-auto p-8 text-sm text-[var(--sea)]">Sélectionnez une conversation.</p>
          ) : (
            <>
              <div className="border-b border-[var(--line)] px-4 py-3">
                <p className="font-medium">{active.title}</p>
                {active.is_auto && (
                  <p className="text-xs text-amber-700">Message généré automatiquement</p>
                )}
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((m) => {
                  const mine = m.sender_id === user?.id
                  const sender = m.profiles as { first_name?: string; last_name?: string } | undefined
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap ${
                        mine
                          ? 'ml-auto bg-[var(--navy)] text-white'
                          : m.is_auto
                            ? 'bg-amber-50 text-amber-950'
                            : 'bg-[var(--sand)]'
                      }`}
                    >
                      <p className="mb-1 text-[10px] opacity-70">
                        {m.is_auto
                          ? 'Bot absences'
                          : fullName(sender?.first_name, sender?.last_name) ||
                            fullName(profile?.first_name, profile?.last_name)}{' '}
                        · {formatDateTime(m.created_at)}
                      </p>
                      {m.body}
                    </div>
                  )
                })}
              </div>
              <form onSubmit={sendMessage} className="flex gap-2 border-t border-[var(--line)] p-3">
                <input
                  className="input"
                  placeholder="Écrire un message…"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                <button type="submit" className="btn-primary shrink-0">
                  Envoyer
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
