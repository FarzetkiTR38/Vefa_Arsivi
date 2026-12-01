// Tüm kişiler uydurmadır.
import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { sifirla } from "./goc.ts";
import {
  adayReddet,
  ayir,
  birlestir,
  fotoKabul,
  fotoReddet,
  gizle,
  islem,
  kabulEt,
  kararGeriAl,
  reddet,
  yayinla,
  type Onaylayan,
} from "./onay.ts";
import { TEST_DB, baglantiAyari } from "./ortam.ts";

let c: pg.Client;
let sayac = 0;

async function tek(q: string, p: unknown[] = []): Promise<string> {
  const r = (await c.query<{ id: string }>(q, p)).rows[0];
  if (!r) throw new Error("satır yok");
  return r.id;
}
const satir = async (q: string, p: unknown[] = []) => (await c.query<Record<string, unknown>>(q, p)).rows;

interface Kisi {
  id: string;
  belge: string;
  iddia: Record<string, string>;
}

const tarih = (deger = "2001-02-03", tur = "sehadet") => ({ deger, hassasiyet: "gun", tur });
const TAM = { ad: "Örnek", soyad: "KİŞİ", kurum: "egm", sehadet_tarihi: tarih() };

async function kisi(alanlar: Record<string, unknown> = TAM, kaynak = "egm", id?: string): Promise<Kisi> {
  const sha = String(++sayac).padStart(64, "0");
  const belge = await tek(
    "insert into raw_document (source_id, citation, sha256) select id, 'Uydurma', $1 from source where code = $2 returning id",
    [sha, kaynak],
  );
  const kayit = await tek(
    "insert into raw_record (document_id, source_key, parsed, sha256, parser_version) values ($1, $2, '{}', $3, 'u') returning id",
    [belge, `o${String(sayac)}`, sha],
  );
  const k: Kisi = {
    id: id ?? (await tek("insert into person default values returning id")),
    belge,
    iddia: {},
  };
  for (const [alan, deger] of Object.entries(alanlar))
    k.iddia[alan] = await tek(
      "insert into claim (person_id, field, value, raw_record_id) values ($1, $2, $3, $4) returning id",
      [k.id, alan, JSON.stringify(deger), kayit],
    );
  return k;
}
const i = (k: Kisi, alan: string): string => {
  const x = k.iddia[alan];
  if (!x) throw new Error(alan);
  return x;
};
const yap = (is: () => Promise<unknown>, kim: Onaylayan = "sahip") => islem(c, kim, is);
async function hepsiniKabul(k: Kisi, kim: Onaylayan = "sahip"): Promise<void> {
  await yap(async () => {
    for (const x of Object.values(k.iddia)) await kabulEt(c, kim, x);
  }, kim);
}
const yayin = (k: Kisi) =>
  satir("select field::text, claim_id from published_field where person_id = $1 order by 1", [k.id]);
const durum = async (k: Kisi) =>
  (await satir("select status::text, slug from person where id = $1", [k.id]))[0];

beforeAll(async () => {
  await sifirla();
  c = new pg.Client(baglantiAyari(TEST_DB));
  await c.connect();
}, 60_000);
afterAll(() => c.end());

let k: Kisi;
beforeEach(async () => {
  k = await kisi();
});

