import type { TransferStatus } from "../types/transfer.ts";

// No background workers: status is derived from the transfer's age on every read
export const STATUS_STAGES: readonly { status: TransferStatus; untilMs: number }[] = [
  { status: "pending", untilMs: 5_000 },
  { status: "processing", untilMs: 20_000 },
];

export function deriveStatus(createdAt: Date | string, now = Date.now()): TransferStatus {
  const elapsed = now - new Date(createdAt).getTime();
  const stage = STATUS_STAGES.find(({ untilMs }) => elapsed < untilMs);
  return stage ? stage.status : "completed";
}
