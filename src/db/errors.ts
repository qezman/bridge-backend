// Postgres SQLSTATE codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
const READ_ONLY_SQL_TRANSACTION = "25006";

const UNAVAILABLE_CODES = new Set([
  "57P01", // admin_shutdown
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "08000", // connection_exception
  "08001", // sqlclient_unable_to_establish_sqlconnection
  "08003", // connection_does_not_exist
  "08006", // connection_failure
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
  "EHOSTUNREACH",
]);

const UNAVAILABLE_MESSAGES = [
  "Connection terminated",
  "timeout exceeded when trying to connect",
  "Query read timeout",
];

const errorCode = (err: unknown) =>
  typeof err === "object" && err !== null && "code" in err ? String(err.code) : undefined;

// The standby database is a read replica until it is promoted
export const isReadOnlyError = (err: unknown) => errorCode(err) === READ_ONLY_SQL_TRANSACTION;

export function isUnavailableError(err: unknown) {
  const code = errorCode(err);
  if (code && UNAVAILABLE_CODES.has(code)) return true;
  const message = err instanceof Error ? err.message : "";
  return UNAVAILABLE_MESSAGES.some((text) => message.includes(text));
}
