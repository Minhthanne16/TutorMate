import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '@/lib/supabase'
import type { Profile } from '@/lib/types'
import { useAuth } from '@/features/auth/AuthProvider'

export const profileKey = ['profile'] as const

export function useProfile() {
  const { user } = useAuth()
  return useQuery({
    queryKey: profileKey,
    enabled: Boolean(user),
    queryFn: async () =>
      unwrap(await supabase.from('profiles').select('*').eq('id', user!.id).single()) as Profile,
  })
}

export type ProfileUpdate = Partial<
  Pick<Profile, 'display_name' | 'phone' | 'bank_bin' | 'bank_short_name' | 'account_no' | 'account_name' | 'onboarded'>
>

export function useUpdateProfile() {
  const qc = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (patch: ProfileUpdate) =>
      unwrap(await supabase.from('profiles').update(patch).eq('id', user!.id).select('*').single()) as Profile,
    onSuccess: (profile) => qc.setQueryData(profileKey, profile),
  })
}
