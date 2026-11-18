'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authRequest } from '@/lib/api/client';
import { STAFF_ROLES, type User } from '@/lib/api/types';

async function fetchSession(): Promise<User | null> {
  const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
  if (!res.ok) throw new Error('Could not load your session');
  const body = await res.json();
  return (body.data as User | null) ?? null;
}

export function useSession() {
  const query = useQuery({ queryKey: ['session'], queryFn: fetchSession, staleTime: 60_000 });
  const user = query.data ?? null;
  return {
    user,
    isLoading: query.isLoading,
    isStaff: !!user && STAFF_ROLES.includes(user.role.name),
    refetch: query.refetch,
  };
}

export function useSignOut() {
  const client = useQueryClient();
  const router = useRouter();
  return async () => {
    await authRequest('logout');
    client.clear();
    router.replace('/login');
    router.refresh();
  };
}
