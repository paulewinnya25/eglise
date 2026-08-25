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

export interface Department {
  id: string
  name: string
  description: string | null
  color: string
  is_active: boolean
  created_at: string
  updated_at: string
  member_count?: number
}

export interface DepartmentMember {
  id: string
  user_id: string
  department_id: string
  position: string | null
  start_date: string
  end_date: string | null
  is_active: boolean
  profiles?: Profile
  departments?: Department
}

export interface ChurchEvent {
  id: string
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
  created_at: string
  updated_at: string
  departments?: Department | null
}

export interface Asset {
  id: string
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
