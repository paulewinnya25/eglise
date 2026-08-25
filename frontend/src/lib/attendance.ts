import { differenceInCalendarDays, parseISO } from 'date-fns'
import { supabase } from '@/lib/supabase'
import { fullName } from '@/lib/utils'
import type {
  AbsenceAlert,
  AttendanceRecord,
  Church,
  MemberAbsenceInfo,
  Profile,
} from '@/types'

export async function fetchChurchMembers(churchId: string): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('church_members')
    .select('user_id, profiles(*)')
    .eq('church_id', churchId)
    .eq('is_active', true)

  if (error) throw error
  return (data ?? [])
    .map((row) => row.profiles as unknown as Profile)
    .filter(Boolean)
}

export async function computeAbsences(
  church: Church,
  members: Profile[]
): Promise<MemberAbsenceInfo[]> {
  const { data, error } = await supabase
    .from('attendance_records')
    .select('member_id, status, created_at, events(start_date)')
    .eq('church_id', church.id)
    .eq('status', 'PRESENT')

  if (error) throw error

  const lastByMember = new Map<string, string>()
  for (const row of data ?? []) {
    const eventDate = (row.events as { start_date?: string } | null)?.start_date
    const when = eventDate || row.created_at
    const prev = lastByMember.get(row.member_id)
    if (!prev || when > prev) lastByMember.set(row.member_id, when)
  }

  const now = new Date()
  return members.map((member) => {
    const last = lastByMember.get(member.id) ?? null
    const daysSince = last ? differenceInCalendarDays(now, parseISO(last)) : null
    return {
      member,
      lastPresentAt: last,
      daysSince,
      neverAttended: !last,
    }
  })
}

export function isAbsentTooLong(info: MemberAbsenceInfo, thresholdDays: number) {
  if (info.neverAttended) return true
  return (info.daysSince ?? 0) >= thresholdDays
}

export async function syncAbsenceAlerts(church: Church, infos: MemberAbsenceInfo[]) {
  const threshold = church.absence_threshold_days || 14
  const absents = infos.filter((i) => isAbsentTooLong(i, threshold))

  for (const info of absents) {
    const days = info.neverAttended ? threshold : info.daysSince ?? threshold
    const message = info.neverAttended
      ? `${fullName(info.member.first_name, info.member.last_name)} n'a encore aucune présence enregistrée.`
      : `${fullName(info.member.first_name, info.member.last_name)} est absent(e) depuis ${days} jour(s) (seuil : ${threshold} j).`

    const { data: existing } = await supabase
      .from('absence_alerts')
      .select('id')
      .eq('church_id', church.id)
      .eq('member_id', info.member.id)
      .eq('status', 'OPEN')
      .maybeSingle()

    if (existing) {
      await supabase
        .from('absence_alerts')
        .update({
          days_absent: days,
          last_attendance_at: info.lastPresentAt,
          message,
        })
        .eq('id', existing.id)
    } else {
      await supabase.from('absence_alerts').insert({
        church_id: church.id,
        member_id: info.member.id,
        days_absent: days,
        last_attendance_at: info.lastPresentAt,
        message,
        status: 'OPEN',
        notified_roles: ['ADMIN', 'PASTOR', 'DEPARTMENT_HEAD'],
      })
    }
  }

  const { data: openAlerts } = await supabase
    .from('absence_alerts')
    .select('*, profiles(*)')
    .eq('church_id', church.id)
    .eq('status', 'OPEN')
    .order('created_at', { ascending: false })

  return (openAlerts as AbsenceAlert[]) ?? []
}

export async function saveAttendanceBatch(
  churchId: string,
  eventId: string,
  recordedBy: string,
  rows: { memberId: string; status: AttendanceRecord['status'] }[]
) {
  const payload = rows.map((r) => ({
    church_id: churchId,
    event_id: eventId,
    member_id: r.memberId,
    status: r.status,
    recorded_by: recordedBy,
  }))

  const { error } = await supabase.from('attendance_records').upsert(payload, {
    onConflict: 'event_id,member_id',
  })
  if (error) throw error
}

export function buildAbsenceAutoMessage(
  churchName: string,
  member: Profile,
  days: number | null,
  neverAttended: boolean
) {
  const name = fullName(member.first_name, member.last_name)
  if (neverAttended) {
    return `Bonjour ${name},\n\nNous avons remarqué que vous n'avez pas encore pu rejoindre nos réunions à ${churchName}. Vous nous manquez ! N'hésitez pas à nous dire si vous avez besoin d'accompagnement ou de prière.\n\nAvec affection,\nL'équipe pastorale`
  }
  return `Bonjour ${name},\n\nCela fait environ ${days} jour(s) que nous ne vous avons pas vu(e) aux réunions de ${churchName}. Nous pensons à vous et serions heureux de vous retrouver bientôt. Si une difficulté vous retient, nous sommes disponibles pour vous écouter.\n\nQue Dieu vous bénisse,\nL'équipe pastorale`
}
