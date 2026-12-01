// Tüm kişiler uydurmadır.
import pg from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { eslestir, profiller } from "./eslestir.ts";
import { sifirla } from "./goc.ts";
import { TEST_DB, baglantiAyari } from "./ortam.ts";

let c: pg.Client;

interface AdaySatiri {
  person_a: string;
  person_b: string;
  score: number;
  must_review: boolean;
  decision: string;
}

async function tek(q: string, p: unknown[] = []): Promise<string> {
  const r = (await c.query<{ id: string }>(q, p)).rows[0];
  if (!r) throw new Error("satır yok");
  return r.id;
}

let sayac = 0;
async function kisi(kaynak: string, alanlar: Record<string, unknown>, id?: string): Promise<string> {
  const sha = String(++sayac).padStart(64, "0");
  const belge = await tek(
    "insert into raw_document (source_id, citation, sha256) select id, 'Uydurma', $1 from source where code = $2 returning id",
    [sha, kaynak],
  );
  const kayit = await tek(
    "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, $2, '{}', $3, 'u') returning id",
    [belge, `u${String(sayac)}`, sha],
  );
  const k = id ?? (await tek("insert into person default values returning id"));
  for (const [alan, deger] of Object.entries(alanlar))
    await c.query("insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4)", [
      k,
      alan,
      JSON.stringify(deger),
      kayit,
    ]);
  return k;
}

const gun = (deger: string, tur = "sehadet") => ({ deger, hassasiyet: "gun", tur });
const adaySatirlari = async () =>
  (
    await c.query<AdaySatiri>(
      "select person_a, person_b, score, must_review, decision from match_candidate order by 1, 2",
    )
  ).rows;

beforeAll(async () => {
  await sifirla();
  c = new pg.Client(baglantiAyari(TEST_DB));
  await c.connect();
}, 60_000);
afterAll(() => c.end());

test("aday bulur, tekrarda kopyalamaz, kişilere ve iddialara dokunmaz", async () => {
  const a = await kisi("egm", {
    ad: "Örnek",
    soyad: "KİŞİ",
    kurum: "egm",
    sehadet_tarihi: gun("2016-02-01", "duyuru"),
  });
  // Öteki kaynak adı soyadı ayırmamış.
  const b = await kisi("egm_poh", {
    ad: "ÖRNEK KİŞİ",
    kurum: "egm",
    sehadet_tarihi: gun("2016-02-01", "duyuru"),
  });
  await kisi("jgk", { ad: "Başka", soyad: "BİRİ", kurum: "jgk", sehadet_tarihi: gun("2016-02-01") });

  expect(await eslestir(c)).toEqual({ kisi: 3, aday: 1, cokGuclu: 1 });
  expect(await adaySatirlari()).toEqual([
    { person_a: a, person_b: b, score: 1, must_review: false, decision: "bekliyor" },
  ]);
  const onceki = (await c.query("select count(*) from audit_log")).rows;
  await eslestir(c);
  expect((await c.query("select count(*) from audit_log")).rows).toEqual(onceki);
  expect((await c.query("select distinct status from person")).rows).toEqual([{ status: "taslak" }]);
  expect((await c.query("select distinct status from claim")).rows).toEqual([{ status: "bekliyor" }]);
});

test("insan kararına dokunmaz", async () => {
  await c.query("update match_candidate set decision = 'ret', decided_by = 'test', decided_at = now()");
  const tumu = async () => (await c.query<Record<string, unknown>>("select * from match_candidate")).rows;
  const karar = await tumu();
  const [s] = await adaySatirlari();
  if (!s) throw new Error("aday yok");

  // Gerekçe değişse de verilmiş kararın satırı değişmez.
  await kisi("egm", { rutbe: "Uydurma" }, s.person_a);
  await kisi("egm", { rutbe: "Bambaşka" }, s.person_b);
  await eslestir(c);
  expect(await tumu()).toEqual(karar);

  // Eşleşme tümüyle kaybolsa da karar silinmez.
  await c.query(
    "update claim set status = 'ret', decided_by = 'test', decided_at = now() where person_id = $1",
    [s.person_b],
  );
  await eslestir(c);
  expect(await tumu()).toEqual(karar);
});

test("gerekçesi kalmayan bekleyen aday silinir", async () => {
  const x = await kisi("egm", { ad: "Geçici", soyad: "KAYIT", sehadet_tarihi: gun("2010-05-05") });
  await kisi("egm_poh", { ad: "Geçici", soyad: "KAYIT", sehadet_tarihi: gun("2010-05-05") });
  expect((await eslestir(c)).aday).toBe(1);
  expect(await adaySatirlari()).toHaveLength(2);
  await c.query(
    "update claim set status = 'ret', decided_by = 'test', decided_at = now() where person_id = $1",
    [x],
  );
  await eslestir(c);
  expect(await adaySatirlari()).toHaveLength(1);
});

test("farklı kaynakların ad ve soyad parçaları karıştırılmaz", async () => {
  const k = await kisi("egm", { ad: "Bir", soyad: "A" });
  await kisi("jgk", { ad: "İki", soyad: "B" }, k);
  const p = (await profiller(c)).find((x) => x.id === k);
  expect(p?.adlar.sort()).toEqual(["Bir A", "İki B"]);
});

test("birleşmiş kişi aday olmaz", async () => {
  const a = await kisi("egm", { ad: "Eski", soyad: "KAYIT", sehadet_tarihi: gun("2011-05-05") });
  const b = await kisi("egm_poh", { ad: "Eski", soyad: "KAYIT", sehadet_tarihi: gun("2011-05-05") });
  await c.query("update person set status = 'birlesti', merged_into = $1 where id = $2", [a, b]);
  await eslestir(c);
  expect((await adaySatirlari()).filter((s) => s.person_b === b)).toEqual([]);
});
