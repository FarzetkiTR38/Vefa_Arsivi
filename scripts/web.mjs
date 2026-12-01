// Web sitesini doğrulanmış yayın paketinden statik üretir ve yerelde sunar.
//   node scripts/web.mjs derle yerel|acik|uydurma   → apps/web/out
//   node scripts/web.mjs sun                        → http://127.0.0.1:3200
import { spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import {
  cpSync,
  createReadStream,
  existsSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const kok = fileURLToPath(new URL("../", import.meta.url));
const web = join(kok, "apps", "web");
const hedef = join(web, "public", "veri");
const [komut, tur] = process.argv.slice(2);

async function paketBul() {
  const { acikAnahtar, anahtarAl, paketAc, paketle, sonPaket } =
    await import("../packages/bundle/src/index.ts");
  const veri = resolve(kok, process.env.VEFA_DATA_DIR ?? "./data");
  if (tur === "uydurma") {
    const { uydurmaPaket } = await import("../packages/bundle/src/uydurma.ts");
    const { privateKey } = generateKeyPairSync("ed25519");
    const p = paketle(uydurmaPaket(Number(process.env.VEFA_ADET ?? 7000)), {
      tur: "yerel",
      veri: mkdtempSync(join(tmpdir(), "vefa-web-")),
      ozel: privateKey,
    });
    return p.dizin;
  }
  const dizin = sonPaket(veri, tur);
  if (!dizin)
    throw new Error(`"${tur}" paketi yok. Önce: corepack pnpm paket${tur === "acik" ? ":acik" : ""}`);
  paketAc(dizin, acikAnahtar(anahtarAl(veri)));
  return dizin;
}

// Yerelde başvurular panele düşer. Herkese açık sürümde uç, yayın kararıyla birlikte verilir.
const katki = process.env.VEFA_KATKI ?? (tur === "acik" ? "" : "http://127.0.0.1:3100");

async function derle() {
  if (!["yerel", "acik", "uydurma"].includes(tur)) throw new Error("Tür: yerel | acik | uydurma");
  const dizin = await paketBul();
  rmSync(hedef, { recursive: true, force: true });
  rmSync(join(web, "out"), { recursive: true, force: true });
  // Profil dosyaları sayfalara gömülür; siteye yalnız dizin ve görseller kopyalanır.
  cpSync(dizin, hedef, { recursive: true, filter: (y) => !y.endsWith(".sqlite") });
  const s = spawnSync(process.execPath, [join(web, "node_modules/next/dist/bin/next"), "build"], {
    cwd: web,
    stdio: "inherit",
    env: { ...process.env, VEFA_TUR: tur, VEFA_KATKI: katki, NEXT_TELEMETRY_DISABLED: "1" },
  });
  if (s.status !== 0) process.exit(s.status ?? 1);
  duzlestir(join(web, "out"));
  for (const gereksiz of ["people", "years", "events"])
    rmSync(join(web, "out", "veri", gereksiz), { recursive: true, force: true });
}

/** Next, Windows'ta "__next.a.b.txt" yerine "__next.a/b.txt" yazıyor; tarayıcı noktalı adı istiyor. */
function duzlestir(dizin) {
  for (const d of readdirSync(dizin, { recursive: true, withFileTypes: true })) {
    if (!d.isFile() || !d.name.endsWith(".txt")) continue;
    const parcalar = relative(dizin, d.parentPath).split(sep);
    const i = parcalar.findIndex((p) => p.startsWith("__next."));
    if (i >= 0)
      renameSync(
        join(d.parentPath, d.name),
        join(dizin, ...parcalar.slice(0, i), [...parcalar.slice(i), d.name].join(".")),
      );
  }
}

const TURLER = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function sun() {
  const out = join(web, "out");
  if (!existsSync(out)) throw new Error("Önce: node scripts/web.mjs derle yerel");
  createServer((istek, yanit) => {
    let yol;
    try {
      yol = decodeURIComponent(new URL(istek.url ?? "/", "http://x").pathname);
    } catch {
      yol = "/404";
    }
    let tam = resolve(join(out, yol));
    if (tam !== resolve(out) && !tam.startsWith(resolve(out) + sep)) tam = join(out, "404.html");
    if (existsSync(tam) && statSync(tam).isDirectory()) tam = join(tam, "index.html");
    const var_ = existsSync(tam);
    if (!var_) tam = join(out, "404.html");
    yanit.writeHead(var_ ? 200 : 404, {
      "Content-Type": TURLER[extname(tam)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Cache-Control": yol.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache",
    });
    createReadStream(tam).pipe(yanit);
  }).listen(3200, "127.0.0.1", () => console.log("http://127.0.0.1:3200"));
}

if (komut === "derle") await derle();
else if (komut === "sun") sun();
else throw new Error("Kullanım: web.mjs derle yerel|acik|uydurma  |  web.mjs sun");
