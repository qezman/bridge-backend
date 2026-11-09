// Proves idempotency against a running server: replays, key reuse, a 10-way race, and exactly one row per key
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createPool } from "../src/db/pool.ts";
import type { CreateTransferInput } from "../src/types/transfer.ts";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const PARALLEL_REQUESTS = 10;

const body = (overrides: Partial<CreateTransferInput> = {}): CreateTransferInput => ({
  amount: 10_000,
  source_currency: "GBP",
  target_currency: "NGN",
  recipient: { name: "Ada Obi", bank: "Access Bank", account_number: "0123456789" },
  ...overrides,
});

async function postTransfer(payload: CreateTransferInput, key?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (key) headers["idempotency-key"] = key;
  const res = await fetch(`${BASE_URL}/transfers`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return { status: res.status, headers: res.headers, json: (await res.json()) as ApiBody };
}

interface ApiBody {
  id?: string;
  created_at?: string;
  error?: { code: string };
}

let passed = 0;
async function check(name: string, fn: () => Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  ok  ${name}`);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required to count rows in the database");
  }
  const pool = createPool(process.env.DATABASE_URL, { max: 1 });
  const countRows = async (key: string) => {
    const { rows } = await pool.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM transfers WHERE idempotency_key = $1",
      [key],
    );
    return rows[0]?.n ?? 0;
  };

  console.log(`Testing idempotency against ${BASE_URL}\n`);
  const key = randomUUID();
  let first: Awaited<ReturnType<typeof postTransfer>> | undefined;

  try {
    await check("first request creates the transfer (201)", async () => {
      first = await postTransfer(body(), key);
      assert.equal(first.status, 201, JSON.stringify(first.json));
      assert.ok(first.json.id);
      assert.ok(first.headers.get("x-served-by-region"));
    });

    await check("replay returns the same transfer (200, Idempotent-Replay: true)", async () => {
      const replay = await postTransfer(body(), key);
      assert.ok(first);
      assert.equal(replay.status, 200);
      assert.equal(replay.headers.get("idempotent-replay"), "true");
      assert.equal(replay.json.id, first.json.id);
      assert.equal(replay.json.created_at, first.json.created_at);
    });

    await check("same key with a different body is rejected (422)", async () => {
      const reuse = await postTransfer(body({ amount: 20_000 }), key);
      assert.equal(reuse.status, 422);
      assert.equal(reuse.json.error?.code, "idempotency_key_reuse");
    });

    await check("a missing Idempotency-Key is rejected (400)", async () => {
      const missing = await postTransfer(body());
      assert.equal(missing.status, 400);
      assert.equal(missing.json.error?.code, "idempotency_key_required");
    });

    await check("exactly one row exists for the key", async () => {
      assert.equal(await countRows(key), 1);
    });

    const raceKey = randomUUID();
    await check(`${PARALLEL_REQUESTS} simultaneous requests create one transfer`, async () => {
      const results = await Promise.all(
        Array.from({ length: PARALLEL_REQUESTS }, () => postTransfer(body(), raceKey)),
      );
      const statuses = results.map((r) => r.status).sort();
      assert.equal(statuses.filter((s) => s === 201).length, 1, `statuses: ${statuses}`);
      assert.equal(statuses.filter((s) => s === 200).length, PARALLEL_REQUESTS - 1);
      assert.equal(new Set(results.map((r) => r.json.id)).size, 1);
      assert.equal(await countRows(raceKey), 1);
    });

    console.log(`\n${passed} checks passed. One key, one transfer, one row.`);
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(`\nFAILED: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
