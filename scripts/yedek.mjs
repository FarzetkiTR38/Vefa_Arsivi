// Yedek ve geri yükleme.
//   node scripts/yedek.mjs al                     → data/backups/vefa-<zaman>/
//   node scripts/yedek.mjs dogrula <yedek>        → özetleri denetler
//   node scripts/yedek.mjs dene <yedek>           → vefa_geri_test'e yükleyip satır sayılarını karşılaştırır
//   node scripts/yedek.mjs geri-yukle <yedek> --veritabani <ad>
// Geri yükleme yalnız BOŞ ya da olmayan veritabanına yapılır; dolu veritabanının üstüne yazmaz.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  copyFileSync,
  existsSync,
  linkSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const kok = fileURLToPath(new URL("../", import.meta.url));
const AD = /^vefa-(\d{4}-\d{2}-\d{2})T\d{6}Z$/;
const TEST_DB = "vefa_geri_test";
const GUN = 7;
const HAFTA = 4;

const sha = (dosya) => createHash("sha256").update(readFileSync(dosya)).digest("hex");

function dosyalar(dizin) {
  if (!existsSync(dizin)) return [];
  return readdirSync(dizin, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name));
}

/**
 * Son 7 günün en yeni yedeği + önceki 4 haftanın en yenisi kalır; silinecekleri döndürür.
 * @param {string[]} adlar
 * @param {Date} simdi
 */
export function silinecekler(adlar, simdi) {
  const yedekler = adlar.filter((a) => AD.test(a)).sort((a, b) => b.localeCompare(a));
  const gunFarki = (ad) =>
    Math.floor((Date.parse(simdi.toISOString().slice(0, 10)) - Date.parse(AD.exec(ad)[1])) / 864e5);
  const kalan = new Set(yedekler.slice(0, 1)); // En yeni yedek, ne kadar eski olursa olsun kalır.
  const gorulen = new Set();
  for (const ad of yedekler) {
    const fark = gunFarki(ad);
    const kova = fark < GUN ? `g${fark}` : fark < GUN + HAFTA * 7 ? `h${Math.floor((fark - GUN) / 7)}` : null;
    if (kova && !gorulen.has(kova)) {
      gorulen.add(kova);
      kalan.add(ad);
    }
  }
  return yedekler.filter((ad) => !kalan.has(ad));
}

export function dogrula(dizin) {
  const manifest = JSON.parse(readFileSync(join(dizin, "manifest.json"), "utf8"));
  const sorunlar = [];
  for (const [yol, beklenen] of Object.entries(manifest.dosyalar)) {
    const tam = resolve(dizin, yol);
    if (!tam.startsWith(resolve(dizin) + sep)) sorunlar.push(`yedek dışı yol: ${yol}`);
    else if (!existsSync(tam)) sorunlar.push(`eksik: ${yol}`);
    else if (sha(tam) !== beklenen) sorunlar.push(`bozuk: ${yol}`);
  }
  return { manifest, sorunlar };
}

const ortam = () => {
  if (existsSync(join(kok, ".env"))) process.loadEnvFile(join(kok, ".env"));
  return {
    kullanici: process.env.POSTGRES_USER ?? "vefa",
    db: process.env.POSTGRES_DB ?? "vefa",
    veri: resolve(kok, process.env.VEFA_DATA_DIR ?? "./data"),
  };
};

function pg(args, secenek = {}) {
  const s = spawnSync("docker", ["compose", "exec", "-T", "postgres", ...args], {
    cwd: kok,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    ...secenek,
  });
  if (s.status !== 0) throw new Error(`${args[0]}: ${s.stderr?.toString().trim() || s.error}`);
  return s.stdout?.toString().trim() ?? "";
}

const sql = (o, db, sorgu) =>
  pg(["psql", "-U", o.kullanici, "-d", db, "-v", "ON_ERROR_STOP=1", "-Atc", sorgu]);

function satirSayilari(o, db) {
  const tablolar = sql(
    o,
    db,
    "select table_name from information_schema.tables where table_schema='public' order by 1",
  );
  return Object.fromEntries(
    tablolar
      .split(/\r?\n/)
      .filter(Boolean)
      .map((t) => [t, Number(sql(o, db, `select count(*) from public."${t}"`))]),
  );
}

