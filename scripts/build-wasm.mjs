import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

const builds = [
  ['engine', 'tic_tac_toe_engine'],
  ['engine-chess', 'chess_engine'],
];

for (const [directory, outName] of builds) {
  const result = spawnSync(
    'wasm-pack',
    ['build', directory, '--target', 'bundler', '--out-dir', 'pkg', '--out-name', outName],
    {
      cwd: root,
      stdio: 'inherit',
      shell: true,
    },
  );

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
