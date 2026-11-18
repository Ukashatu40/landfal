'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, type ApiResult } from './client';
import { errorMessage } from './errors';

type Query = Record<string, string | number | boolean | undefined | null>;

/** GET a collection or single resource; `data`/`meta` are already unwrapped from the envelope. */
export function useApiQuery<T>(
  key: QueryKey,
  path: string | null,
  query?: Query,
  options?: { enabled?: boolean; staleTime?: number },
) {
  return useQuery<ApiResult<T>>({
    queryKey: [...key, path, query ?? {}],
    queryFn: () => api.get<T>(path as string, query),
    enabled: path !== null && (options?.enabled ?? true),
    staleTime: options?.staleTime,
  });
}

interface MutationConfig<TData, TVars> extends Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'> {
  /** Toast shown on success. */
  success?: string;
  /** Query keys (prefixes) to refetch afterwards. */
  invalidate?: QueryKey[];
}

/** Mutation with consistent success/error toasts and cache invalidation. */
export function useApiMutation<TVars = void, TData = unknown>(
  fn: (vars: TVars) => Promise<TData>,
  { success, invalidate, onSuccess, onError, ...rest }: MutationConfig<TData, TVars> = {},
) {
  const client = useQueryClient();
  return useMutation<TData, Error, TVars>({
    ...rest,
    mutationFn: fn,
    onSuccess: async (data, vars, ctx, meta) => {
      if (success) toast.success(success);
      await Promise.all((invalidate ?? []).map((queryKey) => client.invalidateQueries({ queryKey })));
      await onSuccess?.(data, vars, ctx, meta);
    },
    onError: (error, vars, ctx, meta) => {
      toast.error(errorMessage(error));
      onError?.(error, vars, ctx, meta);
    },
  });
}
