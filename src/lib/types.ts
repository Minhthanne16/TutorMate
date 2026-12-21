/**
 * Kiểu dữ liệu khớp với supabase/migrations.
 * Khi đã có Supabase project, có thể thay bằng type sinh tự động:
 *   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts
 */
import type { AttendanceStatus, FeeType } from './fee'
import type { ScheduleSlot } from './date'

export interface Profile {
  id: string
  display_name: string
  phone: string | null
  bank_bin: string | null
  bank_short_name: string | null
  account_no: string | null
  account_name: string | null
  plan: 'free' | 'pro'
  onboarded: boolean
  created_at: string
}

export interface ClassRow {
  id: string
  teacher_id: string
  name: string
  subject: string | null
  schedule: ScheduleSlot[]
  fee_type: FeeType
  fee_amount: number
  charge_absent: boolean
  archived_at: string | null
  created_at: string
}

export interface Student {
  id: string
  teacher_id: string
  code: string
  full_name: string
  parent_name: string | null
  parent_phone: string | null
  note: string | null
  archived_at: string | null
  created_at: string
}

export interface ClassStudent {
  class_id: string
  student_id: string
  joined_at: string
  left_at: string | null
  custom_fee: number | null
}

export interface Session {
  id: string
  teacher_id: string
  class_id: string
  date: string
  start_time: string
  status: 'held' | 'cancelled'
  attendance_taken: boolean
}

export interface Attendance {
  session_id: string
  student_id: string
  status: AttendanceStatus
}

export interface Invoice {
  id: string
  teacher_id: string
  student_id: string
  class_id: string
  period: string
  sessions_count: number
  amount: number
  adjustment: number
  note: string | null
  transfer_content: string
  status: 'unpaid' | 'paid'
  paid_at: string | null
  public_token: string
  created_at: string
}

export interface PublicInvoice {
  student_name: string
  class_name: string
  period: string
  sessions_count: number
  amount: number
  adjustment: number
  note: string | null
  transfer_content: string
  status: 'unpaid' | 'paid'
  paid_at: string | null
  teacher_name: string
  bank_short_name: string | null
  account_no: string | null
  account_name: string | null
  sessions: { date: string; status: AttendanceStatus }[]
}
