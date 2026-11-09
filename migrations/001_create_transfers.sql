-- Safe to re-run (IF NOT EXISTS): there is no bookkeeping table, transfers is the only table

CREATE TABLE IF NOT EXISTS transfers (
  id                       uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key          uuid          NOT NULL,
  request_hash             char(64)      NOT NULL,
  amount                   bigint        NOT NULL CHECK (amount > 0),
  source_currency          char(3)       NOT NULL,
  target_currency          char(3)       NOT NULL,
  fx_rate                  numeric(18,6) NOT NULL CHECK (fx_rate > 0),
  fee                      bigint        NOT NULL CHECK (fee >= 0),
  recipient_receives       bigint        NOT NULL CHECK (recipient_receives > 0),
  recipient_name           text          NOT NULL,
  recipient_bank           text          NOT NULL,
  recipient_account_number text          NOT NULL,
  region                   text          NOT NULL,
  created_at               timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT transfers_idempotency_key_key UNIQUE (idempotency_key)
);

CREATE INDEX IF NOT EXISTS transfers_created_at_idx ON transfers (created_at DESC);
