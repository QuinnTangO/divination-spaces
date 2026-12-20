// The Muse SDK is mounted by the platform. Never install a replacement into
// the production package or edit its lockfile during a local preview.
import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const dir = '.preview/deps';
mkdirSync(dir, { recursive: true });
const dependencies = {
  ...manifest.dependencies, ...manifest.devDependencies,
  bun: manifest.packageManager.split('@')[1],
  '@tailwindcss/cli': manifest.devDependencies.tailwindcss,
  '@libsql/client': '0.14.0', esbuild: '0.25.12',
};
delete dependencies['@hatch/space-sdk'];
writeFileSync(dir + '/package.json', JSON.stringify({ private: true, dependencies }, null, 2) + '\n');
execFileSync('npm', ['install', '--no-fund', '--no-audit', '--legacy-peer-deps'], { cwd: dir, stdio: 'inherit' });
if (!existsSync('node_modules')) symlinkSync(dir + '/node_modules', 'node_modules', 'dir');
if (realpathSync('node_modules') !== realpathSync(dir + '/node_modules')) {
  console.warn('Existing node_modules retained; ensure app dependencies are installed there.');
}
console.log('Ready: node tools/check.mjs or node tools/preview.mjs');
