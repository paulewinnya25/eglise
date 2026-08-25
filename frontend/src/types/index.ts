export type UserRole = 'ADMIN' | 'PASTOR' | 'TREASURER' | 'DEPARTMENT_HEAD' | 'MEMBER'
export type EventType = 'SERVICE' | 'CONFERENCE' | 'MEETING' | 'CELEBRATION' | 'OUTREACH' | 'OTHER'
export type EventStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'POSTPONED'
export type AssetCategory = 'BUILDING' | 'VEHICLE' | 'EQUIPMENT' | 'FURNITURE' | 'TECHNOLOGY' | 'OTHER'
export type AssetCondition = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'NEEDS_REPAIR'
export type TreasuryRecordType = 'INCOME' | 'EXPENSE'
export type TreasuryCategory =
  | 'OFFERINGS'
  | 'TITHES'
  | 'DONATIONS'
  | 'PROJECTS'
  | 'UTILITIES'
  | 'MAINTENANCE'
  | 'SALARIES'
  | 'OTHER'
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE'
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'
export type ModuleKey =
  | 'members'
  | 'departments'
  | 'events'
  | 'treasury'
  | 'assets'
  | 'attendance'
  | 'chat'
  | 'invitations'

export const MODULE_LABELS: Record<ModuleKey, string> = {
  members: 'Membres',
  departments: 'Départements',
  events: 'Événements',
  treasury: 'Trésorerie',
  assets: 'Patrimoine',
  attendance: 'Présences & absences',
  chat: 'Chat & messages',
  invitations: 'Invitations & visuels',
}

export const ALL_MODULES: ModuleKey[] = [
  'members',
  'departments',
  'events',
  'treasury',
  'assets',
  'attendance',
  'chat',
  'invitations',
]

export interface Profile {
  id: string
  email: string
  first_name: string
  last_name: string
  role: UserRole
  phone: string | null
  address: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Church {
  id: string
  name: string
  slug: string
  description: string | null
  city: string | null
  country: string | null
  logo_url: string | null
  primary_color: string
  accent_color: string
  absence_threshold_days: number
  is_active: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface ChurchMember {
  id: string
  church_id: string
  user_id: string
  role: UserRole
  is_active: boolean
  joined_at: string
  profiles?: Profile
  churches?: Church
}

export interface ChurchModule {
  id: string
  church_id: string
  module_key: ModuleKey
  enabled: boolean
  settings: Record<string, unknown>
}

export interface Department {
  id: string
  church_id?: string | null
  name: string
  description: string | null
  color: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface VisualTextLayer {
  id: string
  text: string
  x: number
  y: number
  size: number
  color: string
  align?: 'left' | 'center'
}

export interface VisualImageLayer {
  id: string
  src: string
  x: number
  y: number
  width: number
  height: number
  opacity?: number
}

export interface EventVisualData {
  theme: string
  headline: string
  subtitle: string
  dateLabel: string
  locationLabel: string
  invitationText: string
  primary: string
  accent: string
  backgroundImage?: string
  overlayOpacity?: number
  layout?: 'classic' | 'photo_banner' | 'centered'
  extraTexts?: VisualTextLayer[]
  extraImages?: VisualImageLayer[]
  customBackground?: string | null
}

export interface ChurchEvent {
  id: string
  church_id?: string | null
  title: string
  description: string | null
  start_date: string
  end_date: string | null
  location: string | null
  event_type: EventType
  department_id: string | null
  created_by: string
  estimated_cost: number | null
  actual_cost: number | null
  max_attendees: number | null
  status: EventStatus
  is_active: boolean
  invitation_message?: string | null
  visual_data?: EventVisualData | null
  visual_theme?: string | null
  created_at: string
  updated_at: string
  departments?: Department | null
}

export interface Asset {
  id: string
  church_id?: string | null
  name: string
  description: string | null
  category: AssetCategory
  value: number | null
  purchase_date: string | null
  location: string | null
  condition: AssetCondition
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TreasuryRecord {
  id: string
  church_id?: string | null
  type: TreasuryRecordType
  amount: number
  description: string
  category: TreasuryCategory
  date: string
  user_id: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AttendanceRecord {
  id: string
  church_id: string
  event_id: string
  member_id: string
  status: AttendanceStatus
  notes: string | null
  recorded_by: string | null
  created_at: string
  profiles?: Profile
  events?: ChurchEvent
}

export interface AbsenceAlert {
  id: string
  church_id: string
  member_id: string
  days_absent: number
  last_attendance_at: string | null
  message: string
  status: AlertStatus
  notified_roles: string[]
  created_at: string
  profiles?: Profile
}

export interface ChatThread {
  id: string
  church_id: string
  title: string
  thread_type: string
  member_id: string | null
  created_by: string | null
  is_auto: boolean
  created_at: string
  profiles?: Profile
}

export interface ChatMessage {
  id: string
  thread_id: string
  church_id: string
  sender_id: string | null
  body: string
  is_auto: boolean
  created_at: string
  profiles?: Profile
}

export interface MemberAbsenceInfo {
  member: Profile
  lastPresentAt: string | null
  daysSince: number | null
  neverAttended: boolean
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrateur',
  PASTOR: 'Pasteur',
  TREASURER: 'Trésorier',
  DEPARTMENT_HEAD: 'Responsable',
  MEMBER: 'Membre',
}

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  SERVICE: 'Culte',
  CONFERENCE: 'Conférence',
  MEETING: 'Réunion',
  CELEBRATION: 'Célébration',
  OUTREACH: 'Évangélisation',
  OTHER: 'Autre',
}

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  PLANNED: 'Planifié',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminé',
  CANCELLED: 'Annulé',
  POSTPONED: 'Reporté',
}

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  BUILDING: 'Bâtiment',
  VEHICLE: 'Véhicule',
  EQUIPMENT: 'Équipement',
  FURNITURE: 'Mobilier',
  TECHNOLOGY: 'Technologie',
  OTHER: 'Autre',
}

export const ASSET_CONDITION_LABELS: Record<AssetCondition, string> = {
  EXCELLENT: 'Excellent',
  GOOD: 'Bon',
  FAIR: 'Correct',
  POOR: 'Mauvais',
  NEEDS_REPAIR: 'À réparer',
}

export const TREASURY_CATEGORY_LABELS: Record<TreasuryCategory, string> = {
  OFFERINGS: 'Offrandes',
  TITHES: 'Dîmes',
  DONATIONS: 'Dons',
  PROJECTS: 'Projets',
  UTILITIES: 'Charges',
  MAINTENANCE: 'Entretien',
  SALARIES: 'Salaires',
  OTHER: 'Autre',
}

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Présent',
  ABSENT: 'Absent',
  EXCUSED: 'Excusé',
  LATE: 'En retard',
}
