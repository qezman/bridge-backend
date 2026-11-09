import type { Database } from "../../db/pool.ts";
import type { Recipient, TransferRow } from "../../types/transfer.ts";

const COLUMNS = `
  id, idempotency_key, request_hash, amount, source_currency, target_currency,
  fx_rate, fee, recipient_receives, recipient_name, recipient_bank,
  recipient_account_number, region, created_at`;

export interface NewTransfer {
  idempotencyKey: string;
  requestHash: string;
  amount: number;
  sourceCurrency: string;
  targetCurrency: string;
  fxRate: string;
  fee: number;
  recipientReceives: number;
  recipient: Recipient;
  region: string;
  createdAt?: Date;
}

export type TransfersRepository = ReturnType<typeof createTransfersRepository>;

// All SQL for the transfers table, parameterised
export function createTransfersRepository(db: Database) {
  return {
    // One statement, no check-then-insert: the UNIQUE constraint lets exactly one racing insert win
    async insertIfAbsent(transfer: NewTransfer) {
      const { rows } = await db.query<TransferRow>(
        `INSERT INTO transfers (
           idempotency_key, request_hash, amount, source_currency, target_currency,
           fx_rate, fee, recipient_receives, recipient_name, recipient_bank,
           recipient_account_number, region, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, COALESCE($13, now()))
         ON CONFLICT (idempotency_key) DO NOTHING
         RETURNING ${COLUMNS}`,
        [
          transfer.idempotencyKey,
          transfer.requestHash,
          transfer.amount,
          transfer.sourceCurrency,
          transfer.targetCurrency,
          transfer.fxRate,
          transfer.fee,
          transfer.recipientReceives,
          transfer.recipient.name,
          transfer.recipient.bank,
          transfer.recipient.account_number,
          transfer.region,
          transfer.createdAt ?? null,
        ],
      );
      return rows[0] ?? null;
    },

    async findByIdempotencyKey(idempotencyKey: string) {
      const { rows } = await db.query<TransferRow>(
        `SELECT ${COLUMNS} FROM transfers WHERE idempotency_key = $1`,
        [idempotencyKey],
      );
      return rows[0] ?? null;
    },

    async findById(id: string) {
      const { rows } = await db.query<TransferRow>(
        `SELECT ${COLUMNS} FROM transfers WHERE id = $1`,
        [id],
      );
      return rows[0] ?? null;
    },

    async listRecent(limit: number) {
      const { rows } = await db.query<TransferRow>(
        `SELECT ${COLUMNS} FROM transfers ORDER BY created_at DESC LIMIT $1`,
        [limit],
      );
      return rows;
    },
  };
}
