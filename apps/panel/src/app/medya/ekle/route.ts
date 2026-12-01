import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { EN_BUYUK_RESIM, islem, resimTemizle } from "@vefa/db/panel";
import { veriDizini } from "../../../lib/dizin.ts";
import { girisli } from "../../../lib/kapi.ts";
import { baglantiyla, sorgu } from "../../../lib/veri.ts";

const DAYANAK = new Set(["resmi_kaynakli", "aile_izni", "kurum_izni", "acik_lisans"]);
const ret = (ileti: string, status = 400) => new Response(ileti, { status });

export async function POST(istek: Request): Promise<Response> {
  if (!(await girisli())) return ret("Yetkisiz", 401);
  // Başka bir siteden form gönderilemesin.
  if (istek.headers.get("origin") !== `http://${istek.headers.get("host") ?? ""}`)
    return ret("Yetkisiz", 403);
  if (Number(istek.headers.get("content-length") ?? Infinity) > EN_BUYUK_RESIM + 64 * 1024)
    return ret("Dosya çok büyük", 413);
  const f = await istek.formData();
  const metin = (ad: string) => {
    const v = f.get(ad);
    return typeof v === "string" ? v.trim() : "";
  };
  const dosya = f.get("dosya");
  const kisi = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/.exec(metin("kisi"))?.[0];
  if (!(dosya instanceof File)) return ret("Dosya yok");
  if (!kisi) return ret("Kişi adresi geçersiz");
  if (!DAYANAK.has(metin("dayanak"))) return ret("Dayanak seçilmedi");
  if (!metin("atif") || metin("kunye").length < 10) return ret("Hak kaydı eksik: atıf ve künye zorunlu");
  if (!(await sorgu("select 1 from person where id = $1 and status <> 'birlesti'", [kisi])).length)
    return ret("Kişi yok");

  let resim;
  try {
    resim = resimTemizle(Buffer.from(await dosya.arrayBuffer()));
  } catch (e) {
    return ret(e instanceof Error ? e.message : "Dosya okunamadı");
  }
  const sha = createHash("sha256").update(resim.govde).digest("hex");
  const goreli = `media/${sha.slice(0, 2)}/${sha}.${resim.tur === "image/png" ? "png" : "jpg"}`;
  const yol = join(veriDizini(), goreli);
  await mkdir(dirname(yol), { recursive: true });
  await writeFile(yol, resim.govde, { flag: "wx" }).catch((e: unknown) => {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  });
  await baglantiyla((c) =>
    islem(c, "sahip", async () => {
      await c.query(
        "insert into source (code, name, class) values ('elle_foto', 'Elle eklenen fotoğraf', 'A') on conflict do nothing",
      );
      const b = await c.query<{ id: string }>(
        `insert into raw_document (source_id, citation, sha256, path) select id, $1, $2, $3 from source
         where code = 'elle_foto' returning id`,
        [metin("kunye"), sha, goreli],
      );
      await c.query(
        `insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution)
         values ($1, $2, $3, $4, $5, $6, $7) on conflict (person_id, sha256) do nothing`,
        [kisi, sha, goreli, resim.tur, b.rows[0]?.id, metin("dayanak"), metin("atif")],
      );
    }),
  );
  return new Response("Eklendi", { status: 201 });
}
