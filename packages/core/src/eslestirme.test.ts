// Tüm kişiler uydurmadır.
import { describe, expect, test } from "vitest";
import { EN_AZ, adaylar, benzerlik, cokGuclu, degerlendir, tarihSkoru, type Profil } from "./eslestirme.ts";
import { tarihOku, type TarihTuru } from "./tarih.ts";

const t = (s: string, tur: TarihTuru = "sehadet") => {
  const x = tarihOku(s, tur);
  if (!x) throw new Error(s);
  return x;
};
let no = 0;
const p = (ad: string, tarih: string | null, ek: Partial<Profil> = {}): Profil => ({
  id: `k${String(++no).padStart(4, "0")}`,
  kaynaklar: [`kaynak${String(no)}`],
  adlar: [ad],
  tarihler: tarih ? [t(tarih)] : [],
  kurumlar: ["egm"],
  rutbeler: [],
  yerler: [],
  babaAdlari: [],
  dogumTarihleri: [],
  ...ek,
});

type Cift = [aciklama: string, a: Profil, b: Profil];

describe("etiketli set: farklı kişiler hiçbir zaman çok güçlü değil", () => {
  const farkli: Cift[] = [
    [
      "ad aynı, baba adı farklı",
      p("Örnek Kişi", "01.02.2016", { babaAdlari: ["Ali"] }),
      p("Örnek Kişi", "01.02.2016", { babaAdlari: ["Veli"] }),
    ],
    [
      "ad ve gün aynı, kurum farklı",
      p("Örnek Kişi", "01.02.2016"),
      p("Örnek Kişi", "01.02.2016", { kurumlar: ["jgk"] }),
    ],
    [
      "ad ve gün aynı, doğum yılı farklı",
      p("Örnek Kişi", "01.02.2016", { dogumTarihleri: [t("1980", "dogum")] }),
      p("Örnek Kişi", "01.02.2016", { dogumTarihleri: [t("1990", "dogum")] }),
    ],
    ["ad aynı, yıllar ayrı", p("Örnek Kişi", "01.02.2016"), p("Örnek Kişi", "01.02.2006")],
    ["ad aynı, bir hafta ara", p("Örnek Kişi", "01.02.2016"), p("Örnek Kişi", "07.02.2016")],
    ["ad aynı, tarihsiz", p("Örnek Kişi", null), p("Örnek Kişi", "01.02.2016")],
    ["ad aynı, yalnız yıl bilinen", p("Örnek Kişi", "2016"), p("Örnek Kişi", "01.02.2016")],
    ["kardeş: soyad ve gün aynı", p("Örnek Kişi", "01.02.2016"), p("Deneme Kişi", "01.02.2016")],
    ["tek harf fark", p("Hasan Örnek", "01.02.2016"), p("Hakan Örnek", "01.02.2016")],
    ["ikinci ad fazla", p("Mehmet Örnek", "01.02.2016"), p("Mehmet Ali Örnek", "01.02.2016")],
    [
      "aynı kaynakta iki kayıt",
      p("Örnek Kişi", "01.02.2016", { kaynaklar: ["egm"] }),
      p("Örnek Kişi", "01.02.2016", { kaynaklar: ["egm"] }),
    ],
  ];
  test.each(farkli)("%s", (_, a, b) => {
    expect(adaylar([a, b]).filter(cokGuclu)).toEqual([]);
  });
});

describe("etiketli set: aynı kişi aday listesine girer", () => {
  const ayni: Cift[] = [
    ["birebir", p("Örnek Kişi", "01.02.2016"), p("Örnek Kişi", "01.02.2016")],
    ["büyük/küçük harf ve aksan", p("IŞIL ÖRNEK", "01.02.2016"), p("Işıl Örnek", "01.02.2016")],
    ["soyad önce", p("KİŞİ ÖRNEK", "01.02.2016"), p("Örnek Kişi", "01.02.2016")],
    [
      "duyuru iki gün sonra",
      p("Örnek Kişi", "01.02.2016"),
      p("Örnek Kişi", null, { tarihler: [t("03.02.2016", "duyuru")] }),
    ],
    ["ikinci ad eksik", p("Mehmet Örnekoğlu", "01.02.2016"), p("Mehmet Ali Örnekoğlu", "01.02.2016")],
    ["yazım farkı", p("Örnek Kişioğlu", "01.02.2016"), p("Örnek Kişoğlu", "01.02.2016")],
    ["yalnız yıl", p("Örnek Kişi", "2016"), p("Örnek Kişi", "01.02.2016")],
  ];
  test.each(ayni)("%s", (_, a, b) => {
    expect(adaylar([a, b])).toHaveLength(1);
  });
  test.each(ayni.slice(0, 2))("tek tuşla onaya uygun: %s", (_, a, b) => {
    expect(adaylar([a, b]).every(cokGuclu)).toBe(true);
  });
});

