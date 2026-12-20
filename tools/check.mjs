// Local-only structural checks. This is not a Muse builder or publish command.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const bin = '.preview/deps/node_modules/.bin/';
if (!existsSync(bin + 'bun')) await import('./setup.mjs');
execFileSync(bin + 'tsc', ['-p', 'tsconfig.local.json'], { stdio: 'inherit' });
execFileSync(bin + 'bun', ['test', '--preload', './tools/local/register.ts', './tests', './server/src/domains'], { stdio: 'inherit' });
