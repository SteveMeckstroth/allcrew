import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue, type SQLOutputValue, type StatementResultingChanges } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

function meta(changes: number, lastRowId: number): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: 0,
    rows_written: changes,
    last_row_id: lastRowId,
    changed_db: changes > 0,
    changes,
  };
}

function asCount(value: number | bigint): number {
  return typeof value === 'bigint' ? Number(value) : value;
}

function sqlArgs(values: unknown[]): SQLInputValue[] {
  return values.map((value) => {
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'bigint') {
      return value;
    }
    if (value instanceof Uint8Array) return value;
    throw new Error(`Unsupported SQL parameter ${typeof value}`);
  });
}

class SqliteStatement implements D1PreparedStatement {
  private readonly params: unknown[] = [];

  constructor(
    private readonly sqlite: DatabaseSync,
    private readonly sql: string,
    params: unknown[] = [],
  ) {
    this.params = params;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqliteStatement(this.sqlite, this.sql, values);
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const row = this.sqlite.prepare(this.sql).get(...sqlArgs(this.params));
    if (!row) return null;
    if (colName) {
      const value = row[colName];
      return (value ?? null) as T | null;
    }
    return row as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const result: StatementResultingChanges = this.sqlite.prepare(this.sql).run(...sqlArgs(this.params));
    return {
      success: true,
      results: [],
      meta: meta(asCount(result.changes), asCount(result.lastInsertRowid)),
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const results = this.sqlite.prepare(this.sql).all(...sqlArgs(this.params)) as T[];
    return { success: true, results, meta: meta(0, 0) };
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[] | [string[], ...T[]]> {
    const statement = this.sqlite.prepare(this.sql);
    const args = sqlArgs(this.params);
    if (options?.columnNames) {
      const columns = statement.columns().map((column) => column.name);
      const rows = statement.all(...args);
      const values = rows.map((row) => columns.map((column) => row[column])) as T[];
      return [columns, ...values];
    }
    return statement.all(...args).map((row) => Object.values(row)) as T[];
  }
}

class SqliteSession implements D1DatabaseSession {
  constructor(private readonly db: SqliteD1) {}

  prepare(query: string): D1PreparedStatement {
    return this.db.prepare(query);
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    return this.db.batch<T>(statements);
  }

  getBookmark(): string | null {
    return null;
  }
}

/** In-memory D1 binding backed by Node's SQLite, used to exercise the Worker against real SQL. */
export class SqliteD1 implements D1Database {
  readonly queries: string[] = [];

  constructor(private readonly sqlite: DatabaseSync) {}

  prepare(query: string): D1PreparedStatement {
    this.queries.push(query);
    return new SqliteStatement(this.sqlite, query);
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = [];
    for (const statement of statements) results.push(await statement.all<T>());
    return results;
  }

  async exec(query: string): Promise<D1ExecResult> {
    this.queries.push(query);
    this.sqlite.exec(query);
    return { count: 0, duration: 0 };
  }

  withSession(): D1DatabaseSession {
    return new SqliteSession(this);
  }

  async dump(): Promise<ArrayBuffer> {
    return new ArrayBuffer(0);
  }

  rows(sql: string): Record<string, SQLOutputValue>[] {
    return this.sqlite.prepare(sql).all();
  }

  close(): void {
    this.sqlite.close();
  }
}

export function openDatabase(): SqliteD1 {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  const directory = fileURLToPath(new URL('../../migrations/', import.meta.url));
  const files = readdirSync(directory)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  for (const file of files) {
    sqlite.exec(readFileSync(new URL(file, `file://${directory}`), 'utf8'));
  }
  return new SqliteD1(sqlite);
}

/** D1 binding whose queries fail, for the health check's disconnected path. */
export class UnavailableD1 implements D1Database {
  prepare(): D1PreparedStatement {
    throw new Error('d1 unavailable');
  }

  async batch<T = unknown>(_statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    throw new Error('d1 unavailable');
  }

  async exec(): Promise<D1ExecResult> {
    throw new Error('d1 unavailable');
  }

  withSession(): D1DatabaseSession {
    throw new Error('d1 unavailable');
  }

  async dump(): Promise<ArrayBuffer> {
    return new ArrayBuffer(0);
  }
}
