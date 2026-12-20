import type { z } from 'zod';
import type { ActionsModule } from './sdk';

// The native Muse macro adds platform form metadata. Keep useful name
// attributes and check field names, without importing server code in the UI.
export function actionFields<A extends ActionsModule>() {
  type Fields = { [K in keyof A]: { [F in keyof z.input<A[K]['request']>]-?: { name: string } } };
  return new Proxy({} as Fields, {
    get: (_, action) => new Proxy({}, {
      get: (_, field) => ({ name: String(action) + '.' + String(field) }),
    }),
  });
}
