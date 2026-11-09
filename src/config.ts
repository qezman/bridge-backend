// The only three settings; everything else is a code default so every region runs identically
export interface Config {
  host: string;
  port: number;
  region: string;
  databaseUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer between 1 and 65535, got "${env.PORT}"`);
  }

  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  return Object.freeze({
    host: "0.0.0.0",
    port,
    region: env.AWS_REGION_NAME || "local",
    databaseUrl: env.DATABASE_URL,
  });
}
