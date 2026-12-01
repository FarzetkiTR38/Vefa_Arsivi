import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { ANA_DB, TEST_DB, TOPLAYICI_ROLU, baglan, baglantiAyari, toplayiciParolasi } from "./ortam.ts";
import { tohumla } from "./tohum.ts";

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

/** Migrasyonları uygular, toplayıcı rolüne .env'deki parolayı verir, kaynak sözlüğünü günceller. */
export async function gocEt(db: string = ANA_DB): Promise<void> {
  await baglan(baglantiAyari(db), async (c) => {
    await migrate(drizzle(c), { migrationsFolder });
    const parola = c.escapeLiteral(toplayiciParolasi());
    await c.query(`alter role ${TOPLAYICI_ROLU} login password ${parola}`);
    await tohumla(c);
  });
}

/** Veritabanını silip sıfırdan kurar. Yalnız adı _test ile bitenlerde çalışır. */
export async function sifirla(db: string = TEST_DB): Promise<void> {
  if (!db.endsWith("_test"))
    throw new Error(`Güvenlik: "${db}" silinemez, yalnız *_test veritabanları sıfırlanır.`);
  await baglan(baglantiAyari("postgres"), async (c) => {
    const ad = pg.escapeIdentifier(db);
    await c.query(`drop database if exists ${ad} with (force)`);
    await c.query(`create database ${ad}`);
  });
  await gocEt(db);
}
