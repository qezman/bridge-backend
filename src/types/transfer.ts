export type TransferStatus = "pending" | "processing" | "completed";

export interface Recipient {
  name: string;
  bank: string;
  account_number: string;
}

export interface CreateTransferInput {
  amount: number;
  source_currency: string;
  target_currency: string;
  recipient: Recipient;
}

export interface Transfer {
  id: string;
  status: TransferStatus;
  amount: number;
  source_currency: string;
  target_currency: string;
  fx_rate: string;
  fee: number;
  recipient_receives: number;
  recipient: Recipient;
  created_at: string;
  region: string;
}

// pg returns bigint and numeric columns as strings
export interface TransferRow {
  id: string;
  idempotency_key: string;
  request_hash: string;
  amount: string;
  source_currency: string;
  target_currency: string;
  fx_rate: string;
  fee: string;
  recipient_receives: string;
  recipient_name: string;
  recipient_bank: string;
  recipient_account_number: string;
  region: string;
  created_at: Date;
}
