// Günlük koşu: veritabanı hazır mı → kaynakları topla → yedekle → özet yaz (data/gunluk/<gün>.log).
// Özet yalnız sayı ve hata türü içerir. Görev Zamanlayıcı kurulumu: _docs/SENIN_YAPACAKLARIN.md
import { spawnSync } from "node:child_process";
import { appendFileSync, closeSync, mkdirSync, openSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const kok = fileURLToPath(new URL("../", import.meta.url));
const dizin = join(kok, "data", "gunluk");
const kilit = join(dizin, "kilit");
const gunluk = join(dizin, `${new Date().toISOString().slice(0, 10)}.log`);
mkdirSync(dizin, { recursive: true });

const yaz = (s) => {
  const satir = `${new Date().toISOString()} ${s}`;
  console.log(satir);
  appendFileSync(gunluk, `${satir}\n`);
};

function kos(ad, komut, args, cwd = kok) {
  const s = spawnSync(komut, args, { cwd, encoding: "utf8", windowsHide: true, timeout: 3 * 3600e3 });
  const cikti = `${s.stdout ?? ""}${s.stderr ?? ""}`;
  for (const satir of cikti
    .split(/\r?\n/)
    .filter((l) => /^(kaynak=|Yedek|Geri yükleme|temizlik|HATA)/.test(l)))
    yaz(satir);
  if (s.status !== 0) yaz(`BAŞARISIZ ${ad} (çıkış ${s.status ?? s.error?.code})`);
  return s.status === 0;
}

function calistir() {
  if (!kos("docker", "docker", ["compose", "up", "-d", "--wait"])) return false;
  const topla = kos(
    "toplama",
    "uv",
    ["run", "--locked", "python", "-m", "vefa_collector", "topla", "hepsi"],
    join(kok, "services", "collector"),
  );
  kos("temizlik", process.execPath, ["packages/db/src/komut.ts", "temizlik"]);
  // Bir kaynak bozulsa da diğerlerinden gelen veri yedeklenir.
  const yedek = kos("yedek", process.execPath, ["scripts/yedek.mjs", "al"]);
  return topla && yedek;
}

// Aynı anda iki koşu olmasın. 6 saatten eski kilit, yarıda kalmış koşudandır.
try {
  if (Date.now() - statSync(kilit).mtimeMs > 6 * 3600e3) rmSync(kilit);
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
let fd;
try {
  fd = openSync(kilit, "wx");
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  yaz("ATLANDI önceki koşu sürüyor");
  process.exit(0);
}
try {
  const tamam = calistir();
  yaz(tamam ? "TAMAM" : "EKSİK");
  process.exitCode = tamam ? 0 : 1;
} finally {
  closeSync(fd);
  rmSync(kilit);
}
