// Depo herkese açık: kişisel veri, fotoğraf, dump ve sır içeren dosyaları durdurur.
// Kullanım: node scripts/sizinti-tara.mjs            (commit'e hazırlanan dosyalar)
//           node scripts/sizinti-tara.mjs --hepsi    (git'in izlediği her şey)
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const EN_BUYUK = 1024 * 1024;

const YASAK_YOL = [
  [/(^|\/)data\//i, "data/ klasörü"],
  [/(^|\/)\.env($|\.(?!example$))/i, ".env dosyası"],
  [/\.(dump|sql\.gz|sqlite3?|db|bak|backup)$/i, "veritabanı dökümü"],
  [/\.(jpe?g|heic|webp|gif|tiff?|bmp|avif)$/i, "fotoğraf"],
  [/\.(pdf|docx?|xlsx?|csv|tsv|html?|har|mhtml|zip|7z|rar|tar|t?gz)$/i, "ham veri/belge"],
  [/\.(pem|key|p12|pfx|jks|keystore)$/i, "anahtar dosyası"],
];

// Testlerin uydurma örnekleri. Buraya gerçek kişi verisi eklenmez.
const IZINLI = [
  /^packages\/[^/]+\/ornek\/uydurma-[\w-]+\.csv$/,
  /^services\/collector\/tests\/ornek\/uydurma-[\w-]+\.(html|csv)$/,
];

const YASAK_ICERIK = [
  [/data:image\/(?!svg)[a-z+]+;base64,[A-Za-z0-9+/]{200}/, "gömülü fotoğraf"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "özel anahtar"],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}/, "GitHub anahtarı"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS anahtarı"],
  [/\bsk-[A-Za-z0-9_-]{30,}/, "API anahtarı"],
  [/postgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/$<{]+@/, "parolalı bağlantı adresi"],
  [/^POSTGRES_PASSWORD=[^\s#]+/m, "veritabanı parolası"],
];

/** T.C. kimlik numarası mı (sağlama basamaklarıyla)? */
export function tcKimlikMi(s) {
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const d = [...s].map(Number);
  const tek = d[0] + d[2] + d[4] + d[6] + d[8];
  const cift = d[1] + d[3] + d[5] + d[7];
  const toplam = d.slice(0, 10).reduce((a, b) => a + b, 0);
  return (((tek * 7 - cift) % 10) + 10) % 10 === d[9] && toplam % 10 === d[10];
}

/** @returns {string[]} bulunan sorunlar */
export function denetle(yol, icerik) {
  const sorunlar = [];
  if (!IZINLI.some((r) => r.test(yol))) {
    for (const [r, ad] of YASAK_YOL) if (r.test(yol)) sorunlar.push(ad);
  }
  if (icerik.length > EN_BUYUK) sorunlar.push("1 MB'tan büyük dosya");
  const metin = icerik.toString("utf8");
  for (const [r, ad] of YASAK_ICERIK) if (r.test(metin)) sorunlar.push(ad);
  if (!/(^|\/)(pnpm-lock\.yaml|uv\.lock)$/.test(yol)) {
    const adaylar = metin.match(/(?<![\dA-Za-z.])[1-9]\d{10}(?![\dA-Za-z])/g) ?? [];
    if (adaylar.some(tcKimlikMi)) sorunlar.push("T.C. kimlik numarası");
  }
  return sorunlar;
}

function git(...args) {
  const s = spawnSync("git", args, { maxBuffer: 256 * 1024 * 1024 });
  if (s.status !== 0) throw new Error(`git ${args[0]}: ${s.stderr?.toString() ?? s.error}`);
  return s.stdout;
}

function calistir() {
  const liste = process.argv.includes("--hepsi")
    ? git("ls-files", "-z")
    : git("diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z");
  const yollar = liste.toString("utf8").split("\0").filter(Boolean);
  let sorunlu = 0;
  for (const yol of yollar) {
    for (const s of denetle(yol, git("show", `:${yol}`))) {
      console.error(`ENGELLENDI  ${yol}: ${s}`);
      sorunlu++;
    }
  }
  console.log(`Sızıntı taraması: ${yollar.length} dosya, ${sorunlu} sorun`);
  process.exitCode = sorunlu ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) calistir();
