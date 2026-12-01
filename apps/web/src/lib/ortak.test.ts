// Tüm kişiler uydurmadır.
import { expect, test } from "vitest";
import {
  BOS_SUZGEC,
  bugun,
  emanetOku,
  emanetYaz,
  gunAdi,
  nehir,
  suz,
  tarihMetni,
  type Ozet,
} from "./ortak.ts";

const k = (ad: string, deger: string, ek: Partial<Ozet> = {}): Ozet => ({
  slug: ad.toLowerCase(),
  ad,
  rutbe: "Uzman Çavuş",
  kurum: "Jandarma Genel Komutanlığı",
  tarih: {
    deger,
    hassasiyet: deger.length === 10 ? "gun" : deger.length === 7 ? "ay" : "yil",
    tur: "sehadet",
  },
  yer: "Iğdır",
  il: "Iğdır",
  foto: null,
  ...ek,
});
const L = [
  k("Işıl İnci ÇAĞLAR", "2016-02-29"),
  k("Örnek Kişi", "2016-02"),
  k("Şükrü Kişi", "2010-05-05", {
    kurum: "Emniyet Genel Müdürlüğü",
    il: "Van",
    yer: "Erciş, Van",
    rutbe: "Polis Memuru",
  }),
  k("Yalnız Yıl", "2009"),
];
const ara = (s: Partial<typeof BOS_SUZGEC>) => suz(L, { ...BOS_SUZGEC, ...s }).map((x) => x.ad.split(" ")[0]);

test.each([
  ["ışıl", ["Işıl"]],
  ["ISIL", ["Işıl"]],
  ["isil caglar", ["Işıl"]],
  ["caglar isil", ["Işıl"]],
  ["sukru", ["Şükrü"]],
  ["kişi", ["Örnek", "Şükrü"]],
  ["kis", ["Örnek", "Şükrü"]],
  ["ercis", ["Şükrü"]],
  ["2016", ["Işıl", "Örnek"]],
  ["polis van", ["Şükrü"]],
  ["rnek", []],
  ["yok", []],
  ["şükrü çağlar", []],
  ["   ", ["Işıl", "Örnek", "Şükrü", "Yalnız"]],
])("arama: %s", (yazi, beklenen) => {
  expect(ara({ yazi })).toEqual(beklenen);
});

test.each([
  [{ kurum: "Emniyet Genel Müdürlüğü" }, ["Şükrü"]],
  [{ il: "Van" }, ["Şükrü"]],
  [{ rutbe: "Polis Memuru" }, ["Şükrü"]],
  [{ ilkYil: "2010", sonYil: "2015" }, ["Şükrü"]],
  [{ sonYil: "2009" }, ["Yalnız"]],
  [{ yazi: "kişi", il: "Iğdır" }, ["Örnek"]],
])("süzgeç: %j", (s, beklenen) => {
  expect(ara(s)).toEqual(beklenen);
});

test("nehir: ay başlıkları; günü bilinmeyen uydurulmaz", () => {
  expect(nehir(L).map((b) => [b.baslik, b.kisiler.length])).toEqual([
    ["Şubat 2016", 2],
    ["Mayıs 2010", 1],
    ["2009, günü bilinmeyen", 1],
  ]);
});

test("tarih türü şehadet değilse açıkça yazar", () => {
  expect(tarihMetni({ deger: "2016-02-29", hassasiyet: "gun", tur: "sehadet" })).toBe("29 Şubat 2016");
  expect(tarihMetni({ deger: "2016", hassasiyet: "yil", tur: "duyuru" })).toBe(
    "2016 (kaynaktaki liste tarihi)",
  );
});

test("bugün ve gün adı", () => {
  expect(bugun(new Date(2026, 11, 1, 23, 59))).toMatchObject({ anahtar: "12-01", yil: 2026 });
  expect(gunAdi("02-29")).toBe("29 Şubat");
});

test("emanet: ekle, çıkar, tekrar etmez; bozuk ya da kapalı depoda çökmez", () => {
  const m = new Map<string, string>();
  const depo = {
    getItem: (a: string) => m.get(a) ?? null,
    setItem: (a: string, v: string) => void m.set(a, v),
  };
  expect(emanetOku(depo)).toEqual([]);
  expect(emanetYaz("ornek-kisi", true, depo)).toBe(true);
  emanetYaz("ornek-kisi", true, depo);
  emanetYaz("baska", true, depo);
  expect(emanetOku(depo)).toEqual(["ornek-kisi", "baska"]);
  emanetYaz("ornek-kisi", false, depo);
  expect(emanetOku(depo)).toEqual(["baska"]);
  for (const bozuk of ["{", "null", '{"a":1}', '[1,"<script>","../x"]']) {
    m.set("vefa-emanet-1", bozuk);
    expect(emanetOku(depo)).toEqual([]);
  }
  const kapali = {
    getItem: () => {
      throw new Error("kapalı");
    },
    setItem: () => {
      throw new Error("kapalı");
    },
  };
  expect(emanetOku(kapali)).toEqual([]);
  expect(emanetYaz("a", true, kapali)).toBe(false);
});
