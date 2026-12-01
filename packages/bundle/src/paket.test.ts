// Tüm kişiler uydurmadır.
import { createHash, generateKeyPairSync } from "node:crypto";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { acikAnahtar, anahtarAl, imzaGecerli, imzala } from "./imza.ts";
import { dogrula, type Kisi, type Manifest } from "./model.ts";
import { araSorgusu, paketAc, paketle, sonPaket, sqliteYaz } from "./paketle.ts";
import { uydurmaKisi, uydurmaPaket } from "./uydurma.ts";

const { privateKey: ozel } = generateKeyPairSync("ed25519");
const acik = acikAnahtar(ozel);
let veri: string;
beforeEach(() => {
  veri = mkdtempSync(join(tmpdir(), "vefa-paket-"));
});
afterEach(() => {
  rmSync(veri, { recursive: true });
});
const tek = (ek: Partial<Kisi>) => ({ kisiler: [uydurmaKisi(1, ek)], olaylar: [] });
const kunyesiz = (alan: string) => uydurmaKisi(1).kunye.filter((k) => k.alan !== alan);
const FOTO = {
  yol: `media/${"a".repeat(64)}.jpg`,
  sha256: "a".repeat(64),
  atif: "Uydurma",
  dayanak: "aile_izni",
};
const kunyeEk = (ek: object) => [
  ...uydurmaKisi(1).kunye,
  { ...uydurmaKisi(1).kunye[0], ...ek } as Kisi["kunye"][number],
];

describe("doğrulayıcı", () => {
  test("geçerli paket", () => {
    expect(dogrula(uydurmaPaket(50))).toEqual([]);
    expect(dogrula(tek({ foto: FOTO }))).toEqual([]);
  });
  const ret: [string, Partial<Kisi>][] = [
    ["kaynaksız alan: ad", { kunye: kunyesiz("ad") }],
    ["kaynaksız alan: kurum", { kunye: kunyesiz("kurum") }],
    ["kaynaksız alan: tarih", { kunye: kunyesiz("sehadet_tarihi") }],
    ["kaynaksız alan: yer", { kunye: kunyesiz("sehadet_yeri") }],
    ["kaynaksız alan: rutbe", { rutbe: "Uydurma", kunye: kunyesiz("rutbe") }],
    ["kaynaksız alan: biyografi", { biyografi: "Kaynaksız metin" }],
    ["kaynaksız alan: memleket", { memleket: "Ankara" }],
    ["kaynaksız alan: defin", { defin: "Uydurma" }],
    ["kaynaksız alan: dogumYeri", { dogumYeri: "Uydurma" }],
    ["kaynaksız alan: gorev", { gorev: "Uydurma" }],
    ["kaynaksız alan: dogum", { dogum: { deger: "1980", hassasiyet: "yil", tur: "dogum" } }],
    ["kaynaksız alan: ad", { kunye: uydurmaKisi(1).kunye.map((k) => ({ ...k, secilen: false })) }],
    ["yayınlanamaz alan: baba_adi", { kunye: kunyeEk({ alan: "baba_adi" }) }],
    ["yayınlanamaz alan: olay", { kunye: kunyeEk({ alan: "olay" }) }],
    ["yayınlanamaz alan: birlik", { kunye: kunyeEk({ alan: "birlik" }) }],
    ["boş kaynak", { kunye: kunyeEk({ kaynak: " " }) }],
    ["güvensiz kaynak adresi", { kunye: kunyeEk({ url: "javascript:alert(1)" }) }],
    ["bozuk adres", { slug: "../kacis" }],
    ["bozuk adres", { slug: "Büyük" }],
    ["ad ya da kurum boş", { ad: " " }],
    ["kapsam dışı tarih", { tarih: { deger: "1995-12-31", hassasiyet: "gun", tur: "sehadet" } }],
    ["hak kaydı yok", { foto: { ...FOTO, atif: "" } }],
    ["hak kaydı yok", { foto: { ...FOTO, dayanak: "haber" } }],
    ["hak kaydı yok", { foto: { ...FOTO, dayanak: "bilinmiyor" } }],
    ["bozuk fotoğraf yolu", { foto: { ...FOTO, yol: "media/../../.env" } }],
    ["olmayan olaya bağlı", { olay: "yok" }],
  ];
  test.each(ret)("reddeder: %s", (ileti, ek) => {
    const s = dogrula(tek(ek));
    expect(s.join("\n")).toContain(ileti);
    expect(() => paketle(tek(ek), { tur: "yerel", veri, ozel })).toThrow("Paket üretilmedi");
    expect(readdirSync(veri)).toEqual([]);
  });
  test("aynı adres ve aynı kimlik", () => {
    const a = uydurmaKisi(1);
    expect(dogrula({ kisiler: [a, { ...uydurmaKisi(2), slug: a.slug }], olaylar: [] }).join()).toContain(
      "aynı adres",
    );
    expect(dogrula({ kisiler: [a, { ...uydurmaKisi(2), id: a.id }], olaylar: [] }).join()).toContain(
      "aynı kimlik",
    );
  });
  test("olay: ikiden az ya da yayında olmayan kişi", () => {
    const o = { slug: "o", baslik: "x", tarih: null, ozet: null };
    const a = uydurmaKisi(1);
    expect(dogrula({ kisiler: [a], olaylar: [{ ...o, kisiler: [a.slug] }] }).join()).toContain("ikiden az");
    expect(dogrula({ kisiler: [a], olaylar: [{ ...o, kisiler: [a.slug, "yok"] }] }).join()).toContain(
      "yayında olmayan",
    );
  });
  test("sorun iletisi ad içermez", () => {
    const s = dogrula(tek({ slug: "!!", kunye: [] }));
    expect(s.join()).not.toContain("Deneme");
  });
});

