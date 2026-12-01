// Tüm kişiler uydurmadır. Gerçek PostgreSQL (vefa_test).
import {
  TEST_DB,
  baglantiAyari,
  birlestir,
  gizle,
  islem,
  kabulEt,
  sifirla,
  yayinla,
  type Onaylayan,
} from "@vefa/db";
import pg from "pg";
import { afterAll, beforeEach, expect, test } from "vitest";
import { dogrula } from "./model.ts";
import { yukle } from "./yukle.ts";

let c: pg.Client;
let sayac = 0;
const tek = async (q: string, p: unknown[] = []): Promise<string> => {
  const r = (await c.query<{ id: string }>(q, p)).rows[0];
  if (!r) throw new Error("satır yok");
  return r.id;
};
const TAM = {
  ad: "ÖRNEK",
  soyad: "KİŞİ",
  kurum: "jgk",
  rutbe: "J. Uzm.Çvş.",
  sehadet_tarihi: { deger: "2010-02-03", hassasiyet: "gun", tur: "sehadet" },
  sehadet_yeri: "VAN-ERCİŞ-GIZLI MAHALLESİ 43.KM",
  birlik: "GIZLI BIRLIK",
  olay: "GIZLI KAYNAK METNI",
  baba_adi: "GIZLI BABA",
};
async function kisi(
  ek: Record<string, unknown> = {},
  kaynak = "jgk",
  id?: string,
): Promise<[string, string[]]> {
  const sha = String(++sayac).padStart(64, "0");
  const belge = await tek(
    `insert into raw_document (source_id, url, sha256, fetched_at)
     select id, 'https://ornek.invalid/x#sayfa=2', $1, now() - interval '2 days' from source where code = $2 returning id`,
    [sha, kaynak],
  );
  const kayit = await tek(
    "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, $2, '{}', $2, 'u') returning id",
    [belge, sha],
  );
  const k = id ?? (await tek("insert into person default values returning id"));
  const iddialar: string[] = [];
  for (const [alan, deger] of Object.entries(id ? ek : { ...TAM, ...ek }))
    iddialar.push(
      await tek(
        "insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4) returning id",
        [k, alan, JSON.stringify(deger), kayit],
      ),
    );
  return [k, iddialar];
}
const yay = async (k: [string, string[]], kim: Onaylayan) =>
  islem(c, kim, async () => {
    for (const i of k[1]) await kabulEt(c, kim, i);
    await yayinla(c, k[0]);
  });

beforeEach(async () => {
  await sifirla();
  c = new pg.Client(baglantiAyari(TEST_DB));
  await c.connect();
  return async () => {
    await c.end();
  };
}, 60_000);
afterAll(async () => {
  await sifirla();
}, 60_000);

test("yayın biçimi: ad, rütbe, yer sadeleşir; gizli kalması gerekenler pakete hiç girmez", async () => {
  await yay(await kisi(), "sahip");
  const p = await yukle(c, "yerel");
  expect(dogrula(p)).toEqual([]);
  expect(JSON.stringify(p)).not.toContain("GIZLI");
  expect(p.kisiler[0]).toMatchObject({
    ad: "Örnek Kişi",
    rutbe: "Jandarma Uzman Çavuş",
    kurum: "Jandarma Genel Komutanlığı",
    yer: "Erciş, Van",
    il: "Van",
    kaynakSayisi: 1,
    celiski: false,
  });
  expect(p.kisiler[0]?.kunye.find((k) => k.alan === "ad")).toMatchObject({
    deger: "Örnek",
    kaynak: "Jandarma Genel Komutanlığı",
    url: "https://ornek.invalid/x",
    secilen: true,
  });
});

test("onaysız, taslak, gizli ve birleşmiş kişi hiçbir pakete girmez", async () => {
  await kisi();
  const g = await kisi({ ad: "Gizli" });
  await yay(g, "sahip");
  await islem(c, "sahip", () => gizle(c, g[0]));
  const [a, b] = [await kisi({ ad: "Bir" }), await kisi({ ad: "İki" })];
  await yay(a, "sahip");
  await yay(b, "sahip");
  await islem(c, "sahip", () => birlestir(c, "sahip", a[0], b[0]));
  const p = await yukle(c, "yerel");
  expect(p.kisiler.map((k) => k.ad)).toEqual(["İki Kişi"]);
});

