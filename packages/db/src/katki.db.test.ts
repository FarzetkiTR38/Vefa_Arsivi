// Tüm başvurular uydurmadır.
import pg from "pg";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { sifirla } from "./goc.ts";
import { EN_COK_BEKLEYEN, katkiEkle, katkiKapat, katkiOku, suresiDolanlar, yerVar } from "./katki.ts";
import { TEST_DB, baglantiAyari } from "./ortam.ts";

const TAM = {
  tur: "duzeltme",
  mesaj: "Uydurma açıklama metni",
  iletisim: "",
  slug: "ornek-kisi-2001",
  web: "",
};
const oku = (ek: Record<string, unknown>) => {
  const v: Record<string, unknown> = { ...TAM, ...ek };
  return katkiOku((ad) => v[ad]);
};

describe("form", () => {
  test("geçerli", () => {
    expect(oku({})).toEqual({
      tur: "duzeltme",
      mesaj: "Uydurma açıklama metni",
      iletisim: null,
      slug: "ornek-kisi-2001",
    });
  });
  test("satır sonu kalır, denetim karakteri atılır", () => {
    expect(oku({ mesaj: "Birinci\r\nikinci\u0000\u202E satır" })).toMatchObject({
      mesaj: "Birinci\nikinci satır",
    });
  });
  test("otomatik gönderi tuzağı", () => {
    expect(oku({ web: "x" })).toEqual({ otomatik: true });
  });
  test.each([
    [{ tur: "baska" }],
    [{ tur: undefined }],
    [{ mesaj: "kısa" }],
    [{ mesaj: "a".repeat(4001) }],
    [{ mesaj: new File([], "x") }],
    [{ iletisim: "a".repeat(201) }],
    [{ slug: "../kacis" }],
    [{ slug: "A" }],
  ])("reddeder: %j", (ek) => {
    expect(oku(ek)).toHaveProperty("hata");
  });
});

describe("veritabanı", () => {
  let c: pg.Client;
  beforeAll(async () => {
    await sifirla();
    c = new pg.Client(baglantiAyari(TEST_DB));
    await c.connect();
  }, 60_000);
  afterAll(() => c.end());
  const katki = { tur: "kaldirma", mesaj: "Uydurma GIZLI metin", iletisim: "GIZLI", slug: "ornek" } as const;

  test("kişiye bağlanır; içerik denetim kaydına sızmaz", async () => {
    const k = await c.query<{ id: string }>("insert into person (slug) values ('ornek') returning id");
    await katkiEkle(c, katki, []);
    const r = await c.query("select person_id, status::text, delete_after from contribution");
    expect(r.rows).toEqual([{ person_id: k.rows[0]?.id, status: "bekliyor", delete_after: null }]);
    const d = await c.query("select 1 from audit_log where old::text ~ 'GIZLI' or new::text ~ 'GIZLI'");
    expect(d.rowCount).toBe(0);
  });
  test("olmayan kayıt için de talep alınır", async () => {
    await katkiEkle(c, { ...katki, slug: "yok" }, []);
    expect((await c.query("select 1 from contribution where person_id is null")).rowCount).toBe(1);
  });
  test("karardan 6 ay sonra silinir, önce silinmez; ek dosya yolları döner", async () => {
    const id = await katkiEkle(c, { ...katki, slug: null }, [{ yol: "katki/a.jpg", sha256: "a" }]);
    expect(await suresiDolanlar(c)).toEqual([]);
    await katkiKapat(c, id, true);
    await expect(katkiKapat(c, id, false)).rejects.toThrow(/kapatılmış/);
    const fark = await c.query<{ gun: number }>(
      "select (delete_after - current_date) as gun from contribution where id = $1",
      [id],
    );
    expect(fark.rows[0]?.gun).toBeGreaterThanOrEqual(180);
    expect(await suresiDolanlar(c)).toEqual([]);
    await c.query("update contribution set delete_after = current_date where id = $1", [id]);
    expect(await suresiDolanlar(c)).toEqual([]);
    await c.query("update contribution set delete_after = current_date - 1 where id = $1", [id]);
    expect(await suresiDolanlar(c)).toEqual(["katki/a.jpg"]);
    expect((await c.query("select 1 from contribution where id = $1", [id])).rowCount).toBe(0);
    expect((await c.query("select 1 from contribution where status = 'bekliyor'")).rowCount).toBe(2);
  });
  test("bekleyen sınırı", async () => {
    expect(await yerVar(c)).toBe(true);
    await c.query(
      "insert into contribution (kind, message) select 'duzeltme', 'x' from generate_series(1, $1)",
      [EN_COK_BEKLEYEN],
    );
    expect(await yerVar(c)).toBe(false);
  });
});
