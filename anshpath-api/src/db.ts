import { DatabaseSync } from 'node:sqlite';

/** An error whose text is safe to show to the person using the panel. */
export class AppError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export const nowIso = () => new Date().toISOString();
export const inMins = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

type Where = Record<string, string | number | boolean | null | undefined | readonly (string | number)[]>;
interface FindOpts { limit?: number; order?: 'asc' | 'desc' }

/**
 * One kind of record (orders, partners...). Each row is a JSON document plus its id;
 * the fields we filter by get an index. SQLite runs inside this process, so a
 * change that touches several records is one transaction (see Db.tx).
 */
export class Coll<T extends { id: string }> {
  constructor(private sql: DatabaseSync, readonly name: string, indexes: string[]) {
    sql.exec(`CREATE TABLE IF NOT EXISTS "${name}" (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, data TEXT NOT NULL)`);
    for (const f of indexes) sql.exec(`CREATE INDEX IF NOT EXISTS "${name}_${f}" ON "${name}" (json_extract(data, '$.${f}'))`);
  }

  get(id: string | undefined): T | undefined {
    if (!id) return undefined;
    const r = this.sql.prepare(`SELECT data FROM "${this.name}" WHERE id = ?`).get(id) as { data: string } | undefined;
    return r && (JSON.parse(r.data) as T);
  }

  need(id: string | undefined, what = 'Record'): T {
    const r = this.get(id);
    if (!r) throw new AppError(`${what} not found`, 404);
    return r;
  }

  insert(doc: T): T {
    this.sql.prepare(`INSERT INTO "${this.name}" (id, data) VALUES (?, ?)`).run(doc.id, JSON.stringify(doc));
    return doc;
  }

  /** Save a changed record. Fails if it is gone, so a typo in an id never creates a half record. */
  save(doc: T): T {
    const r = this.sql.prepare(`UPDATE "${this.name}" SET data = ? WHERE id = ?`).run(JSON.stringify(doc), doc.id);
    if (!r.changes) throw new AppError('Record not found', 404);
    return doc;
  }

  remove(id: string) { this.sql.prepare(`DELETE FROM "${this.name}" WHERE id = ?`).run(id); }

  private where(w: Where) {
    const parts: string[] = []; const args: (string | number | null)[] = [];
    for (const [k, v] of Object.entries(w)) {
      if (!/^\w+$/.test(k)) throw new Error(`bad field ${k}`);
      // A filter that is undefined must never mean "everything": that would leak other tenants' rows.
      if (v === undefined) throw new Error(`filter ${this.name}.${k} is undefined`);
      const col = `json_extract(data, '$.${k}')`;
      if (v === null) parts.push(`${col} IS NULL`);
      else if (Array.isArray(v)) {
        if (!v.length) parts.push('0');
        else { parts.push(`${col} IN (${v.map(() => '?').join(',')})`); args.push(...v); }
      } else { parts.push(`${col} = ?`); args.push(typeof v === 'boolean' ? Number(v) : (v as string | number)); }
    }
    return { text: parts.length ? `WHERE ${parts.join(' AND ')}` : '', args };
  }

  /** Newest first unless asked otherwise. */
  find(w: Where = {}, o: FindOpts = {}): T[] {
    const { text, args } = this.where(w);
    const rows = this.sql.prepare(`SELECT data FROM "${this.name}" ${text} ORDER BY seq ${o.order === 'asc' ? 'ASC' : 'DESC'} LIMIT ?`).all(...args, o.limit ?? 5000) as { data: string }[];
    return rows.map((r) => JSON.parse(r.data) as T);
  }

  one(w: Where): T | undefined { return this.find(w, { limit: 1 })[0]; }

  count(w: Where = {}): number {
    const { text, args } = this.where(w);
    return (this.sql.prepare(`SELECT count(*) AS n FROM "${this.name}" ${text}`).get(...args) as { n: number }).n;
  }
}

export class Sql {
  readonly raw: DatabaseSync;
  private depth = 0;

  constructor(file: string) {
    this.raw = new DatabaseSync(file);
    this.raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');
    this.raw.exec('CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, n INTEGER NOT NULL)');
    this.raw.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
  }

  coll<T extends { id: string }>(name: string, ...indexes: string[]) { return new Coll<T>(this.raw, name, indexes); }

  /** All or nothing. The function must not await: SQLite work here is synchronous. */
  tx<R>(fn: () => R): R {
    if (this.depth) return fn();
    this.raw.exec('BEGIN IMMEDIATE');
    this.depth++;
    try {
      const r = fn();
      if (r instanceof Promise) throw new Error('tx() got an async function');
      this.raw.exec('COMMIT');
      return r;
    } catch (e) {
      this.raw.exec('ROLLBACK');
      throw e;
    } finally { this.depth--; }
  }

  /** Readable running numbers: AZ100001, AZ100002... */
  nextId(prefix: string, start = 1001): string {
    const r = this.raw.prepare('INSERT INTO counters (name, n) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET n = n + 1 RETURNING n').get(prefix, start) as { n: number };
    return `${prefix}${r.n}`;
  }

  getKv<T>(k: string, fallback: T): T {
    const r = this.raw.prepare('SELECT v FROM kv WHERE k = ?').get(k) as { v: string } | undefined;
    return r ? ({ ...fallback, ...JSON.parse(r.v) } as T) : fallback;
  }
  setKv(k: string, v: unknown) {
    this.raw.prepare('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').run(k, JSON.stringify(v));
  }
}