test("herkese açık paket: devredilen onay, devredilen birleştirme ve ilk 24 saat dışarıda", async () => {
  await yay(await kisi({ ad: "Sahip" }), "sahip");
  await yay(await kisi({ ad: "Devredilen" }), "claude");
  const karisik = await kisi({ ad: "Karışık" });
  await yay(karisik, "sahip");
  await yay([karisik[0], (await kisi({ memleket: "Ankara" }, "egm", karisik[0]))[1]], "claude");
  const [x, y] = [await kisi({ ad: "Birleşen" }), await kisi({ ad: "Birleşen" }, "egm")];
  await islem(c, "claude", () => birlestir(c, "claude", y[0], x[0]));
  await yay(x, "sahip");
  expect((await yukle(c, "acik")).kisiler.map((k) => k.ad)).toEqual(["Sahip Kişi"]);
  expect((await yukle(c, "yerel")).kisiler).toHaveLength(4);
});

test("herkese açık paket: ilk görülmesinden 24 saat geçmeyen kişi girmez", async () => {
  const sha = "f".repeat(64);
  const belge = await tek(
    "insert into raw_document (source_id, citation, sha256) select id, 'U', $1 from source where code = 'jgk' returning id",
    [sha],
  );
  const kayit = await tek(
    "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, 'y', '{}', $2, 'u') returning id",
    [belge, sha],
  );
  const k = await tek("insert into person default values returning id");
  const iddialar: string[] = [];
  for (const [alan, deger] of Object.entries(TAM))
    iddialar.push(
      await tek(
        "insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4) returning id",
        [k, alan, JSON.stringify(deger), kayit],
      ),
    );
  await yay([k, iddialar], "sahip");
  expect((await yukle(c, "acik")).kisiler).toEqual([]);
  expect((await yukle(c, "yerel")).kisiler).toHaveLength(1);
});

test("fotoğraf kapısı: 10 yıl, devredilen onay, dayanak", async () => {
  const foto = (k: string, kim: string, dayanak: string, acilis: string | null) =>
    c.query(
      `insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution, publish_after,
         status, decided_by, decided_at)
       select $1, $2, 'x', 'image/jpeg', id, $3, 'Uydurma', $4, 'kabul', $5, now() from raw_document limit 1`,
      [k, String(++sayac).padStart(64, "0"), dayanak, acilis, kim],
    );
  const ks: Record<string, [string, string[]]> = {};
  for (const ad of ["Gecmis", "Gelecek", "Devir", "Aile"]) {
    const k = await kisi({ ad });
    ks[ad] = k;
    await yay(k, "sahip");
  }
  await foto(ks.Gecmis?.[0] ?? "", "sahip", "resmi_kaynakli", "2020-02-04");
  await foto(ks.Gelecek?.[0] ?? "", "sahip", "resmi_kaynakli", "2999-01-01");
  await foto(ks.Devir?.[0] ?? "", "claude", "resmi_kaynakli", "2020-02-04");
  await foto(ks.Aile?.[0] ?? "", "sahip", "aile_izni", null);
  const fotolu = async (tur: "acik" | "yerel") =>
    (await yukle(c, tur)).kisiler
      .filter((k) => k.foto)
      .map((k) => k.ad.split(" ")[0])
      .sort();
  expect(await fotolu("acik")).toEqual(["Aile", "Gecmis"]);
  expect(await fotolu("yerel")).toEqual(["Aile", "Devir", "Gecmis", "Gelecek"]);
});

test("yayındaki kişinin onaysız ya da reddedilmiş iddiası pakete sızmaz", async () => {
  const k = await kisi();
  await yay(k, "sahip");
  const [, ek] = await kisi({ memleket: "ONAYSIZ", biyografi: "REDDEDILEN" }, "egm", k[0]);
  await c.query("update claim set status = 'ret', decided_by = 'sahip', decided_at = now() where id = $1", [
    ek[1],
  ]);
  const metin = JSON.stringify(await yukle(c, "yerel"));
  expect(metin).not.toContain("ONAYSIZ");
  expect(metin).not.toContain("REDDEDILEN");
});

test("ikinci kaynak sayılır; farklı değer çelişki olarak künyede görünür", async () => {
  const k = await kisi();
  await yay(k, "sahip");
  const [, ek] = await kisi({ ad: "ÖRNEK", soyad: "BAŞKA" }, "egm", k[0]);
  await c.query(
    "update claim set status = 'kabul', decided_by = 'sahip', decided_at = now() where id = any($1)",
    [ek],
  );
  const [p] = (await yukle(c, "yerel")).kisiler;
  expect(p).toMatchObject({ ad: "Örnek Kişi", kaynakSayisi: 2, celiski: true });
  expect(p?.kunye.filter((x) => x.alan === "soyad").map((x) => [x.deger, x.secilen])).toEqual([
    ["Kişi", true],
    ["Başka", false],
  ]);
});
