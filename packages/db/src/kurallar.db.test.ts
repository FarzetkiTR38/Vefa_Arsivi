// Gerçek PostgreSQL üzerinde (vefa_test) çalışır: corepack pnpm check:db
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { gocEt, sifirla } from "./goc.ts";
import { ANA_DB, TEST_DB, TOPLAYICI_ROLU, baglantiAyari, toplayiciParolasi } from "./ortam.ts";
import { uydurmaVeri } from "./tohum.ts";

let c: pg.Client;
let kisi: string;
let digerKisi: string;
let adIddiasi: string;
let babaIddiasi: string;

beforeAll(async () => {
  await sifirla();
  c = new pg.Client(baglantiAyari(TEST_DB));
  await c.connect();
}, 60_000);
afterAll(() => c.end());

beforeEach(async () => {
  await c.query("begin");
  const v = await uydurmaVeri(c);
  [kisi, digerKisi] = v.kisiler as [string, string];
  [adIddiasi, , babaIddiasi] = v.iddialar as [string, string, string];
});
afterEach(() => c.query("rollback"));

const kabul = (id: string) =>
  c.query("update claim set status = 'kabul', decided_by = 'test', decided_at = now() where id = $1", [id]);
const yayinla = (k: string, alan: string, id: string) =>
  c.query("insert into published_field (person_id, field, claim_id) values ($1, $2, $3)", [k, alan, id]);

test("kaynaksız iddia yazılamaz", async () => {
  await expect(
    c.query("insert into claim (person_id, field, value) values ($1, 'ad', '\"x\"')", [kisi]),
  ).rejects.toThrow(/raw_record_id/);
});

test("künyesiz belge yazılamaz", async () => {
  await expect(
    c.query("insert into raw_document (source_id, sha256) select id, repeat('a', 64) from source limit 1"),
  ).rejects.toThrow(/raw_document_kaynakli/);
});

test("onaysız iddia yayınlanamaz, onaylı yayınlanır", async () => {
  await c.query("savepoint s");
  await expect(yayinla(kisi, "ad", adIddiasi)).rejects.toThrow(/Onaylanmamış/);
  await c.query("rollback to s");
  await kabul(adIddiasi);
  await yayinla(kisi, "ad", adIddiasi);
});

test("karar veren yazılmadan onay olmaz", async () => {
  await expect(c.query("update claim set status = 'kabul' where id = $1", [adIddiasi])).rejects.toThrow(
    /claim_karar_sahibi/,
  );
});

test("iddia başka kişide ya da alanda yayınlanamaz", async () => {
  await kabul(adIddiasi);
  await c.query("savepoint s");
  await expect(yayinla(digerKisi, "ad", adIddiasi)).rejects.toThrow(/published_field_claim/);
  await c.query("rollback to s");
  await expect(yayinla(kisi, "soyad", adIddiasi)).rejects.toThrow(/published_field_claim/);
});

test("baba adı onaylansa bile yayınlanamaz", async () => {
  await kabul(babaIddiasi);
  await expect(yayinla(kisi, "baba_adi", babaIddiasi)).rejects.toThrow(/baba_adi_yok/);
});

test("yayındaki iddianın kabulü geri alınamaz", async () => {
  await kabul(adIddiasi);
  await yayinla(kisi, "ad", adIddiasi);
  await expect(c.query("update claim set status = 'ret' where id = $1", [adIddiasi])).rejects.toThrow(
    /önce yayından çıkar/,
  );
});

test.each([
  ["update claim set value = '\"y\"'", /içeriği değiştirilemez/],
  ["delete from claim", /değiştirilemez/],
  ["update raw_record set parsed = '[]'", /değiştirilemez/],
  ["delete from raw_document", /değiştirilemez/],
  ["update audit_log set actor = 'x'", /değiştirilemez/],
  ["delete from audit_log", /değiştirilemez/],
  ["truncate audit_log", /değiştirilemez/],
])("değişmezlik: %s", async (sorgu, hata) => {
  await expect(c.query(sorgu)).rejects.toThrow(hata);
});

