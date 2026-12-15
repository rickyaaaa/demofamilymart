import { randomBytes } from 'node:crypto';
import { access, writeFile } from 'node:fs/promises';

const environment = new URL('../.env.local', import.meta.url);
try {
  await access(environment);
  console.info('.env.local already exists. Its settings and credentials were preserved.');
  process.exit(0);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const values = [
  'APP_MODE=local',
  'APP_PUBLIC_URL=http://localhost:3000',
  'LOCAL_SHOW_RESET_LINK=true',
  'APP_SECRET=' + randomBytes(32).toString('hex'),
];
for (const role of ['ADMIN', 'PRESENTER', 'VIEWER']) {
  values.push('DEMO_' + role + '_EMAIL=' + role.toLowerCase() + '@familymart.demo');
  values.push('DEMO_' + role + '_PASSWORD=' + randomBytes(18).toString('base64url'));
}
await writeFile(environment, values.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
console.info(
  'Created .env.local with unique demo passwords. Open this file to sign in as an Admin, Presenter or Viewer.',
);
