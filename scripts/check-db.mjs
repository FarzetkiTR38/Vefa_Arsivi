// Veritabanı denetimleri: kurallar (TypeScript) ve toplayıcı (Python). vefa_test sıfırdan kurulur.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const kok = fileURLToPath(new URL("../", import.meta.url));
const adimlar = [
  ["node", ["node_modules/vitest/vitest.mjs", "run", "--config", "vitest.db.config.ts"], kok],
  ["node", ["packages/db/src/komut.ts", "sifirla"], kok],
  ["uv", ["run", "--locked", "pytest", "-q", "-m", "db"], `${kok}services/collector`],
];
for (const [komut, argumanlar, cwd] of adimlar) {
  const s = spawnSync(komut, argumanlar, { cwd, stdio: "inherit" });
  if (s.status !== 0) process.exit(s.status ?? 1);
}
