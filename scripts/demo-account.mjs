import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { databasePool, inMysqlTransaction, persistMysql, readMysql } from '../src/lib/mysql-store.ts';
import { makeSeed } from '../src/lib/seed.ts';

if (process.env.APP_MODE !== 'mysql') {
  console.info(
    'Local accounts are enabled by the passwords in .env.local. Run npm run demo:local to generate local settings.',
  );
  process.exit(0);
}
const pool = databasePool();
try {
  if (process.argv.includes('--migrate')) {
    const schema = await readFile(
      new URL('../database/migrations/001_platform.mysql.sql', import.meta.url),
      'utf8',
    );
    for (const statement of schema
      .split(/;\s*(?:\r?\n|$)/)
      .map((sql) => sql.trim())
      .filter(Boolean)) {
      await pool.query(statement);
    }
    console.info('MySQL migration applied.');
  } else {
    const accounts = ['Admin', 'Presenter', 'Viewer'].flatMap((role) => {
      const prefix = 'DEMO_' + role.toUpperCase();
      const email = process.env[prefix + '_EMAIL']?.trim().toLowerCase();
      const password = process.env[prefix + '_PASSWORD'];
      if (!email || !password) return [];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190)
        throw new Error(prefix + '_EMAIL is invalid.');
      if (password.length < 12 || password.length > 200)
        throw new Error(prefix + '_PASSWORD must contain 12–200 characters.');
      return [{ email, password, role }];
    });
    if (!accounts.some((account) => account.role === 'Admin'))
      throw new Error('Configure DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD before seeding.');
    if (new Set(accounts.map((account) => account.email)).size !== accounts.length)
      throw new Error('Use a different email address for each role.');
    await inMysqlTransaction(async (connection) => {
      const { data } = await readMysql(connection, true);
      if (!data.stores.length) {
        await persistMysql(connection, data, makeSeed());
        console.info('Seeded illustrative stores, sponsors, campaigns, and historical metrics.');
      }
      for (const account of accounts) {
        const [existing] = await connection.execute(
          'SELECT role FROM fm_staff WHERE email=? FOR UPDATE',
          [account.email],
        );
        if (existing.length) {
          if (existing[0].role !== account.role)
            throw new Error('An existing account has a different role. Use a separate demo email.');
          console.info(account.role + ' account already exists. Its settings were preserved.');
          continue;
        }
        const salt = randomBytes(16).toString('hex');
        const hash = salt + '.' + scryptSync(account.password, salt, 32).toString('hex');
        await connection.execute(
          'INSERT INTO fm_staff (id,email,name,role,password_hash) VALUES (?,?,?,?,?)',
          [randomUUID(), account.email, 'Demo ' + account.role, account.role, hash],
        );
        console.info(account.role + ' demonstration account created.');
      }
    });
  }
} finally {
  await pool.end();
}
