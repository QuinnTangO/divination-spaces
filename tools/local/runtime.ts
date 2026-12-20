import { createClient } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { Actions } from '../../server/src/actions';
import type { ActionsModule, Ctx, z } from './sdk';

const registry: ActionsModule = Actions;
export async function createLocalRuntime(url = 'file::memory:', services?: Pick<Ctx, 'inference' | 'tool'>) {
  const client = createClient({ url });
  const db = drizzle(client);
  await client.execute('PRAGMA foreign_keys = ON');
  await migrate(db, { migrationsFolder: './drizzle' });
  async function call<K extends keyof typeof Actions>(action: K, args: unknown) {
    if (!Object.hasOwn(registry, action)) throw new Error('未知操作');
    let invalidated = false;
    const ctx: Ctx = {
      db: <T extends Record<string, unknown>>() => db as unknown as LibSQLDatabase<T>,
      invalidateQueries() { invalidated = true; },
      inference: { async complete() { throw new Error('本地预览未接入 Muse 推理，请切换自定义模型或在 Muse 内使用。'); } },
      tool: { async web_search() { throw new Error('本地预览未接入 Muse 联网搜索。'); } },
      ...services,
    };
    const definition = registry[action]!;
    const input = definition.request.safeParse(args);
    if (!input.success) throw new Error('请求参数错误：' + input.error.issues[0]?.path.join('.'));
    const response = await definition.handler(ctx, input.data);
    const output = definition.response.safeParse(response);
    if (!output.success) throw new Error('返回数据格式错误：' + output.error.issues[0]?.path.join('.'));
    return { result: output.data as z.output<(typeof Actions)[K]['response']>, invalidated };
  }
  return { client, db, call };
}
