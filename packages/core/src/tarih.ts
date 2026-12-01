// Hassasiyetli tarih. Bilinmeyen gün/ay uydurulmaz: "2001" yalnız yıldır, 2001-01-01 değildir.
import { kucukHarf, temizle } from "./metin.ts";

export type Hassasiyet = "gun" | "ay" | "yil";
export type TarihTuru = "dogum" | "sehadet" | "olay" | "duyuru" | "defin";

export interface Tarih {
  /** YYYY, YYYY-MM ya da YYYY-MM-DD */
  deger: string;
  hassasiyet: Hassasiyet;
  tur: TarihTuru;
}

export const AYLAR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
] as const;

const AY_NO = new Map(AYLAR.map((ad, i) => [kucukHarf(ad), i + 1]));
const EN_ESKI_YIL = 1900;
const iki = (n: number): string => String(n).padStart(2, "0");

function gecerliGun(y: number, a: number, g: number): boolean {
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

function kur(tur: TarihTuru, y: number, a?: number, g?: number): Tarih | null {
  if (y < EN_ESKI_YIL || y > 2100) return null;
  if (a === undefined) return { deger: String(y), hassasiyet: "yil", tur };
  if (a < 1 || a > 12) return null;
  if (g === undefined) return { deger: `${String(y)}-${iki(a)}`, hassasiyet: "ay", tur };
  return gecerliGun(y, a, g) ? { deger: `${String(y)}-${iki(a)}-${iki(g)}`, hassasiyet: "gun", tur } : null;
}

/** "28.10.2026", "4 Aralık 2013", "Mart 1997", "1997", ISO. Anlaşılmayan ya da geçersiz → null, tahmin yok. */
export function tarihOku(ham: string, tur: TarihTuru): Tarih | null {
  const s = kucukHarf(temizle(ham));
  let m: RegExpExecArray | null;
  if ((m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s)))
    return kur(tur, Number(m[1]), m[2] ? Number(m[2]) : undefined, m[3] ? Number(m[3]) : undefined);
  if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s)))
    return kur(tur, Number(m[3]), Number(m[2]), Number(m[1]));
  if ((m = /^(?:(\d{1,2}) )?(\p{L}+) (\d{4})$/u.exec(s))) {
    const ay = AY_NO.get(m[2] ?? "");
    return ay ? kur(tur, Number(m[3]), ay, m[1] ? Number(m[1]) : undefined) : null;
  }
  return null;
}

export function tarihYaz(t: Tarih): string {
  const [y, a, g] = t.deger.split("-");
  const ay = a ? AYLAR[Number(a) - 1] : undefined;
  return [g ? String(Number(g)) : undefined, ay, y].filter(Boolean).join(" ");
}

/** 366 Gün yaprağı: "MM-DD". Gün bilinmiyorsa yaprağı yoktur. */
export function yaprak(t: Tarih): string | null {
  return t.hassasiyet === "gun" ? t.deger.slice(5) : null;
}

/** Takvim günündeki yapraklar. Artık olmayan yılda 29 Şubat, 28 Şubat ile birlikte anılır. */
export function gununYapraklari(yil: number, ay: number, gun: number): string[] {
  const y = [`${iki(ay)}-${iki(gun)}`];
  if (ay === 2 && gun === 28 && !gecerliGun(yil, 2, 29)) y.push("02-29");
  return y;
}

/** Kapsam: 1 Ocak 1996 ve sonrası. Ay/yıl hassasiyetinde başlangıcı kapsayan dönem içeridedir. */
export function kapsamda(t: Tarih): boolean {
  return Number(t.deger.slice(0, 4)) >= 1996;
}

/**
 * Portrenin FSEK m.86 süresi dolduktan sonraki ilk gün. Gün/ay bilinmiyorsa en geç ihtimal esas alınır.
 * Yalnız şehadet tarihi türünde hesaplanır; duyuru/olay tarihi ölüm tarihi sayılmaz.
 */
export function portreYayinTarihi(t: Tarih): string | null {
  if (t.tur !== "sehadet") return null;
  const [y, a, g] = t.deger.split("-").map(Number) as [number, number?, number?];
  const sonGun = new Date(
    g !== undefined && a !== undefined ? Date.UTC(y + 10, a - 1, g) : Date.UTC(y + 10, a ?? 12, 0),
  );
  sonGun.setUTCDate(sonGun.getUTCDate() + 1);
  return sonGun.toISOString().slice(0, 10);
}
