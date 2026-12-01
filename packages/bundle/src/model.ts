// Yayın paketinin biçimi ve doğrulayıcısı. Web ve mobil yalnız bunu bilir; veritabanını bilmez.
import { kapsamda, type Tarih } from "@vefa/core";

export const BICIM = 1;

/** Künye satırı: bu alanda, bu kaynak, bu tarihte, bunu söylüyor. */
export interface Kunye {
  alan: string;
  deger: string;
  kaynak: string;
  url: string | null;
  alindi: string;
  secilen: boolean;
}

export interface Foto {
  yol: string;
  sha256: string;
  atif: string;
  dayanak: string;
}

export interface Kisi {
  id: string;
  slug: string;
  ad: string;
  rutbe: string | null;
  kurum: string;
  tarih: Tarih;
  yer: string | null;
  il: string | null;
  dogum: Tarih | null;
  dogumYeri: string | null;
  memleket: string | null;
  defin: string | null;
  biyografi: string | null;
  gorev: string | null;
  olay: string | null;
  foto: Foto | null;
  kaynakSayisi: number;
  celiski: boolean;
  aileKatkisi: boolean;
  kunye: Kunye[];
}

export interface Olay {
  slug: string;
  baslik: string;
  tarih: string | null;
  ozet: string | null;
  kisiler: string[];
}

export interface Paket {
  kisiler: Kisi[];
  olaylar: Olay[];
}

export interface Manifest {
  bicim: number;
  surum: string;
  tur: "yerel" | "acik";
  olusturma: string;
  kisi: number;
  olay: number;
  dosyalar: Record<string, string>;
  /** Önceki pakette olup artık yayınlanmayan kişilerin yalnız kimlikleri; istemci siler. */
  kaldirilan: string[];
}

export const YAYIN_ALANLARI = new Set([
  "ad",
  "soyad",
  "rutbe",
  "kurum",
  "sehadet_tarihi",
  "sehadet_yeri",
  "dogum_tarihi",
  "dogum_yeri",
  "memleket",
  "defin_yeri",
  "biyografi",
  "gorev_gecmisi",
]);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHA = /^[0-9a-f]{64}$/;
const DAYANAK = new Set(["aile_izni", "kurum_izni", "acik_lisans", "resmi_kaynakli"]);
/** Kişi alanı → künyede karşılığı olması zorunlu iddia alanı. */
const ZORUNLU_KUNYE: [keyof Kisi, string][] = [
  ["ad", "ad"],
  ["rutbe", "rutbe"],
  ["kurum", "kurum"],
  ["tarih", "sehadet_tarihi"],
  ["yer", "sehadet_yeri"],
  ["dogum", "dogum_tarihi"],
  ["dogumYeri", "dogum_yeri"],
  ["memleket", "memleket"],
  ["defin", "defin_yeri"],
  ["biyografi", "biyografi"],
  ["gorev", "gorev_gecmisi"],
];

/** Boş dizi: paket yayınlanabilir. Sorun iletileri kişi adı içermez, kimlik içerir. */
export function dogrula(p: Paket): string[] {
  const s: string[] = [];
  const sluglar = new Set<string>();
  const kimlikler = new Set<string>();
  for (const k of p.kisiler) {
    const not = (m: string) => s.push(`${k.id}: ${m}`);
    if (kimlikler.has(k.id)) not("aynı kimlik iki kez");
    kimlikler.add(k.id);
    if (!SLUG.test(k.slug)) not("bozuk adres");
    if (sluglar.has(k.slug)) not("aynı adres iki kez");
    sluglar.add(k.slug);
    if (!k.ad.trim() || !k.kurum.trim()) not("ad ya da kurum boş");
    if (!kapsamda(k.tarih)) not("kapsam dışı tarih");
    for (const [alan, iddia] of ZORUNLU_KUNYE)
      if (k[alan] !== null && !k.kunye.some((x) => x.alan === iddia && x.secilen))
        not(`kaynaksız alan: ${alan}`);
    for (const x of k.kunye) {
      if (!YAYIN_ALANLARI.has(x.alan)) not(`yayınlanamaz alan: ${x.alan}`);
      if (!x.kaynak.trim() || !x.deger.trim()) not("künyede boş kaynak ya da değer");
      if (x.url !== null && !x.url.startsWith("https://")) not("güvensiz kaynak adresi");
    }
    if (k.foto) {
      if (!k.foto.atif.trim() || !DAYANAK.has(k.foto.dayanak)) not("fotoğrafın hak kaydı yok");
      if (!SHA.test(k.foto.sha256) || !/^media\/[0-9a-f]{64}\.(jpg|png|webp)$/.test(k.foto.yol))
        not("bozuk fotoğraf yolu");
    }
    if (k.olay !== null && !p.olaylar.some((o) => o.slug === k.olay && o.kisiler.includes(k.slug)))
      not("olmayan olaya bağlı");
  }
  for (const o of p.olaylar) {
    if (!SLUG.test(o.slug)) s.push(`olay ${o.slug}: bozuk adres`);
    if (o.kisiler.length < 2) s.push(`olay ${o.slug}: ikiden az kişi`);
    for (const k of o.kisiler) if (!sluglar.has(k)) s.push(`olay ${o.slug}: yayında olmayan kişi`);
  }
  if (new Set(p.olaylar.map((o) => o.slug)).size !== p.olaylar.length) s.push("aynı olay iki kez");
  return s;
}
