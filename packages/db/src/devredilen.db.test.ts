// Tüm kişiler uydurmadır.
import type { Tarih } from "@vefa/core";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { adGuvenli, ayniKisi, devredilenOnay, karar } from "./devredilen.ts";
import { eslestir } from "./eslestir.ts";
import { sifirla } from "./goc.ts";
import { olayOner } from "./olay.ts";
import { adayReddet, islem, kabulEt, reddet, yayinla } from "./onay.ts";
import { TEST_DB, baglantiAyari } from "./ortam.ts";

const t = (deger: string, tur: Tarih["tur"] = "sehadet"): Tarih => ({
  deger,
  hassasiyet: deger.length === 10 ? "gun" : "yil",
  tur,
});
const TAM = { ad: "Örnek", soyad: "KİŞİ", kurum: "jgk", sehadet_tarihi: t("2016-02-01") };

test.each([
  ["Örnek Kişi", true],
  ["Ali Örnek KİŞİ", true],
  ["Örnek KİŞİ-DENEME", true],
  ["Örnek", false],
  ["Giriş", false],
  ["4.Sınıf Emniyet Müdürü Örnek Kişi", false],
  ["Şehidimiz Örnek Kişi", false],
  ["Örnek Kişi Şehit Polis Memuru Deneme Kişi", false],
  ["Memur Örnek Kişi", false],
  ["Örnek K. Kişi", true],
  ["Ö Kişi", false],
  ["Örnek (Kişi)", false],
  ["Örnek Kişi 2", false],
])("ad güvenli mi: %s → %s", (ad, beklenen) => {
  expect(adGuvenli(ad)).toBe(beklenen);
});

describe("karar", () => {
  let n = 0;
  const s = (alanlar: Record<string, unknown>, llm = true) =>
    Object.entries(alanlar).flatMap(([alan, d]) =>
      (Array.isArray(d) ? d : [d]).map((deger: unknown) => ({
        id: `i${String(++n)}`,
        alan,
        deger,
        durum: "bekliyor",
        karar: null,
        llm,
      })),
    );
  test.each([
    ["kaynakta açık şehadet tarihi yok", { ...TAM, sehadet_tarihi: t("2016-02-01", "duyuru") }],
    ["kaynakta açık şehadet tarihi yok", { ...TAM, sehadet_tarihi: t("2016-02-01", "olay") }],
    ["kaynakta açık şehadet tarihi yok", { ad: "Örnek", soyad: "KİŞİ", kurum: "jgk" }],
    ["şehadet tarihi çelişiyor", { ...TAM, sehadet_tarihi: [t("2016-02-01"), t("2016-02-02")] }],
    [
      "liste tarihi şehadet tarihiyle tutarsız",
      { ...TAM, sehadet_tarihi: [t("2016-02-01"), t("2021-06-21", "duyuru")] },
    ],
    [
      "liste tarihi şehadet tarihiyle tutarsız",
      { ...TAM, sehadet_tarihi: [t("2016-02-01"), t("2015-02-01", "duyuru")] },
    ],
    ["tarih kapsam dışı", { ...TAM, sehadet_tarihi: t("1995-12-31") }],
    ["tarih kapsam dışı", { ...TAM, sehadet_tarihi: t("2999-01-01") }],
    ["ad çelişiyor", { ...TAM, ad: ["Örnek", "Deneme"] }],
    ["ad çelişiyor", { ...TAM, soyad: ["KİŞİ", "BAŞKA"] }],
    ["ad elle bakılmalı", { ...TAM, ad: "Şehit Örnek" }],
    ["ad elle bakılmalı", { ad: "Giriş", kurum: "egm", sehadet_tarihi: t("2016-02-01") }],
    ["ad yok", { soyad: "KİŞİ", kurum: "jgk" }],
    ["kurum yok ya da çelişiyor", { ...TAM, kurum: ["jgk", "egm"] }],
    ["iddia yok", {}],
  ])("bekler: %s", (neden, alanlar) => {
    expect(karar(s(alanlar))).toEqual({ bekle: neden });
  });
  test("MSB kaydı hiçbir koşulda onaylanmaz", () => {
    expect(karar(s(TAM, false))).toEqual({ bekle: "kaynak yapay zekâya kapalı" });
    expect(karar([...s(TAM), ...s({ rutbe: "x" }, false)])).toHaveProperty("bekle");
  });
  test("onaylanan alanlar: olay metni ve birlik asla, çelişen rütbe hayır", () => {
    const l = s({
      ...TAM,
      rutbe: "Er",
      birlik: "Uydurma",
      olay: "metin",
      sehadet_yeri: "VAN-ERCİŞ-X KÖYÜ",
      baba_adi: "U",
    });
    const k = karar(l);
    const alanlar = "kabul" in k ? k.kabul.map((id) => l.find((x) => x.id === id)?.alan).sort() : [];
    expect(alanlar).toEqual(["ad", "kurum", "rutbe", "sehadet_tarihi", "sehadet_yeri", "soyad"]);
    const c = s({ ...TAM, rutbe: ["Er", "Onbaşı"], sehadet_yeri: "Irak kuzeyi" });
    const k2 = karar(c);
    expect("kabul" in k2 && k2.kabul.map((id) => c.find((x) => x.id === id)?.alan)).not.toContain("rutbe");
    expect("kabul" in k2 && k2.kabul.map((id) => c.find((x) => x.id === id)?.alan)).not.toContain(
      "sehadet_yeri",
    );
  });
  test.each([
    ["aynı gün", TAM, TAM, true],
    ["ayrılmamış ad", TAM, { ...TAM, ad: "Örnek Kişi", soyad: [] }, true],
    ["gün farklı", TAM, { ...TAM, sehadet_tarihi: t("2016-02-02") }, false],
    ["tarihsiz", TAM, { ...TAM, sehadet_tarihi: [] }, false],
    ["yalnız yıl", TAM, { ...TAM, sehadet_tarihi: t("2016") }, false],
    [
      "ikisinde de yalnız yıl",
      { ...TAM, sehadet_tarihi: t("2016") },
      { ...TAM, sehadet_tarihi: t("2016") },
      false,
    ],
    ["kurum farklı", TAM, { ...TAM, kurum: "egm" }, false],
    ["rütbe farklı", { ...TAM, rutbe: "Er" }, { ...TAM, rutbe: "Onbaşı" }, false],
    ["baba adı farklı", { ...TAM, baba_adi: "A" }, { ...TAM, baba_adi: "B" }, false],
    ["ad farklı", TAM, { ...TAM, ad: "Deneme" }, false],
  ])("aynı kişi mi: %s", (_, a, b, beklenen) => {
    expect(ayniKisi(s(a), s(b))).toBe(beklenen);
    expect(ayniKisi(s(a), s(b, false))).toBe(false);
  });
});

