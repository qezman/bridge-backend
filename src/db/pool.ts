import pg, { type PoolConfig, type QueryResultRow } from "pg";

// What the app needs from Postgres, so tests can pass a fake
export interface Database {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[] }>;
  end(): Promise<void>;
  on?(event: "error", listener: (err: Error) => void): unknown;
}

// Small on purpose: five connections per task, so scaling out never exhausts the database
const POOL_DEFAULTS: PoolConfig = {
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 3_000,
  statement_timeout: 5_000,
  query_timeout: 6_000,
  application_name: "bridge",
};

export function createPool(connectionString: string, overrides: PoolConfig = {}) {
  return new pg.Pool({ connectionString, ...POOL_DEFAULTS, ...overrides });
}
