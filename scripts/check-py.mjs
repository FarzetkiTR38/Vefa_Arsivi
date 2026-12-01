// Python denetimleri: biçim, lint, tip, test. İlk hatada durur.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../services/collector", import.meta.url));
const adimlar = [["ruff", "format", "--check", "."], ["ruff", "check", "."], ["mypy"], ["pytest", "-q"]];

for (const adim of adimlar) {
  console.log(`> uv run ${adim.join(" ")}`);
  const sonuc = spawnSync("uv", ["run", "--locked", ...adim], { cwd, stdio: "inherit" });
  if (sonuc.error) console.error(sonuc.error.message);
  if (sonuc.status !== 0) process.exit(sonuc.status ?? 1);
}