describe("paket", () => {
  test("üretilir, imzası ve dosyaları doğrulanır, sürüm artar", () => {
    const simdi = new Date("2026-12-01T10:00:00Z");
    const p = uydurmaPaket(40);
    const a = paketle(p, { tur: "yerel", veri, ozel, simdi });
    expect(paketAc(a.dizin, acik)).toMatchObject({
      surum: "2026.12.01.1",
      kisi: 40,
      olay: 1,
      kaldirilan: [],
    });
    const b = paketle(p, { tur: "yerel", veri, ozel, simdi });
    expect(b.manifest.surum).toBe("2026.12.01.2");
    expect(sonPaket(veri, "yerel")).toBe(b.dizin);
    expect(sonPaket(veri, "acik")).toBeNull();
    // Aynı veri aynı dosyaları üretir: istemci yalnız değişeni indirir.
    const json = (m: Manifest) => Object.entries(m.dosyalar).filter(([y]) => y.endsWith(".json"));
    expect(json(b.manifest)).toEqual(json(a.manifest));
  });
  test("366 Gün yaprağına yalnız günü bilinen şehadet tarihi girer", () => {
    const tarih = (tur: "sehadet" | "duyuru", deger = "2016-02-29") =>
      ({ deger, hassasiyet: deger.length === 10 ? "gun" : "yil", tur }) as const;
    const kisiler = [
      uydurmaKisi(1, { tarih: tarih("sehadet") }),
      uydurmaKisi(2, { tarih: tarih("duyuru") }),
      uydurmaKisi(3, { tarih: tarih("sehadet", "2016") }),
    ];
    const { dizin } = paketle({ kisiler, olaylar: [] }, { tur: "yerel", veri, ozel });
    expect(readdirSync(join(dizin, "days"))).toEqual(["02-29.json"]);
    expect(JSON.parse(readFileSync(join(dizin, "days/02-29.json"), "utf8"))).toHaveLength(1);
    const db = new DatabaseSync(join(dizin, "archive.sqlite"), { readOnly: true });
    expect(
      db
        .prepare("select yaprak from kisi order by id")
        .all()
        .map((r) => r.yaprak),
    ).toEqual(["02-29", null, null]);
    db.close();
  });
  test("10. sürüm 9.'dan yenidir", () => {
    for (let i = 0; i < 10; i++)
      paketle(tek({}), { tur: "yerel", veri, ozel, simdi: new Date("2026-12-01T10:00:00Z") });
    expect(sonPaket(veri, "yerel")).toMatch(/\.10$/);
  });
  test("değişen kişi yalnız kendi dosyasını değiştirir", () => {
    const p = uydurmaPaket(20);
    const a = paketle(p, { tur: "yerel", veri, ozel }).manifest.dosyalar;
    const [ilk, ...kalan] = p.kisiler;
    if (!ilk) throw new Error();
    const k2 = { ...ilk, rutbe: "Yeni", kunye: kunyeEk({ alan: "rutbe", deger: "Yeni" }) };
    const b = paketle({ ...p, kisiler: [k2, ...kalan] }, { tur: "yerel", veri, ozel }).manifest.dosyalar;
    const degisen = Object.keys(b).filter((y) => y.startsWith("people/") && a[y] !== b[y]);
    expect(degisen).toEqual([`people/${ilk.slug}.json`]);
  });
  test("kaldırılan kişi sonraki TÜM paketlerde bildirilir, geri gelirse düşer; yalnız kimlik yazar", () => {
    const [a, b] = [uydurmaKisi(1), uydurmaKisi(2)];
    const uret = (...kisiler: Kisi[]) =>
      paketle({ kisiler, olaylar: [] }, { tur: "yerel", veri, ozel }).manifest;
    uret(a, b);
    expect(uret(a).kaldirilan).toEqual([b.id]);
    const m = uret(a);
    expect(m.kaldirilan).toEqual([b.id]);
    expect(JSON.stringify(m)).not.toContain(b.slug);
    // Eski paketler diskten silinse de bildirim kaybolmaz.
    for (const ad of readdirSync(join(veri, "bundles/yerel")).filter((x) => !x.endsWith(m.surum)))
      rmSync(join(veri, "bundles/yerel", ad), { recursive: true });
    expect(uret(a).kaldirilan).toEqual([b.id]);
    expect(uret(a, b).kaldirilan).toEqual([]);
  });
  test("yerel paketten kaldırılan, herkese açık paketin listesine karışmaz", () => {
    paketle({ kisiler: [uydurmaKisi(1), uydurmaKisi(2)], olaylar: [] }, { tur: "yerel", veri, ozel });
    expect(paketle(tek({}), { tur: "acik", veri, ozel }).manifest.kaldirilan).toEqual([]);
  });
  test.each([
    [
      "oynanmış dosya",
      (d: string) => {
        appendFileSync(join(d, "index.json"), " ");
      },
      "bozuk dosya",
    ],
    [
      "silinmiş dosya",
      (d: string) => {
        rmSync(join(d, "archive.sqlite"));
      },
      "bozuk dosya",
    ],
    [
      "oynanmış manifest",
      (d: string) => {
        appendFileSync(join(d, "manifest.json"), " ");
      },
      "İmza",
    ],
    [
      "başka imza",
      (d: string) => {
        writeFileSync(
          join(d, "manifest.sig"),
          imzala(generateKeyPairSync("ed25519").privateKey, readFileSync(join(d, "manifest.json"))),
        );
      },
      "İmza",
    ],
    [
      "boş imza",
      (d: string) => {
        writeFileSync(join(d, "manifest.sig"), "");
      },
      "İmza",
    ],
  ])("açmaz: %s", (_, boz, hata) => {
    const { dizin } = paketle(uydurmaPaket(5), { tur: "yerel", veri, ozel });
    boz(dizin);
    expect(() => paketAc(dizin, acik)).toThrow(hata);
  });
  test("fotoğraf: içeriği özetiyle aynıysa girer, değilse paket üretilmez", () => {
    const icerik = Buffer.from("uydurma-foto");
    const sha = createHash("sha256").update(icerik).digest("hex");
    const p = tek({ foto: { ...FOTO, yol: `media/${sha}.jpg`, sha256: sha } });
    expect(() => paketle(p, { tur: "yerel", veri, ozel })).toThrow(/fotoğraf dosyası yok/);
    const yol = join(veri, "media", sha.slice(0, 2));
    mkdirSync(yol, { recursive: true });
    writeFileSync(join(yol, `${sha}.jpg`), "BASKA");
    expect(() => paketle(p, { tur: "yerel", veri, ozel })).toThrow(/bozuk/);
    writeFileSync(join(yol, `${sha}.jpg`), icerik);
    const { dizin } = paketle(p, { tur: "yerel", veri, ozel });
    expect(readFileSync(join(dizin, "media", `${sha}.jpg`))).toEqual(icerik);
    expect(sonPaket(veri, "yerel")).toBe(dizin);
  });
});

