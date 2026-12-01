// Aynı vektörler services/collector/tests/test_metin.py içinde Python'da da sınanır.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { adSoyadAyir, kucukHarf, tarihOku, unvanAyir } from "./index.ts";

type Uclu = [string, string | null, string | null];
interface Vektorler {
  tarih: Uclu[];
  unvan: Uclu[];
  adSoyad: Uclu[];
  kucukHarf: [string, string][];
}

const v = JSON.parse(readFileSync(new URL("./vektorler.json", import.meta.url), "utf8")) as Vektorler;

test.each(v.tarih)("tarih %s", (ham, deger, hassasiyet) => {
  expect(tarihOku(ham, "olay")).toEqual(deger === null ? null : { deger, hassasiyet, tur: "olay" });
});
test.each(v.unvan)("unvan %s", (ham, unvan, ad) => {
  expect(unvanAyir(ham)).toEqual({ unvan, ad });
});
test.each(v.adSoyad)("ad/soyad %s", (ham, ad, soyad) => {
  expect(adSoyadAyir(ham)).toEqual({ ad, soyad });
});
test.each(v.kucukHarf)("küçük harf %s", (ham, beklenen) => {
  expect(kucukHarf(ham)).toBe(beklenen);
});
