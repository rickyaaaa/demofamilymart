import 'server-only';
import mysql, { type Pool, type PoolConnection, type RowDataPacket } from 'mysql2/promise';
import type { Profile, State } from './model';

let activePool: Pool | undefined;
export function databasePool() {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL } = process.env;
  if (!DB_USER || !DB_NAME || DB_PASSWORD === undefined)
    throw new Error('Configure the MySQL connection before starting the workspace.');
  activePool ??= mysql.createPool({
    host: DB_HOST || '127.0.0.1',
    port: Number(DB_PORT || 3306),
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    charset: 'utf8mb4',
    connectionLimit: 4,
    maxIdle: 2,
    connectTimeout: 10000,
    waitForConnections: true,
    queueLimit: 60,
    ...(DB_SSL === 'true' ? { ssl: { rejectUnauthorized: true } } : {}),
  });
  return activePool;
}
type RecordData = Record<string, unknown>;
type Row = RowDataPacket & { id: string; document: string | RecordData };
type WorkspaceRow = RowDataPacket & {
  revision: number;
  settings: string | State['settings'];
  rate_limits: string | State['limits'];
};
const parse = <T>(value: unknown) =>
  typeof value === 'string' ? (JSON.parse(value) as T) : (value as T);
type Collection =
  | 'stores'
  | 'sponsors'
  | 'campaigns'
  | 'sessions'
  | 'vouchers'
  | 'events'
  | 'history'
  | 'assets'
  | 'audit';
type Layout = {
  key: Collection;
  table: string;
  order?: string;
  columns?: string[];
  values?: (row: RecordData) => unknown[];
  remove?: boolean;
};
const map: Layout[] = [
  { key: 'stores', table: 'fm_stores', columns: ['store_code'], values: (r) => [r.code] },
  { key: 'sponsors', table: 'fm_sponsors' },
  { key: 'campaigns', table: 'fm_campaigns', columns: ['sponsor_id'], values: (r) => [r.sponsor] },
  {
    key: 'sessions',
    table: 'fm_customer_sessions',
    order: 'opened_at',
    columns: ['store_id', 'campaign_id', 'opened_at', 'attempt_visitor'],
    values: (r) => [r.store, r.campaign || null, r.opened, r.gameStarted ? r.visitor : null],
    remove: true,
  },
  {
    key: 'vouchers',
    table: 'fm_vouchers',
    order: 'issued_at',
    columns: ['voucher_code', 'session_id', 'campaign_id', 'voucher_status', 'issued_at'],
    values: (r) => [r.code, r.session, r.campaign, r.status, r.issued],
    remove: true,
  },
  {
    key: 'events',
    table: 'fm_analytics_events',
    order: 'occurred_at',
    columns: ['session_id', 'store_id', 'campaign_id', 'occurred_at'],
    values: (r) => [r.session, r.store, r.campaign || null, r.at],
    remove: true,
  },
  {
    key: 'history',
    table: 'fm_historical_daily',
    columns: ['store_id', 'sample_date'],
    values: (r) => [r.store, r.date],
  },
  { key: 'assets', table: 'fm_campaign_assets', remove: true },
  {
    key: 'audit',
    table: 'fm_audit_logs',
    order: 'occurred_at',
    columns: ['occurred_at'],
    values: (r) => [r.at],
  },
];
const rowId = (row: RecordData) => String(row.id ?? String(row.date) + ':' + String(row.store));
function sqlValue(value: unknown) {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value;
  throw new Error('An indexed MySQL column received unsupported data.');
}
export async function inMysqlTransaction<T>(operation: (connection: PoolConnection) => Promise<T>) {
  const connection = await databasePool().getConnection();
  try {
    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await connection.beginTransaction();
    const result = await operation(connection);
    await connection.commit();
    return result;
  } catch (e) {
    await connection.rollback().catch(() => undefined);
    throw e;
  } finally {
    connection.release();
  }
}
export async function readMysql(
  connection: PoolConnection,
  locked = false,
): Promise<{ revision: number; data: State }> {
  const [rows] = await connection.query<WorkspaceRow[]>(
    'SELECT revision, settings, rate_limits FROM fm_workspace WHERE id=1' +
      (locked ? ' FOR UPDATE' : ''),
  );
  const workspace = rows[0];
  if (!workspace) throw new Error('Apply the MySQL platform migration first.');
  const collections: Partial<Record<Collection, unknown[]>> = {};
  for (const { key, table, order } of map) {
    const [items] = await connection.query<Row[]>(
      'SELECT id, document FROM ' + table + ' ORDER BY ' + (order ? order + ', ' : '') + 'id',
    );
    collections[key] = items.map((item) => parse(item.document));
  }
  return {
    revision: Number(workspace.revision),
    data: {
      ...collections,
      settings: parse(workspace.settings),
      limits: parse(workspace.rate_limits),
      resets: {},
      passwords: {},
    } as State,
  };
}
function records(data: State, key: Collection) {
  return new Map((data[key] as unknown as RecordData[]).map((row) => [rowId(row), row]));
}
export async function persistMysql(connection: PoolConnection, previous: State, next: State) {
  let changed = JSON.stringify(previous.settings) !== JSON.stringify(next.settings);
  for (const layout of map) {
    const prior = records(previous, layout.key);
    const columns = ['id', ...(layout.columns ?? []), 'document'];
    for (const [id, row] of records(next, layout.key)) {
      const document = JSON.stringify(row);
      if (JSON.stringify(prior.get(id)) === document) continue;
      const values = [...(layout.values?.(row) ?? []).map(sqlValue), document];
      if (prior.has(id)) {
        const changedColumns = columns
          .slice(1)
          .map((column) => column + '=?')
          .join(',');
        await connection.execute('UPDATE ' + layout.table + ' SET ' + changedColumns + ' WHERE id=?', [
          ...values,
          id,
        ]);
      } else {
        await connection.execute(
          'INSERT INTO ' +
            layout.table +
            ' (' +
            columns.join(',') +
            ') VALUES (' +
            columns.map(() => '?').join(',') +
            ')',
          [id, ...values],
        );
      }
      changed = true;
    }
  }
  for (const layout of [...map].reverse().filter((entry) => entry.remove)) {
    const current = records(next, layout.key);
    for (const id of records(previous, layout.key).keys()) {
      if (current.has(id)) continue;
      await connection.execute('DELETE FROM ' + layout.table + ' WHERE id=?', [id]);
      changed = true;
    }
  }
  const limitsChanged = JSON.stringify(previous.limits) !== JSON.stringify(next.limits);
  if (changed || limitsChanged)
    await connection.execute(
      'UPDATE fm_workspace SET settings=?, rate_limits=?, revision=revision+? WHERE id=1',
      [JSON.stringify(next.settings), JSON.stringify(next.limits), changed ? 1 : 0],
    );
}
export async function mysqlVersion() {
  const [rows] = await databasePool().query<(RowDataPacket & { revision: number })[]>(
    'SELECT revision FROM fm_workspace WHERE id=1',
  );
  return Number(rows[0]?.revision ?? 0);
}

