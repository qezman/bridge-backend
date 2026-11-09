// HTTP tests against a fake pool, so they need no database and can simulate a read-only replica
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { QueryResultRow } from "pg";
import { buildApp } from "../src/app.ts";
import type { Database } from "../src/db/pool.ts";

const config = { region: "eu-west-1" };

type QueryHandler = (text: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;

function fakePool(handler: QueryHandler) {
  const calls: unknown[][] = [];
  const pool: Database = {
    async query<R extends QueryResultRow>(text: string, values?: unknown[]) {
      calls.push([text, values]);
      return (await handler(text, values)) as { rows: R[] };
    },
    async end() {},
  };
  return { pool, calls };
}

const readOnlyError = () =>
  Object.assign(new Error("cannot execute INSERT in a read-only transaction"), {
    code: "25006",
  });

const validBody = {
  amount: 10_000,
  source_currency: "GBP",
  target_currency: "NGN",
  recipient: { name: "Ada Obi", bank: "Access Bank", account_number: "0123456789" },
};

async function setup(handler: QueryHandler = async () => ({ rows: [] })) {
  const { pool, calls } = fakePool(handler);
  const app = await buildApp({ config, pool, publicDir: "/nonexistent", logger: false });
  return { app, calls };
}

test("GET /health is shallow and returns the region", async () => {
  const { app, calls } = await setup(async () => {
    throw new Error("database is down");
  });
  const res = await app.inject("/health");
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { status: "ok", region: "eu-west-1" });
  assert.equal(res.headers["x-served-by-region"], "eu-west-1");
  assert.equal(calls.length, 0, "health must not touch the database");
});

test("GET /health/deep reports read_only on a replica", async () => {
  const { app } = await setup(async () => ({ rows: [{ in_recovery: true, read_only: "on" }] }));
  const res = await app.inject("/health/deep");
  assert.deepEqual(res.json(), { db: "read_only", served_by_region: "eu-west-1" });
});

test("GET /health/deep reports down when the database is unreachable", async () => {
  const { app } = await setup(async () => {
    throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  });
  const res = await app.inject("/health/deep");
  assert.equal(res.json().db, "down");
});

test("POST /transfers without an Idempotency-Key is a 400", async () => {
  const { app } = await setup();
  const res = await app.inject({ method: "POST", url: "/transfers", payload: validBody });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().error.code, "idempotency_key_required");
  assert.equal(res.json().served_by_region, "eu-west-1");
});

test("an amount sent as a string is rejected, not coerced", async () => {
  const { app } = await setup();
  const res = await app.inject({
    method: "POST",
    url: "/transfers",
    headers: { "idempotency-key": randomUUID() },
    payload: { ...validBody, amount: "10000" },
  });
  assert.equal(res.statusCode, 400);
  assert.equal(res.json().error.code, "validation_failed");
});

test("a write on a read-only replica becomes 503 read_only_mode", async () => {
  const { app } = await setup(async () => {
    throw readOnlyError();
  });
  const res = await app.inject({
    method: "POST",
    url: "/transfers",
    headers: { "idempotency-key": randomUUID() },
    payload: validBody,
  });
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().error.code, "read_only_mode");
  assert.equal(res.headers["retry-after"], "30");
  assert.equal(res.headers["x-served-by-region"], "eu-west-1");
});

test("an unknown transfer id is a 404, including malformed ids", async () => {
  const { app } = await setup();
  for (const id of [randomUUID(), "not-a-uuid"]) {
    const res = await app.inject(`/transfers/${id}`);
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error.code, "transfer_not_found");
  }
});

test("unknown API routes return a JSON 404 with the region", async () => {
  const { app } = await setup();
  const res = await app.inject("/nope");
  assert.equal(res.statusCode, 404);
  assert.equal(res.json().served_by_region, "eu-west-1");
});
