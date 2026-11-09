// Adds a few completed transfers; fixed idempotency keys make repeat runs insert nothing
import { createPool } from "../src/db/pool.ts";
import { createTransfersRepository } from "../src/modules/transfers/transfers.repository.ts";
import { createTransfersService } from "../src/modules/transfers/transfers.service.ts";
import type { CreateTransferInput } from "../src/types/transfer.ts";

const HOUR = 3_600_000;

const SAMPLES: { key: string; hoursAgo: number; input: CreateTransferInput }[] = [
  {
    key: "5e3b7c1a-0000-4000-8000-000000000001",
    hoursAgo: 2,
    input: {
      amount: 15_000,
      source_currency: "GBP",
      target_currency: "NGN",
      recipient: { name: "Adaeze Okafor", bank: "Access Bank", account_number: "0123456789" },
    },
  },
  {
    key: "5e3b7c1a-0000-4000-8000-000000000002",
    hoursAgo: 26,
    input: {
      amount: 25_000,
      source_currency: "USD",
      target_currency: "GHS",
      recipient: { name: "Kwame Mensah", bank: "GCB Bank", account_number: "1029384756123" },
    },
  },
  {
    key: "5e3b7c1a-0000-4000-8000-000000000003",
    hoursAgo: 75,
    input: {
      amount: 8_000,
      source_currency: "GBP",
      target_currency: "KES",
      recipient: { name: "Wanjiku Kamau", bank: "Equity Bank", account_number: "0450291837" },
    },
  },
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const pool = createPool(process.env.DATABASE_URL, { max: 1 });
  const service = createTransfersService({
    repository: createTransfersRepository(pool),
    region: process.env.AWS_REGION_NAME || "local",
  });

  try {
    for (const { key, hoursAgo, input } of SAMPLES) {
      const createdAt = new Date(Date.now() - hoursAgo * HOUR);
      const { replayed } = await service.create({ idempotencyKey: key, input, createdAt });
      console.log(`${replayed ? "exists " : "created"} ${input.recipient.name}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error("seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
