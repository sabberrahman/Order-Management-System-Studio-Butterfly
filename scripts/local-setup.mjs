import { ensureEnvFile, run } from './command.mjs';

ensureEnvFile();
run('docker', ['compose', 'up', '-d']);
run('npx', ['prisma', 'generate']);
run('npx', ['prisma', 'migrate', 'deploy']);
run('npm', ['run', 'prisma:seed']);

console.log('\nLocal setup complete. Run npm run start:dev or npm run local:dev.');

