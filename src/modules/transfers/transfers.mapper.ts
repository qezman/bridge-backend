import { deriveStatus } from "../../lib/status.ts";
import type { Transfer, TransferRow } from "../../types/transfer.ts";

// "1950.000000" -> "1950", "16.200000" -> "16.2"
const trimDecimal = (value: string) =>
  value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;

// Internal columns (idempotency_key, request_hash) never leave the service
export function toTransfer(row: TransferRow, now = Date.now()): Transfer {
  return {
    id: row.id,
    status: deriveStatus(row.created_at, now),
    amount: Number(row.amount),
    source_currency: row.source_currency,
    target_currency: row.target_currency,
    fx_rate: trimDecimal(String(row.fx_rate)),
    fee: Number(row.fee),
    recipient_receives: Number(row.recipient_receives),
    recipient: {
      name: row.recipient_name,
      bank: row.recipient_bank,
      account_number: row.recipient_account_number,
    },
    created_at: new Date(row.created_at).toISOString(),
    region: row.region,
  };
}
