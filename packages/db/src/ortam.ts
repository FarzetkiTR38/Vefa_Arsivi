import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const envYolu = join(dirname(fileURLToPath(import.meta.url)), "../../../.env");
if (existsSync(envYolu)) process.loadEnvFile(envYolu);

function gerekli(ad: string): string {
  const deger = process.env[ad];
  if (!deger) throw new Error(`${ad} tanımlı değil. Önce: corepack pnpm kur`);
  return deger;
}

export const ANA_DB = process.env.POSTGRES_DB ?? "vefa";
export const TEST_DB = "vefa_test";
export const TOPLAYICI_ROLU = "vefa_toplayici";

export function baglantiAyari(database: string = ANA_DB): pg.ClientConfig {
  return {
    host: "127.0.0.1",
    port: Number(process.env.POSTGRES_PORT ?? 5433),
    user: gerekli("POSTGRES_USER"),
    password: gerekli("POSTGRES_PASSWORD"),
    database,
    connectionTimeoutMillis: 5000,
  };
}

export function toplayiciParolasi(): string {
  return gerekli("TOPLAYICI_PASSWORD");
}

export async function baglan<T>(ayar: pg.ClientConfig, is: (c: pg.Client) => Promise<T>): Promise<T> {
  const c = new pg.Client(ayar);
  await c.connect();
  try {
    return await is(c);
  } finally {
    await c.end();
  }
}
