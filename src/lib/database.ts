import 'server-only';
import { randomUUID } from 'node:crypto';
import { readFile, rename, mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { State } from './model';
import { makeSeed } from './seed';
import { inMysqlTransaction, mysqlVersion, persistMysql, readMysql } from './mysql-store';

export const hosted = process.env.APP_MODE === 'mysql';
type Snapshot = { revision: number; data: State };
const directory = path.resolve(process.env.LOCAL_DATA_DIR || '.demo');
const filename = path.join(directory, 'state.json');
let initial: Snapshot | undefined;
let queue: Promise<unknown> = Promise.resolve();

function withLocalStore<T>(operation: () => Promise<T>) {
  const next = queue.then(operation);
  queue = next.catch(() => undefined);
  return next;
}

async function loadLocal(): Promise<Snapshot> {
  try {
    return JSON.parse(await readFile(filename, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    initial ??= { revision: 0, data: makeSeed() };
    return structuredClone(initial);
  }
}
export async function snapshot(): Promise<Snapshot> {
  return hosted ? inMysqlTransaction((connection) => readMysql(connection)) : withLocalStore(loadLocal);
}
export async function currentVersion() {
  return hosted ? mysqlVersion() : (await withLocalStore(loadLocal)).revision;
}

async function commitLocal(data: Snapshot) {
  await mkdir(directory, { recursive: true });
  const temp = path.join(directory, randomUUID() + '.tmp');
  try {
    await writeFile(temp, JSON.stringify(data));
    for (const delay of [12, 25, 50, 100]) {
      try {
        await rename(temp, filename);
        return;
      } catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
        if (process.platform !== 'win32' || !['EPERM', 'EACCES', 'EBUSY'].includes(code ?? '')) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
      }
    }
    await rename(temp, filename);
  } catch (error) {
    await unlink(temp).catch(() => undefined);
    throw error;
  }
}

export async function transaction<T>(change: (draft: State) => T): Promise<T> {
  if (!hosted) {
    return withLocalStore(async () => {
      const { data, revision } = await loadLocal();
      const result = change(data);
      await commitLocal({ revision: revision + 1, data });
      return result;
    });
  }
  return inMysqlTransaction(async (connection) => {
    const { data } = await readMysql(connection, true);
    const draft = structuredClone(data);
    const result = change(draft);
    await persistMysql(connection, data, draft);
    return result;
  });
}
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function rateLimit(draft: State, key: string, maximum: number, windowMs: number) {
  const now = Date.now();
  const entry = draft.limits[key];
  if (!entry || now - entry.time >= windowMs) {
    if (Object.keys(draft.limits).length > 400)
      for (const [id, item] of Object.entries(draft.limits))
        if (now - item.time > 86400000) delete draft.limits[id];
    draft.limits[key] = { time: now, hits: 1 };
  } else {
    if (entry.hits >= maximum) throw new Problem('Too many requests. Try again shortly.', 429);
    entry.hits++;
  }
}
