// Kaynaklar arası aynı kişi adayları. Karar vermez: yalnız skor ve gerekçe üretir, birleştirmeyi insan yapar.
import { anahtar } from "./metin.ts";
import type { Tarih } from "./tarih.ts";

export interface Profil {
  id: string;
  /** Kaynak kodları. Aynı kaynağın iki ayrı kaydı büyük olasılıkla iki ayrı kişidir. */
  kaynaklar: string[];
  /** "Ad Soyad" biçimleri */
  adlar: string[];
  tarihler: Tarih[];
  kurumlar: string[];
  rutbeler: string[];
  yerler: string[];
  babaAdlari: string[];
  dogumTarihleri: Tarih[];
}

export interface Aday {
  a: string;
  b: string;
  skor: number;
  incele: boolean;
  gerekce: Record<string, number | string[]>;
}

export const COK_GUCLU = 0.95;
export const EN_AZ = 0.75;
const AD_ESIGI = 0.6;
const GUN_PENCERESI = 30;
const AGIRLIK = { ad: 0.35, tarih: 0.3, baba: 0.15, kurum: 0.08, yer: 0.07, rutbe: 0.05 } as const;

function ucluler(s: string): Set<string> {
  const c = new Set<string>();
  for (const sozcuk of s.split(" ").filter(Boolean)) {
    const p = `  ${sozcuk} `;
    for (let i = 0; i < p.length - 2; i++) c.add(p.slice(i, i + 3));
  }
  return c;
}

/** pg_trgm ile aynı mantık: ortak üçlü / toplam üçlü. Sözcük sırasından etkilenmez. */
export function benzerlik(a: string, b: string): number {
  const x = ucluler(anahtar(a));
  const y = ucluler(anahtar(b));
  let ortak = 0;
  for (const u of x) if (y.has(u)) ortak++;
  const toplam = x.size + y.size - ortak;
  return toplam ? ortak / toplam : 0;
}

const GUN = 86_400_000;
const gunNo = (t: Tarih): number => Date.parse(`${t.deger}T00:00:00Z`) / GUN;

export function tarihSkoru(a: Tarih, b: Tarih): number {
  if (a.hassasiyet === "gun" && b.hassasiyet === "gun") {
    const fark = Math.abs(gunNo(a) - gunNo(b));
    if (fark === 0) return 1;
    // Duyuru, şehadetten birkaç gün sonra yapılabilir.
    if (a.tur !== b.tur && fark <= 3) return 0.9;
    if (fark <= 1) return 0.8;
    if (fark <= 7) return 0.5;
    return fark <= GUN_PENCERESI ? 0.2 : 0;
  }
  const n = Math.min(a.deger.length, b.deger.length);
  if (a.deger.slice(0, n) !== b.deger.slice(0, n)) return 0;
  return n === 7 ? 0.8 : 0.6;
}

function enIyi<T>(x: T[], y: T[], f: (a: T, b: T) => number): number | null {
  if (!x.length || !y.length) return null;
  return Math.max(...x.flatMap((a) => y.map((b) => f(a, b))));
}

const ayniAnahtar = (a: string, b: string): number => (anahtar(a) === anahtar(b) ? 1 : 0);

export function degerlendir(p: Profil, q: Profil): Aday {
  const puan = {
    ad: enIyi(p.adlar, q.adlar, benzerlik),
    tarih: enIyi(p.tarihler, q.tarihler, tarihSkoru),
    baba: enIyi(p.babaAdlari, q.babaAdlari, ayniAnahtar),
    kurum: enIyi(p.kurumlar, q.kurumlar, ayniAnahtar),
    yer: enIyi(p.yerler, q.yerler, benzerlik),
    rutbe: enIyi(p.rutbeler, q.rutbeler, benzerlik),
  };
  let toplam = 0;
  let agirlik = 0;
  const gerekce: Aday["gerekce"] = {};
  for (const k of Object.keys(AGIRLIK) as (keyof typeof AGIRLIK)[]) {
    const v = puan[k];
    if (v === null) continue; // Eksik alan cezalandırılmaz.
    toplam += v * AGIRLIK[k];
    agirlik += AGIRLIK[k];
    gerekce[k] = Math.round(v * 1000) / 1000;
  }
  const uyari: string[] = [];
  if (puan.baba === 0) uyari.push("baba adı çelişiyor");
  if (enIyi(p.dogumTarihleri, q.dogumTarihleri, (a, b) => (tarihSkoru(a, b) >= 0.6 ? 1 : 0)) === 0)
    uyari.push("doğum tarihi çelişiyor");
  if (puan.kurum === 0) uyari.push("kurum farklı");
  if (puan.ad !== 1) uyari.push("ad birebir değil");
  if (puan.tarih === null) uyari.push("tarih karşılaştırılamadı");
  else if (puan.tarih < 0.9) uyari.push("tarih birebir değil");
  if (p.kaynaklar.some((k) => q.kaynaklar.includes(k))) uyari.push("aynı kaynakta iki ayrı kayıt");
  if (uyari.length) gerekce.uyari = uyari;
  const [a, b] = p.id < q.id ? [p.id, q.id] : [q.id, p.id];
  return { a, b, skor: agirlik ? toplam / agirlik : 0, incele: uyari.length > 0, gerekce };
}

/** Tek tuşla onaya uygun mu. Skor yüksek olsa da herhangi bir uyarı varsa değildir. */
export const cokGuclu = (x: Aday): boolean => x.skor >= COK_GUCLU && !x.incele;

/** Tüm çiftler yerine: adı eşit olanlar ve tarihi 30 gün içinde olup adı benzeyenler. */
export function adaylar(profiller: Profil[]): Aday[] {
  const ciftler = new Map<string, [Profil, Profil]>();
  const ekle = (p: Profil, q: Profil) => {
    if (p.id !== q.id) ciftler.set(p.id < q.id ? `${p.id} ${q.id}` : `${q.id} ${p.id}`, [p, q]);
  };

  const adaGore = new Map<string, Profil[]>();
  for (const p of profiller)
    // Anahtarı boş kalan (hiç harf içermeyen) adlar birbirine eşit sayılmaz.
    for (const ad of new Set(p.adlar.map(anahtar).filter(Boolean))) {
      const grup = adaGore.get(ad) ?? [];
      for (const q of grup) ekle(p, q);
      adaGore.set(ad, [...grup, p]);
    }

  const gunler = profiller
    .flatMap((p) => p.tarihler.filter((t) => t.hassasiyet === "gun").map((t) => ({ gun: gunNo(t), p })))
    .sort((x, y) => x.gun - y.gun);
  for (const [i, x] of gunler.entries())
    for (let j = i + 1; j < gunler.length; j++) {
      const y = gunler[j];
      if (!y || y.gun - x.gun > GUN_PENCERESI) break;
      if ((enIyi(x.p.adlar, y.p.adlar, benzerlik) ?? 0) >= AD_ESIGI) ekle(x.p, y.p);
    }

  return [...ciftler.values()]
    .map(([p, q]) => degerlendir(p, q))
    .filter((a) => a.skor >= EN_AZ)
    .sort((x, y) => y.skor - x.skor || (x.a < y.a ? -1 : 1));
}
