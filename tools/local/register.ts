// Alias only the SDK during local Bun tests; never change the real package.
import { mock } from 'bun:test';
import * as sdk from './sdk';
mock.module('@hatch/space-sdk', () => sdk);
mock.module('@hatch/space-sdk/client', () => import('./client'));
mock.module('@hatch/space-sdk/fields', () => import('./fields'));
