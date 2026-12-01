import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { devredilenOnay } from "./devredilen.ts";
import { eslestir } from "./eslestir.ts";
import { suresiDolanlar } from "./katki.ts";
import { gocEt, sifirla } from "./goc.ts";
import { olayOner } from "./olay.ts";
import { TEST_DB, baglan, baglantiAyari } from "./ortam.ts";
import { uydurmaVeri } from "./tohum.ts";

const veri = resolve(
  fileURLToPath(new URL("../../../", import.meta.url)),
  process.env.VEFA_DATA_DIR ?? "./data",
);
const [komut, ...argumanlar] = process.argv.slice(2);

switch (komut) {
  case "goc":
    await gocEt();
    console.log("Migrasyonlar uygulandı.");
    break;
  case "sifirla":
    await sifirla(TEST_DB);
    await baglan(baglantiAyari(TEST_DB), uydurmaVeri);
    console.log(`${TEST_DB} sıfırdan kuruldu ve uydurma veriyle dolduruldu.`);
    break;
  case "devredilen":
    console.log(JSON.stringify(await baglan(baglantiAyari(), devredilenOnay), null, 1));
    break;
  case "temizlik": {
    // Süresi dolan başvurular; aynı dosyayı kullanan başka başvuru varsa dosya kalır.
    const silinen = await baglan(baglantiAyari(), async (c) => {
      const yollar = await suresiDolanlar(c);
      const kalan = await c.query<{ yol: string }>(
        "select jsonb_array_elements(attachments)->>'yol' as yol from contribution",
      );
      return yollar.filter((y) => !kalan.rows.some((r) => r.yol === y));
    });
    for (const yol of new Set(silinen))
      if (/^katki\/[0-9a-f]{64}\.(jpg|png)$/.test(yol)) rmSync(resolve(veri, yol), { force: true });
    console.log(`temizlik: ${String(silinen.length)} dosya`);
    break;
  }
  case "olay":
    console.log(`yeni_oneri=${String(await baglan(baglantiAyari(), olayOner))}`);
    break;
  case "eslestir": {
    const r = await baglan(baglantiAyari(), eslestir);
    console.log(`kisi=${String(r.kisi)} aday=${String(r.aday)} cok_guclu=${String(r.cokGuclu)}`);
    break;
  }
  case "kaynak": {
    // Elle girilecek yeni kaynak (kitap, albüm, kurum yanıtı). Sınıf: R1, R2, A, H, D (ILKELER.md)
    const [kod, sinif, ad] = argumanlar;
    if (!kod || !/^elle_[a-z0-9_]{2,40}$/.test(kod) || !sinif || !ad)
      throw new Error('Kullanım: kaynak elle_kod R2 "Kaynak adı"');
    await baglan(baglantiAyari(), (c) =>
      c.query("insert into source (code, name, class) values ($1, $2, $3)", [kod, ad, sinif]),
    );
    console.log(`${kod} eklendi.`);
    break;
  }
  default:
    console.error("Kullanım: node src/komut.ts goc|sifirla|eslestir|kaynak");
    process.exitCode = 1;
}