describe("onay", () => {
  test("kabul yayına seçer, ret yayından çıkarır, geri alma bekletir", async () => {
    await yap(() => kabulEt(c, "sahip", i(k, "ad")));
    expect(await yayin(k)).toEqual([{ field: "ad", claim_id: i(k, "ad") }]);
    await yap(() => reddet(c, "sahip", i(k, "ad")));
    expect(await yayin(k)).toEqual([]);
    await yap(() => kararGeriAl(c, "sahip", i(k, "ad")));
    expect(await satir("select status::text, decided_by from claim where id = $1", [i(k, "ad")])).toEqual([
      { status: "bekliyor", decided_by: null },
    ]);
  });

  test("ikinci kaynaktan kabul, seçimi değiştirir; ilk iddia kabulde kalır", async () => {
    const k2 = await kisi({ ad: "Örnek Can" }, "jgk", k.id);
    await yap(() => kabulEt(c, "sahip", i(k, "ad")));
    await yap(() => kabulEt(c, "sahip", i(k2, "ad")));
    expect(await yayin(k)).toEqual([{ field: "ad", claim_id: i(k2, "ad") }]);
    expect(await satir("select status::text from claim where id = $1", [i(k, "ad")])).toEqual([
      { status: "kabul" },
    ]);
  });

  test("baba adı kabul edilir ama yayına girmez", async () => {
    const b = await kisi({ baba_adi: "Uydurma" }, "egm", k.id);
    await yap(() => kabulEt(c, "sahip", i(b, "baba_adi")));
    expect(await yayin(k)).toEqual([]);
  });

  test("hata olursa işlemin tamamı geri alınır", async () => {
    await expect(
      yap(async () => {
        await kabulEt(c, "sahip", i(k, "ad"));
        throw new Error("uydurma");
      }),
    ).rejects.toThrow("uydurma");
    expect(await yayin(k)).toEqual([]);
  });

  test("denetim kaydında gerçek onaylayan yazar", async () => {
    await yap(() => kabulEt(c, "claude", i(k, "ad")), "claude");
    expect(
      await satir(
        "select actor from audit_log where entity = 'claim' and new->>'id' = $1 order by id desc limit 1",
        [i(k, "ad")],
      ),
    ).toEqual([{ actor: "claude" }]);
    expect(await satir("select decided_by from claim where id = $1", [i(k, "ad")])).toEqual([
      { decided_by: "claude" },
    ]);
  });
});

describe("devredilen onayın sınırları", () => {
  test("insan kararını hiçbir yoldan değiştiremez", async () => {
    await yap(() => reddet(c, "sahip", i(k, "ad")));
    for (const f of [kabulEt, kararGeriAl, reddet])
      await expect(yap(() => f(c, "claude", i(k, "ad")), "claude")).rejects.toThrow(/İnsan kararı/);
  });
  test("insanın seçtiği değerin yerine başkasını seçemez", async () => {
    const k2 = await kisi({ ad: "Başka" }, "jgk", k.id);
    await yap(() => kabulEt(c, "sahip", i(k, "ad")));
    await expect(yap(() => kabulEt(c, "claude", i(k2, "ad")), "claude")).rejects.toThrow(/İnsan kararı/);
    expect(await yayin(k)).toEqual([{ field: "ad", claim_id: i(k, "ad") }]);
  });
  test("MSB kaydını onaylayamaz, reddedemez, birleştiremez; sahip yapabilir", async () => {
    const m = await kisi(TAM, "msb");
    await expect(yap(() => kabulEt(c, "claude", i(m, "ad")), "claude")).rejects.toThrow(
      /yalnız proje sahibi/,
    );
    await expect(yap(() => reddet(c, "claude", i(m, "ad")), "claude")).rejects.toThrow(/yalnız proje sahibi/);
    await expect(yap(() => birlestir(c, "claude", m.id, k.id), "claude")).rejects.toThrow(
      /yalnız proje sahibi/,
    );
    await expect(yap(() => birlestir(c, "claude", k.id, m.id), "claude")).rejects.toThrow(
      /yalnız proje sahibi/,
    );
    await hepsiniKabul(m);
  });
  test("insan onayı devredilen onayı yükseltir", async () => {
    await yap(() => kabulEt(c, "claude", i(k, "ad")), "claude");
    await yap(() => kabulEt(c, "sahip", i(k, "ad")));
    expect(await satir("select decided_by from claim where id = $1", [i(k, "ad")])).toEqual([
      { decided_by: "sahip" },
    ]);
  });
});

describe("yayın", () => {
  test("zorunlu alanlar onaylanmadan yayınlanmaz", async () => {
    await yap(() => kabulEt(c, "sahip", i(k, "ad")));
    await expect(yap(() => yayinla(c, k.id))).rejects.toThrow("kurum, sehadet_tarihi");
  });
  test("kalıcı adres: çakışmada numara alır, ad düzelse de değişmez", async () => {
    await hepsiniKabul(k);
    await yap(() => yayinla(c, k.id));
    const ilk = (await durum(k))?.slug as string;
    expect(ilk).toMatch(/^ornek-kisi-2001(-\d+)?$/);
    const k2 = await kisi();
    await hepsiniKabul(k2);
    await yap(() => yayinla(c, k2.id));
    expect((await durum(k2))?.slug).not.toBe(ilk);
    const d = await kisi({ ad: "Düzeltilmiş" }, "jgk", k.id);
    await hepsiniKabul(d);
    await yap(() => yayinla(c, k.id));
    expect(await durum(k)).toEqual({ status: "yayinda", slug: ilk });
  });
  test.each([reddet, kararGeriAl])("zorunlu alanı kalmayan yayından düşer (%o)", async (f) => {
    await hepsiniKabul(k);
    await yap(() => yayinla(c, k.id));
    await yap(() => f(c, "sahip", i(k, "kurum")));
    expect((await durum(k))?.status).toBe("taslak");
  });
  test("gizleme anında, veri silinmeden", async () => {
    await hepsiniKabul(k);
    await yap(() => yayinla(c, k.id));
    await yap(() => gizle(c, k.id));
    expect((await durum(k))?.status).toBe("gizli");
    expect(await yayin(k)).toHaveLength(4);
  });
});

