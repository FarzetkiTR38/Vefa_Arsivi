import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { dogrula, silinecekler } from "./yedek.mjs";

const simdi = new Date("2026-12-01T10:00:00Z");
const ad = (gunOnce, saat = "030000") =>
  `vefa-${new Date(Date.parse("2026-12-01") - gunOnce * 864e5).toISOString().slice(0, 10)}T${saat}Z`;

test("aynı günün yalnız en yenisi kalır", () => {
  expect(silinecekler([ad(0, "030000"), ad(0, "150000")], simdi)).toEqual([ad(0, "030000")]);
});

test("60 günlük geçmişten 7 gün + 4 hafta kalır", () => {
  const hepsi = Array.from({ length: 60 }, (_, i) => ad(i));
  const sil = silinecekler(hepsi, simdi);
  const kalan = hepsi.filter((a) => !sil.includes(a));
  expect(kalan).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 14, 21, 28].map((g) => ad(g)));
});

test("tek yedek ne kadar eski olursa olsun silinmez", () => {
  expect(silinecekler([ad(400)], simdi)).toEqual([]);
  expect(silinecekler([ad(400), ad(500)], simdi)).toEqual([ad(500)]);
});

test("yedek olmayan ve yarım kalan klasörlere dokunmaz", () => {
  expect(silinecekler(["onemli", `${ad(90)}.yarim`, ad(0), "vefa-2020-01-01"], simdi)).toEqual([]);
});

let dizin;
beforeEach(() => {
  dizin = mkdtempSync(join(tmpdir(), "vefa-yedek-"));
  writeFileSync(join(dizin, "a.txt"), "içerik");
});
afterEach(() => rmSync(dizin, { recursive: true }));
const manifest = (dosyalar) => writeFileSync(join(dizin, "manifest.json"), JSON.stringify({ dosyalar }));
const ozet = createHash("sha256").update("içerik").digest("hex");

test("sağlam yedek", () => {
  manifest({ "a.txt": ozet });
  expect(dogrula(dizin).sorunlar).toEqual([]);
});

test("bozulan, eksilen ve dışarı taşan dosyayı yakalar", () => {
  manifest({ "a.txt": "0".repeat(64), "b.txt": ozet, "../c.txt": ozet });
  expect(dogrula(dizin).sorunlar).toEqual(["bozuk: a.txt", "eksik: b.txt", "yedek dışı yol: ../c.txt"]);
});
