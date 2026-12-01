import { describe, expect, test } from "vitest";
import {
  ILLER,
  adBicimi,
  adSoyadAyir,
  anahtar,
  buyukHarf,
  gununYapraklari,
  ilBul,
  kapsamda,
  kucukHarf,
  portreYayinTarihi,
  rutbeOku,
  slug,
  tarihOku,
  tarihYaz,
  temizle,
  unvanAyir,
  yaprak,
  yerKisa,
} from "./index.ts";

describe("metin", () => {
  test.each([
    ["IĞDIR", "ığdır"],
    ["İSTANBUL", "istanbul"],
    ["ŞIRNAK", "şırnak"],
    ["I\u0307ZMİR", "izmir"], // ayrışık İ (I + U+0307)
  ])("küçük harf %s → %s", (a, b) => {
    expect(kucukHarf(a)).toBe(b);
  });
  test("büyük harf", () => {
    expect(buyukHarf("ışık isim")).toBe("IŞIK İSİM");
  });
  test.each([
    ["mehmet ALİ  örnek", "Mehmet Ali Örnek"],
    ["IŞIL İNCİ", "Işıl İnci"],
    ["örnek-deneme", "Örnek-Deneme"],
  ])("ad biçimi %s → %s", (a, b) => {
    expect(adBicimi(a)).toBe(b);
  });
  test("anahtar: aksan, şapka, kesme ve ayrışık Unicode aynı sonucu verir", () => {
    const beklenen = "isil gul cakir oz";
    expect(anahtar("IŞIL GÜL ÇAKIR ÖZ")).toBe(beklenen);
    expect(anahtar("Işıl  gül Çakır-öz")).toBe(beklenen);
    expect(anahtar("IŞIL GÜL ÇAKIR ÖZ".normalize("NFD"))).toBe(beklenen);
    expect(anahtar("Hakkâri")).toBe(anahtar("Hakkari"));
    expect(anahtar("Ta’rık")).toBe("tarik");
  });
  test("temizle görünmez karakterleri ve sert boşluğu giderir", () => {
    expect(temizle(" Örnek\u00A0\u200BKİŞİ\n")).toBe("Örnek KİŞİ");
  });
  test("anahtar rakamları korur", () => {
    expect(anahtar("57. Alay")).toBe("57 alay");
  });
  test("slug", () => {
    expect(slug("Işıl ÖRNEK")).toBe("isil-ornek");
  });
});

describe("tarih", () => {
  test.each([
    ["28.10.2026", "2026-10-28", "gun"],
    ["5.03.2025", "2025-03-05", "gun"],
    ["4 Aralık 2013", "2013-12-04", "gun"],
    ["07 HAZİRAN 2001", "2001-06-07", "gun"],
    ["Ağustos 1997", "1997-08", "ay"],
    ["1997", "1997", "yil"],
    ["2024-02-29", "2024-02-29", "gun"],
  ])("%s → %s", (ham, deger, hassasiyet) => {
    expect(tarihOku(ham, "sehadet")).toEqual({ deger, hassasiyet, tur: "sehadet" });
  });
  test.each([
    "31.02.2020",
    "29.02.2023",
    "32.01.2020",
    "10.13.2020",
    "5 Foo 2020",
    "",
    "0001",
    "yaklaşık 1997",
    "1.1.97",
  ])("geçersiz ya da belirsiz: %s → null", (ham) => {
    expect(tarihOku(ham, "olay")).toBeNull();
  });
  test("yazım hassasiyeti aşmaz", () => {
    const yaz = (s: string) => {
      const t = tarihOku(s, "olay");
      return t && tarihYaz(t);
    };
    expect(yaz("2013-12-04")).toBe("4 Aralık 2013");
    expect(yaz("2013-12")).toBe("Aralık 2013");
    expect(yaz("2013")).toBe("2013");
  });
  test("yaprak yalnız günü bilinende", () => {
    expect(yaprak({ deger: "2016-02-29", hassasiyet: "gun", tur: "sehadet" })).toBe("02-29");
    expect(yaprak({ deger: "2016-02", hassasiyet: "ay", tur: "sehadet" })).toBeNull();
  });
  test("29 Şubat artık olmayan yılda unutulmaz, artık yılda iki kez anılmaz", () => {
    expect(gununYapraklari(2027, 2, 28)).toEqual(["02-28", "02-29"]);
    expect(gununYapraklari(2028, 2, 28)).toEqual(["02-28"]);
    expect(gununYapraklari(2028, 2, 29)).toEqual(["02-29"]);
  });
  test("kapsam sınırı", () => {
    expect(kapsamda({ deger: "1996-01-01", hassasiyet: "gun", tur: "sehadet" })).toBe(true);
    expect(kapsamda({ deger: "1995-12-31", hassasiyet: "gun", tur: "sehadet" })).toBe(false);
  });
  test.each([
    ["2016-12-01", "gun", "2026-12-02"],
    ["2016-02-29", "gun", "2026-03-02"],
    ["2016-02", "ay", "2026-03-01"],
    ["2016", "yil", "2027-01-01"],
  ] as const)("portre süresi %s (%s) → %s", (deger, hassasiyet, beklenen) => {
    expect(portreYayinTarihi({ deger, hassasiyet, tur: "sehadet" })).toBe(beklenen);
  });
  test("duyuru tarihinden portre süresi hesaplanmaz", () => {
    expect(portreYayinTarihi({ deger: "2001-01-01", hassasiyet: "gun", tur: "duyuru" })).toBeNull();
  });
});

