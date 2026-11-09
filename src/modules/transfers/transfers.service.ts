import { fingerprint } from "../../lib/fingerprint.ts";
import { HttpError, notFound, unprocessable } from "../../lib/http-error.ts";
import { quote } from "../../lib/pricing.ts";
import { isUuid } from "../../lib/uuid.ts";
import type { CreateTransferInput } from "../../types/transfer.ts";
import { toTransfer } from "./transfers.mapper.ts";
import type { TransfersRepository } from "./transfers.repository.ts";

const transferNotFound = () => notFound("transfer_not_found", "No transfer with that id.");

interface ServiceDeps {
  repository: TransfersRepository;
  region: string;
  clock?: () => number;
}

interface CreateCommand {
  idempotencyKey: string;
  input: CreateTransferInput;
  createdAt?: Date;
}

export type TransfersService = ReturnType<typeof createTransfersService>;

export function createTransfersService({ repository, region, clock = Date.now }: ServiceDeps) {
  return {
    // Same key and body is a replay; same key with a different body is a client error
    async create({ idempotencyKey, input, createdAt }: CreateCommand) {
      const requestHash = fingerprint(input);
      const { fxRate, fee, recipientReceives } = quote({
        amount: input.amount,
        source: input.source_currency,
        target: input.target_currency,
      });

      const inserted = await repository.insertIfAbsent({
        idempotencyKey,
        requestHash,
        amount: input.amount,
        sourceCurrency: input.source_currency,
        targetCurrency: input.target_currency,
        fxRate,
        fee,
        recipientReceives,
        recipient: input.recipient,
        region,
        createdAt,
      });
      if (inserted) return { transfer: toTransfer(inserted, clock()), replayed: false };

      const existing = await repository.findByIdempotencyKey(idempotencyKey);
      if (!existing) {
        throw new HttpError(409, "idempotency_conflict", "Retry the request.");
      }
      if (existing.request_hash !== requestHash) {
        throw unprocessable(
          "idempotency_key_reuse",
          "This Idempotency-Key was already used with a different request body.",
        );
      }
      return { transfer: toTransfer(existing, clock()), replayed: true };
    },

    async get(id: string) {
      if (!isUuid(id)) throw transferNotFound();
      const row = await repository.findById(id);
      if (!row) throw transferNotFound();
      return toTransfer(row, clock());
    },

    async listRecent(limit: number) {
      const now = clock();
      const rows = await repository.listRecent(limit);
      return rows.map((row) => toTransfer(row, now));
    },
  };
}
