import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { EN_BUYUK_RESIM, ekTemizle, katkiEkle, katkiOku, yerVar, type Ek } from "@vefa/db/panel";
import { veriDizini } from "../../lib/dizin.ts";
import { yerelKonak } from "../../lib/oturum.ts";
import { baglantiyla } from "../../lib/veri.ts";

// Girişsiz tek uç. Yalnız yerel siteden kabul eder; herkese açık yayında ayrı, küçük bir sunucuya taşınır (8.8).
const IZINLI = new Set(["http://127.0.0.1:3200", "http://localhost:3200"]);
const DAKIKADA = 5;
let sonlar: number[] = [];

function yanit(istek: Request, metin: string, status: number): Response {
  const kaynak = istek.headers.get("origin") ?? "";
  return new Response(metin, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      Vary: "Origin",
      ...(IZINLI.has(kaynak) ? { "Access-Control-Allow-Origin": kaynak } : {}),
    },
  });
}

export async function POST(istek: Request): Promise<Response> {
  if (!IZINLI.has(istek.headers.get("origin") ?? "") || !yerelKonak(istek.headers.get("host")))
    return yanit(istek, "Yetkisiz", 403);
  const simdi = Date.now();
  sonlar = sonlar.filter((t) => simdi - t < 60_000);
  if (sonlar.length >= DAKIKADA) return yanit(istek, "Çok sık gönderildi, bir dakika sonra dene.", 429);
  if (Number(istek.headers.get("content-length") ?? Infinity) > EN_BUYUK_RESIM + 64 * 1024)
    return yanit(istek, "Dosya çok büyük (en çok 10 MB).", 413);
  let f: FormData;
  try {
    f = await istek.formData();
  } catch {
    return yanit(istek, "Form okunamadı.", 400);
  }
  const k = katkiOku((ad) => f.get(ad));
  if ("otomatik" in k) return yanit(istek, "Alındı", 201); // Otomatik gönderi fark etmesin.
  if ("hata" in k) return yanit(istek, k.hata, 400);
  sonlar.push(simdi);

  const ekler: Ek[] = [];
  const dosya = f.get("dosya");
  if (dosya instanceof File && dosya.size > 0) {
    try {
      const { govde, tur } = ekTemizle(Buffer.from(await dosya.arrayBuffer()));
      const sha256 = createHash("sha256").update(govde).digest("hex");
      const yol = `katki/${sha256}.${tur === "image/png" ? "png" : "jpg"}`;
      const tam = join(veriDizini(), yol);
      await mkdir(dirname(tam), { recursive: true });
      await writeFile(tam, govde);
      ekler.push({ yol, sha256 });
    } catch (e) {
      return yanit(istek, `Fotoğraf kabul edilmedi: ${e instanceof Error ? e.message : "okunamadı"}.`, 400);
    }
  }
  try {
    return await baglantiyla(async (c) => {
      if (!(await yerVar(c))) return yanit(istek, "Şu an talep alınamıyor.", 503);
      await katkiEkle(c, k, ekler);
      return yanit(istek, "Alındı", 201);
    });
  } catch (e) {
    console.error(e instanceof Error ? e.name : "bilinmeyen hata");
    return yanit(istek, "Kaydedilemedi, daha sonra dene.", 500);
  }
}
