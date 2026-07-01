import { ensureEnvFile, run } from './command.mjs';

ensureEnvFile();
run('npm', ['run', 'lint']);
run('npm', ['run', 'test']);
run('npm', ['run', 'test:e2e']);
run('npm', ['run', 'build']);
run('npx', ['prisma', 'validate']);

console.log('\nDeploy check passed.');
