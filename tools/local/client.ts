import { QueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import type { ActionsModule } from './sdk';

export const spaceQueryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
export function SafeAreaTopScrim(_props: { backgroundColor?: string }) { return null; }
export type ApiRequest<T, K extends keyof T> = T[K] extends (args: infer A) => unknown ? A : never;
export type ApiResponse<T, K extends keyof T> = T[K] extends (...args: never[]) => Promise<infer R> ? R : never;

export function createActionClient<A extends ActionsModule>() {
  type Client = { [K in keyof A]: (args: z.input<A[K]['request']>) => Promise<z.output<A[K]['response']>> };
  return new Proxy({} as Client, {
    get: (_, action) => async (args: unknown) => {
      const res = await fetch('./actions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, args }),
      });
      const data = await res.json() as { error?: string; invalidated?: boolean; result?: unknown };
      if (!res.ok) throw new Error(data.error || '操作失败，请重试');
      if (data.invalidated) void spaceQueryClient.invalidateQueries();
      return data.result;
    },
  });
}