function al(o) {
  const ad = `vefa-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}Z`;
  const kokDizin = join(o.veri, "backups");
  const hedef = join(kokDizin, ad);
  const gecici = `${hedef}.yarim`;
  mkdirSync(gecici, { recursive: true });
  const dump = join(gecici, "vefa.dump");
  // Döküm sırasında toplayıcı yazarsa sayılar tutmaz; o zaman döküm yenilenir.
  let satirlar;
  for (let deneme = 1; ; deneme++) {
    satirlar = satirSayilari(o, o.db);
    const fd = openSync(dump, "w");
    try {
      pg(["pg_dump", "-U", o.kullanici, "-d", o.db, "-Fc"], { stdio: ["ignore", fd, "pipe"] });
    } finally {
      closeSync(fd);
    }
    if (JSON.stringify(satirlar) === JSON.stringify(satirSayilari(o, o.db))) break;
    if (deneme === 3) throw new Error("Veritabanı sürekli değişiyor; toplama bitince yeniden dene.");
  }
  // Ham dosya ve medya içerikleri değişmez: aynı diskte bağlantı yeter, yer kaplamaz.
  for (const alt of ["raw", "media"]) {
    for (const kaynak of dosyalar(join(o.veri, alt))) {
      const h = join(gecici, relative(o.veri, kaynak));
      mkdirSync(dirname(h), { recursive: true });
      if (basename(kaynak).startsWith("son-kosu")) copyFileSync(kaynak, h);
      else linkSync(kaynak, h);
    }
  }
  const manifest = {
    olusturma: new Date().toISOString(),
    veritabani: o.db,
    satirlar,
    dosyalar: Object.fromEntries(
      dosyalar(gecici).map((f) => [relative(gecici, f).split(sep).join("/"), sha(f)]),
    ),
  };
  writeFileSync(join(gecici, "manifest.json"), JSON.stringify(manifest, null, 1));
  const { sorunlar } = dogrula(gecici);
  if (sorunlar.length) throw new Error(`Yedek doğrulanamadı: ${sorunlar.join(", ")}`);
  renameSync(gecici, hedef);
  // Eski yedekler ancak yeni yedek doğrulandıktan sonra silinir.
  for (const eski of silinecekler(readdirSync(kokDizin), new Date()))
    rmSync(join(kokDizin, eski), { recursive: true });
  console.log(`Yedek: ${hedef} (${Object.keys(manifest.dosyalar).length} dosya)`);
  return hedef;
}

function geriYukle(o, yedek, db) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(db)) throw new Error("Geçersiz veritabanı adı");
  const { manifest, sorunlar } = dogrula(yedek);
  if (sorunlar.length) throw new Error(`Yedek bozuk: ${sorunlar.join(", ")}`);
  const varMi = sql(o, "postgres", `select 1 from pg_database where datname='${db}'`) === "1";
  if (varMi) {
    const dolu = sql(o, db, "select count(*) from information_schema.tables where table_schema='public'");
    if (dolu !== "0") throw new Error(`"${db}" boş değil; üstüne yazılmaz.`);
  } else sql(o, "postgres", `create database ${db}`);
  // Rol kümeye aittir, dökümde yer almaz; yetkiler geri gelebilsin diye önce oluşturulur.
  sql(
    o,
    db,
    "do $$ begin if not exists (select 1 from pg_roles where rolname='vefa_toplayici') then create role vefa_toplayici nologin; end if; end $$",
  );
  const fd = openSync(join(yedek, "vefa.dump"), "r");
  try {
    pg(["pg_restore", "-U", o.kullanici, "-d", db, "--exit-on-error", "--single-transaction"], {
      stdio: [fd, "pipe", "pipe"],
    });
  } finally {
    closeSync(fd);
  }
  const sayilar = satirSayilari(o, db);
  if (JSON.stringify(sayilar) !== JSON.stringify(manifest.satirlar))
    throw new Error("Geri yüklenen satır sayıları yedekle aynı değil");
  return manifest;
}

function dene(o, yedek) {
  sql(o, "postgres", `drop database if exists ${TEST_DB} with (force)`);
  try {
    const m = geriYukle(o, yedek, TEST_DB);
    const toplam = Object.values(m.satirlar).reduce((a, b) => a + b, 0);
    console.log(`Geri yükleme denendi: ${toplam} satır, ${Object.keys(m.dosyalar).length} dosya birebir.`);
  } finally {
    sql(o, "postgres", `drop database if exists ${TEST_DB} with (force)`);
  }
}

function calistir([komut, yol, bayrak, db]) {
  const o = ortam();
  const yedek = yol ? resolve(yol) : null;
  if (komut === "al") dene(o, al(o));
  else if (komut === "dogrula" && yedek) {
    const { sorunlar } = dogrula(yedek);
    if (sorunlar.length) throw new Error(sorunlar.join("\n"));
    console.log("Yedek sağlam.");
  } else if (komut === "dene" && yedek) dene(o, yedek);
  else if (komut === "geri-yukle" && yedek && bayrak === "--veritabani" && db) {
    geriYukle(o, yedek, db);
    console.log(`"${db}" geri yüklendi. raw/ ve media/ klasörlerini yedekten data/ altına kopyala.`);
  } else
    throw new Error("Kullanım: al | dogrula <yedek> | dene <yedek> | geri-yukle <yedek> --veritabani <ad>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    calistir(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