describe("sözlük", () => {
  test("81 benzersiz il", () => {
    expect(new Set(ILLER.map(anahtar)).size).toBe(81);
    expect(ILLER[5]).toBe("Ankara");
    expect(ILLER[80]).toBe("Düzce");
    for (const il of ILLER) expect(ilBul(buyukHarf(il))).toBe(il);
  });
  test.each([
    ["Hakkâri", "Hakkari"],
    ["K.Maraş", "Kahramanmaraş"],
    ["İÇEL", "Mersin"],
    ["Ağrı ili", "Ağrı"],
    ["Bilinmeyen", null],
  ])("il %s → %s", (a, b) => {
    expect(ilBul(a)).toBe(b);
  });
  test.each([
    ["VAN-ERCİŞ-KOZLUCA MAHALLESİ 43.KM.Sİ", "Erciş, Van"],
    ["SAKARYA- AKYAZI- VAKIF MAHALLESİ", "Akyazı, Sakarya"],
    ["ANKARA-NİĞDE OTOYOLU 48.KM.Sİ", "Ankara"],
    ["ŞIRNAK / Merkez", "Şırnak"],
    ["Ankara - Konya", "Ankara"],
    ["HAKKÂRİ-ÇUKURCA", "Çukurca, Hakkari"],
    ["SİİRT-ÖRNEK DAĞI-KUZEYİ", "Siirt"],
    ["ŞIRNAK-MLERKEZ-KÖY", "Şırnak"],
    ["IRAK KUZEYİ", null],
    ["", null],
  ])("yayındaki yer %s → %s", (ham, beklenen) => {
    expect(yerKisa(ham)).toBe(beklenen);
  });
  test.each([
    ["J. Uzm.Çvş.", "Jandarma Uzman Çavuş"],
    ["J. Asb.Kd.Bçvş.", "Jandarma Astsubay Kıdemli Başçavuş"],
    ["J. Uzm.J.VIII.Kad.Çvş.", "Jandarma Uzman Jandarma VIII Kademeli Çavuş"],
    ["J.Plt. Kd.Alb.", "Jandarma Pilot Kıdemli Albay"],
    ["Polis Memuru", "Polis Memuru"],
    ["J. Xyz.", null],
    ["J.İs. Asb.Çvş.", null],
  ])("rütbe %s → %s", (ham, acik) => {
    expect(rutbeOku(ham)).toEqual({ ham, acik });
  });
  test.each([
    ["Şehit Polis Memuru Örnek KİŞİ", "Polis Memuru", "Örnek KİŞİ"],
    ["ŞEHİT POLİS MEMURU ÖRNEK KİŞİ", "POLİS MEMURU", "ÖRNEK KİŞİ"],
    ["Örnek KİŞİ", null, "Örnek KİŞİ"],
    ["Polisan KİŞİ", null, "Polisan KİŞİ"],
    ["Şehit", null, "Şehit"],
  ])("unvan %s", (ham, unvan, ad) => {
    expect(unvanAyir(ham)).toEqual({ unvan, ad });
  });
  test.each([
    ["Mehmet Ali ÖRNEK", "Mehmet Ali", "ÖRNEK"],
    ["Örnek İKİ SOYAD", "Örnek", "İKİ SOYAD"],
    ["ÖRNEK KİŞİ", "ÖRNEK KİŞİ", null],
    ["Örnek Kişi", "Örnek Kişi", null],
  ])("ad/soyad %s", (ham, ad, soyad) => {
    expect(adSoyadAyir(ham)).toEqual({ ad, soyad });
  });
});
