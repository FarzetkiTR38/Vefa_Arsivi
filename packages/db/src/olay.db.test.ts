// Tüm kişiler uydurmadır.
import pg from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { sifirla } from "./goc.ts";
import { olayKabul, olayOner, olayOnerileri, olayReddet } from "./olay.ts";
import { islem } from "./onay.ts";
import { TEST_DB, baglantiAyari } from "./ortam.ts";

let c: pg.Client;
let sayac = 0;

async function tek(q: string, p: unknown[] = []): Promise<string> {
  const r = (await c.query<{ id: string }>(q, p)).rows[0];
  if (!r) throw new Error("satır yok");
  return r.id;
}
async function kisi(
  gun: string,
  yer: string,
  tur = "sehadet",
  metin = "Uydurma kaynak metni",
): Promise<string> {
  const sha = String(++sayac).padStart(64, "0");
  const belge = await tek(
    "insert into raw_document (source_id, citation, sha256) select id, 'U', $1 from source where code = 'jgk' returning id",
    [sha],
  );
  const kayit = await tek(
    "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, $2, '{}', $2, 'u') returning id",
    [belge, sha],
  );
  const k = await tek("insert into person default values returning id");
  const alanlar = { sehadet_tarihi: { deger: gun, hassasiyet: "gun", tur }, sehadet_yeri: yer, olay: metin };
  for (const [a, d] of Object.entries(alanlar))
    await c.query("insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4)", [
      k,
      a,
      JSON.stringify(d),
      kayit,
    ]);
  return k;
}

beforeAll(async () => {
  await sifirla();
  c = new pg.Client(baglantiAyari(TEST_DB));
  await c.connect();
}, 60_000);
afterAll(() => c.end());

test("öneri: aynı gün + aynı yer; duyuru, farklı yer, tek kişi, yersiz olmaz", () => {
  const t = (deger: string, tur: "sehadet" | "duyuru" = "sehadet", hassasiyet: "gun" | "yil" = "gun") =>
    ({ deger, tur, hassasiyet }) as const;
  const s = olayOnerileri([
    { kisi: "1", tarih: t("2016-01-01"), yer: "ŞIRNAK / Merkez" },
    { kisi: "2", tarih: t("2016-01-01"), yer: "Şırnak/merkez" },
    { kisi: "2", tarih: t("2016-01-01"), yer: "Şırnak Merkez" },
    { kisi: "3", tarih: t("2016-01-01"), yer: "Van" },
    { kisi: "4", tarih: t("2016-01-02"), yer: "Şırnak Merkez" },
    { kisi: "5", tarih: t("2017-01-01", "duyuru"), yer: "Van" },
    { kisi: "6", tarih: t("2017-01-01", "duyuru"), yer: "Van" },
    { kisi: "7", tarih: t("2018", "sehadet", "yil"), yer: "Van" },
    { kisi: "8", tarih: t("2018", "sehadet", "yil"), yer: "Van" },
    { kisi: "9", tarih: t("2019-01-01"), yer: "-" },
    { kisi: "10", tarih: t("2019-01-01"), yer: "?" },
  ]);
  expect(s).toEqual([{ tarih: "2016-01-01", yer: "ŞIRNAK / Merkez", kisiler: ["1", "2"] }]);
});

test("onaylanınca kişiler olaya bağlı; tekrar önerilmez; kopya metin reddedilir", async () => {
  const [a, b] = [await kisi("2016-01-01", "Van"), await kisi("2016-01-01", "VAN")];
  expect(await olayOner(c)).toBe(1);
  expect(await olayOner(c)).toBe(0);
  const o = await tek("select id from event");
  await expect(
    islem(c, "sahip", () => olayKabul(c, "sahip", o, "Uydurma olay", "uydurma KAYNAK metni")),
  ).rejects.toThrow(/kopyası/);
  await expect(islem(c, "sahip", () => olayKabul(c, "sahip", o, "  ", ""))).rejects.toThrow(/boş/);
  await islem(c, "sahip", () => olayKabul(c, "sahip", o, "Van Uydurma", "Kendi cümlemiz."));
  const { rows } = await c.query(
    `select e.slug, e.status::text, e.decided_by, p.province, array_agg(x.person_id order by x.person_id) as kisiler
     from event e join place p on p.id = e.place_id join event_person x on x.event_id = e.id group by 1, 2, 3, 4`,
  );
  expect(rows).toEqual([
    {
      slug: "van-uydurma-2016-01-01",
      status: "kabul",
      decided_by: "sahip",
      province: "Van",
      kisiler: [a, b].sort(),
    },
  ]);
});

test("reddedilen olay yeniden önerilmez ve kabul edilemez", async () => {
  await kisi("2017-05-05", "Muş");
  await kisi("2017-05-05", "Muş");
  expect(await olayOner(c)).toBe(1);
  const o = await tek("select id from event where date_value = '2017-05-05'");
  await islem(c, "sahip", () => olayReddet(c, "sahip", o));
  expect(await olayOner(c)).toBe(0);
  await expect(islem(c, "sahip", () => olayKabul(c, "sahip", o, "x", ""))).rejects.toThrow(/reddedilmiş/);
});
