import { addDays, format, parseISO } from 'date-fns'
import { vi } from 'date-fns/locale'

/** weekday theo JS Date.getDay(): 0 = Chủ nhật, 1 = Thứ 2 ... 6 = Thứ 7 */
export const WEEKDAYS = [
  { value: 1, short: 'T2', label: 'Thứ 2' },
  { value: 2, short: 'T3', label: 'Thứ 3' },
  { value: 3, short: 'T4', label: 'Thứ 4' },
  { value: 4, short: 'T5', label: 'Thứ 5' },
  { value: 5, short: 'T6', label: 'Thứ 6' },
  { value: 6, short: 'T7', label: 'Thứ 7' },
  { value: 0, short: 'CN', label: 'Chủ nhật' },
] as const

export interface ScheduleSlot {
  weekday: number
  start: string // "18:00"
  end: string // "19:30"
}

export function weekdayShort(weekday: number): string {
  return WEEKDAYS.find((w) => w.value === weekday)?.short ?? '?'
}

/** [{weekday:2,...},{weekday:4,...}] -> "T3, T5 · 18:00–19:30" */
export function describeSchedule(schedule: ScheduleSlot[]): string {
  if (schedule.length === 0) return 'Chưa có lịch'
  const sorted = [...schedule].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7))
  const sameTime = sorted.every((s) => s.start === sorted[0].start && s.end === sorted[0].end)
  if (sameTime) return `${sorted.map((s) => weekdayShort(s.weekday)).join(', ')} · ${sorted[0].start}–${sorted[0].end}`
  return sorted.map((s) => `${weekdayShort(s.weekday)} ${s.start}`).join(', ')
}

/** Ngày dạng "yyyy-MM-dd" theo giờ địa phương. */
export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

export function todayISO(): string {
  return toISODate(new Date())
}

/** "2026-12-21" -> "Thứ Hai, 21/12" */
export function formatDayLong(iso: string): string {
  const text = format(parseISO(iso), 'EEEE, dd/MM', { locale: vi })
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** "2026-12-21" -> "21/12" */
export function formatDayShort(iso: string): string {
  return format(parseISO(iso), 'dd/MM')
}

/** "18:00:00" -> "18:00" */
export function formatTime(time: string): string {
  return time.slice(0, 5)
}

export interface PlannedSession {
  date: string
  start: string
}

/** Sinh các buổi học theo lịch trong khoảng [from, from + days). */
export function planSessions(schedule: ScheduleSlot[], from: Date, days: number): PlannedSession[] {
  const result: PlannedSession[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i)
    for (const slot of schedule) {
      if (slot.weekday === day.getDay()) result.push({ date: toISODate(day), start: slot.start })
    }
  }
  return result.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
}

/** Kỳ hiện tại "yyyy-MM" */
export function currentPeriod(): string {
  return format(new Date(), 'yyyy-MM')
}

/** Ngày đầu và ngày cuối của kỳ "2026-12" */
export function periodRange(period: string): { from: string; to: string } {
  const [y, m] = period.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return { from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}` }
}

/** Danh sách 12 kỳ gần nhất, mới nhất trước */
export function recentPeriods(count = 12): string[] {
  const now = new Date()
  return Array.from({ length: count }, (_, i) => format(new Date(now.getFullYear(), now.getMonth() - i, 1), 'yyyy-MM'))
}
