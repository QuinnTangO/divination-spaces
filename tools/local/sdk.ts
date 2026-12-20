// Only the local TypeScript config and preview bundler resolve this file.
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { z } from 'zod';
export { z };

export interface Ctx {
  db<T extends Record<string, unknown>>(): LibSQLDatabase<T>;
  invalidateQueries(): void;
  inference: {
    complete<S extends z.ZodType>(prompt: string, options: {
      schema: S; system?: string; timeout_secs?: number;
    }): Promise<z.output<S>>;
  };
  tool: { web_search(query: string): Promise<{
    content: { results: { title: string; url: string; snippet?: string }[] };
  }> };
}

type Action<I extends z.ZodType, O extends z.ZodType> = {
  description: string;
  request: I;
  response: O;
  handler(ctx: Ctx, args: z.output<I>): Promise<z.input<O>>;
};
export type ActionsModule = Record<string, Action<z.ZodType, z.ZodType>>;
export function defineAction<I extends z.ZodType, O extends z.ZodType>(definition: Action<I, O>) {
  return definition;
}