describe("uçtan uca", () => {
  let c: pg.Client;
  let sayac = 0;
  const tek = async (q: string, p: unknown[]): Promise<string> => {
    const r = (await c.query<{ id: string }>(q, p)).rows[0];
    if (!r) throw new Error("satır yok");
    return r.id;
  };
  const satir = async (q: string, p: unknown[] = []) => (await c.query<Record<string, unknown>>(q, p)).rows;
  async function kisi(
    kaynak: string,
    alanlar: Record<string, unknown>,
    anahtar = `d${String(++sayac)}`,
    id?: string,
  ): Promise<string> {
    const sha = String(++sayac).padStart(64, "0");
    const belge = await tek(
      "insert into raw_document (source_id, citation, sha256) select id, 'U', $1 from source where code = $2 returning id",
      [sha, kaynak],
    );
    const kayit = await tek(
      "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, $2, $3, $4, 'u') returning id",
      [belge, anahtar, JSON.stringify({ alanlar }), sha],
    );
    const k = id ?? (await tek("insert into person default values returning id", []));
    for (const [alan, deger] of Object.entries(alanlar)) {
      const varMi = await c.query(
        "select 1 from claim where person_id = $1 and field = $2::field and value = $3",
        [k, alan, JSON.stringify(deger)],
      );
      if (!varMi.rowCount)
        await c.query("insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4)", [
          k,
          alan,
          JSON.stringify(deger),
          kayit,
        ]);
    }
    if (kaynak === "jgk")
      await c.query(
        `insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution)
         values ($1, $2, 'x', 'image/jpeg', $3, 'resmi_kaynakli', 'Uydurma') on conflict do nothing`,
        [k, `f${String(sayac)}`, belge],
      );
    return k;
  }
  const durum = async (k: string) =>
    (await satir("select status::text as d from person where id = $1", [k]))[0]?.d;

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

  test("yayınlar, birleştirir, fotoğraf ve olayı onaylar; hepsi 'claude' adıyla; ikinci koşu bir şey değiştirmez", async () => {
    const yer = "VAN-ERCİŞ-UYDURMA MAHALLESİ";
    const a = await kisi("jgk", { ...TAM, sehadet_yeri: yer });
    const b = await kisi("jgk", { ...TAM, ad: "Deneme", sehadet_yeri: yer });
    const es = await kisi("egm", TAM);
    const poh = await kisi("egm_poh", { ad: "Tarihsiz", soyad: "KİŞİ", kurum: "egm" });
    const msb = await kisi("msb", { ...TAM, ad: "Başka", kurum: "tsk" });
    await eslestir(c);
    await olayOner(c);
    const r = await devredilenOnay(c);
    expect(r).toEqual({
      eskiYorum: 0,
      birlesen: 1,
      yayinlanan: 2,
      foto: 2,
      olay: 1,
      bekleyen: { "kaynakta açık şehadet tarihi yok": 1, "kaynak yapay zekâya kapalı": 1 },
    });
    expect(await durum(a)).toBe("yayinda");
    expect(await durum(b)).toBe("yayinda");
    expect(await durum(es)).toBe("birlesti");
    expect(await durum(poh)).toBe("taslak");
    expect(await durum(msb)).toBe("taslak");
    expect(
      await satir(
        `select decided_by from claim where decided_by is not null union select decided_by from media
         union select decided_by from person_merge union select decided_by from event`,
      ),
    ).toEqual([{ decided_by: "claude" }]);
    expect(await satir("select title, summary from event")).toEqual([{ title: "Erciş, Van", summary: null }]);
    expect(await satir("select publish_after::text from media where status = 'kabul' group by 1")).toEqual([
      { publish_after: "2026-02-02" },
    ]);
    const once = await satir("select count(*) from audit_log");
    expect(await devredilenOnay(c)).toMatchObject({ birlesen: 0, yayinlanan: 0, foto: 0, olay: 0 });
    expect(await satir("select count(*) from audit_log")).toEqual(once);
  });

  test("insanın reddettiği iddiayı ve 'ayrı kişiler' kararını geri çevirmez", async () => {
    const a = await kisi("jgk", TAM);
    const b = await kisi("egm", TAM);
    await eslestir(c);
    const aday = await tek("select id from match_candidate", []);
    await islem(c, "sahip", () => adayReddet(c, "sahip", aday));
    const i = await tek("select id from claim where person_id = $1 and field = 'sehadet_tarihi'", [a]);
    await islem(c, "sahip", () => reddet(c, "sahip", i));
    const r = await devredilenOnay(c);
    expect(r).toMatchObject({ birlesen: 0, yayinlanan: 1 });
    expect(await durum(a)).toBe("taslak");
    expect(await durum(b)).toBe("yayinda");
  });

  test("bekleyen eşleşmesi olan kişi yayınlanmaz", async () => {
    await kisi("jgk", TAM);
    await kisi("egm", { ...TAM, sehadet_tarihi: t("2016-02-02") });
    await eslestir(c);
    expect(await devredilenOnay(c)).toMatchObject({
      yayinlanan: 0,
      bekleyen: { "eşleşme kararı bekliyor": 2 },
    });
  });

  test("ayrıştırıcı düzelince kendi onayını geri çeker, adresi yeniler; insan onayına dokunmaz", async () => {
    const k = await kisi("jgk", { ...TAM, ad: "Örnek KİŞİ" }, "cift");
    await devredilenOnay(c);
    const slug = async () => (await satir("select slug from person where id = $1", [k]))[0]?.slug;
    expect(await slug()).toBe("ornek-kisi-kisi-2016");
    await kisi("jgk", TAM, "cift", k);
    expect(await devredilenOnay(c)).toMatchObject({ eskiYorum: 1, yayinlanan: 1 });
    expect(await slug()).toBe("ornek-kisi-2016");

    const h = await kisi("jgk", { ...TAM, ad: "Elle KİŞİ", sehadet_tarihi: t("2017-01-01") }, "elle");
    const i = await satir("select id, field::text as f from claim where person_id = $1", [h]);
    await islem(c, "sahip", async () => {
      for (const x of i) await kabulEt(c, "sahip", String(x.id));
      await yayinla(c, h);
    });
    await kisi("jgk", { ...TAM, ad: "Elle", sehadet_tarihi: t("2017-01-01") }, "elle", h);
    expect(await devredilenOnay(c)).toMatchObject({ eskiYorum: 0 });
    expect(await durum(h)).toBe("yayinda");
  });

  test("ayrıştırıcının eski yorumu reddedilir; güncel olan ve başka kaynağınki kalır", async () => {
    const k = await kisi("egm", { ...TAM, ad: "4.Sınıf Emniyet Müdürü Örnek" }, "ayni");
    await kisi("egm", TAM, "ayni", k);
    const m = await kisi("msb", { ...TAM, ad: "Eski", kurum: "tsk" }, "m");
    await kisi("msb", { ...TAM, ad: "Yeni", kurum: "tsk" }, "m", m);
    const r = await devredilenOnay(c);
    expect(r.eskiYorum).toBe(1);
    expect(await satir("select value #>> '{}' as v from claim where status = 'ret'")).toEqual([
      { v: "4.Sınıf Emniyet Müdürü Örnek" },
    ]);
    expect(await durum(k)).toBe("yayinda");
  });
});