test("benzemeyenler aday olmaz", () => {
  expect(adaylar([p("Örnek Kişi", "01.02.2016"), p("Başka Biri", "01.02.2016")])).toEqual([]);
  expect(adaylar([p("Örnek Kişi", "01.02.2016"), p("Örnek Kişi", "01.02.1997")])).toEqual([]);
});

test("insana gösterilecek uyarılar eksiksiz", () => {
  const a = p("Örnek Kişi", "01.02.2016");
  const uyari = (b: Profil) => degerlendir(a, b).gerekce.uyari;
  expect(uyari(p("Örnek Kişi", "01.02.2016"))).toBeUndefined();
  expect(uyari(p("Örnek Kişi", "01.02.2016", { kurumlar: ["jgk"] }))).toEqual(["kurum farklı"]);
  expect(uyari(p("Örnek Kişi", "02.02.2016"))).toEqual(["tarih birebir değil"]);
  expect(uyari(p("Örnek Kişi", null))).toEqual(["tarih karşılaştırılamadı"]);
});

test("adı birebir olmayan ve tarihi birkaç gün oynayan da aday olur", () => {
  const a = p("Örnek Kişi", "01.02.2016");
  const b = p("Kişi Örnek", null, { tarihler: [t("03.02.2016", "duyuru")] });
  expect(adaylar([a, b])).toHaveLength(1);
});

test("okunamayan adlar birbirine eşit sayılmaz", () => {
  expect(adaylar([p("---", "01.02.2016"), p("???", "01.02.2016")])).toEqual([]);
  expect(degerlendir(p("---", "01.02.2016"), p("???", "01.02.2016")).incele).toBe(true);
});

test("eksik alan cezalandırılmaz, çelişen alan düşürür", () => {
  const a = p("Örnek Kişi", "01.02.2016", { babaAdlari: ["Ali"] });
  const bos = degerlendir(a, p("Örnek Kişi", "01.02.2016"));
  const celisen = degerlendir(a, p("Örnek Kişi", "01.02.2016", { babaAdlari: ["Veli"] }));
  expect(bos.skor).toBe(1);
  expect(celisen.skor).toBeLessThan(bos.skor);
  expect(celisen.gerekce.uyari).toContain("baba adı çelişiyor");
});

test("birden çok değeri olan (birleşmiş) kişide en iyi eşleşme alınır", () => {
  const a = p("Örnek Kişi", "01.02.2016", { adlar: ["Ö. Kişi", "Örnek Kişi"] });
  expect(degerlendir(a, p("Örnek Kişi", "01.02.2016")).gerekce.ad).toBe(1);
});

test("sonuç sıradan bağımsız, kimlikler sıralı", () => {
  const a = p("Örnek Kişi", "01.02.2016");
  const b = p("Örnek Kişi", "02.02.2016");
  expect(degerlendir(a, b)).toEqual(degerlendir(b, a));
  expect(degerlendir(b, a).a).toBe(a.id);
  expect(adaylar([a, b])).toEqual(adaylar([b, a]));
});

test("her çift bir kez, kendisiyle eşleşme yok", () => {
  const ks = [1, 2, 3].map(() => p("Örnek Kişi", "01.02.2016"));
  expect(adaylar(ks)).toHaveLength(3);
  const [tek] = ks;
  expect(adaylar(tek ? [{ ...tek, tarihler: [t("01.02.2016"), t("02.02.2016")] }] : [])).toEqual([]);
});

test.each([
  ["01.02.2016", "01.02.2016", 1],
  ["01.02.2016", "02.02.2016", 0.8],
  ["01.02.2016", "08.02.2016", 0.5],
  ["01.02.2016", "02.03.2016", 0.2],
  ["01.02.2016", "03.03.2016", 0],
  ["31.12.2015", "01.01.2016", 0.8],
  ["Şubat 2016", "01.02.2016", 0.8],
  ["2016", "Şubat 2016", 0.6],
  ["2015", "01.02.2016", 0],
])("tarih skoru %s ~ %s = %s", (a, b, beklenen) => {
  expect(tarihSkoru(t(a), t(b))).toBe(beklenen);
});

test("benzerlik pg_trgm ile aynı değeri verir", () => {
  // select similarity('ornek kisi', 'ornek kisioglu')
  expect(benzerlik("Örnek Kişi", "Örnek Kişioğlu")).toBe(0.625);
  expect(benzerlik("", "")).toBe(0);
});

test("10.000 kişide makul sürede çalışır", () => {
  const ks = Array.from({ length: 10_000 }, (_, i) =>
    p(
      `Ad${String(i % 700)} Soyad${String(i % 900)}`,
      `${String((i % 28) + 1)}.${String((i % 12) + 1)}.${String(1996 + (i % 30))}`,
    ),
  );
  const bas = performance.now();
  const s = adaylar(ks);
  expect(performance.now() - bas).toBeLessThan(15_000);
  expect(s.every((x) => x.skor >= EN_AZ)).toBe(true);
}, 30_000);
