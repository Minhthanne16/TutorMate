import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Client dùng anon key công khai. Mọi phân quyền nằm ở RLS trong DB.
 * KHÔNG bao giờ đưa service-role key vào frontend.
 */
export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-anon-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** Ném lỗi với thông điệp tiếng Việt dễ hiểu. */
export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(friendlyError(result.error.message))
  return result.data as T
}

export function friendlyError(message: string): string {
  if (message.includes('FREE_PLAN_LIMIT')) return 'Gói miễn phí tối đa 20 học sinh. Nâng cấp gói Pro để thêm học sinh.'
  if (message.includes('Invalid login credentials')) return 'Email hoặc mật khẩu không đúng.'
  if (message.includes('User already registered')) return 'Email này đã được đăng ký.'
  if (message.includes('duplicate key')) return 'Dữ liệu bị trùng, vui lòng kiểm tra lại.'
  if (message.includes('Failed to fetch')) return 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.'
  return message
}
