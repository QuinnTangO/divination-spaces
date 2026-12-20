"""Create a single-Space Muse source bundle, never a copy of the worktree."""
from pathlib import Path
import json, re, tempfile, zipfile

root = Path(__file__).resolve().parent.parent
out = root / 'dist'
out.mkdir(exist_ok=True)
files = ['space.json', '.xmds-icon', 'icon.webp', 'package.json', 'bun.lock', 'bunfig.toml',
         'tsconfig.base.json', 'client/index.html', 'client/build.mjs', 'client/tsconfig.json',
         'server/tsconfig.json', 'tests/qizheng.golden.test.ts']
for name in ['client/src', 'server/src', 'shared', 'drizzle']:
    for path in sorted((root/name).rglob('*')):
        if path.is_file() and path.suffix in {'.ts', '.tsx', '.css', '.svg', '.sql', '.json'}:
            files.append(path.relative_to(root).as_posix())
with tempfile.NamedTemporaryFile(dir=out,suffix='.zip',delete=False) as tmp:
    archive = Path(tmp.name)
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as bundle:
    for file in files:
        path = root/file
        if not path.resolve().is_relative_to(root) or path.is_symlink():
            raise ValueError('Unexpected package path: '+file)
        if file == 'package.json':
            package = json.loads(path.read_text())
            for script in ['preview','check:local','setup:local','package:space']:
                package['scripts'].pop(script,None)
            bundle.writestr(file,json.dumps(package,ensure_ascii=False,indent=2)+'\n')
        else:
            bundle.write(path,file)
with zipfile.ZipFile(archive) as bundle:
    names = bundle.namelist()
    assert bundle.testzip() is None
    assert [n for n in names if n.endswith('space.json')] == ['space.json']
    assert json.loads(bundle.read('space.json'))['entry']=='client/dist/index.html'
    for file in names:
        assert not re.search(r'(node_modules|\.env|\.db\b|\.sqlite|\.preview|\.space-build|audits/|\.lrnev|^tools/)',file)
        if file.endswith(('.ts','.tsx','.css','.mjs')):
            source=bundle.read(file).decode()
            for rel in re.findall(r'''(?:from\s*|import\s*\(?\s*)["'](\.{1,2}/[^"']+)['"]''',source):
                base=(root/file).parent.joinpath(rel).resolve().relative_to(root).as_posix()
                if not any(base+suffix in names for suffix in ['', '.ts', '.tsx','/index.ts','/index.tsx']):
                    raise ValueError(f'Unresolved local import: {file} -> {rel}')
target=out/'divination-spaces-muse.zip'
archive.replace(target)
print('Verified:',target,len(names),'files, one root manifest, all local imports present')
