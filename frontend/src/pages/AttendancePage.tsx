import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Bell, MessageSquareText, UserX } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useChurch } from '@/contexts/ChurchContext'
import {
  buildAbsenceAutoMessage,
  computeAbsences,
  fetchChurchMembers,
  isAbsentTooLong,
  saveAttendanceBatch,
  syncAbsenceAlerts,
} from '@/lib/attendance'
import { formatDate, fullName } from '@/lib/utils'
import { supabase } from '@/lib/supabase'
import {
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
  type ChurchEvent,
  type AbsenceAlert,
  type MemberAbsenceInfo,
  type Profile,
} from '@/types'

export function AttendancePage() {
  const { user } = useAuth()
  const { church, hasRole, isModuleEnabled } = useChurch()
  const canEdit = hasRole('ADMIN', 'PASTOR', 'DEPARTMENT_HEAD')
  const [members, setMembers] = useState<Profile[]>([])
  const [events, setEvents] = useState<ChurchEvent[]>([])
  const [eventId, setEventId] = useState('')
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({})
  const [absences, setAbsences] = useState<MemberAbsenceInfo[]>([])
  const [alerts, setAlerts] = useState<AbsenceAlert[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!church || !isModuleEnabled('attendance')) return
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const [mems, evRes] = await Promise.all([
          fetchChurchMembers(church!.id),
          supabase
            .from('events')
            .select('*')
            .eq('church_id', church!.id)
            .eq('is_active', true)
            .order('start_date', { ascending: false })
            .limit(30),
        ])
        if (cancelled) return
        setMembers(mems)
        setEvents((evRes.data as ChurchEvent[]) ?? [])
        if (evRes.data?.[0]) setEventId(evRes.data[0].id)

        const infos = await computeAbsences(church!, mems)
        setAbsences(infos)
        if (canEdit) {
          const synced = await syncAbsenceAlerts(church!, infos)
          setAlerts(synced)
        }
      } catch (e) {
        console.error(e)
        toast.error('Impossible de charger les présences')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [church?.id, canEdit, isModuleEnabled])

  useEffect(() => {
    if (!eventId || !church) return
    ;(async () => {
      const { data } = await supabase
        .from('attendance_records')
        .select('*')
        .eq('event_id', eventId)
      const next: Record<string, AttendanceStatus> = {}
      for (const m of members) next[m.id] = 'ABSENT'
      for (const row of data ?? []) {
        next[row.member_id] = row.status as AttendanceStatus
      }
      setMarks(next)
    })()
  }, [eventId, members, church?.id])

  const overdue = useMemo(() => {
    if (!church) return []
    return absences.filter((a) => isAbsentTooLong(a, church.absence_threshold_days))
  }, [absences, church])

  if (!isModuleEnabled('attendance')) {
    return <div className="panel p-8 text-center text-sm">Module Présences désactivé.</div>
  }

  async function saveMarks() {
    if (!church || !user || !eventId) return
    try {
      await saveAttendanceBatch(
        church.id,
        eventId,
        user.id,
        Object.entries(marks).map(([memberId, status]) => ({ memberId, status }))
      )
      toast.success('Présences enregistrées')
      const infos = await computeAbsences(church, members)
      setAbsences(infos)
      const synced = await syncAbsenceAlerts(church, infos)
      setAlerts(synced)
    } catch (e) {
      console.error(e)
      toast.error("Erreur lors de l'enregistrement")
    }
  }

  async function sendAutoMessages() {
    if (!church || !user || !isModuleEnabled('chat')) {
      toast.error('Activez le module Chat')
      return
    }
    let count = 0
    for (const info of overdue) {
      const body = buildAbsenceAutoMessage(
        church.name,
        info.member,
        info.daysSince,
        info.neverAttended
      )
      const { data: thread, error } = await supabase
        .from('chat_threads')
        .insert({
          church_id: church.id,
          title: `Relance — ${fullName(info.member.first_name, info.member.last_name)}`,
          thread_type: 'absence',
          member_id: info.member.id,
          created_by: user.id,
          is_auto: true,
        })
        .select('*')
        .single()

      if (error || !thread) continue

      await supabase.from('chat_messages').insert({
        thread_id: thread.id,
        church_id: church.id,
        sender_id: user.id,
        body,
        is_auto: true,
      })
      count++
    }
    toast.success(`${count} message(s) automatique(s) généré(s)`)
  }

  async function ackAlert(id: string) {
    const { error } = await supabase
      .from('absence_alerts')
      .update({ status: 'ACKNOWLEDGED' })
      .eq('id', id)
    if (error) toast.error(error.message)
    else setAlerts((prev) => prev.filter((a) => a.id !== id))
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">Présences & absences</h1>
          <p className="page-subtitle">
            Suivi des réunions · alerte après {church?.absence_threshold_days ?? 14} jours
          </p>
        </div>
        {canEdit && overdue.length > 0 && (
          <button className="btn-primary" onClick={sendAutoMessages}>
            <MessageSquareText size={16} />
            Messages auto aux absents ({overdue.length})
          </button>
        )}
      </div>

      {loading ? (
        <div className="panel p-8 text-center text-sm">Chargement…</div>
      ) : (
        <>
          {alerts.length > 0 && (
            <section className="panel border-amber-200/80 bg-amber-50/50 p-4">
              <div className="mb-3 flex items-center gap-2 text-amber-900">
                <Bell size={18} />
                <h2 className="font-semibold">Alertes responsables ({alerts.length})</h2>
              </div>
              <div className="space-y-2">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-col gap-2 rounded-xl bg-white/80 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm">{a.message}</p>
                    {canEdit && (
                      <button className="btn-secondary py-1 text-xs" onClick={() => ackAlert(a.id)}>
                        Accuser réception
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="panel p-4">
            <div className="mb-4 flex items-center gap-2">
              <UserX size={18} className="text-[var(--gold)]" />
              <h2 className="font-display text-2xl font-semibold">Membres absents trop longtemps</h2>
            </div>
            {overdue.length === 0 ? (
              <p className="text-sm text-[var(--sea)]">Aucune absence critique pour le moment.</p>
            ) : (
              <div className="divide-y divide-[var(--line)]">
                {overdue.map((info) => (
                  <div key={info.member.id} className="flex justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-medium">
                        {fullName(info.member.first_name, info.member.last_name)}
                      </p>
                      <p className="text-xs text-[var(--sea)]">{info.member.email}</p>
                    </div>
                    <p className="text-xs text-rose-700">
                      {info.neverAttended
                        ? 'Jamais présent'
                        : `${info.daysSince} j · dernière : ${formatDate(info.lastPresentAt)}`}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {canEdit && (
            <section className="panel p-4">
              <h2 className="font-display text-2xl font-semibold">Pointer une réunion</h2>
              <div className="mt-3 max-w-md">
                <label className="label">Événement / réunion</label>
                <select
                  className="input"
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                >
                  {events.length === 0 && <option value="">Aucun événement</option>}
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} — {formatDate(ev.start_date)}
                    </option>
                  ))}
                </select>
              </div>

              {eventId && (
                <>
                  <div className="mt-4 max-h-96 overflow-y-auto divide-y divide-[var(--line)]">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <p className="text-sm font-medium">
                          {fullName(m.first_name, m.last_name)}
                        </p>
                        <select
                          className="input max-w-[180px]"
                          value={marks[m.id] || 'ABSENT'}
                          onChange={(e) =>
                            setMarks({ ...marks, [m.id]: e.target.value as AttendanceStatus })
                          }
                        >
                          {Object.entries(ATTENDANCE_STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                  <button className="btn-primary mt-4" onClick={saveMarks}>
                    Enregistrer les présences
                  </button>
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}