export type StaffAccount = Profile & { password_hash: string };
export async function findMysqlStaff(field: 'id' | 'email', value: string) {
  const [rows] = await databasePool().execute<(RowDataPacket & StaffAccount)[]>(
    'SELECT id,email,name,role,password_hash FROM fm_staff WHERE ' +
      field +
      '=? AND active=TRUE LIMIT 1',
    [value],
  );
  return rows[0] as StaffAccount | undefined;
}
export async function issueMysqlReset(staff: string, token: string, expires: number) {
  await inMysqlTransaction(async (conn) => {
    await conn.execute('SELECT id FROM fm_staff WHERE id=? FOR UPDATE', [staff]);
    await conn.execute('DELETE FROM fm_password_resets WHERE staff_id=? OR expires_at<=?', [
      staff,
      Date.now(),
    ]);
    await conn.execute('INSERT INTO fm_password_resets (token,staff_id,expires_at) VALUES (?,?,?)', [
      token,
      staff,
      expires,
    ]);
  });
}
export async function redeemMysqlReset(token: string, hash: string) {
  return inMysqlTransaction(async (conn) => {
    type ResetRow = RowDataPacket & { staff_id: string };
    const predicate = 'SELECT staff_id FROM fm_password_resets WHERE token=? AND expires_at>?';
    const [pending] = await conn.execute<ResetRow[]>(predicate, [token, Date.now()]);
    const account = pending[0];
    if (!account) return false;
    await conn.execute('SELECT id FROM fm_staff WHERE id=? FOR UPDATE', [account.staff_id]);
    const [current] = await conn.execute<ResetRow[]>(predicate + ' FOR UPDATE', [token, Date.now()]);
    if (current[0]?.staff_id !== account.staff_id) return false;
    await conn.execute('UPDATE fm_staff SET password_hash=? WHERE id=?', [hash, account.staff_id]);
    await conn.execute('DELETE FROM fm_password_resets WHERE staff_id=?', [account.staff_id]);
    return true;
  });
}
export async function saveMysqlMedia(filename: string, contentType: string, media: Buffer) {
  await databasePool().execute('INSERT INTO fm_media (filename,content_type,media) VALUES (?,?,?)', [
    filename,
    contentType,
    media,
  ]);
}
export async function readMysqlMedia(filename: string) {
  const [rows] = await databasePool().execute<(RowDataPacket & { media: Buffer })[]>(
    'SELECT media FROM fm_media WHERE filename=?',
    [filename],
  );
  return rows[0]?.media;
}
export async function dropMysqlMedia(filename: string) {
  await databasePool().execute('DELETE FROM fm_media WHERE filename=?', [filename]);
}
