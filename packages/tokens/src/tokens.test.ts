import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { ACIK, KOYU, LEVHA, adSigdir, css, damarlar, karsitlik } from "./index.ts";

describe.each([
  ["açık", ACIK],
  ["koyu", KOYU],
])("%s tema karşıtlığı (WCAG 2.2 AA)", (_, p) => {
  test.each([
    ["yazi", "zemin"],
    ["yazi", "yuzey"],
    ["soluk", "zemin"],
    ["soluk", "yuzey"],
    ["al", "zemin"],
    ["al", "yuzey"],
    ["alUstu", "al"],
    ["tasYazi", "tas"],
  ] as const)("%s / %s ≥ 4,5", (a, b) => {
    expect(karsitlik(p[a], p[b])).toBeGreaterThanOrEqual(4.5);
  });
});

test("karşıtlık hesabı", () => {
  expect(karsitlik("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(karsitlik("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});

test("tokens.css güncel", () => {
  expect(readFileSync(new URL("./tokens.css", import.meta.url), "utf8")).toBe(css());
});

describe("künye levhası", () => {
  test("aynı kişi hep aynı, farklı kişi farklı", () => {
    expect(damarlar("ornek-kisi-2001")).toEqual(damarlar("ornek-kisi-2001"));
    expect(damarlar("ornek-kisi-2001")).not.toEqual(damarlar("ornek-kisi-2002"));
  });
  test("çizgiler birbirini kesmez, sayılar geçerli", () => {
    for (let i = 0; i < 300; i++) {
      const d = damarlar(`uydurma-${String(i)}`);
      expect(d.length).toBeGreaterThanOrEqual(9);
      const uclar = d.map((y) => y.match(/-?\d+\.\d|-?\d+/g)?.map(Number) ?? []);
      for (const u of uclar) expect(u.every(Number.isFinite)).toBe(true);
      const baslangic = uclar.map((u) => u[1] ?? 0);
      const bitis = uclar.map((u) => u[7] ?? 0);
      for (let k = 1; k < d.length; k++) {
        expect(baslangic[k]).toBeGreaterThan(baslangic[k - 1] ?? 0);
        expect(bitis[k]).toBeGreaterThan(bitis[k - 1] ?? 0);
      }
    }
  });
  test.each([
    "Işıl Ö",
    "Örnek Kişi",
    "Mehmet Ali Örnekoğlu",
    "Muhammed Nurullah Şükrü Çağlayangilleroğlu",
    "Ğ".repeat(14),
    "Ş".repeat(45),
    "Abdurrahmangazi Kahramanmaraşlıoğulları-Uydurmagiller",
    Array.from({ length: 12 }, () => "Örnek").join(" "),
  ])("ad taşmaz ve eksilmez: %s", (ad) => {
    const { satirlar, boy } = adSigdir(ad);
    for (const s of satirlar)
      expect(Array.from(s).length * boy * 0.74).toBeLessThanOrEqual(LEVHA.en - 56 + 0.001);
    expect(satirlar.length * boy * 1.2).toBeLessThanOrEqual(LEVHA.boy - 110);
    expect(satirlar.join("").replace(/[- ]/g, "")).toBe(ad.replace(/[- ]/g, ""));
  });
});
