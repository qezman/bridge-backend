import { LIMITS, SOURCE_CURRENCIES, TARGET_CURRENCIES } from "../../lib/pricing.ts";

const recipient = {
  type: "object",
  additionalProperties: false,
  required: ["name", "bank", "account_number"],
  properties: {
    name: { type: "string", minLength: 2, maxLength: 80, pattern: "\\S" },
    bank: { type: "string", minLength: 2, maxLength: 80, pattern: "\\S" },
    account_number: { type: "string", pattern: "^[0-9]{6,18}$" },
  },
};

export const createTransferBody = {
  type: "object",
  additionalProperties: false,
  required: ["amount", "source_currency", "target_currency", "recipient"],
  properties: {
    amount: {
      type: "integer",
      minimum: LIMITS.minAmount,
      maximum: LIMITS.maxAmount,
      description: "Amount to send, in minor units (pence, cents).",
    },
    source_currency: { type: "string", enum: SOURCE_CURRENCIES },
    target_currency: { type: "string", enum: TARGET_CURRENCIES },
    recipient,
  },
};

export const listTransfersQuery = {
  type: "object",
  additionalProperties: false,
  properties: {
    limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
  },
};