test("imza anahtarı bir kez üretilir ve kalıcıdır", () => {
  const a = acikAnahtar(anahtarAl(veri));
  expect(acikAnahtar(anahtarAl(veri))).toBe(a);
  expect(Buffer.from(a, "base64")).toHaveLength(32);
  const b = Buffer.from("x");
  expect(imzaGecerli(a, b, imzala(anahtarAl(veri), b))).toBe(true);
  expect(imzaGecerli("bozuk", b, "bozuk")).toBe(false);
});

describe("çevrimdışı arama", () => {
  const ara = (db: DatabaseSync, yazi: string): string[] => {
    const q = araSorgusu(yazi);
    return q
      ? db
          .prepare("select slug from ara where ara match ? limit 50")
          .all(q)
          .map((r) => String(r.slug))
      : [];
  };
  test("Türkçe: İ/ı, aksansız, ön ek, sözcük sırası; 10.000 kayıtta < 200 ms", () => {
    const p = uydurmaPaket(10_000);
    const ozel1 = uydurmaKisi(99_999, { slug: "ozel-1", ad: "Işıl İĞDİROĞLU Çakır", id: "x1" });
    const yol = join(veri, "a.sqlite");
    sqliteYaz(yol, { kisiler: [...p.kisiler, ozel1], olaylar: [] });
    const db = new DatabaseSync(yol, { readOnly: true });
    try {
      for (const y of [
        "Işıl İğdiroğlu",
        "isil igdiroglu",
        "IŞIL İĞDİROĞLU",
        "igdir isil",
        "çakır ışıl",
        "cakir",
      ])
        expect(ara(db, y), y).toContain("ozel-1");
      expect(ara(db, "bulunmayan isim")).toEqual([]);
      for (const y of ["", "   ", "'", '"', "*", "a OR b", "NEAR(", "-", "%", 'x" OR slug:*'])
        expect(() => ara(db, y)).not.toThrow();
      const sureler = ["orn", "isil kisi", "polis ankara 2016", "uydurma"].map((y) => {
        const bas = performance.now();
        ara(db, y);
        return performance.now() - bas;
      });
      expect(Math.max(...sureler)).toBeLessThan(200);
      expect(db.prepare("select count(*) as n from kisi where yaprak = '02-29'").get()?.n).toBe(
        p.kisiler.filter((k) => k.tarih.deger.endsWith("02-29")).length,
      );
    } finally {
      db.close();
    }
  }, 60_000);
});