describe("birleştirme", () => {
  const goruntu = async (...ks: Kisi[]) => {
    const ids = ks.map((x) => x.id);
    return {
      kisi: await satir(
        "select id, status::text, slug, merged_into from person where id = any($1) order by id",
        [ids],
      ),
      iddia: await satir(
        "select id, person_id, status::text, decided_by from claim where person_id = any($1) order by id",
        [ids],
      ),
      yayin: await satir(
        "select person_id, field::text, claim_id from published_field where person_id = any($1) order by 1, 2",
        [ids],
      ),
      medya: await satir("select id, person_id from media where person_id = any($1) order by id", [ids]),
      olay: await satir("select * from event_person where person_id = any($1) order by 1, 2", [ids]),
    };
  };
  const foto = (x: Kisi, sha: string) =>
    tek(
      `insert into media (person_id, sha256, path, mime, raw_document_id, rights_basis, attribution)
       values ($1, $2, 'x', 'image/jpeg', $3, 'resmi_kaynakli', 'Uydurma') returning id`,
      [x.id, sha, x.belge],
    );
  const olay = (ad: string) => tek("insert into event (title) values ($1) returning id", [ad]);
  const katil = (o: string, x: Kisi) => c.query("insert into event_person values ($1, $2)", [o, x.id]);

  test("birleştir → geri al kayıpsız (yayın, fotoğraf, olay dahil)", async () => {
    const h = await kisi({ ...TAM, rutbe: "Uydurma" }, "jgk");
    await hepsiniKabul(k);
    await hepsiniKabul(h);
    await yap(() => yayinla(c, k.id));
    await yap(() => yayinla(c, h.id));
    await foto(k, "ortak");
    await foto(h, "ortak");
    await foto(k, "yalniz-k");
    const [ortak, yalniz] = [await olay("ortak"), await olay("yalnız k")];
    await katil(ortak, k);
    await katil(ortak, h);
    await katil(yalniz, k);
    const once = await goruntu(k, h);

    let m = "";
    await yap(async () => (m = await birlestir(c, "sahip", k.id, h.id)));
    const ara = await goruntu(k, h);
    expect(ara.kisi.find((x) => x.id === k.id)).toMatchObject({ status: "birlesti", merged_into: h.id });
    expect(new Set(ara.iddia.map((x) => x.person_id))).toEqual(new Set([h.id]));
    expect(ara.olay).toHaveLength(2);
    expect(ara.medya.filter((x) => x.person_id === h.id)).toHaveLength(2);
    expect(ara.yayin.every((x) => x.person_id === h.id)).toBe(true);

    await yap(() => ayir(c, "sahip", m));
    expect(await goruntu(k, h)).toEqual(once);
    await expect(yap(() => ayir(c, "sahip", m))).rejects.toThrow(/zaten geri alınmış/);
  });

  test("hedefte kaynağın iddiası seçildiyse ayırınca hedeften düşer", async () => {
    const h = await kisi({ ad: "Hedef" }, "jgk");
    let m = "";
    await yap(async () => (m = await birlestir(c, "sahip", k.id, h.id)));
    await hepsiniKabul(k);
    await yap(() => yayinla(c, h.id));
    await yap(() => ayir(c, "sahip", m));
    expect(await yayin(h)).toEqual([]);
    expect((await durum(h))?.status).toBe("taslak");
    expect(await satir("select distinct status::text from claim where person_id = $1", [k.id])).toEqual([
      { status: "kabul" },
    ]);
  });

  test("zincirde sıra dışı geri alma reddedilir", async () => {
    const [a, b, d] = [await kisi(), await kisi(), await kisi()];
    let m1 = "";
    let m2 = "";
    await yap(async () => (m1 = await birlestir(c, "sahip", a.id, b.id)));
    await yap(async () => (m2 = await birlestir(c, "sahip", b.id, d.id)));
    await expect(yap(() => ayir(c, "sahip", m1))).rejects.toThrow(/sonradan yapılan/);
    await yap(() => ayir(c, "sahip", m2));
    await yap(() => ayir(c, "sahip", m1));
    expect(
      await satir("select distinct status::text from person where id = any($1)", [[a.id, b.id, d.id]]),
    ).toEqual([{ status: "taslak" }]);
  });

  test("aynı hedefe yapılan sonraki birleştirme önce geri alınmalı", async () => {
    const [a, b, h] = [await kisi(), await kisi(), await kisi()];
    let m1 = "";
    await yap(async () => (m1 = await birlestir(c, "sahip", a.id, h.id)));
    await yap(() => birlestir(c, "sahip", b.id, h.id));
    await expect(yap(() => ayir(c, "sahip", m1))).rejects.toThrow(/sonradan yapılan/);
  });

  test("gizli, birleşmiş ya da kendisiyle birleştirme reddedilir", async () => {
    const [a, b] = [await kisi(), await kisi()];
    await expect(yap(() => birlestir(c, "sahip", a.id, a.id))).rejects.toThrow(/kendisiyle/);
    await yap(() => gizle(c, a.id));
    await expect(yap(() => birlestir(c, "sahip", a.id, b.id))).rejects.toThrow(/Gizli/);
    await expect(yap(() => birlestir(c, "sahip", b.id, a.id))).rejects.toThrow(/Gizli/);
    await yap(() => birlestir(c, "sahip", k.id, b.id));
    await expect(yap(() => birlestir(c, "sahip", k.id, b.id))).rejects.toThrow(/zaten birleşmiş/);
  });

  test("insanın 'ayrı kişiler' kararını devredilen onay bozamaz; insan bozabilir", async () => {
    const h = await kisi();
    const [a, b] = [k.id, h.id].sort();
    const aday = await tek(
      "insert into match_candidate (person_a, person_b, score, reasons) values ($1, $2, 1, '{}') returning id",
      [a, b],
    );
    await yap(() => adayReddet(c, "sahip", aday));
    await expect(yap(() => birlestir(c, "claude", k.id, h.id), "claude")).rejects.toThrow(/İnsan kararı/);
    await expect(yap(() => adayReddet(c, "claude", aday), "claude")).rejects.toThrow(/karar verilmiş/);
    let m = "";
    await yap(async () => (m = await birlestir(c, "sahip", k.id, h.id)));
    await expect(yap(() => ayir(c, "claude", m), "claude")).rejects.toThrow(/İnsan kararı/);
  });

  test("fotoğraf: 10 yıl onaylı şehadet tarihinden; duyuru tarihinden hesaplanmaz", async () => {
    const f = await foto(k, "f1");
    await expect(yap(() => fotoKabul(c, "sahip", f))).rejects.toThrow(/şehadet tarihi olmadan/);
    await hepsiniKabul(k);
    await yap(() => fotoKabul(c, "claude", f), "claude");
    expect(
      await satir("select status::text, publish_after::text, decided_by from media where id = $1", [f]),
    ).toEqual([{ status: "kabul", publish_after: "2011-02-04", decided_by: "claude" }]);
    const d = await kisi({ ...TAM, sehadet_tarihi: tarih("2001-02-03", "duyuru") });
    await hepsiniKabul(d);
    const fd = await foto(d, "f2");
    await expect(yap(() => fotoKabul(c, "sahip", fd))).rejects.toThrow(/şehadet tarihi olmadan/);
  });

  test("fotoğrafta insan kararı ve MSB sınırı", async () => {
    await hepsiniKabul(k);
    const f = await foto(k, "f3");
    await yap(() => fotoReddet(c, "sahip", f, "gizli"));
    await expect(yap(() => fotoKabul(c, "claude", f), "claude")).rejects.toThrow(/İnsan kararı/);
    await expect(yap(() => fotoReddet(c, "claude", f, "ret"), "claude")).rejects.toThrow(/insan kararı/);
    const m = await kisi(TAM, "msb");
    const fm = await foto(m, "f4");
    await expect(yap(() => fotoKabul(c, "claude", fm), "claude")).rejects.toThrow(/yalnız proje sahibi/);
  });
});
