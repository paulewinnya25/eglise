import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, parseISO, isValid } from 'date-fns'
import { fr } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(value?: string | null, pattern = 'dd MMM yyyy') {
  if (!value) return '—'
  const date = typeof value === 'string' ? parseISO(value) : value
  if (!isValid(date)) return '—'
  return format(date, pattern, { locale: fr })
}

export function formatDateTime(value?: string | null) {
  return formatDate(value, "dd MMM yyyy 'à' HH:mm")
}

export function formatCurrency(amount?: number | null) {
  if (amount == null || Number.isNaN(Number(amount))) return '—'
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(Number(amount))
}

export function fullName(first?: string | null, last?: string | null) {
  return [first, last].filter(Boolean).join(' ') || 'Sans nom'
}
