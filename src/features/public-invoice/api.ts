import { useQuery } from '@tanstack/react-query'
import type { PublicInvoice } from '@/lib/types'

/**
 * Gọi RPC get_public_invoice bằng fetch thay vì supabase-js: trang phụ huynh mở lần đầu trên 4G,
 * bỏ được ~100 KB gzip (auth/realtime/storage) mà trang này không dùng.
 */
export function usePublicInvoice(token: string) {
  return useQuery({
    queryKey: ['public-invoice', token],
    retry: 1,
    queryFn: async () => {
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/get_public_invoice`, {
        method: 'POST',
        headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      if (!res.ok) throw new Error('Không tải được hóa đơn. Kiểm tra mạng và thử lại.')
      return (await res.json()) as PublicInvoice | null
    },
  })
}