test.each([
  [{ deger: "2001-02-03", hassasiyet: "gun", tur: "duyuru" }, true],
  [{ deger: "2001", hassasiyet: "yil", tur: "sehadet" }, true],
  [{ deger: "2001", hassasiyet: "gun", tur: "sehadet" }, false],
  [{ deger: "03.02.2001", hassasiyet: "gun", tur: "sehadet" }, false],
  [{ deger: "2001-02-03", hassasiyet: "gun" }, false],
  ["2001-02-03", false],
])("tarih biçimi %j → %s", async (deger, gecerli) => {
  const s = c.query(
    `insert into claim (person_id, field, value, raw_record_id)
     select $1, 'dogum_tarihi', $2, raw_record_id from claim where id = $3`,
    [kisi, JSON.stringify(deger), adIddiasi],
  );
  if (gecerli) await s;
  else await expect(s).rejects.toThrow(/claim_tarih_bicimi/);
});

test("denetim kaydı kimin ne yaptığını tutar", async () => {
  await c.query("set local vefa.actor = 'yonetici'");
  await kabul(adIddiasi);
  const r = await c.query<{ actor: string; old: { status: string }; new: { status: string } }>(
    "select actor, old, new from audit_log where entity = 'claim' and action = 'UPDATE' order by id desc limit 1",
  );
  expect(r.rows[0]).toMatchObject({
    actor: "yonetici",
    old: { status: "bekliyor" },
    new: { status: "kabul" },
  });
});

test("hak kaydı olmayan fotoğraf kabul edilemez", async () => {
  const ekle = (dayanak: string, atif: string | null, tarih: string | null) =>
    c.query(
      `insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution, publish_after,
         status, decided_by, decided_at)
       select $1, 'x', 'x', 'image/jpeg', id, $2, $3, $4, 'kabul', 'test', now() from raw_document limit 1`,
      [kisi, dayanak, atif, tarih],
    );
  await c.query("savepoint s");
  await expect(ekle("haber", "Ajans", null)).rejects.toThrow(/media_hak_kaydi/);
  await c.query("rollback to s");
  await expect(ekle("aile_izni", null, null)).rejects.toThrow(/media_hak_kaydi/);
  await c.query("rollback to s");
  await expect(ekle("resmi_kaynakli", "Kurum", null)).rejects.toThrow(/media_on_yil/);
  await c.query("rollback to s");
  await ekle("resmi_kaynakli", "Kurum", "2030-01-01");
});

test("toplayıcı rolü ekler ama onaylayamaz, yayınlayamaz, silemez", async () => {
  const t = new pg.Client({
    ...baglantiAyari(TEST_DB),
    user: TOPLAYICI_ROLU,
    password: toplayiciParolasi(),
  });
  await t.connect();
  try {
    await t.query("begin");
    const yetkisiz = [
      "update claim set status = 'kabul', decided_by = 'bot', decided_at = now()",
      "insert into claim (person_id, field, value, raw_record_id, status, decided_by, decided_at) values (uuidv7(), 'ad', '1', uuidv7(), 'kabul', 'bot', now())",
      "insert into person (id, status, slug) values (uuidv7(), 'yayinda', 'x')",
      "insert into published_field (person_id, field, claim_id) values (uuidv7(), 'ad', uuidv7())",
      "insert into media (person_id, sha256, path, mime, raw_document_id, status) values (uuidv7(), 'x', 'x', 'x', uuidv7(), 'kabul')",
      "delete from person",
      "select * from contribution",
      "select * from audit_log",
      "create table x (a int)",
    ];
    for (const q of yetkisiz) {
      await t.query("savepoint s");
      await expect(t.query(q), q).rejects.toThrow(/permission denied/);
      await t.query("rollback to s");
    }
    const eklendi = await t.query("insert into person default values returning status");
    expect(eklendi.rows).toEqual([{ status: "taslak" }]);
    await t.query("rollback");
  } finally {
    await t.end();
  }
});

test("ana veritabanı sıfırlanamaz", async () => {
  await expect(sifirla(ANA_DB)).rejects.toThrow(/Güvenlik/);
});

test("migrasyon tekrar çalıştırılabilir", async () => {
  await c.query("rollback");
  await gocEt(TEST_DB);
  await c.query("begin");
});
