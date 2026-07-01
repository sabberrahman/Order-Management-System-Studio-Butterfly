import { execFileSync } from 'node:child_process';
import { existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

export function run(command, args = []) {
  execFileSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

export function ensureEnvFile() {
  const envPath = join(process.cwd(), '.env');
  const examplePath = join(process.cwd(), '.env.example');

  if (!existsSync(envPath)) {
    copyFileSync(examplePath, envPath);
    console.log('Created .env from .env.example');
  }
}

