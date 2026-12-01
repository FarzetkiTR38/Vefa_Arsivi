import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Kisi, Manifest, Olay } from "@vefa/bundle/model";
import type { Ozet } from "./ortak.ts";

// scripts/web.mjs imzası doğrulanmış paketi buraya kopyalar; derleme başka hiçbir yerden okumaz.
const dizin = process.env.VEFA_PAKET_DIZIN ?? join(process.cwd(), "public", "veri");
const oku = (yol: string): unknown => JSON.parse(readFileSync(join(dizin, yol), "utf8"));

let bellek: { kisiler: Ozet[]; olaylar: Olay[] } | undefined;
export const dizinOku = () => (bellek ??= oku("index.json") as { kisiler: Ozet[]; olaylar: Olay[] });
export const manifest = (): Manifest => oku("manifest.json") as Manifest;
export const kisiOku = (slug: string): Kisi => oku(`people/${slug}.json`) as Kisi;

export const gunler = (): string[] =>
  Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(5, 10));

/** Yalnız günü bilinen şehadet tarihleri. */
export function gunKisileri(gun: string): Ozet[] {
  return dizinOku().kisiler.filter(
    (k) => k.tarih.tur === "sehadet" && k.tarih.hassasiyet === "gun" && k.tarih.deger.slice(5) === gun,
  );
}

export function yillar(): { yil: string; adet: number }[] {
  const s = new Map<string, number>();
  for (const k of dizinOku().kisiler) {
    const y = k.tarih.deger.slice(0, 4);
    s.set(y, (s.get(y) ?? 0) + 1);
  }
  return [...s].map(([yil, adet]) => ({ yil, adet })).sort((a, b) => b.yil.localeCompare(a.yil));
}
