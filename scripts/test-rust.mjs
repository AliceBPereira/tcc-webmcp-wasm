import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

const manifests = ['engine/Cargo.toml', 'engine-chess/Cargo.toml'];

for (const manifest of manifests) {
  const result = spawnSync('cargo', ['test', '--manifest-path', manifest], {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
