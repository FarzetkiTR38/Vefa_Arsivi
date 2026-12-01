// Doğrulanmış modelden imzalı, salt okunur yayın paketi üretir.
import { createHash, type KeyObject } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { anahtar, yaprak } from "@vefa/core";
import { imzaGecerli, imzala } from "./imza.ts";
import { BICIM, dogrula, type Kisi, type Manifest, type Paket } from "./model.ts";
import type { Tur } from "./yukle.ts";

const ozet = (b: Buffer | string): string => createHash("sha256").update(b).digest("hex");

/** 366 Gün yalnız şehadet gününü anar; duyuru ya da olay tarihi yaprağa girmez. */
const gunYapragi = (k: Kisi): string | null => (k.tarih.tur === "sehadet" ? yaprak(k.tarih) : null);

/** Listelerde kullanılan kısa kayıt. */
export const ozetKayit = (k: Kisi) => ({
  slug: k.slug,
  ad: k.ad,
  rutbe: k.rutbe,
  kurum: k.kurum,
  tarih: k.tarih,
  yer: k.yer,
  il: k.il,
  foto: k.foto?.yol ?? null,
});

export function sqliteYaz(yol: string, p: Paket): void {
  const db = new DatabaseSync(yol);
  try {
    db.exec(`
      pragma journal_mode = off;
      pragma user_version = ${String(BICIM)};
      create table kisi (id text primary key, slug text not null unique, ad text not null, rutbe text, kurum text not null,
        tarih text not null, hassasiyet text not null, tur text not null, yaprak text, yil integer not null, yer text,
        il text, olay text, foto text, sira integer not null, veri text not null) without rowid;
      create index kisi_sira on kisi (sira);
      create index kisi_yaprak on kisi (yaprak);
      create index kisi_yil on kisi (yil);
      create table olay (slug text primary key, baslik text not null, tarih text, ozet text, kisiler text not null) without rowid;
      create virtual table ara using fts5(slug unindexed, metin, tokenize = 'unicode61', prefix = '2 3 4');
    `);
    const kisi = db.prepare("insert into kisi values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    const ara = db.prepare("insert into ara values (?, ?)");
    const olay = db.prepare("insert into olay values (?, ?, ?, ?, ?)");
    db.exec("begin");
    p.kisiler.forEach((k, sira) => {
      kisi.run(
        k.id,
        k.slug,
        k.ad,
        k.rutbe,
        k.kurum,
        k.tarih.deger,
        k.tarih.hassasiyet,
        k.tarih.tur,
        gunYapragi(k),
        Number(k.tarih.deger.slice(0, 4)),
        k.yer,
        k.il,
        k.olay,
        k.foto?.yol ?? null,
        sira,
        JSON.stringify(k),
      );
      ara.run(
        k.slug,
        anahtar([k.ad, k.rutbe, k.kurum, k.yer, k.memleket, k.tarih.deger.slice(0, 4)].join(" ")),
      );
    });
    for (const o of p.olaylar) olay.run(o.slug, o.baslik, o.tarih, o.ozet, JSON.stringify(o.kisiler));
    db.exec("commit; insert into ara(ara) values ('optimize'); vacuum;");
  } finally {
    db.close();
  }
}

/** Kullanıcı yazısından güvenli FTS sorgusu. Boşsa null. */
export function araSorgusu(yazi: string): string | null {
  const sozcukler = anahtar(yazi).split(" ").filter(Boolean).slice(0, 8);
  return sozcukler.length ? sozcukler.map((s) => `"${s}"*`).join(" ") : null;
}

export interface Secenek {
  tur: Tur;
  /** data/ dizini: fotoğraflar buradan, çıktı bundles/<tür>/ altına */
  veri: string;
  ozel: KeyObject;
  simdi?: Date;
}

export function paketle(p: Paket, s: Secenek): { dizin: string; manifest: Manifest } {
  const sorunlar = dogrula(p);
  if (sorunlar.length)
    throw new Error(
      `Paket üretilmedi, ${String(sorunlar.length)} sorun:\n${sorunlar.slice(0, 20).join("\n")}`,
    );
  const simdi = s.simdi ?? new Date();
  const kok = join(s.veri, "bundles", s.tur);
  const gun = simdi.toISOString().slice(0, 10).replace(/-/g, ".");
  mkdirSync(kok, { recursive: true });
  const sonraki = readdirSync(kok)
    .map((ad) => new RegExp(`^vefa-${gun.replace(/\./g, "\\.")}\\.(\\d+)$`).exec(ad)?.[1])
    .reduce((en, n) => Math.max(en, Number(n ?? 0)), 0);
  const surum = `${gun}.${String(sonraki + 1)}`;
  const dizin = join(kok, `vefa-${surum}`);
  const gecici = `${dizin}.yarim`;
  rmSync(gecici, { recursive: true, force: true });
  const yaz = (yol: string, veri: unknown) => {
    const tam = join(gecici, yol);
    mkdirSync(dirname(tam), { recursive: true });
    writeFileSync(tam, JSON.stringify(veri));
  };

  for (const k of p.kisiler) {
    yaz(`people/${k.slug}.json`, k);
    if (!k.foto) continue;
    // Dosya gerçekten onaylanan dosya mı: içeriği özetiyle karşılaştırılır.
    const uz = k.foto.yol.slice(k.foto.yol.lastIndexOf("."));
    const asil = join(s.veri, "media", k.foto.sha256.slice(0, 2), k.foto.sha256 + uz);
    if (!existsSync(asil) || ozet(readFileSync(asil)) !== k.foto.sha256)
      throw new Error(`Paket üretilmedi: ${k.id} fotoğraf dosyası yok ya da bozuk`);
    mkdirSync(join(gecici, "media"), { recursive: true });
    copyFileSync(asil, join(gecici, k.foto.yol));
  }
  for (const o of p.olaylar) yaz(`events/${o.slug}.json`, o);
  const grupla = (f: (k: Kisi) => string | null) => {
    const g = new Map<string, Kisi[]>();
    for (const k of p.kisiler) {
      const a = f(k);
      if (a) g.set(a, [...(g.get(a) ?? []), k]);
    }
    return g;
  };
  for (const [g, ks] of grupla(gunYapragi)) yaz(`days/${g}.json`, ks.map(ozetKayit));
  for (const [y, ks] of grupla((k) => k.tarih.deger.slice(0, 4))) yaz(`years/${y}.json`, ks.map(ozetKayit));
  yaz("index.json", { kisiler: p.kisiler.map(ozetKayit), olaylar: p.olaylar });
  sqliteYaz(join(gecici, "archive.sqlite"), p);

  const dosyalar: Record<string, string> = {};
  for (const d of readdirSync(gecici, { recursive: true, withFileTypes: true }).filter((x) => x.isFile())) {
    const tam = join(d.parentPath, d.name);
    dosyalar[relative(gecici, tam).split(sep).join("/")] = ozet(readFileSync(tam));
  }
  const manifest: Manifest = {
    bicim: BICIM,
    surum,
    tur: s.tur,
    olusturma: simdi.toISOString(),
    kisi: p.kisiler.length,
    olay: p.olaylar.length,
    dosyalar: Object.fromEntries(Object.entries(dosyalar).sort(([a], [b]) => (a < b ? -1 : 1))),
    kaldirilan: kaldirilanlar(kok, p),
  };
  const govde = Buffer.from(JSON.stringify(manifest));
  writeFileSync(join(gecici, "manifest.json"), govde);
  writeFileSync(join(gecici, "manifest.sig"), imzala(s.ozel, govde));
  renameSync(gecici, dizin);
  return { dizin, manifest };
}

/** Bugüne dek yayınlanıp artık pakette olmayan herkes. Uzun süre güncellenmeyen istemci de silebilsin. */
function kaldirilanlar(kok: string, p: Paket): string[] {
  const simdi = new Set(p.kisiler.map((k) => k.id));
  const eski = new Set<string>();
  for (const ad of readdirSync(kok).filter((a) => /^vefa-\d{4}\.\d{2}\.\d{2}\.\d+$/.test(a))) {
    const m = JSON.parse(readFileSync(join(kok, ad, "manifest.json"), "utf8")) as Manifest;
    m.kaldirilan.forEach((k) => eski.add(k));
    const db = new DatabaseSync(join(kok, ad, "archive.sqlite"), { readOnly: true });
    try {
      for (const r of db.prepare("select id from kisi").all()) eski.add(String(r.id));
    } finally {
      db.close();
    }
  }
  return [...eski].filter((k) => !simdi.has(k)).sort();
}

/** İmzayı ve her dosyanın özetini denetler. Sorunsuzsa manifest döner. */
export function paketAc(dizin: string, acik: string): Manifest {
  const govde = readFileSync(join(dizin, "manifest.json"));
  if (!imzaGecerli(acik, govde, readFileSync(join(dizin, "manifest.sig"), "utf8")))
    throw new Error("İmza geçersiz");
  const m = JSON.parse(govde.toString("utf8")) as Manifest;
  if (m.bicim !== BICIM) throw new Error("Tanınmayan paket biçimi");
  for (const [yol, beklenen] of Object.entries(m.dosyalar)) {
    const tam = resolve(dizin, yol);
    if (!tam.startsWith(resolve(dizin) + sep)) throw new Error("Paket dışı yol");
    if (!existsSync(tam) || ozet(readFileSync(tam)) !== beklenen)
      throw new Error(`Eksik ya da bozuk dosya: ${yol}`);
  }
  return m;
}

/** Bu türün en yeni paketi. */
export function sonPaket(veri: string, tur: Tur): string | null {
  const kok = join(veri, "bundles", tur);
  if (!existsSync(kok)) return null;
  const sirala = (a: string) => a.slice(5).split(".").map(Number);
  const adlar = readdirSync(kok)
    .filter((a) => /^vefa-\d{4}\.\d{2}\.\d{2}\.\d+$/.test(a))
    .sort((a, b) => {
      const [x, y] = [sirala(a), sirala(b)];
      for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return (x[i] ?? 0) - (y[i] ?? 0);
      return 0;
    });
  const son = adlar.at(-1);
  return son ? join(kok, son) : null;
}
