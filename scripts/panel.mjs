// Paneli yalnız bu bilgisayarda açar: node scripts/panel.mjs derle|calistir|gelistir
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const kok = fileURLToPath(new URL("../", import.meta.url));
if (existsSync(`${kok}.env`)) process.loadEnvFile(`${kok}.env`);
// "dene": uydurma verili vefa_test ile, gerçek veriye dokunmadan.
const deneme = process.argv[2] === "dene";
if (deneme)
  Object.assign(process.env, {
    PANEL_DB: "vefa_test",
    PANEL_PASSWORD: "uydurma-parola-1",
    VEFA_DATA_DIR: "./data/deneme",
  });
const PORT = deneme ? "3199" : (process.env.PANEL_PORT ?? "3100");
const yerel = ["-H", "127.0.0.1", "-p", PORT];
const komutlar = {
  derle: ["build"],
  calistir: ["start", ...yerel],
  gelistir: ["dev", ...yerel],
  dene: ["start", ...yerel],
};
const args = komutlar[process.argv[2]];
if (!args) throw new Error("Kullanım: panel.mjs derle|calistir|gelistir");
spawn(process.execPath, [`${kok}apps/panel/node_modules/next/dist/bin/next`, ...args], {
  cwd: `${kok}apps/panel`,
  stdio: "inherit",
  env: { ...process.env, VEFA_KOK: kok, NEXT_TELEMETRY_DISABLED: "1" },
}).on("exit", (kod) => process.exit(kod ?? 1));
